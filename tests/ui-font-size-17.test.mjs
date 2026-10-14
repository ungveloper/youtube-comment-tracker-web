import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');

test('video titles use a 17px base font without changing mobile overrides', () => {
  assert.match(css, /\.video-info strong\{display:-webkit-box;[^}]*font-size:17px;/);
  assert.match(css, /@media\(max-width:720px\)\{[^\n]*\.video-info strong\{font-size:14px\}/);
});

test('thread video title and reply-composer label use 17px in final readability overrides', () => {
  assert.match(css, /\.thread-video-info strong\{font-size:17px\}/);
  assert.match(css, /\.reply-composer-heading label\{font-size:17px\}/);
  assert.doesNotMatch(css, /\.thread-video-info strong\{font-size:16px\}/);
  assert.doesNotMatch(css, /\.reply-composer-heading label\{font-size:16px\}/);
});
