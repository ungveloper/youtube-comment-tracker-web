import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const source=path=>readFileSync(new URL(path,root),'utf8');

test('sidebar site-logo link removed but connected channel and settings remain',()=>{
 const shell=source('components/shell.tsx');
 assert.doesNotMatch(shell,/className="sidebar-brand"/);
 assert.match(shell,/className="sidebar-channel"/);
 assert.match(shell,/channel-settings-pill/);
 assert.ok(shell.indexOf('className="sidebar-channel"')<shell.indexOf('className="sidebar-nav"'));
});
test('pending lists precede history, links preserve URLs and counters',()=>{
 const shell=source('components/shell.tsx');
 const order=['답글 대기</span>','href="/"','href="/unanswered"','히스토리</span>','href="/videos"','href="/answered"'];
 let position=-1;
 for(const token of order){const next=shell.indexOf(token,position+1);assert.ok(next>position,`Expected ${token} in nav order`);position=next;}
 for(const label of ['댓글별 보기','영상별 보기','전체 영상 보기','전체 댓글 보기'])assert.match(shell,new RegExp(label));
 for(const count of ['counts.pendingThreads','counts.pendingVideos','counts.videos','hasChannelReply'])assert.ok(shell.includes(count));
 assert.match(shell,/ytct:lastView/);
});
test('AI followup prompt is inside recommendation card, not a separate sibling',()=>{
 const file=source('components/thread-card.tsx');
 const start=file.indexOf('className="ai-suggestion"');
 const feedback=file.indexOf('className="ai-feedback"',start);
 const textarea=file.indexOf('<Textarea id={`draft-',feedback);
 assert.ok(start>=0 && feedback>start && textarea>feedback);
 assert.match(file,/<div className="ai-feedback">[\s\S]*?placeholder="예: [^"]+"\/><\/div><\/div>}<Textarea/);
 assert.match(file,/placeholder="예: 앞 문장을 유지하고 마지막에 ㅋㅋ를 붙여줘"/);
 assert.doesNotMatch(file,/\}<\/div>\}\{generation&&<div className="ai-feedback"/);
});
test('recommendation feedback visually belongs to AI card',()=>{
 const css=source('app/globals.css');
 assert.match(css,/\.ai-feedback\{[^}]*border-top:1px solid #eaddea/);
 assert.doesNotMatch(css,/\.reply-composer \.ai-suggestion \+ \.ai-feedback/);
});
