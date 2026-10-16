import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifiedNewViewerEvents, LIVE_ACTIVITY_WINDOW_MS} from '../lib/comment-freshness.mjs';
const source=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const NOW=Date.parse('2026-10-16T08:00:00Z');
const date=offset=>new Date(NOW+offset*1000).toISOString();
const comment=(id,offset,owner='viewer')=>({id,authorChannelId:owner,publishedAt:date(offset)});
const thread=(c,replies=[],checkedAt=NOW-60000)=>({id:c.id,top:c,replies,checkedAt});
const owner='own-channel';

test('previously unseen Oct 13 comment NEVER notifies on Oct 16 polling',()=>{
 const old=thread({id:'Oct13',authorChannelId:'viewer',publishedAt:'2026-10-13T06:00:00Z'});
 assert.deepEqual(verifiedNewViewerEvents(undefined,old,owner,NOW-60000,NOW),[]);
});
test('recent comment posted BEFORE the previous successful poll is not NEW',()=>{
 const fiveMinutesAgo=thread(comment('seen-late',-240));
 assert.deepEqual(verifiedNewViewerEvents(undefined,fiveMinutesAgo,owner,NOW-60000,NOW),[]);
});
test('real comment posted after last check qualifies exactly once',()=>{
 const incoming=thread(comment('new-root',-25));
 assert.deepEqual(verifiedNewViewerEvents(undefined,incoming,owner,NOW-60000,NOW),[
  {id:'new-root',threadId:'new-root',publishedAt:date(-25)}
 ]);
 assert.deepEqual(verifiedNewViewerEvents(incoming,incoming,owner,NOW-60000,NOW),[]);
});
test('first successful check is baseline, never alerts on historical cache misses',()=>{
 assert.deepEqual(verifiedNewViewerEvents(undefined,thread(comment('new',-10)),owner,0,NOW),[]);
});
test('old root with a genuinely new reply notifies for reply ID and time',()=>{
 const root=comment('old-root',-86400*3);
 const before=thread(root,[comment('old-reply',-7200)],NOW-60000);
 const after=thread(root,[...before.replies,comment('new-reply',-14)],NOW);
 assert.deepEqual(verifiedNewViewerEvents(before,after,owner,before.checkedAt,NOW),[
  {id:'new-reply',threadId:'old-root',publishedAt:date(-14)}
 ]);
});
test('old reply newly discovered is never announced; author and future timestamps filtered',()=>{
 const root=comment('root',-86400*3);
 assert.deepEqual(verifiedNewViewerEvents(thread(root,[],NOW-60000),thread(root,[comment('old',-3600)],NOW),owner,NOW-60000,NOW),[]);
 assert.deepEqual(verifiedNewViewerEvents(undefined,thread(comment('own',-10,owner)),owner,NOW-60000,NOW),[]);
 assert.deepEqual(verifiedNewViewerEvents(undefined,thread(comment('future',500)),owner,NOW-60000,NOW),[]);
});
test('long offline period cannot generate stale notices',()=>{
 assert.equal(LIVE_ACTIVITY_WINDOW_MS,5*60*1000);
 assert.deepEqual(verifiedNewViewerEvents(undefined,thread(comment('last-night',-3600)),owner,NOW-86400*1000,NOW),[]);
});
test('60-second active polling and minimal 2-thread recheck, no notification on manual operations',()=>{
 const provider=source('components/tracker-provider.tsx');
 assert.match(provider,/const AUTO_SYNC_INTERVAL_MS=60\*1000/);
 assert.match(provider,/const RECENT_THREAD_RECHECK_PER_MINUTE=2/);
 assert.match(provider,/const count=Math\.min\(RECENT_THREAD_RECHECK_PER_MINUTE,all\.length\)/);
 assert.match(provider,/mergeThreads\(page\.items,previousFeedCheck>0,previousFeedCheck\)/);
 assert.match(provider,/mergeThreads\(refreshed,previousFeedCheck>0,previousFeedCheck\)/);
 assert.match(provider,/mergeThreads\(page\.items,false\)/);
 assert.match(provider,/lastFeedChecked\.current=cached\.lastFeedChecked\|\|0/);
 assert.match(provider,/lastFeedChecked:lastFeedChecked\.current/);
});
test('only verified event IDs can create a toast; legacy stale notices never restored',()=>{
 const notice=source('components/new-comment-notice.tsx');
 assert.match(notice,/ytct:pendingNotice:v3:/);
 assert.match(notice,/ytct:notified:v3:/);
 assert.match(notice,/t\.newEvents\.filter/);
 assert.doesNotMatch(notice,/\[\.\.\.t\.newIds\]/);
 assert.match(notice,/target:newest\.threadId/);
 assert.match(notice,/Date\.parse\(b\.publishedAt\)-Date\.parse\(a\.publishedAt\)/);
});
