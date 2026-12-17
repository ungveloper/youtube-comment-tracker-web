import {formatSuggestedReply} from '@/lib/reply-format.mjs';
import {directRevisionReport,normalizeRevisionReview,reviewRevisionInput,REVISION_REVIEW_INSTRUCTIONS,REVISION_REVIEW_SCHEMA,unverifiedRevisionReport} from '@/lib/revision-feedback.mjs';
import {applyExplicitRevisionSuffix,auditMedicalReply,isSimpleSuffixOnlyRequest,MEDICAL_REPLY_SYSTEM,MEDICAL_REWRITE_NOTE,medicalReplyInput,prepareMedicalContext} from '@/lib/medical-reply.mjs';
import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/auth';

const maxConcurrent=2;
let inflight=0;

type OpenAiResult={
  text:string;
  usage:{inputTokens:number;outputTokens:number;totalTokens:number;model:string};
  revisionReport?:{request:string;status:string;source:string;reason:string};
};

async function createMedicalDraft(key:string,model:string,input:string):Promise<OpenAiResult>{
  const response=await fetch('https://api.openai.com/v1/responses',{
    method:'POST',
    headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
    body:JSON.stringify({model,instructions:MEDICAL_REPLY_SYSTEM,input,store:false,max_output_tokens:800}),
    cache:'no-store',
  });
  const json=await response.json().catch(()=>({}));
  if(!response.ok){
    // Avoid exposing upstream request details or secrets to the browser.
    throw new Error(`OpenAI 요청 오류 (${response.status}). 잠시 후 다시 시도해 주세요.`);
  }
  const text=(json.output||[]).flatMap((o:any)=>o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join('\n').trim();
  if(!text)throw new Error('AI가 빈 답변을 반환했습니다. 다시 생성해 주세요.');
  return {text:formatSuggestedReply(text),usage:{inputTokens:json.usage?.input_tokens||0,outputTokens:json.usage?.output_tokens||0,totalTokens:json.usage?.total_tokens||0,model:json.model||model}};
}

/** Revision assessment is secondary: a failed review never discards a valid draft. */
async function reviewMedicalRevision(key:string,model:string,request:string,previous:string,result:string){
  const unverified=()=>({report:unverifiedRevisionReport(request),usage:{inputTokens:0,outputTokens:0,totalTokens:0}});
  try{
    const response=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',
      headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({model,instructions:REVISION_REVIEW_INSTRUCTIONS,input:reviewRevisionInput(previous,request,result),text:{format:REVISION_REVIEW_SCHEMA},store:false,max_output_tokens:260}),
      cache:'no-store',
    });
    if(!response.ok)return unverified();
    const json=await response.json();
    const content=(json.output||[]).flatMap((o:any)=>o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join('\n');
    const parsed=JSON.parse(content);
    return {report:normalizeRevisionReview(parsed,{request,previous,result}),usage:{inputTokens:json.usage?.input_tokens||0,outputTokens:json.usage?.output_tokens||0,totalTokens:json.usage?.total_tokens||0}};
  }catch{return unverified();}
}

export async function POST(req:NextRequest){
  const denied=await guard(req,true);
  if(denied)return denied;
  if(inflight>=maxConcurrent)return NextResponse.json({error:'AI 추천은 최대 2개까지 동시에 실행할 수 있습니다.'},{status:429});
  const key=process.env.OPENAI_API_KEY;
  if(!key)return NextResponse.json({error:'OPENAI_API_KEY를 설정하세요.'},{status:503});
  inflight++;
  try{
    const body=await req.json();
    if(!body||typeof body!=='object'||Array.isArray(body))return NextResponse.json({error:'AI 요청 형식이 올바르지 않습니다.'},{status:400});
    if(!String(body.original||'').trim())return NextResponse.json({error:'원댓글 내용이 없습니다.'},{status:400});
    const models=(process.env.OPENAI_ALLOWED_MODELS||process.env.OPENAI_MODEL||'gpt-4.1-mini').split(',').map(s=>s.trim());
    const model=models.includes(body.model)?body.model:(process.env.OPENAI_MODEL||models[0]);
    const context=prepareMedicalContext(body);
    // A literal suffix-only request is a deterministic edit of the existing
    // recommendation: preserve the text and avoid an unnecessary AI call.
    if(context.previousDraft&&isSimpleSuffixOnlyRequest(context.revisionRequest)){
      const direct=applyExplicitRevisionSuffix(context.previousDraft,context.revisionRequest);
      if(!auditMedicalReply(direct,context.revisionRequest).length){
        return NextResponse.json({text:formatSuggestedReply(direct),usage:{inputTokens:0,outputTokens:0,totalTokens:0,model},revisionReport:directRevisionReport(context.revisionRequest,context.previousDraft,direct)});
      }
    }
    let draft=await createMedicalDraft(key,model,medicalReplyInput(context));
    draft.text=applyExplicitRevisionSuffix(draft.text,context.revisionRequest);
    const firstUsage=draft.usage;
    if(auditMedicalReply(draft.text,context.revisionRequest).length){
      // Retry once rather than showing an obviously unsuitable hospital response.
      draft=await createMedicalDraft(key,model,medicalReplyInput(context,MEDICAL_REWRITE_NOTE));
      draft.text=applyExplicitRevisionSuffix(draft.text,context.revisionRequest);
      draft.usage={...draft.usage,inputTokens:firstUsage.inputTokens+draft.usage.inputTokens,outputTokens:firstUsage.outputTokens+draft.usage.outputTokens,totalTokens:firstUsage.totalTokens+draft.usage.totalTokens};
    }
    if(auditMedicalReply(draft.text,context.revisionRequest).length){
      return NextResponse.json({error:'의료기관 답변 기준에 맞는 초안을 만들지 못했습니다. 다시 생성하거나 직접 작성해 주세요.'},{status:502});
    }
    // Report only explicit operator feedback. No claim of verification for a failed review.
    if(context.revisionRequest.trim()){
      if(context.previousDraft.trim()){
        const review=await reviewMedicalRevision(key,model,context.revisionRequest,context.previousDraft,draft.text);
        draft.revisionReport=review.report;
        draft.usage={...draft.usage,
          inputTokens:draft.usage.inputTokens+review.usage.inputTokens,
          outputTokens:draft.usage.outputTokens+review.usage.outputTokens,
          totalTokens:draft.usage.totalTokens+review.usage.totalTokens,
        };
      }else{
        draft.revisionReport=unverifiedRevisionReport(context.revisionRequest,'이전 추천 답글이 없어 기존 답변을 기준으로 한 수정 여부를 확인할 수 없습니다.');
      }
    }
    // Style checks and AI assessments cannot guarantee clinical correctness.
    return NextResponse.json(draft);
  }catch(error){
    return NextResponse.json({error:error instanceof Error&&/^(OpenAI 요청 오류|AI가 빈 답변)/.test(error.message)?error.message:'AI 추천 요청 중 연결 오류가 발생했습니다. 기존 초안은 유지됩니다.'},{status:503});
  }finally{inflight--;}
}
