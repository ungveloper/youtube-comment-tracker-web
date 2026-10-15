import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {withoutModerated,removeModerated} from '../lib/moderation-state.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=rel=>readFileSync(path.join(root,rel),'utf8');
const card=source('components/thread-card.tsx');
const route=source('app/api/moderate-comment/route.ts');
const provider=source('components/tracker-provider.tsx');
const sample={id:'parent',top:{id:'parent'},videoId:'video123456',replies:[{id:'reply1',text:'a'},{id:'reply2',text:'b'}],totalReplyCount:8,checkedAt:0,canReply:true};

test('AI recommendation heading does not show model ID',()=>{
 assert.match(card,/<Sparkles size=\{15\}\/> AI 추천 답글<\/strong>/);
 assert.doesNotMatch(card,/generation\.usage\.model/);
 assert.match(card,/입력 \{generation\.usage\.inputTokens/);
});
test('top comment moderation removes the entire thread, preserving other threads',()=>{
 assert.deepEqual(removeModerated([sample,{...sample,id:'other',top:{id:'other'}}],'parent').map(t=>t.id),['other']);
});
test('reply moderation removes only the selected reply, keeps accurate count',()=>{
 const [updated]=removeModerated([sample],'reply1','parent');
 assert.equal(updated.id,'parent');
 assert.deepEqual(updated.replies.map(r=>r.id),['reply2']);
 assert.equal(updated.totalReplyCount,7);
 assert.equal(sample.replies.length,2);
});
test('moderated items cannot return in cache snapshots or in-flight sync responses',()=>{
 const [filtered]=withoutModerated([sample],new Set(['reply1']));
 assert.deepEqual(filtered.replies.map(r=>r.id),['reply2']);
 assert.equal(filtered.totalReplyCount,7);
 assert.deepEqual(withoutModerated([sample],new Set(['parent'])),[]);
});
test('moderation icon and confirm dialog exist for viewer root and reply, not owner replies',()=>{
 assert.match(card,/thread\.top\.authorChannelId!==owner&&<button/);
 assert.match(card,/reply\.authorChannelId!==owner&&<button/);
 assert.match(card,/moderation-icon-button/);
 assert.match(card,/window\.confirm\(message\)/);
 assert.match(card,/댓글과 모든 대댓글이 영상에서 숨겨집니다/);
 assert.match(card,/영구 삭제 대신 거부\(rejected\)/);
 assert.match(card,/<Trash2 size=\{15\}/);
});
test('moderation API requires session and same-origin mutation guard',()=>{
 assert.match(route,/guard\(req,true\)/);
 assert.match(route,/validCommentId\(commentId\)/);
 assert.match(route,/validVideoId\(videoId\)/);
 assert.match(route,/await ownChannel\(\)/);
});
test('moderation API checks real target author, parent, video and owned channel before mutation',()=>{
 assert.match(route,/youtube\('comments',\{part:'snippet',id:commentId/);
 assert.match(route,/snippet\.authorChannelId\?\.value===own\.id/);
 assert.match(route,/snippet\.parentId\|\|undefined/);
 assert.match(route,/actualVideoId!==videoId/);
 assert.match(route,/youtube\('videos',\{part:'snippet',id:videoId\}\)/);
 assert.match(route,/video\.snippet\?\.channelId===own\.id/);
 assert.match(route,/youtube\('comments\/setModerationStatus',\{id:commentId,moderationStatus:'rejected'\},\{method:'POST'\}\)/);
 assert.doesNotMatch(route,/youtube\('comments',[^\n]*method:'DELETE'/);
});
test('success-only UI updates local cache and notifies other browser tabs',()=>{
 assert.match(card,/if\(!result\.ok\|\|result\.action!=='rejected'\)/);
 assert.match(card,/tracker\.moderateComment\(comment\.id,parentId\)/);
 assert.match(card,/bc\.postMessage\(\{type:'moderated'/);
 assert.match(provider,/hiddenModerated\.current\.set\(commentId/);
 assert.match(provider,/readModerated\(channel\.id\)/);
 assert.match(provider,/withoutModerated\(items,hidden\)/);
 assert.match(provider,/ev\.data\?\.type==='moderated'/);
});
test('new route is write-only; existing channel reply deletion still uses comments.delete',()=>{
 assert.match(source('app/api/replies/route.ts'),/youtube\('comments',\{id:String\(replyId\)\},\{method:'DELETE'\}\)/);
 assert.doesNotMatch(route,/export async function GET/);
});
test('Next client directive is first statement and there are no raw svg icon tags',()=>{
 assert.equal(card.trimStart().split('\n')[0],"'use client';");
 assert.doesNotMatch(card,/<svg(?:\s|>)/);
 assert.match(card,/from 'lucide-react'/);
});
