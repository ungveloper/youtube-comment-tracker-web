import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL(`../${name}`,import.meta.url),'utf8');

test('NEW notification is mounted on all routes, including settings',()=>{
 const shell=file('components/shell.tsx');
 assert.match(shell,/import \{NewCommentNotice\}/);
 assert.match(shell,/<NewCommentNotice\/>/);
 const dashboard=file('components/dashboard.tsx');
 assert.doesNotMatch(dashboard,/toastTarget|toastTimer/);
});
test('NEW notice remains until explicit X or navigate; no timeout or route dismissal',()=>{
 const notice=file('components/new-comment-notice.tsx');
 assert.match(notice,/sessionStorage\.setItem\(noticeKey\(channelId\),JSON\.stringify\(next\)\)/);
 assert.match(notice,/const restored=readNotice\(channelId\)/);
 assert.match(notice,/const dismiss=\(\)=>/);
 assert.match(notice,/onClick=\{dismiss\}/);
 assert.match(notice,/const openNewComment=\(\)=>/);
 assert.match(notice,/dismiss\(\);/);
 assert.doesNotMatch(notice,/setTimeout|clearTimeout|\[route\]/);
});
test('New arrivals while a notice is pending update its count rather than erasing it',()=>{
 const notice=file('components/new-comment-notice.tsx');
 assert.match(notice,/\(restored\?\.count\|\|0\)\+arrived\.length/);
 assert.match(notice,/new Map\(t\.threads\.map/);
 assert.match(notice,/t\.newEvents\.filter\(event=>!deliveredSet\.has\(event\.id\)&&byId\.has\(event\.threadId\)\)/);
});
test('Same-route notification action focuses thread, while navigation waits for next route',()=>{
 const notice=file('components/new-comment-notice.tsx');
 const dashboard=file('components/dashboard.tsx');
 assert.match(notice,/if\(route===destination\)window\.dispatchEvent\(new Event\('ytct:focus-thread'\)\)/);
 assert.match(dashboard,/const id=sessionStorage\.getItem\('ytct:focusThread'\)/);
 assert.match(dashboard,/scrollIntoView\(\{behavior:'smooth',block:'center'\}\)/);
});
test('Visible browser tab polls every 60 seconds and checks on focus or reconnect',()=>{
 const provider=file('components/tracker-provider.tsx');
 assert.match(provider,/const AUTO_SYNC_INTERVAL_MS=60\*1000/);
 assert.match(provider,/if\(!started\.current\|\|hydratedChannelId!==channelRef\.current\?\.id\|\|document\.hidden/);
 assert.match(provider,/const timer=setInterval\(onActive,AUTO_SYNC_INTERVAL_MS\)/);
 assert.match(provider,/window\.addEventListener\('focus',onActive\)/);
 assert.match(provider,/window\.addEventListener\('online',onActive\)/);
 assert.match(provider,/document\.addEventListener\('visibilitychange',onVisibility\)/);
 assert.match(provider,/window\.removeEventListener\('online',onActive\)/);
 assert.match(provider,/checkingRecent\.current=true/);
});
test('Notification overlays mobile bottom navigation and does not conflict with action feedback',()=>{
 const css=file('app/globals.css');
 assert.match(css,/\.new-comment-toast\{bottom:calc\(76px/);
 assert.match(css,/\.dashboard-feedback-toast\{bottom:calc\(185px/);
});
