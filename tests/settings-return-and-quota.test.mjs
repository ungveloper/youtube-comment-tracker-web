import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('clicking the active gear returns to the last content screen, not browser history',()=>{
  const shell=read('components/shell.tsx');
  assert.match(shell,/sessionStorage\.setItem\('ytct:settingsReturn',route\)/);
  assert.match(shell,/const onSettingsClick=\(event:React\.MouseEvent<HTMLAnchorElement>\)=>/);
  assert.match(shell,/if\(route!=='\/settings'\)return;event\.preventDefault\(\)/);
  assert.match(shell,/router\.push\(\['\/','\/videos','\/unanswered','\/answered'\]\.includes\(previous\)\?previous:'\/'\)/);
  assert.match(shell,/aria-label=\{route==='\/settings'\?'이전 화면으로 돌아가기':'설정'\}/);
  assert.match(shell,/onClick=\{onSettingsClick\}><Settings size=\{18\}/);
});

test('mobile settings menu shares the return behavior',()=>{
 const shell=read('components/shell.tsx');
 assert.match(shell,/className=\{route==='\/settings'\?'mobile-topbar-settings active':/);
 assert.match(shell,/onClick=\{onSettingsClick\}><Settings size=\{18\}/);
});

test('recent complete IndexedDB snapshot skips automatic full scan on opening new tab',()=>{
  const provider=read('components/tracker-provider.tsx');
  assert.match(provider,/const FULL_SYNC_REUSE_MS=60\*60\*1000/);
  assert.match(provider,/lastFullVerified\.current=cached\.lastFullSynced\?\?cached\.lastSynced/);
  assert.match(provider,/shouldFullSync\.current=!cached\|\|Date\.now\(\)-lastFullVerified\.current>=FULL_SYNC_REUSE_MS/);
  assert.match(provider,/!shouldFullSync\.current\)return;\s*void refresh\(\)/);
  assert.match(provider,/videosDone:!!cached,threadsDone:!!cached/);
  assert.match(read('lib/client-store.ts'),/lastFullSynced\?:number/);
  assert.match(provider,/lastFullSynced:lastFullVerified\.current/);
});

test('cached tab retains five-minute recent-comment and recheck polling',()=>{
 const provider=read('components/tracker-provider.tsx');
 assert.match(provider,/const AUTO_SYNC_INTERVAL_MS=5\*60\*1000/);
 assert.match(provider,/onActive\(\);return\(\)=>\{/);
 assert.match(provider,/clearInterval\(timer\)/);
 assert.match(provider,/api<ApiPage<Thread>>\('\/api\/threads'\)/);
 assert.match(provider,/api<\{items:\{id:string;replies:Thread\['replies'\]\}\[\];quotaUnits:number\}>\(`\/api\/recheck\?ids=/);
 assert.match(provider,/lastFullVerified\.current=Date\.now\(\)/);
 assert.match(provider,/const refresh=useCallback\(async\(\)=>/);
});

test('server caches successfully verified OAuth channel briefly, but checks configured ID',()=>{
 const youtube=read('lib/youtube.ts');
 const block=youtube.slice(youtube.indexOf('let ownChannelCache:'),youtube.indexOf('export function extractChannelInput'));
 assert.match(block,/ownChannelCache\?\.expectedId===expectedId&&ownChannelCache\.expiresAt>Date\.now\(\)/);
 assert.match(block,/items\.find\(\(it:any\)=>it\.id===expectedId\)/);
 assert.match(block,/ownChannelCache=\{expectedId,channel,expiresAt:Date\.now\(\)\+5\*60\*1000\}/);
 assert.match(block,/return channel/);
});
