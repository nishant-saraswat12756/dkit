import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, cmdReadme, cmdEnv, cmdHealth, cmdDoctor, cmdDocs } from '../src/cli.js';

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'dkit-test-'));
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0', engines: { node: '>=18' } }));
  writeFileSync(join(dir, '.gitignore'), 'node_modules\n');
  mkdirSync(join(dir, '.git'));
  writeFileSync(join(dir, 'package-lock.json'), '{}');
  return dir;
}

test('run prints help for --help', async () => {
  const logs = [];
  const orig = console.log;
  console.log = (...a) => logs.push(a.join(' '));
  await run(['--help']);
  console.log = orig;
  assert.match(logs.join('\n'), /dkit — the developer's kitchen/);
});

test('run prints version for --version', async () => {
  const logs = [];
  const orig = console.log;
  console.log = (...a) => logs.push(a.join(' '));
  await run(['--version']);
  console.log = orig;
  assert.equal(logs[0], '1.0.0');
});

test('readme writes a README.md', () => {
  const dir = project();
  cmdReadme([], dir);
  assert.equal(existsSync(join(dir, 'README.md')), true);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /# demo/);
});

test('env reports missing keys', () => {
  const dir = project();
  writeFileSync(join(dir, '.env.example'), 'A=1\nB=2\n');
  writeFileSync(join(dir, '.env'), 'A=1\n');
  const result = cmdEnv(dir);
  assert.deepEqual(result.missing, ['B']);
  assert.equal(result.ok, false);
  process.exitCode = 0;
});

test('env reports all keys present', () => {
  const dir = project();
  writeFileSync(join(dir, '.env.example'), 'A=1\nB=2\n');
  writeFileSync(join(dir, '.env'), 'A=1\nB=2\n');
  const result = cmdEnv(dir);
  assert.deepEqual(result.missing, []);
  assert.equal(result.ok, true);
});

test('health returns ok for a clean project', () => {
  const dir = project();
  const result = cmdHealth(dir);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  process.exitCode = 0;
});

test('health flags absent package.json', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dkit-empty-'));
  const result = cmdHealth(dir);
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((i) => i.includes('package.json')));
  process.exitCode = 0;
});

test('doctor returns ok for a healthy project', () => {
  const dir = project();
  const result = cmdDoctor(dir);
  assert.equal(result.ok, true);
  assert.deepEqual(result.findings, []);
  process.exitCode = 0;
});

test('docs copies templates into docs/', () => {
  const dir = project();
  cmdDocs(dir);
  for (const name of ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CHANGELOG.md']) {
    assert.equal(existsSync(join(dir, 'docs', name)), true);
  }
});
