import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const base=new URL('../',import.meta.url);
const text=p=>readFileSync(new URL(p,base),'utf8');
test('Separate navigation routes replace duplicate tab and stat dashboard',()=>{
 const d=text('components/dashboard.tsx'); const sh=text('components/shell.tsx');
 assert.doesNotMatch(d,/className="stat-grid"|className="tabbar"/);
 for(const route of ['/videos','/unanswered','/answered']){
  assert.ok(existsSync(new URL(`app${route}/page.tsx`,base)));
  assert.ok(sh.includes(`href="${route}"`));
 }
 assert.match(sh,/formatCount\(counts\.pendingThreads\)/);
 assert.match(sh,/formatCount\(counts\.videos\)/);
 assert.match(sh,/lastView/);
});
test('Channel profile and Settings button are grouped at top; logout is a real button',()=>{
 const sh=text('components/shell.tsx'),css=text('app/globals.css');
 assert.ok(sh.indexOf('className="sidebar-channel"')<sh.indexOf('className="sidebar-nav"'));
 assert.match(sh,/channel-settings-pill/);
 assert.match(sh,/logout-button/);
 assert.match(css,/\.logout-button\{display:flex/);
});
test('Settings hides implementation notes and provides whole-row accessible toggle',()=>{
 const s=text('components/settings.tsx');
 assert.doesNotMatch(s,/OAuth 연결은 로컬 터미널/);
 assert.doesNotMatch(s,/모든 YouTube 답글은 사용자가 직접 등록해야/);
 assert.doesNotMatch(s,/할당량은 앱이 알고 있는 요청의 추정치/);
 assert.match(s,/role="switch" aria-checked=\{confirm\}/);
 assert.doesNotMatch(s,/type="checkbox"/);
});
test('AI answer and correction instructions both belong to composer; avatars have a fallback',()=>{
 const s=text('components/thread-card.tsx');
 assert.ok(s.indexOf('<div className="reply-composer">')<s.indexOf('{generation&&<div className="ai-suggestion">'));
 assert.ok(s.indexOf('className="ai-suggestion"')<s.indexOf('className="ai-feedback"'));
 assert.match(s,/CommentAvatar src=\{thread\.top\.authorAvatar\}/);
 assert.match(s,/onError=\{\(\)=>setBrokenSrc\(src\)\}/);
});
test('Avatar endpoint restricts image URL hosts',()=>{
 const s=text('app/api/avatar/route.ts');
 assert.match(s,/HOSTS=new Set/);assert.match(s,/url\.protocol!==\x27https:\x27/);
 assert.match(s,/body\.byteLength>2_000_000/);
});
test('After YouTube mutation succeeds, a failed replies re-fetch does not turn it into failure',()=>{
 const s=text('app/api/replies/route.ts');
 assert.match(s,/let refreshRequired=false/);
 assert.match(s,/alreadyRemoved:true/);
 assert.match(s,/try\{replies=await repliesAll\(actualParent\);\}catch\{refreshRequired=true;\}/);
 assert.match(s,/reply:result\?\.id\?\{id:result\.id\}:result,replies,refreshRequired/);
});
test('Video cards and comment fonts are more legible',()=>{
 const css=text('app/globals.css');
 assert.match(css,/\.video-card\{border:1px solid #dce0e7/);
 assert.match(css,/\.comment-body\{font-size:17px/);
});
