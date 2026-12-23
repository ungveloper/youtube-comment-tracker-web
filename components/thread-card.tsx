'use client';
import {pendingIds} from '@/lib/ytct-token.mjs';
import {aiVersion,manualVersion,recordGeneration,canReplaceEditor} from '@/lib/draft-state.mjs';
import {notify} from './ytct-toast';
import {formatSuggestedReply} from '@/lib/reply-format.mjs';
import React,{forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';import {useTracker} from '@/components/tracker-provider';
import type {Thread,Video,Comment,AiResult} from '@/lib/types';import {threadStatus,findExamples} from '@/lib/thread-logic';import {api,dateLabel} from '@/lib/utils';import {draftKey,historyKey,storageDelete,storageGet,saveComposer,saveAiHistory} from '@/lib/client-store';
import {Badge} from '@/components/ui/badge';import {Button} from '@/components/ui/button';import {Input} from '@/components/ui/input';import {Textarea} from '@/components/ui/textarea';
import {Sparkles,RefreshCw,Send,ChevronDown,ChevronUp,ExternalLink,Trash2,Pencil,Check,RotateCcw,Info,CheckCircle2,AlertTriangle} from 'lucide-react';
import {formatCount} from '@/lib/comment-views';
import {appendFeedback,feedbackLog,validFeedback} from '@/lib/feedback-history.mjs';
import {channelUrl} from '@/lib/youtube-links.mjs';

function AuthorLink({comment,children}:{comment:Comment;children:React.ReactNode}){
 const href=channelUrl(comment.author,comment.authorChannelId);
 if(!href)return <>{children}</>;
 return <a className="author-channel" href={href} target="_blank" rel="noopener noreferrer"
   title="YouTube 채널 보기" aria-label={`${comment.author} YouTube 채널 열기 (새 탭)`}>{children}</a>;
}

let concurrentAi=0;
function CommentAvatar({src,name}:{src:string;name:string}){
 const [brokenSrc,setBrokenSrc]=useState<string|null>(null);
 // YouTube's authorProfileImageUrl can be displayed directly in the browser.
 // The server-side /api/avatar proxy caused 404s even when the original image worked.
 let avatarUrl='';
 try{const parsed=new URL(src);if(parsed.protocol==='https:'&&['yt3.ggpht.com','yt4.ggpht.com','yt3.googleusercontent.com','lh3.googleusercontent.com'].includes(parsed.hostname))avatarUrl=parsed.href;}catch{/* Missing or invalid source */}
 if(!avatarUrl||brokenSrc===src)return <span className="comment-avatar fallback" aria-label={`${name} 프로필 이미지 없음`}>{(name.replace(/^@/,'').trim().charAt(0)||'?').toUpperCase()}</span>;
 return <img src={avatarUrl} alt={`${name} 프로필`} className="comment-avatar" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setBrokenSrc(src)}/>;
}
export type AiGenerationStatus='created'|'skipped'|'failed';
export type ThreadCardHandle={generate:(skipExisting?:boolean)=>Promise<AiGenerationStatus>};
type ThreadCardProps={thread:Thread;video?:Video;hideVideoInfo?:boolean;onSubmitted?:()=>void;focused?:boolean};
export const ThreadCard=forwardRef<ThreadCardHandle,ThreadCardProps>(function ThreadCard({thread,video,hideVideoInfo=false,onSubmitted,focused=false},ref){
 const tracker=useTracker();const owner=tracker.channel?.id||'';const current=threadStatus(thread,owner);
 const [draft,setDraft]=useState('');const draftRef=useRef('');const [history,setHistory]=useState<AiResult[]>([]);const [generation,setGeneration]=useState<AiResult|null>(null);const [feedback,setFeedback]=useState('');const [aiBusy,setAiBusy]=useState(false);const [sending,setSending]=useState(false);const [moderating,setModerating]=useState<string|null>(null);const [error,setError]=useState('');const [showReplies,setShowReplies]=useState(true);const [editing,setEditing]=useState<string|null>(null);const [editText,setEditText]=useState('');const [doneMessage,setDoneMessage]=useState('');
 const requests:string[]=feedbackLog(history);
 const appliedDraft=useRef('');
 const sourceKey=draftKey(owner,thread.id)+':source';
 const [loadedKey,setLoadedKey]=useState('');
 const ready=loadedKey===historyKey(owner,thread.id);
 const [confirmSetting]=useState(()=>typeof window==='undefined'?true:localStorage.getItem('ytct:confirm')!=='false');
 useEffect(()=>{let live=true;(async()=>{const saved=await storageGet<string>(draftKey(owner,thread.id));const source=await storageGet<string>(sourceKey);const past=await storageGet<AiResult[]>(historyKey(owner,thread.id));if(live){appliedDraft.current=source||'';setDraft(saved||'');draftRef.current=saved||'';setHistory(past||[]);setGeneration(past?.at(-1)||null);setFeedback('');setLoadedKey(historyKey(owner,thread.id))}})();return()=>{live=false}},[owner,thread.id,sourceKey]);
 const resetRecommendations=async()=>{
  if(!ready||aiBusy||sending||!window.confirm('이 댓글의 AI 추천 기록과 수정 요청을 모두 지울까요? 작성 중인 답글은 유지됩니다.'))return;
  appliedDraft.current='';void storageDelete(sourceKey);
  setHistory([]);setGeneration(null);setFeedback('');setError('');
  await storageDelete(historyKey(owner,thread.id));
 };
 const writeVersion=(version:{text:string;source:string},next?:AiResult[])=>{
  draftRef.current=version.text;
  appliedDraft.current=version.source;
  setDraft(version.text);
  void saveComposer(owner,thread.id,version.text,version.source,next).then(ok=>{
   if(!ok)setError('브라우저에 초안을 저장하지 못했습니다. 새로고침 전에 답글을 복사해 주세요.');
  });
 };
 const updateDraft=(text:string)=>writeVersion(manualVersion(text,appliedDraft.current));
 const restoreVersion=(version:{text:string;source:string},item?:AiResult)=>{
  if(aiBusy||sending||!ready)return;
  if(draft.trim()&&draft!==version.text&&!window.confirm('작성 중인 답글을 선택한 버전으로 바꿀까요?'))return;
  writeVersion(version);
  if(item)setGeneration(item);
 };
 const videoUrl=`https://www.youtube.com/watch?v=${encodeURIComponent(thread.videoId)}`;
 const commentUrl=`https://www.youtube.com/watch?v=${encodeURIComponent(thread.videoId)}&lc=${encodeURIComponent(thread.id)}`;
 const aiGenerate=async(skipExisting=false):Promise<AiGenerationStatus>=>{
  // Check persisted results too, in case the component has only just mounted.
  if(thread.excluded)return 'skipped';
  if(skipExisting){
   if(generation||draftRef.current.trim())return 'skipped';
   const saved=await storageGet<AiResult[]>(historyKey(owner,thread.id));
   if(saved?.length||(await storageGet<string>(draftKey(owner,thread.id)))?.trim())return 'skipped';
  }
  if(!ready&&(!skipExisting||generation||history.length))return 'failed';
  if(sending||draftRef.current.length>10000){
   setError('답글 등록을 마치거나 본문을 10,000자 이내로 줄여 주세요.');return 'failed';
  }
  if(!validFeedback(requests,feedback)){
   setError('누적 수정 요청이 16,000자 한도를 넘습니다. 요청을 줄이거나 추천 기록을 초기화해 주세요.');
   return 'failed';
  }
  if(aiBusy||concurrentAi>=2){setError('AI 답글은 최대 2개까지 동시에 생성할 수 있습니다.');return 'failed'}
  concurrentAi++;setAiBusy(true);setError('');const originalDraft=draftRef.current;
  const before=manualVersion(originalDraft,appliedDraft.current);
  try{
   const model=localStorage.getItem('ytct:model')||tracker.status?.defaultModel||'gpt-4.1-mini';
   const instructions=localStorage.getItem('ytct:prompt')||'';
   const relevantReplies=thread.replies.filter(r=>!thread.excludedIds?.includes(r.id));
   const examples=findExamples(tracker.threads,owner,thread.videoId,[thread.top.text,...relevantReplies.slice(-3).map(r=>r.text)].join(' '));
   const result=await api<AiResult>('/api/ai',{method:'POST',body:JSON.stringify({videoId:thread.videoId,model,instructions,original:thread.excludedIds?.includes(thread.top.id)?relevantReplies.filter(r=>r.authorChannelId!==owner).map(r=>r.text).join('\n'):thread.top.text,videoTitle:video?.title||'',videoDescription:video?.description||'',conversation:[thread.top,...relevantReplies].map(c=>({speaker:c.authorChannelId===owner?'channel':c.author,text:c.text})),examples,previous:originalDraft,feedback,feedbackHistory:requests})});
   if(result.styleWarning)notify({message:result.styleWarning,error:true});
   tracker.recordUsage(result.usage);
   result.feedbackLog=appendFeedback(requests,feedback);
   const next:AiResult[]=recordGeneration(history,result,before);
   setHistory(next);setGeneration(result);
   if(canReplaceEditor(originalDraft,draftRef.current)){
    writeVersion(aiVersion(result),next);
   }else{
    await saveAiHistory(owner,thread.id,next);
    notify({message:'작성 중인 답글을 유지했습니다. 새 추천은 AI 기록에서 불러올 수 있습니다.'});
   }
   setFeedback('');
   return 'created';
  }catch(e){setError(e instanceof Error?e.message:'AI 응답 오류');return 'failed'}
  finally{concurrentAi--;setAiBusy(false)}
 };
 useImperativeHandle(ref,()=>({generate:aiGenerate}));
 const send=async()=>{if(sending||!draft.trim())return;if(confirmSetting&&!window.confirm('이 답글을 YouTube에 등록하시겠습니까?'))return;
  setSending(true);setError('');const lockName=`ytct:reply:${owner}:${thread.id}`;
  try{const post=async()=>{
    const result=await api<{ok:boolean;warning?:string;reply?:{id:string};replies?:Comment[]}>('/api/replies',{method:'POST',body:JSON.stringify({action:'create',parentId:thread.id,text:draft.trim(),appliedDraft:appliedDraft.current,videoId:thread.videoId})});
    if(result.warning)notify({message:result.warning,error:true});
    if(result.replies)tracker.upsertThread(thread.id,result.replies,result.reply?.id);
    tracker.recheckVideo(thread.videoId);
    appliedDraft.current='';await storageDelete(sourceKey);await storageDelete(draftKey(owner,thread.id));draftRef.current='';setDraft('');setDoneMessage('답글이 등록되었습니다.');try{const bc=new BroadcastChannel('ytct:reply');bc.postMessage({type:'changed',channelId:owner,threadId:thread.id,videoId:thread.videoId,replies:result.replies,postedId:result.reply?.id});bc.close()}catch{}onSubmitted?.();};
   // Navigator locks serialize writes across tabs of the same browser profile.
   if(navigator.locks?.request)await navigator.locks.request(lockName,{ifAvailable:true},async lock=>{if(!lock)throw new Error('다른 탭에서 이 댓글에 답글을 등록하고 있습니다.');await post()});else await post();
  }catch(e){setError(e instanceof Error?e.message:'답글 등록 실패. 최신 댓글을 확인한 뒤 재시도하세요.')}finally{setSending(false)}};
 const manageReply=async(action:'update'|'delete',reply:Comment)=>{if(action==='delete'&&!window.confirm('이 답글을 YouTube에서 영구 삭제하시겠습니까?'))return;if(action==='update'&&!editText.trim())return;setSending(true);setError('');try{const result=await api<{ok:boolean;warning?:string;replies?:Comment[]}>('/api/replies',{method:'POST',body:JSON.stringify({action,videoId:thread.videoId,replyId:reply.id,parentId:thread.id,text:action==='update'?editText:undefined})});if(result.warning)notify({message:result.warning,error:true});if(result.replies)tracker.upsertThread(thread.id,result.replies);else{const nextReplies=thread.replies.filter(r=>r.id!==reply.id);tracker.upsertThread(thread.id,action==='delete'?nextReplies:thread.replies.map(r=>r.id===reply.id?{...r,text:editText}:r));void tracker.refreshVideo(thread.videoId);}setEditing(null);setDoneMessage(action==='update'?'답글을 수정했습니다.':'답글을 삭제했습니다.');const bc=new BroadcastChannel('ytct:reply');bc.postMessage({type:'changed',channelId:owner,threadId:thread.id,videoId:thread.videoId,replies:result.replies});bc.close()}catch(e){const message=e instanceof Error?e.message:'작업 실패';setError(message.includes('(404')||message.includes('찾지 못했습니다')?'YouTube에서 해당 답글을 찾지 못했습니다. 이미 삭제됐거나 오래된 목록일 수 있습니다. 최신 댓글을 다시 확인합니다.':message);if(message.includes('(404')||message.includes('찾지 못했습니다'))void tracker.refreshVideo(thread.videoId)}finally{setSending(false)}};
 const moderateComment=async(comment:Comment,parentId?:string)=>{
  if(moderating||sending)return;
  const message=parentId
   ?'이 대댓글을 YouTube에서 숨기시겠습니까?\n\n다른 사람이 작성한 댓글은 영구 삭제 대신 거부(rejected) 처리됩니다. 영상에서 보이지 않게 되며 복구가 제한될 수 있습니다.'
   :'이 원댓글을 YouTube에서 숨기시겠습니까?\n\n해당 댓글과 모든 대댓글이 영상에서 숨겨집니다. 다른 사람의 댓글은 영구 삭제 대신 거부(rejected) 처리되며 복구가 제한될 수 있습니다.';
  if(!window.confirm(message))return;
  setModerating(comment.id);setError('');
  try{
   const result=await api<{ok:boolean;action:string}>('/api/moderate-comment',{method:'POST',body:JSON.stringify({commentId:comment.id,videoId:thread.videoId,...(parentId?{parentId}:{})})});
   if(!result.ok||result.action!=='rejected')throw new Error('댓글 숨김 결과를 확인하지 못했습니다.');
   tracker.moderateComment(comment.id,parentId);
   setDoneMessage('댓글을 YouTube에서 숨김 처리했습니다.');
   try{const bc=new BroadcastChannel('ytct:reply');bc.postMessage({type:'moderated',channelId:owner,commentId:comment.id,parentId});bc.close()}catch{}
   onSubmitted?.();
  }catch(e){setError(e instanceof Error?e.message:'댓글 숨김에 실패했습니다.');}
  finally{setModerating(null)}
 };
 const actionable=new Set<string>(pendingIds(thread,owner));
 const renderExclusion=(comment:Comment,isReply:boolean)=>{
   if(!actionable.has(comment.id))return null;
   const restore=!!thread.excludedIds?.includes(comment.id);
   const busy=tracker.work.isBusy(thread,comment.id);
   const label=thread.legacyExclusion?'이 대화 전체를 답글 대기로 복원':restore?'답글 대기로 복원':'답글 불필요';
   const title=tracker.work.offline?'공유 DB 연결을 확인해 주세요':label+' · YouTube 공개 상태는 유지됩니다';
   return (
     <button type="button" className={restore?'ytct-skip-icon restoring':'ytct-skip-icon'}
       title={title} aria-label={`${comment.author} ${isReply?'대댓글':'원댓글'} ${label}`}
       disabled={sending||aiBusy||!!moderating||!tracker.work.ready||tracker.work.offline||busy}
       onClick={()=>void tracker.work.toggle(thread,comment.id,!restore).then(ok=>{if(!ok||restore)return;
         tracker.recheckVideo(thread.videoId);
         if(actionable.size===(thread.excludedIds?.length||0)+1)tracker.markSeen(thread.id)})}>
       {busy?<RefreshCw size={16} className="animate-spin"/>:restore?<RotateCcw size={17}/>:<CheckCircle2 size={18} strokeWidth={2.4}/>}
     </button>
   );
 };
 const generateButton = (
   <Button type="button" variant="outline" size={generation?'default':'sm'} disabled={!ready||aiBusy||sending} onClick={()=>void aiGenerate()}>
     {aiBusy?<RefreshCw className="animate-spin" size={14}/>:<Sparkles size={14}/>} {generation?'다시 생성':'AI 추천'}
   </Button>
 );
 return <article className={`thread-card ${!thread.excluded&&tracker.newIds.has(thread.id)?'new-thread':''} ${focused?'focused-thread':''}`} data-thread-id={thread.id}>
   <div className="thread-topline"><div className="flex items-center gap-2 flex-wrap">{thread.excluded?<Badge>답글 불필요</Badge>:current.pending?<Badge kind="warning">답글 대기</Badge>:<Badge kind="success">답글 완료</Badge>}{!thread.excluded&&tracker.newIds.has(thread.id)&&<><Badge kind="info">NEW</Badge><button type="button" className="new-review-button" onClick={()=>tracker.markSeen(thread.id)} aria-label="이 댓글의 NEW 표시 확인"><Check size={13}/> 새 댓글 확인</button></>}{current.reason==='follow-up'&&<Badge kind="info">새 대댓글 {formatCount(current.newReplies)}개</Badge>}</div><time>{dateLabel(thread.top.publishedAt)}</time></div>
   {!hideVideoInfo&&<div className="thread-video"><a className="thread-video-thumbnail" href={videoUrl} target="_blank" rel="noreferrer" aria-label={`${video?.title||'YouTube'} 영상 열기`}><img src={video?.thumbnail||`https://i.ytimg.com/vi/${encodeURIComponent(thread.videoId)}/hqdefault.jpg`} alt="" loading="lazy" decoding="async"/></a><div className="thread-video-info"><strong title={video?.title||'영상 정보 확인 중'}>{video?.title||'영상 정보 확인 중'}</strong><a href={videoUrl} target="_blank" rel="noreferrer">영상 보기 <ExternalLink size={12}/></a></div></div>}
   <div className="comment-identity"><AuthorLink comment={thread.top}><CommentAvatar src={thread.top.authorAvatar} name={thread.top.author}/></AuthorLink><div className="min-w-0"><strong><AuthorLink comment={thread.top}>{thread.top.author}</AuthorLink></strong><div className="tiny-info">좋아요 {thread.top.likeCount.toLocaleString('ko-KR')} · 기존 답글 {formatCount(thread.totalReplyCount)}개</div></div><div className="comment-identity-actions">{thread.top.authorChannelId!==owner&&<span className="ytct-row-actions">{renderExclusion(thread.top,false)}<button type="button" className="moderation-icon-button" aria-label={`${thread.top.author} 원댓글 숨기기`} title="원댓글 숨기기" disabled={!!moderating||sending||!owner} onClick={()=>void moderateComment(thread.top)}>{moderating===thread.top.id?<RefreshCw size={15} className="animate-spin"/>:<Trash2 size={15}/>}</button></span>}<a className="small-link" href={commentUrl} target="_blank" rel="noreferrer" title="YouTube 댓글로 이동"><ExternalLink size={15}/></a></div></div>
   <div className="comment-body">{thread.top.text}</div>
   {thread.replies.length>0&&<div className="reply-list"><button type="button" className="text-button" onClick={()=>setShowReplies(v=>!v)}>{showReplies?<ChevronUp size={15}/>:<ChevronDown size={15}/>} 대화 내역 {formatCount(thread.replies.length)}개 {showReplies?'접기':'펼치기'}</button>{showReplies&&<div className="replies-expanded">{thread.replies.map(reply=><div key={reply.id} className={reply.authorChannelId===owner?'reply-line mine':'reply-line'}><div className="reply-heading"><strong><AuthorLink comment={reply}>{reply.author}</AuthorLink></strong>{reply.authorChannelId===owner&&<Badge kind="success">내 채널</Badge>}<time>{dateLabel(reply.publishedAt)}</time>{reply.authorChannelId!==owner&&<span className="ytct-row-actions">{renderExclusion(reply,true)}<button type="button" className="moderation-icon-button" aria-label={`${reply.author} 대댓글 숨기기`} title="대댓글 숨기기" disabled={!!moderating||sending||!owner} onClick={()=>void moderateComment(reply,thread.id)}>{moderating===reply.id?<RefreshCw size={14} className="animate-spin"/>:<Trash2 size={14}/>}</button></span>}</div>{editing===reply.id?<div className="mt-2"><Textarea value={editText} onChange={e=>setEditText(e.target.value)} disabled={sending}/><div className="flex gap-2 justify-end mt-2"><Button variant="outline" size="sm" onClick={()=>setEditing(null)}>취소</Button><Button size="sm" disabled={sending||!editText.trim()} onClick={()=>void manageReply('update',reply)}><Check size={14}/> 저장</Button></div></div>:<p className="whitespace-pre-wrap wrap-anywhere">{reply.text}</p>}{reply.authorChannelId===owner&&editing!==reply.id&&<div className="flex gap-3 mt-2"><button className="text-button" onClick={()=>{setEditing(reply.id);setEditText(reply.text)}}><Pencil size={13}/> 수정</button><button className="text-button text-red-600" onClick={()=>void manageReply('delete',reply)}><Trash2 size={13}/> 삭제</button></div>}</div>)}</div>}</div>}
   {!thread.excluded&&<div className="reply-composer">
     <div className="reply-composer-heading">
       <span className="reply-composer-icon"><Pencil size={16}/></span>
       <label htmlFor={`draft-${thread.id}`}>답글 작성</label>
       {aiBusy&&<span className="tiny-info" role="status">AI 작성 중…</span>}
     </div>
     <Textarea id={`draft-${thread.id}`} placeholder="답글을 입력하거나 AI 추천을 받아보세요…"
       value={draft} disabled={sending||!ready||aiBusy} aria-busy={aiBusy}
       onChange={e=>updateDraft(e.target.value)}/>
     {generation&&<div className="ai-feedback mb-3">
       <label className="text-xs muted" htmlFor={`feedback-${thread.id}`}>AI에 요청할 수정 사항 (선택)</label>
       <div className="flex flex-wrap items-center gap-2">
         <div className="min-w-0 grow basis-48">
           <Input id={`feedback-${thread.id}`} value={feedback} disabled={aiBusy||sending} maxLength={1200}
             onChange={e=>setFeedback(e.target.value)} placeholder="예: 더 짧고 친근하게 작성해 줘"/>
         </div>
         <div className="ml-auto">{generateButton}</div>
       </div>
       <details className="text-sm min-w-0">
         <summary className="cursor-pointer text-xs text-zinc-500">
           AI 기록{requests.length>0?` · 수정 요청 ${requests.length}건`:''}
           {generation.revisionReport&&generation.revisionReport.status!=='applied'&&<span className="ml-2 text-amber-800">반영 여부 확인 필요</span>}
         </summary>
         <div className="mt-3 space-y-3">
           <div className="flex flex-wrap gap-2">
             {history.map((item,index)=><React.Fragment key={index}>
               {item.before&&<button type="button" className="history-pill" disabled={aiBusy||sending}
                 onClick={()=>{if(item.before)restoreVersion(item.before)}}><RotateCcw size={12}/> {index+1}차 생성 전 작성본</button>}
               <button type="button" className="history-pill" disabled={aiBusy||sending}
                 onClick={()=>restoreVersion(aiVersion(item),item)}><RotateCcw size={12}/> AI 초안 {index+1}</button>
             </React.Fragment>)}
           </div>
           <span className="tiny-info">입력 {generation.usage.inputTokens.toLocaleString('ko-KR')} · 출력 {generation.usage.outputTokens.toLocaleString('ko-KR')} 토큰</span>
           {requests.length>0&&<ol className="list-decimal pl-5 whitespace-pre-wrap [overflow-wrap:anywhere]">
             {requests.map((request,index)=><li key={index}>{request}</li>)}
           </ol>}
           {generation.revisionReport&&<div className={`ai-revision-report ${generation.revisionReport.status}`} role="status" aria-live="polite"><div className="ai-revision-report-title">{generation.revisionReport.status==='applied'?<CheckCircle2 size={16}/>:generation.revisionReport.status==='unverified'?<Info size={16}/>:<AlertTriangle size={16}/>}<strong>{generation.revisionReport.status==='applied'?(generation.revisionReport.source==='automatic'?'수정 요청 적용 확인':'수정 요청 적용 — AI 검토'):generation.revisionReport.status==='partial'?'수정 요청 일부만 반영':generation.revisionReport.status==='not_applied'?'수정 요청 미반영':'수정 요청 반영 여부 확인 필요'}</strong></div><p>{generation.revisionReport.reason}</p><div className="ai-revision-report-request">요청: {generation.revisionReport.request}</div>{generation.revisionReport.source==='ai'&&<small>AI 비교 검토 결과이며, 최종 반영 여부는 답글을 직접 확인해 주세요.</small>}</div>}
           <button type="button" className="text-xs underline muted" disabled={aiBusy||sending} onClick={resetRecommendations}>추천 기록 초기화</button>
         </div>
       </details>
     </div>}
     <div className="flex items-center justify-between gap-2 flex-wrap"><span className="tiny-info">입력 내용 자동 저장</span><div className="flex items-center gap-2">{!generation&&generateButton}<Button size="sm" disabled={sending||aiBusy||!ready||!draft.trim()||!thread.canReply||!current.pending} onClick={()=>void send()}>{sending?<RefreshCw size={14} className="animate-spin"/>:<Send size={14}/>} 등록</Button></div></div>{error&&<p className="error-text mt-2" role="alert">{error}</p>}{doneMessage&&<p className="success-text mt-2" role="status">{doneMessage}</p>}{!current.pending&&<p className="tiny-info">이 스레드는 답글 완료 상태입니다. 기존 내 답글은 위의 대화 내역에서 수정하거나 삭제할 수 있습니다.</p>}{!thread.canReply&&<p className="error-text">현재 YouTube에서 이 댓글에 답글을 등록할 수 없습니다.</p>}</div>}
   {thread.excluded&&error&&<p role="alert">{error}</p>}
 </article>;
});
