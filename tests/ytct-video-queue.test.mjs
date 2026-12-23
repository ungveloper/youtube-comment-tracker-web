import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {shouldCloseWaitingVideo,includePosted,protectPosted,videoChecks} from '../lib/video-queue.mjs';
import {stats,threadStatus} from '../lib/thread-logic.mjs';
import {withExclusions,itemKey} from '../lib/ytct-token.mjs';
const owner='operator';
const msg=(id,sec,authorChannelId='viewer')=>({id,authorChannelId,publishedAt:new Date(sec*1000).toISOString()});
const t={id:'thread',videoId:'video',top:msg('root',1),replies:[msg('earlier',2,owner),msg('thanks',3)],totalReplyCount:2};
const own=msg('answer',4,owner);
const posted={...t,replies:includePosted(t.replies,own)};
const guard={id:own.id,until:5000};
function close(items,tab='unanswered'){
 const counts=new Map();
 for(const item of items)if(threadStatus(item,owner).pending)counts.set(item.videoId,(counts.get(item.videoId)||0)+1);
 return shouldCloseWaitingVideo(tab,'video',counts);
}
test('last posted reply closes only the waiting video and preserves history',()=>{
 assert.equal(close([t]),false);
 assert.equal(close([posted]),true);
 assert.equal(close([posted],'all'),false);
 assert.equal(stats([{}],[posted],owner).pendingVideos,0);
 assert.deepEqual(includePosted(posted.replies,own),posted.replies);
});
test('last exclusion closes, undo brings it back, unrelated videos do not prevent closing',()=>{
 const key=itemKey(owner,t,'thanks');
 const hidden=withExclusions(t,owner,new Map([[key,'token']]),new Set(['token']));
 assert.equal(close([hidden,{...t,videoId:'other'}]),true);
 assert.equal(close([t]),false);
 assert.equal(close([hidden,{...t,id:'second'}]),false);
});
test('old page cannot undo a recent successful post; protection expires or ends on explicit deletion',()=>{
 assert.equal(close([protectPosted(t,posted,guard,1)]),true);
 assert.equal(close([protectPosted(t,posted,guard,5000)]),false);
 assert.equal(close([protectPosted(t,posted,undefined,1)]),false);
});
test('a newer viewer reply is never hidden by the confirmation guard',()=>{
 const incoming={...t,replies:[...t.replies,msg('new',5)]};
 const merged=protectPosted(incoming,posted,guard,10);
 assert.equal(threadStatus(merged,owner).newReplies,1);
 assert.equal(close([merged]),false);
});
test('rapid checks are grouped by video and can be cancelled',async()=>{
 const seen=[];
 const checks=videoChecks(async id=>seen.push(id),1);
 checks.request('a');checks.request('a');checks.request('b');
 await wait(25);
 assert.deepEqual(seen,['a','b']);
 checks.request('c');checks.clear();await wait(10);
 assert.equal(seen.length,2);
});
test('additional actions during a running check cause one trailing refresh',async()=>{
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 let n=0;
 const checks=videoChecks(async()=>{n++;await gate},1);
 checks.request('a');await wait(15);checks.request('a');checks.request('a');
 assert.equal(n,1);release();await wait(20);assert.equal(n,2);
});
