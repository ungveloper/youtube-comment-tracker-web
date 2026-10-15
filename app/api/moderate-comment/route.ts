import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/auth';
import {ApiError,ownChannel,safeError,youtube} from '@/lib/youtube';

const inFlight=new Set<string>();
const validCommentId=(value:unknown):value is string=>typeof value==='string'&&/^[a-zA-Z0-9_.-]{3,200}$/.test(value);
const validVideoId=(value:unknown):value is string=>typeof value==='string'&&/^[a-zA-Z0-9_-]{11}$/.test(value);

// A channel owner cannot permanently delete a viewer's comment using comments.delete.
// The supported moderation operation is comments.setModerationStatus(rejected).
export async function POST(req:NextRequest){
  const denied=await guard(req,true);if(denied)return denied;
  let lock='';
  try{
    const body=await req.json() as Record<string,unknown>;
    const {commentId,videoId,parentId}=body;
    if(!validCommentId(commentId)||!validVideoId(videoId)||(parentId!==undefined&&!validCommentId(parentId)))
      throw new ApiError('댓글 ID 또는 영상 ID가 올바르지 않습니다.',400,'invalid_comment');
    const verifiedParentId=typeof parentId==='string'?parentId:undefined;
    const own=await ownChannel();
    lock=`${own.id}:${commentId}`;
    if(inFlight.has(lock))throw new ApiError('이 댓글을 이미 처리 중입니다.',409,'duplicate_request');
    inFlight.add(lock);

    // Check the actual comment, its parent and the video using remote YouTube data;
    // never assume user-submitted ids belong to the authorized channel.
    const target=await youtube('comments',{part:'snippet',id:commentId,textFormat:'plainText'});
    const comment=target.items?.find((item:{id:string})=>item.id===commentId);
    if(!comment)throw new ApiError('YouTube에서 댓글을 찾지 못했습니다. 이미 삭제되었을 수 있습니다.',404,'comment_not_found');
    const snippet=comment.snippet||{};
    if(snippet.authorChannelId?.value===own.id)throw new ApiError('내 채널의 댓글은 기존 답글 삭제 기능으로 처리해 주세요.',403,'own_comment');
    if((snippet.parentId||undefined)!==verifiedParentId)throw new ApiError('댓글의 대화 위치가 변경되었습니다. 목록을 갱신해 주세요.',409,'parent_mismatch');

    let actualVideoId=snippet.videoId as string|undefined;
    if(verifiedParentId){
      const parentResponse=await youtube('comments',{part:'snippet',id:verifiedParentId,textFormat:'plainText'});
      const parent=parentResponse.items?.find((item:{id:string})=>item.id===verifiedParentId);
      if(!parent||parent.snippet?.parentId)throw new ApiError('원댓글을 찾지 못했습니다.',404,'parent_not_found');
      actualVideoId=parent.snippet?.videoId;
      if(snippet.videoId&&snippet.videoId!==actualVideoId)throw new ApiError('댓글 영상 정보가 일치하지 않습니다.',403,'video_mismatch');
    }
    if(actualVideoId!==videoId)throw new ApiError('댓글이 선택된 영상에 속하지 않습니다.',403,'video_mismatch');
    const videos=await youtube('videos',{part:'snippet',id:videoId});
    if(!videos.items?.some((video:{id:string;snippet?:{channelId?:string}})=>video.id===videoId&&video.snippet?.channelId===own.id))
      throw new ApiError('인증된 채널의 영상에 있는 댓글만 숨길 수 있습니다.',403,'channel_mismatch');

    // This POST costs 50 YouTube quota units. It is never retried automatically.
    await youtube('comments/setModerationStatus',{id:commentId,moderationStatus:'rejected'},{method:'POST'});
    return NextResponse.json({ok:true,action:'rejected',commentId,parentId:verifiedParentId||null});
  }catch(e){const x=safeError(e);return NextResponse.json({error:x.error,code:x.code},{status:x.status});}
  finally{if(lock)inFlight.delete(lock)}
}
