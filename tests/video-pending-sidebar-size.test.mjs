import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(rel)=>readFileSync(new URL(`../${rel}`,import.meta.url),'utf8');

test('Video cards feature a distinct, enlarged positive unanswered count',()=>{
  const dashboard=read('components/dashboard.tsx');
  const css=read('app/globals.css');
  assert.match(dashboard,/<Badge kind="warning" className="video-pending-badge">미답글 <span className="video-pending-number">/);
  assert.match(dashboard,/<Badge className="video-pending-empty">미답글/);
  assert.match(css,/\.video-footer \.video-pending-number\{[^}]*font-size:20px;[^}]*font-weight:850/);
  assert.match(css,/\.video-footer \.video-pending-badge\{[^}]*background:#fff0e5/);
});

test('Sidebar is 260px on desktop and tablet, preserving the full-width mobile dock',()=>{
  const css=read('app/globals.css');
  assert.match(css,/\.sidebar\{width:260px;background:/);
  assert.match(css,/@media\(max-width:1050px\)\{\.sidebar\{width:260px\}/);
  assert.match(css,/@media\(max-width:720px\)\{[^\n]*\.sidebar\{position:fixed;bottom:0;top:auto;width:100%/);
});
