import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=(path)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('toast keeps its clickable target and readable separated sentences',()=>{
 const notice=source('components/new-comment-notice.tsx');
 const css=source('app/globals.css');
 assert.match(notice,/새로운 댓글 또는 대댓글/);
 assert.match(notice,/눌러서 해당 댓글 확인하기/);
 assert.match(notice,/className="toast-message"/);
 assert.match(css,/\.toast-message\{[^}]*white-space:pre-line/);
 assert.match(notice,/onClick=\{openNewComment\}/);
 assert.match(notice,/aria-label="알림 닫기"/);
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
