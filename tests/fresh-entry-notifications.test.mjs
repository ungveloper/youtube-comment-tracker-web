import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasFreshViewerActivity,recentlyPublished} from '../lib/comment-freshness.mjs';
const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const now=Date.parse('2026-10-15T05:00:00Z');
const top=(when='2026-10-13T08:00:00Z')=>({id:'old-parent',authorChannelId:'viewer',publishedAt:when});
const thread=(publishedAt,replies=[])=>({id:'old-parent',top:top(publishedAt),replies});

test('cached comment first discovered on Oct 15 but written Oct 13 does not trigger NEW',()=>{
  assert.equal(hasFreshViewerActivity(undefined,thread('2026-10-13T08:00:00Z'),'owner',now),false);
});
test('new original comment within last day notifies, own-channel comments do not',()=>{
  assert.equal(hasFreshViewerActivity(undefined,thread('2026-10-15T04:40:00Z'),'owner',now),true);
  assert.equal(hasFreshViewerActivity(undefined,{...thread('2026-10-15T04:40:00Z'),top:{...top('2026-10-15T04:40:00Z'),authorChannelId:'owner'}},'owner',now),false);
});
test('new reply can notify on a two-day-old root if the reply itself is new',()=>{
  const reply={id:'new-reply',authorChannelId:'viewer',publishedAt:'2026-10-15T04:50:00Z'};
  assert.equal(hasFreshViewerActivity(thread('2026-10-13T08:00:00Z'),thread('2026-10-13T08:00:00Z',[reply]),'owner',now),true);
});
test('old newly discovered replies, self-authored replies and replayed replies do not notify',()=>{
  const old={id:'r1',authorChannelId:'viewer',publishedAt:'2026-10-13T08:00:00Z'};
  const own={id:'r2',authorChannelId:'owner',publishedAt:'2026-10-15T04:50:00Z'};
  const fresh={id:'r3',authorChannelId:'viewer',publishedAt:'2026-10-15T04:50:00Z'};
  const root=thread('2026-10-13T08:00:00Z');
  assert.equal(hasFreshViewerActivity(root,thread(root.top.publishedAt,[old,own]),'owner',now),false);
  assert.equal(hasFreshViewerActivity(thread(root.top.publishedAt,[fresh]),thread(root.top.publishedAt,[fresh]),'owner',now),false);
});
test('missing / impossible dates never produce a NEW notification',()=>{
  assert.equal(recentlyPublished('',now),false);
  assert.equal(recentlyPublished('not-a-date',now),false);
  assert.equal(recentlyPublished('2026-10-16T05:00:00Z',now),false);
});
test('new tab gets an immediate foreground check even with a recent IndexedDB snapshot',()=>{
  const code=read('components/tracker-provider.tsx');
  assert.match(code,/const enteringTab=!firstForegroundCheck\.current/);
  assert.match(code,/if\(!enteringTab&&lastVerified\.current&&Date\.now\(\)-lastVerified\.current<AUTO_SYNC_INTERVAL_MS\)return/);
  assert.match(code,/const page=await api<ApiPage<Thread>>\('\/api\/threads'\)/);
  assert.match(code,/const count=Math\.min\(RECENT_THREAD_RECHECK_PER_MINUTE,all\.length\)/);
  assert.match(code,/checkingRecent\.current=true/);
});
test('new comment alerts are restricted by actual YouTube published time, not cache presence',()=>{
  const code=read('components/tracker-provider.tsx');
  assert.match(code,/verifiedNewViewerEvents\(previous,item,channelRef\.current\?\.id\|\|'',since\)/);
  assert.match(code,/lastFullVerified\.current=cached\.lastFullSynced\?\?cached\.lastSynced/);
});
test('application has no unload handler to trigger inspector warning itself',()=>{
  for(const path of ['components/tracker-provider.tsx','components/dashboard.tsx','components/shell.tsx','app/layout.tsx','next.config.ts']){
    const code=read(path);
    assert.doesNotMatch(code,/addEventListener\(['"]unload['"]|onunload\s*=/);
  }
});
