import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directRevisionReport,normalizeRevisionReview,unverifiedRevisionReport,reviewRevisionInput,REVISION_REVIEW_SCHEMA,REVISION_REVIEW_INSTRUCTIONS} from '../lib/revision-feedback.mjs';
const source=name=>readFileSync(new URL(`../${name}`,import.meta.url),'utf8');

test('deterministic suffix gives specific applied feedback and never invents a model review',()=>{
 const report=directRevisionReport('ㅋㅋ를 마지막에 붙여줘','시청 감사합니다.','시청 감사합니다. ㅋㅋ');
 assert.deepEqual([report.status,report.source],['applied','automatic']);
 assert.match(report.reason,/끝에 추가/);
 assert.match(directRevisionReport('ㅋㅋ를 마지막에 붙여줘','네. ㅋㅋ','네. ㅋㅋ').reason,/이미/);
 assert.equal(directRevisionReport('ㅋㅋ를 마지막에 붙여줘','네.','네.').status,'unverified');
});

test('AI reports applied, partially applied, and not applied with the supplied explanation',()=>{
 const base={request:'첫 문장을 줄이고 마지막에 인사말을 넣어줘',previous:'이전 답글입니다.',result:'새 답글입니다. 감사합니다.'};
 for (const status of ['applied','partial','not_applied']){
  const report=normalizeRevisionReview({status,reason:`${status} 구체적인 사유`},base);
  assert.equal(report.status,status);assert.equal(report.source,'ai');assert.match(report.reason,/구체적인 사유/);
 }
});

test('invalid/missing reviewer output never misleads the user with applied success',()=>{
 const data={request:'짧게 줄여줘',previous:'옛날 문장',result:'새 문장'};
 assert.equal(normalizeRevisionReview({status:'applied',reason:''},data).status,'unverified');
 assert.equal(normalizeRevisionReview({status:'unknown',reason:'OK'},data).status,'unverified');
 assert.equal(normalizeRevisionReview(null,data).status,'unverified');
 assert.equal(normalizeRevisionReview({status:'applied',reason:'반영됨'},{...data,result:data.previous}).status,'unverified');
 assert.match(unverifiedRevisionReport('간결하게').reason,/비교 검토/);
});

test('a missing explicitly requested suffix cannot be labelled fully applied',()=>{
 const report=normalizeRevisionReview({status:'applied',reason:'수정 완료'},{request:'ㅋㅋ를 마지막에 붙여줘',previous:'안녕하세요.',result:'안녕하세요. 감사합니다.'});
 assert.equal(report.status,'partial');assert.match(report.reason,/끝에 없습니다/);
});

test('review schema demands bounded structured status and Korean reasons',()=>{
 assert.equal(REVISION_REVIEW_SCHEMA.type,'json_schema');
 assert.equal(REVISION_REVIEW_SCHEMA.strict,true);
 assert.deepEqual(REVISION_REVIEW_SCHEMA.schema.required,['status','reason']);
 assert.match(REVISION_REVIEW_INSTRUCTIONS,/in Korean/);
 const input=reviewRevisionInput('전 문장','문장 삭제','후 문장');
 assert.deepEqual(JSON.parse(input),{previousDraft:'전 문장',operatorRequest:'문장 삭제',newDraft:'후 문장'});
});

test('route reports deterministic and AI-reviewed outcomes, preserving a draft when review fails',()=>{
 const route=source('app/api/ai/route.ts');
 assert.match(route,/directRevisionReport\(context\.revisionRequest,context\.previousDraft,direct\)/);
 assert.match(route,/normalizeRevisionReview\(parsed,\{request,previous,result\}\)/);
 assert.match(route,/unverifiedRevisionReport\(request/);
 assert.match(route,/revisionReport:directRevisionReport/);
 assert.match(route,/draft\.revisionReport=review\.report/);
 assert.match(route,/text:\{format:REVISION_REVIEW_SCHEMA\}/);
 assert.match(route,/store:false/);
});

test('UI shows result and reason inside suggestion card, with status badges that do not promise guarantees',()=>{
 const card=source('components/thread-card.tsx');
 assert.match(card,/generation\.revisionReport&&<div className=/);
 assert.match(card,/role="status" aria-live="polite"/);
 assert.match(card,/generation\.revisionReport\.reason/);
 assert.match(card,/generation\.revisionReport\.request/);
 assert.match(card,/AI 비교 검토 결과/);
 const types=source('lib/types.ts');
 assert.match(types,/export type RevisionReport/);
 assert.match(types,/revisionReport\?:RevisionReport/);
 const css=source('app/globals.css');
 assert.match(css,/\.ai-revision-report\.partial/);
});
