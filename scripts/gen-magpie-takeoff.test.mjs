import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build, keyframes, shapes, tween, pathData, rings, loadPose, PARTS, OUTPUT } from './gen-magpie-takeoff.mjs';

const read = name => readFileSync(new URL(`../public/brand/magpie-${name}.svg`, import.meta.url), 'utf8');
const sources = { 'looking-back': read('looking-back'), standing: read('standing'), flying: read('flying') };
const bird = shapes(sources);

test('the published take-off asset is up to date with the poses', () => {
  assert.equal(readFileSync(OUTPUT, 'utf8'), build(), 'run node scripts/gen-magpie-takeoff.mjs');
});

test('every pose has the same parts with matching points, so the browser can interpolate them', () => {
  for (const part of PARTS) {
    const lengths = Object.values(bird.shapes).map(pose => pose[part].length);
    assert.equal(new Set(lengths).size, 1, `${part}: ${lengths}`);
  }
  const svg = build();
  const animations = [...svg.matchAll(/<animate [^>]*keyTimes="([^"]+)" values="([^"]+)"/g)];
  assert.equal(animations.length, PARTS.length);
  for (const [, times, values] of animations) {
    const t = times.split(';').map(Number), v = values.split(';');
    assert.equal(t.length, v.length);
    assert.deepEqual([t[0], t.at(-1)], [0, 1]);
    assert.ok(t.every((x, i) => !i || x >= t[i - 1]), 'key times in order');
    const structure = v.map(d => d.match(/[A-Za-z]/g).join('') + d.match(/-?\d+/g).length);
    assert.equal(new Set(structure).size, 1, 'every frame of a part has the same commands and point count');
  }
});

test('the take-off starts looking back, turns to standing, and rests exactly on the still flying pose', () => {
  const frames = keyframes(bird);
  const same = (a, b) => PARTS.every(part => pathData(a[part]) === pathData(b[part]));
  assert.ok(same(frames[0][1], tween(bird, 'looking-back', 'standing', 0)), 'first frame is the looking-back pose');
  assert.ok(frames.some(([, f]) => same(f, tween(bird, 'looking-back', 'standing', 1))), 'it passes through the standing pose');
  assert.ok(same(frames.at(-1)[1], tween(bird, 'standing', 'flying', 1)), 'last frame is the flying pose');
  const svg = build();
  const still = svg.slice(svg.indexOf('<g class="takeoff-still">'));
  for (const [, values] of svg.matchAll(/values="([^"]+)"/g)) assert.ok(still.includes(`d="${values.split(';').at(-1)}"`), 'the still drawing is the last frame');
});

test('in-between frames move continuously: no point jumps between keyframes', () => {
  const frames = keyframes(bird);
  for (let i = 1; i < frames.length; i++) for (const part of PARTS) {
    const jump = Math.max(...frames[i][1][part].map((p, k) => Math.hypot(p[0] - frames[i - 1][1][part][k][0], p[1] - frames[i - 1][1][part][k][1])));
    assert.ok(jump < 80, `${part} jumps ${Math.round(jump)} units into keyframe ${i}`);
  }
  // A tween's ends are the poses themselves.
  assert.equal(pathData(tween(bird, 'standing', 'flying', 1).blue), pathData(bird.shapes.flying.blue));
  assert.equal(pathData(tween(bird, 'looking-back', 'standing', 0).blue), pathData(bird.shapes['looking-back'].blue));
});

test('only the still flying pose shows unless motion is welcome', () => {
  const css = build().match(/<style>([\s\S]*)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
  assert.match(css, /^\.magpie-takeoff \.takeoff-motion \{ display:none; \}/);
  const outside = css.replace(/@media \(prefers-reduced-motion:no-preference\) \{[\s\S]*?\n\}/, '');
  assert.doesNotMatch(outside, /data-takeoff|takeoff-still/);
});

test('path parsing rejects what it cannot draw', () => {
  assert.deepEqual(rings('M0 0 C0 0 3 0 3 0 Z', [1, 2])[0][0], [1, 2]);
  assert.throws(() => rings('M0 0 L3 0 Z'), /absolute M, C and Z/);
  assert.throws(() => loadPose('flying', '<svg><path d="M0 0Z"/></svg>'), /viewBox/);
  assert.throws(() => loadPose('flying', '<svg viewBox="0 0 10 10"><path d="M0 0 C1 1 2 2 3 3Z" fill="#004AAE" transform="scale(2)"/></svg>'), /translate/);
});
