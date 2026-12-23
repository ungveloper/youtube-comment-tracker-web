import {includePosted} from '@/lib/video-queue.mjs';
import {store} from '@/lib/ytct-store';
import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/auth';import {ownChannel,repliesAll,verifyOwnedReply,youtube,safeError,ApiError,commentFrom} from '@/lib/youtube';
import {threadStatus} from '@/lib/thread-logic';
const locks=new Set<string>();
export async function POST(req:NextRequest){const denied=await guard(req,true);if(denied)return denied;
  let key='';try{
    const body=await req.json();const {action,parentId,replyId,text}=body as Record<string,unknown>;
    if(!['create','update','delete'].includes(String(action)))throw new ApiError('지원하지 않는 답글 작업입니다.',400);
    if(action==='create'&&(typeof parentId!=='string'||!parentId))throw new ApiError('원댓글 ID가 없습니다.',400);
    if(action!=='create'&&(typeof replyId!=='string'||!replyId))throw new ApiError('답글 ID가 없습니다.',400);
    if(action!=='delete'&&(typeof text!=='string'||!text.trim()||text.length>10000))throw new ApiError('답글 내용을 1~10,000자로 입력하세요.',400);
    const channel=await ownChannel();key=String(parentId||replyId);
    if(locks.has(key))throw new ApiError('같은 댓글에 대한 다른 작업이 진행 중입니다.',409,'duplicate_request');locks.add(key);
    let result:any;
    let createdReplies:Awaited<ReturnType<typeof repliesAll>>|undefined;
    let video=typeof body.videoId==='string'?body.videoId:'';
    const db=store(channel.id);
    const failure='YouTube 처리는 완료됐지만 학습 DB 반영에 실패했습니다. 답글을 다시 등록하지 마세요. 설정에서 학습 기록을 확인하세요.';
    if(action==='create'){
      const full=await repliesAll(String(parentId));
      // Prevent re-posting same text if a previous request actually succeeded despite a network error.
      const duplicate=full.find(r=>r.authorChannelId===channel.id&&r.text.trim()===String(text).trim()&&Date.now()-Date.parse(r.publishedAt)<5*60000);
      if(duplicate)return NextResponse.json({ok:true,duplicate:true,reply:duplicate,replies:full});
      // Validate parent thread belongs to authorized channel (against guessed IDs).
      const match=await youtube('commentThreads',{part:'snippet',id:String(parentId)});
      const original=match.items?.[0];if(!original||original.snippet?.channelId!==channel.id)throw new ApiError('인증 채널의 댓글이 아닙니다.',403,'channel_mismatch');
      // If it is already answered since last refresh, reject a stale tab's duplicate send.
      video=original.snippet.videoId;
      const current=threadStatus({id:String(parentId),videoId:original.snippet.videoId,top:commentFrom(original.snippet.topLevelComment),replies:full,totalReplyCount:full.length,checkedAt:Date.now(),canReply:true},channel.id);
      if(!current.pending)throw new ApiError('이미 답글 처리가 완료된 댓글입니다. 최신 목록을 확인하세요.',409,'already_answered');
      result=await youtube('comments',{part:'snippet'},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({snippet:{parentId,textOriginal:String(text).trim()}})});
      if(result?.id){
        const saved=commentFrom(result);
        const posted={...saved,parentId:String(parentId),authorChannelId:channel.id,
          author:saved.author||channel.title,text:String(text).trim(),
          publishedAt:saved.publishedAt||new Date().toISOString()};
        createdReplies=includePosted(full,posted);
      }
    }else{
      let existing:Awaited<ReturnType<typeof verifyOwnedReply>>;
      try{existing=await verifyOwnedReply(String(replyId),channel.id);}catch(error){
        // Idempotent deletion for a stale UI: never assert success until
        // we verify the parent belongs to our channel and the reply is absent.
        if(action==='delete'&&error instanceof ApiError&&error.status===404&&typeof parentId==='string'){
          const parent=await youtube('commentThreads',{part:'snippet',id:parentId});
          if(parent.items?.[0]?.snippet?.channelId!==channel.id)throw new ApiError('인증 채널의 댓글이 아닙니다.',403,'channel_mismatch');
          const remaining=await repliesAll(parentId);
          if(remaining.some(reply=>reply.id===replyId))throw error;
          const warning=await db.remove(replyId as string).then(()=>undefined,()=>failure);
          return NextResponse.json({ok:true,alreadyRemoved:true,replies:remaining,warning});
        }
        throw error;
      }
      if(action==='update')result=await youtube('comments',{part:'snippet'},{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:replyId,snippet:{textOriginal:String(text).trim()}})});
      else{
        try{await youtube('comments',{id:String(replyId)},{method:'DELETE'});}catch(error){
          // A stale browser tab may point to a reply that was already removed elsewhere.
          // We verified ownership above, so a subsequent 404 can safely mean success.
          if(!(error instanceof ApiError&&error.status===404))throw error;
        }
        result={deleted:true,id:replyId};
      }
      key=existing.parentId||key;
    }
    // Do not fail or retry a successful YouTube write when the separate database is unavailable.
    let warning:string|undefined;
    try{
      if(action==='delete')await db.remove(String(replyId));
      else{
        const id=action==='create'?result?.id:replyId;
        if(!id)throw Error('Missing reply identifier');
        const initial=action==='create'&&typeof body.appliedDraft==='string'?body.appliedDraft.slice(0,10000):'';
        await db.record(String(id),video,String(text).trim(),initial,action==='update');
      }
    }catch{warning=failure}
    const actualParent=String(parentId||result?.snippet?.parentId||'');
    // The mutation has already succeeded. A failed post-write read must not report
    // the successful delete/update as a failed mutation and cause duplicate retries.
    let replies=createdReplies;
    let refreshRequired=false;
    if(actualParent&&!createdReplies){try{replies=await repliesAll(actualParent);}catch{refreshRequired=true;}}
    return NextResponse.json({ok:true,warning,reply:result?.id?{id:result.id}:result,replies,refreshRequired});
  }catch(e){const x=safeError(e);return NextResponse.json({error:x.error,code:x.code},{status:x.status})}finally{if(key)locks.delete(key)}
}
