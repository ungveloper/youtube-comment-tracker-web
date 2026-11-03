import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const expected = '16.4.4';

test('Next.js and matching eslint config are pinned to the security update', () => {
  assert.equal(root.dependencies.next, expected);
  assert.equal(root.devDependencies['eslint-config-next'], expected);
  assert.equal(root.dependencies.react, '19.3.0');
  assert.equal(root.dependencies['react-dom'], '19.3.0');
});

test('package-lock contains the updated exact dependencies', () => {
  assert.equal(lock.packages[''].dependencies.next, expected);
  assert.equal(lock.packages[''].devDependencies['eslint-config-next'], expected);
  assert.equal(lock.packages['node_modules/next'].version, expected);
  assert.equal(lock.packages['node_modules/eslint-config-next'].version, expected);
});

test('installed Next.js is updated, not just package.json', () => {
  const next = JSON.parse(readFileSync(new URL('../node_modules/next/package.json', import.meta.url), 'utf8'));
  const eslintConfig = JSON.parse(readFileSync(new URL('../node_modules/eslint-config-next/package.json', import.meta.url), 'utf8'));
  assert.equal(next.version, expected);
  assert.equal(eslintConfig.version, expected);
});
