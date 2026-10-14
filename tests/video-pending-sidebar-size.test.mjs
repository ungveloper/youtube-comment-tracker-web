import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(rel)=>readFileSync(new URL(`../${rel}`,import.meta.url),'utf8');

test('Uniform 14px text for whole pending badge, no oversized number, on desktop and mobile',()=>{
  const dashboard=read('components/dashboard.tsx');
  const css=read('app/globals.css');
  assert.match(dashboard,/<Badge kind="warning" className="video-pending-badge">미답글 \{formatCount\(countMap\.get\(v\.id\)\|\|0\)\}건<\/Badge>/);
  assert.doesNotMatch(dashboard,/video-pending-number/);
  assert.match(css,/\.video-footer \.video-pending-badge\{[^}]*background:#fff0e5;[^}]*font-size:14px;[^}]*font-weight:750/);
  assert.match(css,/@media\(max-width:480px\)\{\s*\.video-footer \.video-pending-badge\{font-size:14px/);
  assert.doesNotMatch(css,/\.video-footer \.video-pending-number\{/);
  assert.match(dashboard,/<Badge className="video-pending-empty">미답글/);
});

test('Sidebar is 260px on desktop and tablet, preserving the full-width mobile dock',()=>{
  const css=read('app/globals.css');
  assert.match(css,/\.sidebar\{width:260px;background:/);
  assert.match(css,/@media\(max-width:1050px\)\{\.sidebar\{width:260px\}/);
  assert.match(css,/@media\(max-width:720px\)\{[^\n]*\.sidebar\{position:fixed;bottom:0;top:auto;width:100%/);
});
