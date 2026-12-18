import test from 'node:test';
import assert from 'node:assert/strict';
import {feedbackLog,appendFeedback,validFeedback} from '../lib/feedback-history.mjs';
import {prepareMedicalContext,medicalReplyInput,MEDICAL_REPLY_SYSTEM} from '../lib/medical-reply.mjs';
import {reviewRevisionInput,REVISION_REVIEW_INSTRUCTIONS} from '../lib/revision-feedback.mjs';
import {findExamples} from '../lib/thread-logic.mjs';

test('three draft slots retain every request after reload and selecting an old draft',()=>{
  let history=[];
  const edits=['친근하게','두 문장','이모지 추가','인사 생략','이모지 삭제'];
  for(const feedback of edits){
    const result={text:feedback,feedbackLog:appendFeedback(feedbackLog(history),feedback)};
    history=structuredClone([...history,result].slice(-3));
  }
  assert.equal(history.length,3);
  const context=prepareMedicalContext({previous:history[0].text,feedbackHistory:feedbackLog(history),feedback:' '});
  assert.equal(context.previousDraft,edits[2]);
  assert.deepEqual([...context.earlierRequests,context.revisionRequest],edits);
  assert.deepEqual(appendFeedback(feedbackLog(history),' '),edits);
  assert.deepEqual(feedbackLog([]),[]);
  assert.deepEqual(feedbackLog([{revisionReport:{request:'old clipped text'}}]),[]);
});
test('generation, retry and review see the same full ordered requests and precedence',()=>{
  const log=['가'.repeat(1100),'나'.repeat(1100),'이모지 넣어 줘'];
  const latest='이모지는 빼 줘';
  const c=prepareMedicalContext({previous:'안녕하세요',feedbackHistory:log,feedback:latest});
  for(const reminder of ['','retry']){
    const prompt=medicalReplyInput(c,reminder);
    assert.ok(prompt.includes(JSON.stringify(log)));
    assert.ok(prompt.includes(latest));
  }
  const review=JSON.parse(reviewRevisionInput(c.previousDraft,c.revisionRequest,'결과',c.earlierRequests));
  assert.deepEqual(review.earlierRequests,log);
  assert.equal(review.operatorRequest,latest);
  assert.match(MEDICAL_REPLY_SYSTEM,/later one conflicts/);
  assert.match(REVISION_REVIEW_INSTRUCTIONS,/supersedes only/);
});
test('malformed or excessive requests fail explicitly without losing older instructions',()=>{
  assert.ok(!validFeedback([{}],'ok'));
  assert.ok(!validFeedback([],'a'.repeat(1201)));
  const full=[...Array(13).fill('가'.repeat(1200)),'나'.repeat(387)];
  assert.ok(validFeedback(full,''));
  assert.ok(!validFeedback(full,'new'));
});
test('same video first, then relevance and recency, published owner replies only',()=>{
  const make=(videoId,text,day,authorChannelId='owner',question='질문')=>({
    videoId,top:{authorChannelId:'viewer',text:question,publishedAt:'2026-01-01'},
    replies:[{authorChannelId,text,publishedAt:'2026-01-0'+day}],feedbackLog:['비공개 수정 요청']
  });
  const examples=findExamples([make('other','타 영상',2,'owner','정확히 일치'),make('here','이전',3),make('here','최신',4),make('here','시청자',5,'viewer')],'owner','here','정확히 일치');
  assert.deepEqual(examples.map(e=>e.answer),['최신','이전','타 영상']);
  const c=prepareMedicalContext({examples});
  assert.deepEqual(c.earlierRequests,[]);
  assert.equal(c.revisionRequest,'');
  assert.ok(!JSON.stringify(c).includes('비공개 수정 요청'));
});
