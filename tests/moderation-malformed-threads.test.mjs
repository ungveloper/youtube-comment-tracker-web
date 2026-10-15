import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withoutModerated,removeModerated} from '../lib/moderation-state.mjs';

const valid = {
  id:'thread-a', videoId:'valid-video', top:{id:'thread-a'},
  replies:[{id:'reply-1'},{id:'reply-2'}], totalReplyCount:6, checkedAt:10,
};
const broken = [null, undefined, {}, {id:'no-top', videoId:'valid-video'},
  {id:'null-top', videoId:'valid-video',top:null,replies:[]},
  {id:'missing-video',top:{id:'missing-video'},replies:[]}];

test('comment hiding tolerates invalid cached threads instead of reading undefined.top.id',()=>{
  const input=[...broken, valid];
  assert.deepEqual(removeModerated(input,'thread-a'),[]);
  assert.deepEqual(removeModerated(input,'reply-1','thread-a').map(t=>t.id),['thread-a']);
  assert.deepEqual(withoutModerated(input,new Set()).map(t=>t.id),['thread-a']);
});

test('root hiding keeps unrelated valid threads with corrupted neighbors',()=>{
  const second={...valid, id:'thread-b', top:{id:'thread-b'}};
  const kept=removeModerated([...broken,valid,second],'thread-a');
  assert.deepEqual(kept.map(t=>t.id),['thread-b']);
  assert.deepEqual(kept[0].replies,second.replies);
});

test('malformed reply items are removed but valid replies and count survive',()=>{
  const thread={...valid,replies:[undefined,null,{bad:true},{id:'reply-1'},{id:'reply-2'}]};
  const [sanitized]=withoutModerated([thread],new Set());
  assert.deepEqual(sanitized.replies.map(r=>r.id),['reply-1','reply-2']);
  assert.equal(sanitized.totalReplyCount,3);
  const [after]=removeModerated([thread],'reply-1','thread-a');
  assert.deepEqual(after.replies.map(r=>r.id),['reply-2']);
  assert.equal(after.totalReplyCount,2);
});

test('missing reply arrays are normalized, not dereferenced',()=>{
  const thread={...valid,replies:undefined};
  const [normalized]=withoutModerated([thread],new Set());
  assert.deepEqual(normalized.replies,[]);
  assert.equal(normalized.totalReplyCount,6);
  assert.deepEqual(withoutModerated(undefined,new Set()),[]);
  assert.deepEqual(removeModerated(null,'reply-1','thread-a'),[]);
});

test('provider sanitizes cross-tab reply updates before accessing reply.id',()=>{
  const src=readFileSync(new URL('../components/tracker-provider.tsx',import.meta.url),'utf8');
  assert.match(src,/const cleanReplies=\(Array\.isArray\(replies\)\?replies:\[\]\)\.filter\(r=>r&&typeof r\.id==='string'/);
  assert.match(src,/withoutModerated\(old,new Set\(hiddenModerated\.current\.keys\(\)\)\)\.map/);
});
