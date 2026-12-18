#!/usr/bin/env node
// Builds public/brand/magpie-takeoff.svg: the magpie looks back, turns its head
// to face forward, crouches and takes off. The frames are drawn between the
// three pose SVGs in public/brand/, not faded between them: every outline is
// resampled at matching points (pinned at landmarks such as the tail tip, the
// beak and the shoulders), the head and the wings swing around pivots, and the
// browser interpolates between keyframes with SVG <animate>. The homepage
// inlines the same file (src/components/landing/MagpieTakeoff.astro).
//
// It plays once and rests on the flying pose. The flying pose is also drawn on
// its own, and src/styles/magpie-takeoff.css (copied into the file, and
// imported by the homepage) shows only that under reduced motion or until the
// take-off is allowed to play.
//
//   node scripts/gen-magpie-takeoff.mjs          write the asset
//   node scripts/gen-magpie-takeoff.mjs --check  fail if it is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
export const OUTPUT = fileURLToPath(new URL('public/brand/magpie-takeoff.svg', root));
const POSES = ['looking-back', 'standing', 'flying'];
const BLUE = '#004AAE', WHITE = '#FAFAFA';
const SIZE = 1000;
// Room around the square for the take-off's lift, so no frame is clipped.
const MARGIN = 80;
export const DURATION = 5.6;

// ── Geometry ────────────────────────────────────────────────────────────────
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const area = r => r.reduce((a, p, k) => { const q = r[(k + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const centre = r => r.reduce((c, p) => [c[0] + p[0] / r.length, c[1] + p[1] / r.length], [0, 0]);
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// Closed rings of dense points from a path of absolute M, C and Z commands.
export function rings(d, [tx, ty] = [0, 0]) {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out = []; let ring = null, cur = null, i = 0;
  const num = () => Number(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[A-Za-z]$/.test(tokens[i]);
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') { cur = [num() + tx, num() + ty]; ring = [cur]; out.push(ring); }
    else if (command === 'C' && ring) {
      while (isNum()) {
        const p = [cur, [num() + tx, num() + ty], [num() + tx, num() + ty], [num() + tx, num() + ty]];
        for (let k = 1; k <= 8; k++) {
          const s = k / 8, u = 1 - s, w = [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s];
          ring.push([0, 1].map(axis => p.reduce((sum, q, j) => sum + w[j] * q[axis], 0)));
        }
        cur = p[3];
      }
    } else if (command !== 'Z') throw new Error(`unsupported path command ${command}: the poses use absolute M, C and Z`);
  }
  return out;
}

// One pose fitted into the shared square, as the PNG illustrations are: the
// blue body outline and the white patches, every ring clockwise on screen.
export function loadPose(name, svg) {
  const viewBox = svg.match(/^<svg\b[^>]*\bviewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number);
  if (!viewBox) throw new Error(`magpie-${name}.svg is not an <svg> with a viewBox`);
  const [, , w, h] = viewBox, scale = SIZE / Math.max(w, h), ox = (SIZE - w * scale) / 2, oy = (SIZE - h * scale) / 2;
  const paths = [...svg.matchAll(/<path\b([^>]*)\/?>/g)].map(([, attrs]) => {
    const get = attr => attrs.match(new RegExp(`\\b${attr}="([^"]*)"`))?.[1];
    const translate = get('transform')?.match(/^translate\(([-\d.e]+),([-\d.e]+)\)$/);
    if (get('transform') && !translate) throw new Error(`magpie-${name}.svg: only translate() transforms are supported`);
    const found = rings(get('d') ?? '', translate ? [Number(translate[1]), Number(translate[2])] : [0, 0])
      .map(r => r.map(([x, y]) => [ox + x * scale, oy + y * scale]))
      .map(r => area(r) < 0 ? r.reverse() : r);
    return { fill: get('fill')?.toUpperCase(), rings: found };
  });
  const body = paths.filter(p => p.fill === BLUE);
  const eye = paths.filter(p => p.fill === WHITE && p.rings.length === 2);
  const patches = paths.filter(p => p.fill === WHITE && p.rings.length === 1).map(p => p.rings[0]);
  if (body.length !== 1 || body[0].rings.length !== 1 || eye.length !== 1 || patches.length < 2)
    throw new Error(`magpie-${name}.svg: expected one blue outline, one eye ring and white patches`);
  const [eyeRing, pupil] = [...eye[0].rings].sort((a, b) => area(b) - area(a));
  const wing = [...patches].sort((a, b) => centre(a)[0] - centre(b)[0])[0];
  const belly = [...patches].sort((a, b) => centre(b)[1] - centre(a)[1])[0];
  const others = patches.filter(r => r !== wing && r !== belly);
  if (others.length > 1) throw new Error(`magpie-${name}.svg: more white patches than wing, belly and far wing`);
  return { blue: body[0].rings[0], eyeRing, pupil, wing, belly, farWing: others[0] ?? null };
}

// Evenly resample an open polyline into n points (its last point excluded).
function resample(pts, n) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const out = []; let j = 0;
  for (let s = 0; s < n; s++) {
    const t = cum.at(-1) * s / n;
    while (cum[j + 1] < t) j++;
    const f = (t - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    out.push([pts[j][0] + f * (pts[j + 1][0] - pts[j][0]), pts[j][1] + f * (pts[j + 1][1] - pts[j][1])]);
  }
  return out;
}
const resampleRing = (r, n) => resample([...r, r[0]], n);
const nearest = (r, [x, y]) => r.reduce((best, p, k) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; return d < best[1] ? [k, d] : best; }, [0, Infinity])[0];

// Landmarks on the body outline, clockwise from the tail tip, in the 1000-unit
// square: tail tip, tail base, two points on the back that become the wing
// tips, nape, beak tip, breast, belly, and the underside of the tail. Points
// between two landmarks travel to the same stretch of the next pose.
export const LANDMARKS = {
  'looking-back': [[4, 809], [451, 606], [542, 510], [678, 415], [770, 303], [652, 152], [997, 478], [797, 698], [518, 670]],
  standing: [[0, 845], [339, 638], [415, 550], [558, 383], [630, 327], [995, 215], [885, 478], [670, 702], [431, 686]],
  flying: [[0, 885], [526, 676], [319, 86], [861, 217], [881, 514], [997, 558], [845, 702], [662, 837], [510, 797]],
};
// The shoulder the wings swing around, as the bird stands and as it flies.
const SHOULDER = { standing: [606, 478], flying: [686, 574] };
const BODY_POINTS = 560;
const PATCH_POINTS = { eyeRing: 80, pupil: 48, wing: 150, belly: 130, farWing: 110 };
export const PARTS = ['blue', 'wing', 'belly', 'farWing', 'eyeRing', 'pupil'];

// Every pose as the same parts with the same number of matching points.
export function shapes(sources) {
  const poses = Object.fromEntries(POSES.map(name => [name, loadPose(name, sources[name])]));
  const segments = {};
  for (const name of POSES) {
    const ring = poses[name].blue, idx = LANDMARKS[name].map(p => nearest(ring, p));
    const turned = idx.map(i => (i - idx[0] + ring.length) % ring.length);
    if (turned.some((v, i) => i && v <= turned[i - 1])) throw new Error(`magpie-${name}.svg: landmarks are not in order around the outline`);
    segments[name] = idx.map((a, i) => { const b = idx[(i + 1) % idx.length], seg = []; for (let q = a; ; q = (q + 1) % ring.length) { seg.push(ring[q]); if (q === b) break; } return seg; });
  }
  const length = seg => seg.slice(1).reduce((s, p, i) => s + dist(seg[i], p), 0);
  const share = segments[POSES[0]].map((_, s) => POSES.reduce((sum, name) => sum + length(segments[name][s]) / segments[name].reduce((t, g) => t + length(g), 0), 0) / POSES.length);
  const counts = share.map(f => Math.max(8, Math.round(f * BODY_POINTS)));
  const out = Object.fromEntries(POSES.map(name => [name, { blue: segments[name].flatMap((g, s) => resample(g, counts[s])) }]));
  // Patches start where they best match their flying shape, so they turn rather than twist.
  const align = (r, target) => {
    let best = [0, Infinity];
    for (let s = 0; s < r.length; s++) { let d = 0; for (let i = 0; i < r.length; i += 2) d += dist(r[(i + s) % r.length], target[i]) ** 2; if (d < best[1]) best = [s, d]; }
    return r.map((_, i) => r[(i + best[0]) % r.length]);
  };
  for (const [part, n] of Object.entries(PATCH_POINTS)) {
    const target = resampleRing(poses.flying[part], n);
    for (const name of POSES) {
      // The far wing has no patch until the wing opens: it starts folded at the back point it grows from.
      if (part === 'farWing' && name !== 'flying') out[name][part] = target.map(() => out[name].blue[counts.slice(0, 3).reduce((a, b) => a + b, 0)]);
      else out[name][part] = name === 'flying' ? target : align(resampleRing(poses[name][part], n), target);
    }
  }
  return { shapes: out, wingSpan: [counts[0], counts.slice(0, 4).reduce((a, b) => a + b, 0)] };
}

// Points swing around a moving pivot: angle and distance change evenly, so a
// head or a wing turns instead of squashing through a straight line.
function swing(a, b, t, pa, pb) {
  const p = [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t];
  return a.map((q, i) => {
    const ra = dist(q, pa), rb = dist(b[i], pb), from = Math.atan2(q[1] - pa[1], q[0] - pa[0]);
    let turn = Math.atan2(b[i][1] - pb[1], b[i][0] - pb[0]) - from;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const r = ra + (rb - ra) * t, angle = from + turn * t;
    return [p[0] + r * Math.cos(angle), p[1] + r * Math.sin(angle)];
  });
}
const blend = (a, b, w) => a.map((q, i) => [q[0] + (b[i][0] - q[0]) * w[i], q[1] + (b[i][1] - q[1]) * w[i]]);
const lerp = (a, b, t) => blend(a, b, a.map(() => t));

// The bird part way from one pose to the next, t from 0 to 1.
export function tween({ shapes: s, wingSpan }, from, to, t) {
  return Object.fromEntries(PARTS.map(part => {
    const A = s[from][part], B = s[to][part], straight = lerp(A, B, t);
    if (from === 'looking-back') {
      // The head turns around the eye; the swing fades out down the neck.
      const ea = centre(s[from].eyeRing), eb = centre(s[to].eyeRing);
      return [part, blend(straight, swing(A, B, t, ea, eb), A.map(q => 1 - smooth(110, 190, dist(q, ea))))];
    }
    // The wings swing open around the shoulder, from the tail base to the nape.
    const [first, last] = wingSpan, ramp = 8;
    const weights = part === 'wing' || part === 'farWing' ? A.map(() => 1)
      : part === 'blue' ? A.map((_, i) => i < first || i > last ? 0 : Math.min(smooth(first, first + ramp, i), 1 - smooth(last - ramp, last, i)))
      : A.map(() => 0);
    const moved = blend(straight, swing(A, B, t, SHOULDER[from], SHOULDER[to]), weights);
    if (part !== 'wing' && part !== 'farWing') return [part, moved];
    // Mid-swing the outline stretches while a patch turns: tuck the patch in to keep its blue rim.
    const c = centre(moved), k = 1 - 0.42 * Math.sin(Math.PI * t);
    return [part, moved.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k])];
  }));
}

// ── Choreography ────────────────────────────────────────────────────────────
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
// A spring off the ground that is quick but not abrupt.
const easeOut = t => Math.sin(Math.PI / 2 * t);
const steps = (n, f) => Array.from({ length: n }, (_, i) => f((i + 1) / n));
// Squash towards the feet for the crouch (k from 0 to 1), lift and tilt for the flight.
function pose(frame, { crouch = 0, lift = 0, tilt = 0 } = {}) {
  const base = Math.max(...frame.blue.map(p => p[1])), cx = centre(frame.blue)[0];
  const sx = 1 + 0.03 * crouch, sy = 1 - 0.07 * crouch, a = tilt * Math.PI / 180;
  return Object.fromEntries(Object.entries(frame).map(([part, r]) => [part, r.map(([x, y]) => {
    const px = cx + (x - cx) * sx, py = base + (y - base) * sy - lift;
    const dx = px - cx, dy = py - base;
    return [cx + dx * Math.cos(a) - dy * Math.sin(a), base + dx * Math.sin(a) + dy * Math.cos(a)];
  })]));
}

// Keyframes as [time from 0 to 1, frame]: hold looking back, turn the head,
// pause, crouch, spring up while the wings open, glide down to rest.
export function keyframes(bird) {
  const at = (from, to, t) => tween(bird, from, to, t);
  const back = at('looking-back', 'standing', 0), standing = at('standing', 'flying', 0);
  const span = (start, end, frames) => frames.map((f, i) => [start + (end - start) * (i + 1) / frames.length, f]);
  return [
    [0, back], [.12, back],
    ...span(.12, .38, steps(12, t => at('looking-back', 'standing', easeInOut(t)))),
    [.46, standing],
    ...span(.46, .56, steps(3, t => pose(standing, { crouch: easeInOut(t) }))),
    ...span(.56, .84, steps(16, t => { const u = easeOut(t); return pose(at('standing', 'flying', u), { crouch: 1 - u, lift: 34 * Math.sin(Math.PI / 2 * u), tilt: -3 * Math.sin(Math.PI * u) }); })),
    ...span(.84, 1, steps(3, t => pose(at('standing', 'flying', 1), { lift: 34 * (1 - easeInOut(t)) }))),
  ];
}

// ── SVG ─────────────────────────────────────────────────────────────────────
// Relative steps from rounded absolute points: short, and no rounding drift.
export function pathData(r) {
  const pts = r.map(([x, y]) => [Math.round(x), Math.round(y)]);
  return `M${pts[0][0]} ${pts[0][1]}l` + pts.slice(1).map((p, i) => `${p[0] - pts[i][0]} ${p[1] - pts[i][1]}`).join(' ') + 'z';
}
const fill = part => part === 'blue' || part === 'pupil' ? BLUE : WHITE;
// White patches are clipped to the body, so a patch never shows outside it mid-move.
function drawing(id, frame, animate = () => '') {
  return `<path id="${id}-body" fill="${BLUE}" d="${pathData(frame.blue)}">${animate('blue')}</path>
<clipPath id="${id}-clip"><use href="#${id}-body"/></clipPath>
<g clip-path="url(#${id}-clip)">
${PARTS.slice(1).map(part => `<path fill="${fill(part)}" d="${pathData(frame[part])}">${animate(part)}</path>`).join('\n')}
</g>`;
}

export function build(read = path => readFileSync(new URL(path, root), 'utf8')) {
  const bird = shapes(Object.fromEntries(POSES.map(name => [name, read(`public/brand/magpie-${name}.svg`)])));
  const frames = keyframes(bird);
  const times = frames.map(([t]) => +t.toFixed(4)).join(';');
  const css = read('src/styles/magpie-takeoff.css').trim();
  const animate = part => `<animate attributeName="d" dur="${DURATION}s" fill="freeze" calcMode="linear" keyTimes="${times}" values="${frames.map(([, f]) => pathData(f[part])).join(';')}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-MARGIN} ${-MARGIN} ${SIZE + 2 * MARGIN} ${SIZE + 2 * MARGIN}" class="magpie-takeoff" data-takeoff="play" role="img" aria-labelledby="magpie-takeoff-title">
<title id="magpie-takeoff-title">Apache Magpie takes off: it looks back, faces forward and flies</title>
<!-- Generated by scripts/gen-magpie-takeoff.mjs from magpie-looking-back.svg, magpie-standing.svg, magpie-flying.svg and src/styles/magpie-takeoff.css. Do not edit. -->
<style>
${css}
</style>
<g class="takeoff-motion">
${drawing('magpie-takeoff-motion', frames[0][1], animate)}
</g>
<g class="takeoff-still">
${drawing('magpie-takeoff-still', frames.at(-1)[1])}
</g>
</svg>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const svg = build();
  if (process.argv.includes('--check')) {
    let current = '';
    try { current = readFileSync(OUTPUT, 'utf8'); } catch {}
    if (current !== svg) { console.error('public/brand/magpie-takeoff.svg is out of date: run node scripts/gen-magpie-takeoff.mjs'); process.exit(1); }
  } else writeFileSync(OUTPUT, svg);
}
