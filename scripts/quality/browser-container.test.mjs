import test from 'node:test';
import assert from 'node:assert/strict';
import { containerRunArgs } from './browser-container.mjs';

const args = containerRunArgs({ version:'1.65.1', name:'magpie-browser-test', coreDir:'/repo/node_modules/playwright-core' });
const value = flag => args[args.indexOf(flag) + 1];

test('the browser image matches the installed playwright-core exactly', () => {
  assert.ok(args.includes('mcr.microsoft.com/playwright:v1.65.1-noble'));
});

test('the browser port is published on loopback only', () => {
  assert.equal(value('--publish'), '127.0.0.1::3000');
});

test('the only mount is playwright-core, read-only', () => {
  assert.deepEqual(args.filter(arg => arg === '--volume' || arg === '-v' || arg === '--mount'), ['--volume']);
  assert.equal(value('--volume'), '/repo/node_modules/playwright-core:/pw/playwright-core:ro');
});

test('the container runs unprivileged and is removed when stopped', () => {
  assert.equal(value('--user'), 'pwuser');
  assert.ok(args.includes('--rm'));
  for (const flag of ['--privileged', '--network', '--cap-add', '--security-opt']) assert.ok(!args.includes(flag), flag);
});
