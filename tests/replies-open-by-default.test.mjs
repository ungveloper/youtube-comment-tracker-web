import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const card = readFileSync(new URL('../components/thread-card.tsx', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../components/dashboard.tsx', import.meta.url), 'utf8');

test('conversation replies are expanded by default for every thread card', () => {
  assert.match(card, /const \[showReplies,setShowReplies\]=useState\(true\)/);
  assert.doesNotMatch(card, /expandRepliesByDefault/);
  assert.doesNotMatch(dashboard, /expandRepliesByDefault/);
});

test('manual collapse and reopening still work', () => {
  assert.match(card, /onClick=\{\(\)=>setShowReplies\(v=>!v\)\}/);
  assert.match(card, /\{showReplies\?'접기':'펼치기'\}/);
  assert.match(card, /\{showReplies&&<div className="replies-expanded">/);
});
