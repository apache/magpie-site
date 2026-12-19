import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// public/brand/magpie-takeoff.svg is baked from the take-off rig (see
// public/illustrations/magpie/README.md); these check what the site relies on.
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const svg = read('public/brand/magpie-takeoff.svg');
const DURATION = 5.8;   // the take-off lands at 5.75 s and holds the flying pose briefly
const animations = [...svg.matchAll(/<(animate|animateTransform) ([^>]*)>/g)].map(([, tag, attrs]) =>
  ({ tag, ...Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])) }));

test('the asset carries the same take-off stylesheet as the homepage', () => {
  assert.equal(svg.match(/<style>\n([\s\S]*?)\n<\/style>\n/)[1], read('src/styles/magpie-takeoff.css').trim());
});

test('every animation runs once over the whole take-off and holds its last frame', () => {
  assert.ok(animations.length > 0);
  // The homepage settles the bird on the first <animate>'s endEvent.
  assert.equal(animations.find(a => a.tag === 'animate').dur, `${DURATION}s`);
  for (const a of animations) {
    assert.equal(a.dur, `${DURATION}s`);
    assert.equal(a.fill, 'freeze');
    assert.ok(!('repeatCount' in a) && !('begin' in a));
    const times = a.keyTimes.split(';').map(Number), values = a.values.split(';');
    assert.equal(times.length, values.length);
    assert.equal(times[0], 0);
    // A linear animation whose key times stop short of 1 is ignored altogether.
    if (a.calcMode !== 'discrete') assert.equal(times.at(-1), 1); else assert.ok(times.at(-1) <= 1);
    assert.ok(times.every((t, i) => !i || t >= times[i - 1]), 'key times in order');
  }
});

test('the still drawing is the flying pose, as the take-off ends', () => {
  const still = svg.slice(svg.indexOf('<g class="takeoff-still">'));
  assert.match(still, /^<g class="takeoff-still">\n<g transform="[^"]+"><use href="#mt-art-C"(?:\/>|><\/use>)<\/g>\n<\/g>\n<\/svg>\n$/);
});

test('only the still flying pose shows unless motion is welcome', () => {
  const css = svg.match(/<style>([\s\S]*)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
  assert.match(css, /^\.magpie-takeoff \.takeoff-motion \{ display:none; \}/);
  const outside = css.replace(/@media \(prefers-reduced-motion:no-preference\) \{[\s\S]*?\n\}/, '');
  assert.doesNotMatch(outside, /data-takeoff|takeoff-still/);
});
