/**
 * Revision status for the operator's explicit feedback.
 * Deterministic edits can be confirmed; model comparisons are labelled as an
 * AI assessment, never as independent medical fact verification.
 */
import {requestedLaughterSuffix} from './medical-reply.mjs';

const ALLOWED_STATUSES=new Set(['applied','partial','not_applied']);
const DEFAULTS={
  applied:'요청하신 수정사항이 초안에 반영된 것으로 AI가 판단했습니다. 최종 문장을 확인해 주세요.',
  partial:'일부 수정만 반영된 것으로 AI가 판단했습니다. 반영하지 못한 내용을 초안과 함께 확인해 주세요.',
  not_applied:'요청사항이 반영되지 않은 것으로 AI가 판단했습니다. 사유를 확인하고 직접 수정해 주세요.',
  unverified:'수정 전후 비교 검토를 완료하지 못했습니다. 답글을 직접 비교해 주세요.',
};
const clipped=(value,n=280)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,n);

export const REVISION_REVIEW_INSTRUCTIONS=`You audit how a hospital YouTube channel's reply was edited in response to an OPERATOR request. You DO NOT write or change the reply. Compare the original draft, explicit request, and new draft precisely. Assess earlierRequests oldest first, followed by operatorRequest. Check ALL compatible requirements against the final reply, including previously satisfied ones. A later conflicting request supersedes only the conflicting part. Do not penalize superseded instructions. Answer in Korean. Report whether EVERY requested change is visibly applied (applied), SOME changes are applied but others are missing (partial), or NONE of the requested changes are applied (not_applied). If a requested change was omitted because it would fabricate medical claims, contradict known evidence, imply a false clinical examination, insult someone, or misrepresent the hospital as a viewer, explain that specific conflict. Do not fabricate reasons or claim any medical facts have been independently verified. When the text does not allow a confident conclusion, report partial or not_applied conservatively, explaining uncertainty. Give one or two short sentences describing WHAT changed or did not and WHY; if partially/not applied, explicitly name an unmet instruction. Output only the required JSON fields.`;

export const REVISION_REVIEW_SCHEMA={
  type:'json_schema',
  name:'operator_revision_review',
  strict:true,
  schema:{type:'object',additionalProperties:false,properties:{
    status:{type:'string',enum:['applied','partial','not_applied']},
    reason:{type:'string'},
  },required:['status','reason']},
};

export function reviewRevisionInput(previous,request,result,earlierRequests=[]){
  return JSON.stringify({earlierRequests,previousDraft:String(previous??'').slice(0,10000),operatorRequest:String(request??'').slice(0,1200),newDraft:String(result??'').slice(0,2800)});
}

export function directRevisionReport(request,previous,result){
  const suffix=requestedLaughterSuffix(request);
  const applied=Boolean(suffix)&&String(result??'').trimEnd().endsWith(suffix);
  const alreadyPresent=String(previous??'').trimEnd().endsWith(suffix);
  return {
    request:clipped(request,300),status:applied?'applied':'unverified',source:'automatic',
    reason:applied?(alreadyPresent?`요청하신 '${suffix}'가 기존 추천 답글 끝에 이미 있어 그대로 유지했습니다.`:`요청하신 '${suffix}'를 기존 추천 답글 끝에 추가했습니다.`):DEFAULTS.unverified,
  };
}

export function unverifiedRevisionReport(request,reason=DEFAULTS.unverified){
  return {request:clipped(request,300),status:'unverified',source:'unverified',reason:clipped(reason,280)||DEFAULTS.unverified};
}

/** Treat the model's judgement as an assessment, never a proven guarantee. */
export function normalizeRevisionReview(review,{request,previous,result}){
  if(!review||typeof review!=='object'||!ALLOWED_STATUSES.has(review.status))return unverifiedRevisionReport(request);
  let status=review.status;
  let reason=clipped(review.reason);
  if(!reason)return unverifiedRevisionReport(request,'AI 비교 결과에서 구체적인 근거를 확인하지 못했습니다. 직접 비교해 주세요.');
  // A changed instruction with identical output cannot be confidently marked applied.
  if(status==='applied'&&String(previous??'').trim()===String(result??'').trim()){
    return unverifiedRevisionReport(request,'수정 전후 답글이 동일하여 요청사항이 반영되었는지 확인할 수 없습니다.');
  }
  const requiredSuffix=requestedLaughterSuffix(request);
  if(status==='applied'&&requiredSuffix&&!String(result??'').trimEnd().endsWith(requiredSuffix)){
    status='partial';
    reason=`요청하신 '${requiredSuffix}'가 최종 답글 끝에 없습니다. 다른 수정이 반영되었더라도 이 요청은 확인되지 않았습니다.`;
  }
  return {request:clipped(request,300),status,source:'ai',reason:reason||DEFAULTS[status]};
}
