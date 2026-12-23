import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aiVersion,manualVersion,recordGeneration,canReplaceEditor} from '../lib/draft-state.mjs';
import {feedbackLog} from '../lib/feedback-history.mjs';
import {prepareMedicalContext,medicalReplyInput} from '../lib/medical-reply.mjs';
import {reviewRevisionInput} from '../lib/revision-feedback.mjs';
import {features,sample} from '../lib/ytct-style.mjs';

test('one editor is followed by the optional instruction field, no duplicate reply',()=>{
 const source=readFileSync(new URL('../components/thread-card.tsx',import.meta.url),'utf8');
 const composer=source.slice(source.indexOf('<div className="reply-composer">'));
 assert.equal((composer.match(/<Textarea /g)||[]).length,1);
 assert.ok(composer.indexOf('className="ai-feedback')>composer.indexOf('<Textarea '));
 assert.doesNotMatch(composer,/이 추천 적용|ai-suggestion|generation\.text/);
 assert.match(composer,/onChange=\{e=>updateDraft\(e.target.value\)\}/);
});
test('AI baseline survives an empty intermediate edit, rewrite and reload',()=>{
 const ai=aiVersion({text:'안녕하세요! 고맙습니다 😊'});
 const empty=manualVersion('',ai.source);
 const saved=structuredClone(manualVersion('감사합니다.',empty.source));
 assert.equal(saved.source,ai.text);
 const row=sample(saved.text,features(saved.source),saved.source!==saved.text);
 assert.equal(row.kind,'edited');
 assert.ok(row.changes.includes('emoji'));
 assert.equal(sample(ai.text,features(ai.source),false).kind,'accepted');
 assert.equal(sample('직접 작성',null).kind,'manual');
});
test('regeneration preserves the manually edited version and switches the active baseline',()=>{
 const first={text:'AI 원본'};
 const edit=manualVersion('직접 수정한 내용',aiVersion(first).source);
 const next={text:'새 초안',feedbackLog:['짧게']};
 const history=recordGeneration([first],next,edit);
 const context=prepareMedicalContext({previous:edit.text,feedback:'짧게'});
 assert.equal(context.previousDraft,edit.text);
 assert.deepEqual(history[1].before,edit);
 assert.deepEqual(feedbackLog(history),['짧게']);
 assert.equal(manualVersion('최종 수정',aiVersion(next).source).source,'새 초안');
 assert.equal(aiVersion(history[0]).source,'AI 원본');
 assert.equal(canReplaceEditor(edit.text,'생성 중 변경'),false);
});
test('manual first draft and long edits remain available for revision and review',()=>{
 const text='첫 문장'+ '가'.repeat(3200)+'마지막 문장';
 const manual=manualVersion(text,'');
 assert.equal(recordGeneration([],{text:'새 추천'},manual)[0].before.source,'');
 const context=prepareMedicalContext({previous:text});
 assert.equal(context.previousDraft,text);
 assert.match(medicalReplyInput(context),/current editor text/);
 assert.equal(JSON.parse(reviewRevisionInput(text,'변경','수정')).previousDraft,text);
});
test('latest three results keep cumulative feedback, each restored version has its own baseline',()=>{
 let history=[];
 const requests=[];
 for(let i=1;i<=5;i++){
   requests.push('요청'+i);
   history=recordGeneration(history,{text:'추천'+i,feedbackLog:[...requests]},manualVersion('직접 수정'+i,'원본'+i));
 }
 assert.equal(history.length,3);
 assert.equal(feedbackLog(history).length,5);
 assert.equal(history[0].before.source,'원본3');
 assert.equal(aiVersion(history[0]).source,'추천3');
});
