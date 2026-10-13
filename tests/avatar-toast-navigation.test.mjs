import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(file)=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');

test('Settings no longer shows the extra token explanation or Google Cloud link',()=>{
 const text=read('components/settings.tsx');
 assert.doesNotMatch(text,/세션이 종료되면 누적 표시가 초기화됩니다/);
 assert.doesNotMatch(text,/console\.cloud\.google\.com\/apis\/credentials/);
 assert.match(text,/sessionUsage\.totalTokens/);
});

test('Comment avatars use YouTube-supplied HTTPS URLs without proxy requests',()=>{
 const text=read('components/thread-card.tsx');
 assert.doesNotMatch(text,/src=\{`\/api\/avatar/);
 assert.match(text,/src=\{avatarUrl\}/);
 assert.match(text,/yt3\.ggpht\.com/);
 assert.match(text,/onError=\{\(\)=>setBrokenSrc\(src\)\}/);
});

test('New comment toast has a click target and separate dismiss button',()=>{
 const text=read('components/dashboard.tsx');
 assert.match(text,/onClick=\{openNewComment\}/);
 assert.match(text,/aria-label="새 댓글로 이동"/);
 assert.match(text,/aria-label="알림 닫기"/);
 assert.match(text,/setToastTarget\(target\)/);
});

test('Clicking new comment clears search and filters, navigates to proper view',()=>{
 const text=read('components/dashboard.tsx');
 assert.match(text,/sessionStorage\.setItem\('ytct:focusThread',id\)/);
 assert.match(text,/setCommentSearch\(''\);setVideoSelect\(''\)/);
 assert.match(text,/router\.push\(destination\)/);
 assert.match(text,/!threadStatus\(current,t\.channel\?\.id\|\|''\)\.pending/);
});

test('Target comment is promoted into the visible list before scrolling and highlighting',()=>{
 const text=read('components/dashboard.tsx');
 assert.match(text,/const orderedThreads=useMemo/);
 assert.match(text,/orderedThreads\.slice\(0,visibleThreads\)/);
 assert.match(text,/scrollIntoView\(\{behavior:'smooth',block:'center'\}\)/);
 assert.match(text,/focused=\{focusTarget===th\.id\}/);
 assert.match(read('app/globals.css'),/\.thread-card\.focused-thread/);
});

test('Bulk AI uses the actual visible order after a notification jump',()=>{
 const text=read('components/dashboard.tsx');
 assert.match(text,/visibleBatch\(orderedThreads,visibleThreads\)/);
});

test('Notification delivery does not repeat when switching sidebar pages, but can reopen for a new follow-up',()=>{
 const text=read('components/dashboard.tsx');
 assert.match(text,/ytct:notified:/);
 assert.match(text,/previously\.filter\(id=>t\.newIds\.has\(id\)\)/);
 assert.match(text,/sessionStorage\.setItem\(receiptKey/);
});


test('Notification delivery effect tracks channel ID as well as new threads',()=>{
 const text=read('components/dashboard.tsx');
 assert.match(text,/\},\[t\.newIds,t\.threads,t\.channel\?\.id\]\);/);
});
