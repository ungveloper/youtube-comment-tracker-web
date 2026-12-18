import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareMedicalContext,medicalReplyInput,MEDICAL_REPLY_SYSTEM,requestedLaughterSuffix,isSimpleSuffixOnlyRequest,applyExplicitRevisionSuffix,auditMedicalReply} from '../lib/medical-reply.mjs';
import {findExamples} from '../lib/thread-logic.mjs';
const read=name=>readFileSync(new URL(`../${name}`,import.meta.url),'utf8');

test('actual owner-authored examples including casual words and emoji are available to AI',()=>{
  const examples=[{question:'축하합니다',answer:'정말 감사합니다 ㅋㅋ 😊'},{question:'아픈데요?',answer:'많이 불편하셨겠어요. 진료받아 보세요.'}];
  const context=prepareMedicalContext({original:'네',examples});
  assert.equal(context.previousApprovedChannelStyleExamples.length,2);
  assert.equal(context.previousApprovedChannelStyleExamples[0].answer,'정말 감사합니다 ㅋㅋ 😊');
  assert.match(context.examplesStatus,/실제 채널/);
});

test('operator style examples are available even when no comments exist on the current video',()=>{
  const own='hospital';
  const t={id:'older',videoId:'other-video',top:{id:'older',authorChannelId:'viewer',author:'viewer',text:'감사합니다',publishedAt:'2026-01-01T00:00:00Z'},replies:[{id:'reply',authorChannelId:own,text:'봐주셔서 감사합니다. 또 만나요 ㅎㅎ',publishedAt:'2026-01-01T00:01:00Z'}]};
  const examples=findExamples([t],own,'new-video','감사합니다');
  const ctx=prepareMedicalContext({original:'영상 잘 봤습니다',examples});
  assert.equal(ctx.previousApprovedChannelStyleExamples[0].answer,'봐주셔서 감사합니다. 또 만나요 ㅎㅎ');
});

test('initial channel style outweighs generic rigid formality but still uses hospital identity',()=>{
  const c=prepareMedicalContext({original:'좋은 영상입니다',examples:[{question:'좋아요',answer:'고맙습니다 ㅋㅋ'}]});
  const prompt=medicalReplyInput(c);
  assert.match(prompt,/Prefer the REAL channel-written/);
  assert.match(MEDICAL_REPLY_SYSTEM,/PRIMARY voice and style reference/);
  assert.match(MEDICAL_REPLY_SYSTEM,/hospital\/medical/);
  assert.match(MEDICAL_REPLY_SYSTEM,/human review/);
});

test('user feedback governs edits including casual wording not just a final suffix',()=>{
  const c=prepareMedicalContext({original:'정보 감사합니다',previous:'시청해 주셔서 감사합니다.',feedback:'첫 문장을 짧게 바꾸고 ㅋㅋ를 넣어줘'});
  const prompt=medicalReplyInput(c);
  assert.match(prompt,/TOP PRIORITY/);
  assert.match(prompt,/revisionRequest specifically/);
  assert.match(prompt,/Make no unrelated rewrites/);
  assert.match(MEDICAL_REPLY_SYSTEM,/OVERRIDES DEFAULT STYLE/);
});

test('literal ㅋㅋㅋㅋ를 넣어봐 is a simple valid revision that preserves the base',()=>{
  assert.equal(isSimpleSuffixOnlyRequest('ㅋㅋㅋㅋ를 넣어봐'),true);
  assert.equal(requestedLaughterSuffix('ㅋㅋㅋㅋ를 넣어봐'),'ㅋㅋㅋㅋ');
  const base='시청해 주셔서 감사합니다.';
  assert.equal(applyExplicitRevisionSuffix(base,'ㅋㅋㅋㅋ를 넣어봐'),'시청해 주셔서 감사합니다. ㅋㅋㅋㅋ');
  assert.equal(isSimpleSuffixOnlyRequest('짧게 고치고 ㅋㅋㅋㅋ를 넣어봐'),false);
  assert.equal(requestedLaughterSuffix('ㅋㅋㅋㅋ는 넣지 마'), '');
});

test('tone auditing may warn but can never return style-gate 502',()=>{
  assert.notDeepEqual(auditMedicalReply('ㅎㅎ 고맙습니다'),[]);
  const route=read('app/api/ai/route.ts');
  assert.doesNotMatch(route,/status:502/);
  assert.doesNotMatch(route,/auditMedicalReply\(draft\.text/);
  assert.match(route,/const draft=await createMedicalDraft\(key,model,medicalReplyInput\(context\)\)/);
  assert.doesNotMatch(route,/let draft=await createMedicalDraft/);
});

test('AI feedback review stays enabled with at most one additional revision attempt',()=>{
  const route=read('app/api/ai/route.ts');
  assert.match(route,/draft\.revisionReport=review\.report/);
  assert.match(route,/review\.report\.status==='partial'/);
  assert.match(route,/review\.report\.status==='not_applied'/);
  assert.match(route,/rank\(followup\.report\.status\)>rank\(review\.report\.status\)/);
  assert.match(route,/catch\{\/\* A failed optional revision retry must not discard the usable first draft/);
  assert.match(route,/directRevisionReport\(context\.revisionRequest,context\.previousDraft,direct\)/);
});

test('medically unverifiable claims remain discouraged and publishing requires human review',()=>{
  assert.match(MEDICAL_REPLY_SYSTEM,/Never fabricate patient examinations/);
  assert.match(MEDICAL_REPLY_SYSTEM,/medical diagnoses/);
  assert.match(MEDICAL_REPLY_SYSTEM,/human review/);
  const route=read('app/api/ai/route.ts');
  assert.match(route,/guard\(req,true\)/);
  assert.match(route,/store:false/);
});
