import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const root=process.cwd();
const source=p=>readFileSync(join(root,p),'utf8');

test('public pages exist without application Shell login guard',()=>{
 for(const slug of ['about','privacy','terms']){
  const page=source(`app/${slug}/page.tsx`);
  assert.match(page, /PublicPage/);
  assert.doesNotMatch(page, /<Shell|useTracker\(/);
  assert.match(page, /export const metadata/);
 }
});

test('public pages do not start authenticated tracker provider',()=>{
 const s=source('components/public-aware-providers.tsx');
 assert.match(s,/pathname==='?\/about'?|pathname==='\/about'/);
 assert.match(s,/pathname==='\/privacy'/);
 assert.match(s,/pathname==='\/terms'/);
 assert.match(s,/return <Providers>/);
 assert.match(source('app/layout.tsx'),/<PublicAwareProviders>/);
});

test('login and app expose policies and require agreement before login',()=>{
 const s=source('components/shell.tsx');
 for(const p of ['/about','/privacy','/terms'])assert.ok(s.includes(`href="${p}"`),p);
 assert.match(s,/policyAccepted/);
 assert.match(s,/required/);
 assert.match(s,/disabled=\{busy\|\|!password\|\|!policyAccepted\}/);
 assert.match(s,/YouTube 약관/);
});

test('privacy discloses YouTube API, OpenAI, retention, removal and revocation',()=>{
 const s=source('app/privacy/page.tsx');
 for(const term of ['YouTube API Services','OpenAI API','IndexedDB','30일','store: false','myaccount.google.com/permissions','SupportContact'])assert.ok(s.includes(term),term);
});

test('terms disclose YouTube terms and service supports admin human review',()=>{
 const s=source('app/terms/page.tsx');
 assert.match(s,/https:\/\/www.youtube.com\/t\/terms/);
 assert.match(s,/관리자의 명시적 확인/);
});

test('contact is configurable; no invented contact or OAuth secret is embedded',()=>{
 const s=source('components/public-page.tsx');
 assert.match(s,/process.env.APP_SUPPORT_EMAIL/);
 assert.doesNotMatch(s,/@gmail\.com|sk-proj-|YOUTUBE_REFRESH_TOKEN/);
 assert.match(source('app/layout.tsx'),/verification:\{google:'P0E1G7l2QmI9JwYHJoroaLCu18-RMdDf-AYEitdo-KQ'\}/);
});

// A login-specific policy <nav> must not confuse the existing sidebar test.
test('mobile menu test isolates sidebar nav after a login policy nav',()=>{
 const s=source('components/shell.tsx');
 const start=s.indexOf('<nav className="sidebar-nav"');
 assert.ok(start>=0);
 const end=s.indexOf('</nav>',start);
 assert.ok(end>start);
 const navigation=s.slice(start,end);
 assert.deepEqual([...navigation.matchAll(/<Link href="([^"]+)"/g)].map(m=>m[1]),['/','/unanswered','/videos','/answered']);
 assert.ok(s.indexOf('aria-label="공개 안내 및 정책"')<start);
});
