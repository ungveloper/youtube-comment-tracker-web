import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pendingIds,exclusionKeys,withExclusions,revision,itemKey,fingerprint} from '../lib/ytct-token.mjs';
import {threadStatus,stats} from '../lib/thread-logic.mjs';
const owner='channel';
const msg=(id,second,mine=false)=>({id,authorChannelId:mine?owner:'viewer',publishedAt:new Date(1000*second).toISOString()});
const root={id:'t',top:msg('t',1),replies:[],videoId:'v'};
const follow={...root,replies:[msg('mine',2,true),msg('thanks',3)]};
async function apply(thread,ids=[],legacy=false){
 const keys=exclusionKeys(owner,thread);
 const lookup=new Map(await Promise.all(keys.map(async k=>[k,await fingerprint(k)])));
 const tokens=new Set(await Promise.all(ids.map(id=>fingerprint(itemKey(owner,thread,id)))));
 if(legacy)tokens.add(await fingerprint(revision(owner,thread)));
 return withExclusions(thread,owner,lookup,tokens);
}
test('top-level viewer comments can be excluded and restored',async()=>{
 assert.equal((await apply(root,['t'])).excluded,true);
 assert.equal(threadStatus(await apply(root),owner).pending,true);
});
test('only the new viewer follow-up is actionable after my channel has answered',async()=>{
 assert.deepEqual(pendingIds(follow,owner),['thanks']);
 const hidden=await apply(follow,['thanks']);
 assert.equal(stats([], [hidden],owner).pendingThreads,0);
 assert.equal(hidden.replies.length,2);
});
test('another pending question remains visible regardless of reply order',async()=>{
 const t={...follow,replies:[msg('question',4),...follow.replies]};
 const one=await apply(t,['thanks']);
 assert.deepEqual(one.excludedIds,['thanks']);
 assert.equal(threadStatus(one,owner).newReplies,1);
 assert.equal(stats([], [one],owner).pendingThreads,1);
 assert.equal((await apply(t,['thanks','question'])).excluded,true);
});
test('excluding a reply before any channel response leaves the original pending',async()=>{
 const t={...root,replies:[msg('other',2)]};
 assert.equal(threadStatus(await apply(t,['other']),owner).pending,true);
 assert.equal(threadStatus(await apply(t,['t']),owner).pending,true);
 assert.equal(threadStatus(await apply(t,['other','t']),owner).pending,false);
});
test('legacy whole-thread exclusions can still be recognized and restored',async()=>{
 const old=await apply(follow,[],true);
 assert.ok(old.legacyExclusion&&old.excluded);
 assert.equal(threadStatus(await apply(follow),owner).pending,true);
});
test('both actions precede moderation and no old header toggle remains',()=>{
 const card=readFileSync(new URL('../components/thread-card.tsx',import.meta.url),'utf8');
 for(const target of ['thread.top,false','reply,true']){
   assert.ok(card.includes('{renderExclusion('+target+')}<button type="button" className="moderation-icon-button"'));
 }
 assert.equal(card.match(/work\.toggle\(/g)?.length,1);
 assert.doesNotMatch(card,/work\.toggle\(thread,!thread.excluded/);
 assert.match(card,/title=\{title\} aria-label=/);
});
