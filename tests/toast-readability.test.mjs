import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=(path)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('toast separates sentences, preserving whole click target and dismiss button',()=>{
 const dashboard=source('components/dashboard.tsx');
 const css=source('app/globals.css');
 assert.match(dashboard,/function formatToastLines\(message:string\)/);
 assert.match(dashboard,/message\.replace\(\/\(\[\.!\?\]\)\\s\+\(\?=\\S\)\/g/);
 assert.equal((dashboard.match(/formatToastLines\(toast\)/g)||[]).length,2);
 assert.match(dashboard,/className="toast-message"/);
 assert.match(css,/\.toast-message\{[^}]*white-space:pre-line/);
 assert.match(dashboard,/onClick=\{openNewComment\}/);
 assert.match(dashboard,/aria-label="알림 닫기"/);
});

test('history navigation label is renamed without changing existing URLs or filtered data',()=>{
 const shell=source('components/shell.tsx');
 const dashboard=source('components/dashboard.tsx');
 assert.match(shell,/href="\/answered"/);
 assert.match(shell,/전체 댓글 보기/);
 assert.doesNotMatch(shell,/내 답글 보기/);
 assert.match(dashboard,/tab==='answered'\?'전체 댓글 보기'/);
 assert.match(dashboard,/const answered=useMemo/);
});
