import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {requestedLaughterSuffix, isSimpleSuffixOnlyRequest, applyExplicitRevisionSuffix, auditMedicalReply, prepareMedicalContext, medicalReplyInput, MEDICAL_REPLY_SYSTEM} from '../lib/medical-reply.mjs';

const file = name => readFileSync(new URL(`../${name}`,import.meta.url),'utf8');

test('operator explicit ending request is recognized, unrelated casual comments are not',()=>{
  assert.equal(requestedLaughterSuffix('ㅋㅋ를 마지막에 붙여줘'),'ㅋㅋ');
  assert.equal(requestedLaughterSuffix('마지막에 ㅎㅎ을 추가해 줘'),'ㅎㅎ');
  assert.equal(requestedLaughterSuffix('ㅋㅋ는 쓰지 마세요'), '');
  assert.equal(requestedLaughterSuffix('좀 더 짧게 써주세요'), '');
  assert.equal(isSimpleSuffixOnlyRequest('ㅋㅋ를 마지막에 붙여줘'),true);
  assert.equal(isSimpleSuffixOnlyRequest('마지막에 ㅎㅎ를 추가해 줘'),true);
  assert.equal(isSimpleSuffixOnlyRequest('짧게 고치고 ㅋㅋ를 마지막에 붙여줘'),false);
});

test('explicitly requested literal suffix is applied exactly once',()=>{
  const request='ㅋㅋ를 마지막에 붙여줘';
  const base='시청해 주셔서 감사합니다.';
  const revised=applyExplicitRevisionSuffix(base,request);
  assert.equal(revised,`${base} ㅋㅋ`);
  assert.equal(applyExplicitRevisionSuffix(revised,request),revised);
  assert.deepEqual(auditMedicalReply(revised,request),[]);
});

test('automatic drafts still reject slang; explicit edits only exempt trailing literal suffix',()=>{
  assert.notDeepEqual(auditMedicalReply('시청해 주셔서 감사합니다. ㅋㅋ'),[]);
  assert.notDeepEqual(auditMedicalReply('ㅋㅋ 시청해 주셔서 감사합니다. ㅋㅋ','ㅋㅋ를 마지막에 붙여줘'),[]);
  assert.notDeepEqual(auditMedicalReply('의료 정보는 멍청한 사람들만 믿습니다. ㅋㅋ','ㅋㅋ를 마지막에 붙여줘'),[]);
  assert.notDeepEqual(auditMedicalReply('좋은 질문입니다. 😂','ㅋㅋ를 마지막에 붙여줘'),[]);
});

test('regeneration explicitly edits existing recommendation rather than ignoring feedback',()=>{
  const context=prepareMedicalContext({
    original:'저도 손금 이야기는 처음 들어봤어요.',
    videoTitle:'의학과 손금에 관한 이야기',
    previous:'관심을 가져주셔서 감사합니다. 의학적 판단은 객관적인 자료를 바탕으로 해야 합니다.',
    feedback:'ㅋㅋ를 마지막에 붙여줘',
  });
  assert.equal(context.previousDraft.startsWith('관심을 가져주셔서'),true);
  assert.equal(context.revisionRequest,'ㅋㅋ를 마지막에 붙여줘');
  const prompt=medicalReplyInput(context);
  assert.match(prompt,/EDIT THE EXISTING previousDraft/);
  assert.match(prompt,/revisionRequest specifically/);
  assert.match(prompt,/Make no unrelated rewrites/);
  assert.match(MEDICAL_REPLY_SYSTEM,/DIRECT, EXPLICIT OPERATOR revision request/);
  assert.match(prompt,/CONTEXT_JSON/);
});

test('ordinary new generation still follows medical channel identity and formal tone',()=>{
  const context=prepareMedicalContext({original:'영상 잘 봤습니다.',videoTitle:'혈관 정보'});
  const prompt=medicalReplyInput(context);
  assert.doesNotMatch(prompt,/EDIT THE EXISTING previousDraft/);
  assert.match(prompt,/hospital-owned YouTube channel/);
  assert.match(MEDICAL_REPLY_SYSTEM,/NEVER a viewer/);
});

test('route honours manual edit while retaining original auditing, retry and safe failure',()=>{
  const route=file('app/api/ai/route.ts');
  assert.match(route,/applyExplicitRevisionSuffix\(draft\.text,context\.revisionRequest\)/);
  assert.equal((route.match(/auditMedicalReply\(draft\.text,context\.revisionRequest\)/g)||[]).length,2);
  assert.match(route,/medicalReplyInput\(context,MEDICAL_REWRITE_NOTE\)/);
  assert.match(route,/isSimpleSuffixOnlyRequest\(context\.revisionRequest\)/);
  assert.match(route,/applyExplicitRevisionSuffix\(context\.previousDraft,context\.revisionRequest\)/);
  assert.match(route,/inputTokens:0,outputTokens:0,totalTokens:0/);
  assert.match(route,/status:502/);
  assert.match(route,/guard\(req,true\)/);
});

test('frontend sends previous recommendation and feedback and updates only untouched draft',()=>{
  const card=file('components/thread-card.tsx');
  assert.match(card,/previous:generation\?\.text\|\|'',feedback/);
  assert.match(card,/const draftWasPreviousSuggestion=/);
  assert.match(card,/originalDraft===previousSuggestion/);
  assert.match(card,/draftRef\.current===originalDraft/);
  assert.match(card,/updateDraft\(formatSuggestedReply\(result\.text\)\)/);
  assert.match(card,/setFeedback\(''\)/);
});
