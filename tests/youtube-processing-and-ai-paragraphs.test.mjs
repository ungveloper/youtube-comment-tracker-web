import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatSuggestedReply} from '../lib/reply-format.mjs';
const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('YouTube recheck does not use the unsupported commentThreads id filter',()=>{
 const youtube=read('lib/youtube.ts');
 const fn=youtube.slice(youtube.indexOf('export async function recheckThreads('));
 assert.doesNotMatch(fn,/youtube\('commentThreads'/);
 assert.doesNotMatch(fn,/youtube\('comments',\{part:'snippet',id:/);
 assert.match(fn,/repliesAll\(id\)/);
 assert.match(fn,/error instanceof ApiError&&error.status===404/);
 assert.match(youtube,/youtube\('comments',\{part:'snippet',parentId,maxResults:100/);
 assert.match(fn,/\.slice\(0,10\)/);
});

test('rechecked replies merge into cached threads retaining original and canReply',()=>{
 const provider=read('components/tracker-provider.tsx');
 assert.match(provider,/const existing=new Map\(currentThreads\.current\.map\(item=>\[item\.id,item\]\)\)/);
 assert.match(provider,/old\?\{\.\.\.old,replies:item\.replies,totalReplyCount:item\.replies\.length,checkedAt:Date\.now\(\)\}/);
 assert.match(provider,/mergeThreads\(refreshed,previousFeedCheck>0,previousFeedCheck\)/);
});

test('Google 400 processingFailure has a limited GET-only retry and sanitized diagnostics',()=>{
 const youtube=read('lib/youtube.ts');
 assert.match(youtube,/maxAttempts=method==='GET'\?2:1/);
 assert.match(youtube,/reason==='processingFailure'&&response\.status===400/);
 assert.match(youtube,/parameterNames:\[\.\.\.url\.searchParams\.keys\(\)\]/);
 assert.doesNotMatch(youtube,/console\.(?:log|warn|error)\([^\n]*(?:token|Authorization|textOriginal)/);
 assert.match(youtube,/reason==='processingFailure'\?`YouTube \${context} 조회 중 요청을 처리하지 못했습니다/);
});

test('long Korean AI recommendation becomes readable two-sentence paragraphs',()=>{
 const text='안녕하세요. 청맥병원입니다. 하지정맥과 말초동맥 문제는 원인과 증상이 다릅니다. 다리 혈관이 튀어나오고 통증이 한쪽에만 생기신다면 정확한 진단이 필요합니다. 혈관 전문가와 상담하시기 바랍니다. 감사합니다.';
 const formatted=formatSuggestedReply(text);
 assert.equal(formatted.split('\n\n').length,3);
 assert.match(formatted,/안녕하세요\. 청맥병원입니다\.\n\n/);
 assert.equal(formatted.replaceAll('\n\n',' '),text);
});

test('short replies, existing paragraph breaks and decimal numbers are preserved',()=>{
 assert.equal(formatSuggestedReply('시청해 주셔서 감사합니다.'),'시청해 주셔서 감사합니다.');
 assert.equal(formatSuggestedReply('안녕하세요.\n\n감사합니다.'),'안녕하세요.\n\n감사합니다.');
 assert.equal(formatSuggestedReply('검사 수치가 3.5입니다. 다만 개인차가 있습니다. 전문의와 상담하세요.'), '검사 수치가 3.5입니다. 다만 개인차가 있습니다.\n\n전문의와 상담하세요.');
});

test('AI prompt requests paragraphs, and new/previous recommendations use same formatter',()=>{
 const ai=read('app/api/ai/route.ts');
 const card=read('components/thread-card.tsx');
 const medical=read('lib/medical-reply.mjs');
 assert.match(ai,/formatSuggestedReply\(text\)/);
 assert.match(ai,/instructions:MEDICAL_REPLY_SYSTEM/);
 assert.match(medical,/If there are 3 or more sentences, group related sentences into short paragraphs with blank lines/);
 assert.match(card,/\{formatSuggestedReply\(generation\.text\)\}/);
 assert.match(card,/updateDraft\(formatSuggestedReply\(generation\.text\)\)/);
});


test('ThreadCard starts with the Next.js use client directive before all imports',()=>{
 const card=read('components/thread-card.tsx');
 assert.match(card,/^'use client';\r?\nimport /);
 assert.equal((card.match(/'use client';/g)||[]).length,1);
 assert.match(card,/import \{formatSuggestedReply\} from '@\/lib\/reply-format\.mjs';/);
});
