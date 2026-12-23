import {store,configured} from '@/lib/ytct-store';
import {ownChannel} from '@/lib/youtube';
import {formatSuggestedReply} from '@/lib/reply-format.mjs';
import {directRevisionReport,normalizeRevisionReview,reviewRevisionInput,REVISION_REVIEW_INSTRUCTIONS,REVISION_REVIEW_SCHEMA,unverifiedRevisionReport} from '@/lib/revision-feedback.mjs';
import {applyExplicitRevisionSuffix,isSimpleSuffixOnlyRequest,MEDICAL_REPLY_SYSTEM,medicalReplyInput,prepareMedicalContext} from '@/lib/medical-reply.mjs';
import {NextRequest,NextResponse} from 'next/server';
import {validFeedback} from '@/lib/feedback-history.mjs';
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
async function reviewMedicalRevision(key:string,model:string,request:string,previous:string,result:string,earlierRequests:string[]){
  const unverified=()=>({report:unverifiedRevisionReport(request),usage:{inputTokens:0,outputTokens:0,totalTokens:0}});
  try{
    const response=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',
      headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({model,instructions:REVISION_REVIEW_INSTRUCTIONS,input:reviewRevisionInput(previous,request,result,earlierRequests),text:{format:REVISION_REVIEW_SCHEMA},store:false,max_output_tokens:260}),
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
    if(!validFeedback(body.feedbackHistory??[],body.feedback??'')){
      return NextResponse.json({error:'수정 요청 형식 또는 길이를 확인해 주세요. 요청당 1,200자, 누적 16,000자까지 가능합니다.'},{status:400});
    }
    const context=prepareMedicalContext(body);
    let styleWarning:string|undefined;
    if(configured){
      try{
        const channel=await ownChannel();
        const style=await store(channel.id).style(String(body.videoId||''));
        if(style)context.preferredStyleNotes+='\nSecondary style hints only. Explicit operator edits, facts and channel identity take precedence. Manual notes override inferred patterns. Never infer clinical facts from style.\n'+style;
      }catch{styleWarning='문체 기록을 불러오지 못해 기존 기준으로 추천했습니다.'}
    }
    // A literal suffix-only request is a deterministic edit of the existing
    // recommendation: preserve the text and avoid an unnecessary AI call.
    if(!context.earlierRequests.length&&context.previousDraft&&isSimpleSuffixOnlyRequest(context.revisionRequest)){
      const direct=applyExplicitRevisionSuffix(context.previousDraft,context.revisionRequest);
      if(direct.trim()){
        return NextResponse.json({text:formatSuggestedReply(direct),usage:{inputTokens:0,outputTokens:0,totalTokens:0,model},revisionReport:directRevisionReport(context.revisionRequest,context.previousDraft,direct)});
      }
    }
    const draft=await createMedicalDraft(key,model,medicalReplyInput(context));
    draft.text=applyExplicitRevisionSuffix(draft.text,context.revisionRequest);
    // Hospital style is guidance, not a reject filter. Keep the editable draft;
    // do NOT return 502 solely for laughter, emoji, slang or other tone differences.
    // The person operating the channel reviews content before YouTube publication.
    // Report only explicit operator feedback. No claim of verification for a failed review.
    if(context.revisionRequest.trim()){
      if(context.previousDraft.trim()){
        const review=await reviewMedicalRevision(key,model,context.revisionRequest,context.previousDraft,draft.text,context.earlierRequests);
        draft.revisionReport=review.report;
        draft.usage={...draft.usage,
          inputTokens:draft.usage.inputTokens+review.usage.inputTokens,
          outputTokens:draft.usage.outputTokens+review.usage.outputTokens,
          totalTokens:draft.usage.totalTokens+review.usage.totalTokens,
        };
        if(review.report.source==='ai'&&(review.report.status==='partial'||review.report.status==='not_applied')){
          try{
            const reminder=`The last attempt did not fully apply the OPERATOR revisionRequest: ${review.report.reason}. Re-edit previousDraft; prioritize all feasible changes from revisionRequest without reverting to default hospital formality. Preserve medical facts and publisher identity. Reply text only.`;
            const improved=await createMedicalDraft(key,model,medicalReplyInput(context,reminder));
            improved.text=applyExplicitRevisionSuffix(improved.text,context.revisionRequest);
            const followup=await reviewMedicalRevision(key,model,context.revisionRequest,context.previousDraft,improved.text,context.earlierRequests);
            const rank=(status:string)=>status==='applied'?3:status==='partial'?2:status==='not_applied'?1:0;
            if(rank(followup.report.status)>rank(review.report.status)){
              draft.text=improved.text;
              draft.revisionReport=followup.report;
            }
            draft.usage={...draft.usage,
              inputTokens:draft.usage.inputTokens+improved.usage.inputTokens+followup.usage.inputTokens,
              outputTokens:draft.usage.outputTokens+improved.usage.outputTokens+followup.usage.outputTokens,
              totalTokens:draft.usage.totalTokens+improved.usage.totalTokens+followup.usage.totalTokens,
            };
          }catch{/* A failed optional revision retry must not discard the usable first draft. */}
        }
      }else{
        draft.revisionReport=unverifiedRevisionReport(context.revisionRequest,'이전 추천 답글이 없어 기존 답변을 기준으로 한 수정 여부를 확인할 수 없습니다.');
      }
    }
    // Style checks and AI assessments cannot guarantee clinical correctness.
    return NextResponse.json({...draft,styleWarning});
  }catch(error){
    return NextResponse.json({error:error instanceof Error&&/^(OpenAI 요청 오류|AI가 빈 답변)/.test(error.message)?error.message:'AI 추천 요청 중 연결 오류가 발생했습니다. 기존 초안은 유지됩니다.'},{status:503});
  }finally{inflight--;}
}
