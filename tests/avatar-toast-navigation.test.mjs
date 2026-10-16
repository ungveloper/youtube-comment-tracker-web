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

test('New comment toast is global with independent navigation and dismissal',()=>{
 const notice=read('components/new-comment-notice.tsx');
 const shell=read('components/shell.tsx');
 assert.match(shell,/<NewCommentNotice\/>/);
 assert.match(notice,/onClick=\{openNewComment\}/);
 assert.match(notice,/aria-label="새 댓글로 이동"/);
 assert.match(notice,/aria-label="알림 닫기" onClick=\{dismiss\}/);
 assert.doesNotMatch(notice,/setTimeout/);
});

test('Clicking notification navigates, clearing filters and focusing without route changes',()=>{
 const notice=read('components/new-comment-notice.tsx');
 const dashboard=read('components/dashboard.tsx');
 assert.match(notice,/sessionStorage\.setItem\('ytct:focusThread',id\)/);
 assert.match(notice,/router\.push\(destination\)/);
 assert.match(notice,/!threadStatus\(current,t\.channel\?\.id\|\|''\)\.pending/);
 assert.match(notice,/window\.dispatchEvent\(new Event\('ytct:focus-thread'\)\)/);
 assert.match(dashboard,/setCommentSearch\(''\);setVideoSelect\(''\)/);
 assert.match(dashboard,/window\.addEventListener\('ytct:focus-thread',onFocusThread\)/);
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

test('Delivery receipts are channel-scoped; pending notice survives route remount',()=>{
 const text=read('components/new-comment-notice.tsx');
 assert.match(text,/ytct:notified:v3:/);
 assert.match(text,/ytct:pendingNotice:v3:/);
 assert.match(text,/readNotice\(channelId\)/);
 assert.match(text,/t\.newEvents\.filter\(event=>!deliveredSet\.has\(event\.id\)&&byId\.has\(event\.threadId\)\)/);
 assert.match(text,/sessionStorage\.setItem\(deliveredKey\(channelId\)/);
 assert.match(text,/sessionStorage\.setItem\(noticeKey\(channelId\)/);
 assert.match(text,/sessionStorage\.removeItem\(noticeKey\(t\.channel\.id\)\)/);
});

test('Notice watches new ids, threads and channel changes',()=>{
 const text=read('components/new-comment-notice.tsx');
 assert.match(text,/\},\[t\.channel\?\.id,t\.newEvents,t\.threads,noticeChannel\]\);/);
});
