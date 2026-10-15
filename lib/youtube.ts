import type {Channel,Comment,Thread,Video,ApiPage} from './types';
const BASE='https://www.googleapis.com/youtube/v3';
let cachedToken:{value:string;expires:number}|null=null;
export class ApiError extends Error {constructor(message:string,public status=500,public code='external_error'){super(message)}}
async function accessToken(){
  if(cachedToken&&Date.now()<cachedToken.expires)return cachedToken.value;
  const {YOUTUBE_CLIENT_ID:id,YOUTUBE_CLIENT_SECRET:secret,YOUTUBE_REFRESH_TOKEN:refresh}=process.env;
  if(!id||!secret||!refresh)throw new ApiError('YouTube OAuth 환경변수가 설정되지 않았습니다. npm run setup:youtube 안내를 확인하세요.',503,'youtube_not_configured');
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:id,client_secret:secret,refresh_token:refresh,grant_type:'refresh_token'}),cache:'no-store'});
  const json=await response.json();
  if(!response.ok||!json.access_token)throw new ApiError('YouTube OAuth 인증을 갱신하지 못했습니다. Refresh Token과 Google Cloud 설정을 확인하세요.',401,'oauth_refresh_failed');
  cachedToken={value:json.access_token,expires:Date.now()+Math.max(0,(json.expires_in||3600)-90)*1000};return cachedToken.value;
}
export async function youtube(path:string,params:Record<string,string|number|undefined>={},init?:RequestInit):Promise<any>{
  const url=new URL(`${BASE}/${path}`);
  Object.entries(params).forEach(([key,value])=>{if(value!==undefined&&value!=='')url.searchParams.set(key,String(value));});
  const method=(init?.method||'GET').toUpperCase();
  const token=await accessToken();
  // Do not replay writes: retry only safe reads when YouTube may be transiently unavailable.
  const maxAttempts=method==='GET'?2:1;
  for(let attempt=1;attempt<=maxAttempts;attempt++){
    let response:Response;
    try{response=await fetch(url,{...init,headers:{Authorization:`Bearer ${token}`,...init?.headers},cache:'no-store'});}
    catch{
      if(attempt<maxAttempts){await new Promise(resolve=>setTimeout(resolve,350));continue;}
      throw new ApiError('YouTube 서버에 연결할 수 없습니다. 네트워크 상태를 확인하세요.',503,'network_error');
    }
    let json:any={};try{json=await response.json()}catch{}
    if(response.ok)return json;
    const reason=json?.error?.errors?.[0]?.reason||json?.error?.status||'api_error';
    const retryable=reason==='processingFailure'&&response.status===400||response.status===429||[500,502,503,504].includes(response.status);
    if(attempt<maxAttempts&&retryable){await new Promise(resolve=>setTimeout(resolve,350));continue;}
    // Log only endpoint, method, parameter names and error category: never tokens or comment text.
    console.warn('YouTube Data API failure', {endpoint:path,method,status:response.status,reason,parameterNames:[...url.searchParams.keys()]});
    const context=path==='commentThreads'?(params.videoId?'영상별 댓글':params.allThreadsRelatedToChannelId?'전체 댓글':'댓글 스레드'):path==='comments'?'대댓글':'채널 데이터';
    const message=reason==='quotaExceeded'||reason==='dailyLimitExceeded'?'YouTube API 할당량이 소진되었습니다. 초기화 이후 다시 시도하세요.':reason==='commentsDisabled'?'이 영상은 댓글이 비활성화되어 있습니다.':reason==='processingFailure'?`YouTube ${context} 조회 중 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요. 반복되면 서버 로그의 요청 종류를 확인해 주세요.`:response.status===401?'YouTube OAuth 인증이 만료되었습니다. 재인증이 필요합니다.':response.status===403?'YouTube API 접근 권한 또는 할당량을 확인하세요.':response.status===404?'YouTube에서 요청한 댓글 또는 영상을 찾지 못했습니다.':`YouTube API 오류 (${response.status}, ${reason})`;
    throw new ApiError(message,response.status,reason);
  }
  throw new ApiError('YouTube 데이터 처리에 실패했습니다.',503,'youtube_error');
}
export function safeError(error:unknown){if(error instanceof ApiError)return {error:error.message,code:error.code,status:error.status};return {error:'요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.',code:'internal_error',status:500};}
// A full import calls ownChannel for every page; avoid repeated channels.list quota charges.
// Cache is process-local and keyed to the configured ID (not a cross-user credential cache).
let ownChannelCache:{expectedId:string;channel:Channel;expiresAt:number}|undefined;
export async function ownChannel():Promise<Channel>{
  const expectedId=process.env.YOUTUBE_CHANNEL_ID?.trim();
  if(!expectedId)throw new ApiError('서버 환경변수 YOUTUBE_CHANNEL_ID를 설정해 주세요.',503,'channel_id_missing');
  if(ownChannelCache?.expectedId===expectedId&&ownChannelCache.expiresAt>Date.now())return ownChannelCache.channel;
  const json=await youtube('channels',{part:'snippet,contentDetails,statistics',mine:'true',maxResults:50});
  const items=json.items||[];
  const item=items.find((it:any)=>it.id===expectedId);
  if(!item)throw new ApiError('OAuth 채널과 YOUTUBE_CHANNEL_ID가 일치하지 않습니다.',403,'channel_mismatch');
  const channel={id:item.id,title:item.snippet?.title||'YouTube Channel',avatar:item.snippet?.thumbnails?.high?.url||item.snippet?.thumbnails?.medium?.url||item.snippet?.thumbnails?.default?.url||'',videoCount:Number(item.statistics?.videoCount||0),uploadsId:item.contentDetails?.relatedPlaylists?.uploads||''};
  ownChannelCache={expectedId,channel,expiresAt:Date.now()+5*60*1000};
  return channel;
}
export function extractChannelInput(input:string){
  const raw=input.trim();if(/^UC[\w-]{22}$/.test(raw))return {kind:'id',value:raw};
  if(/^@[\w.\-]{2,100}$/.test(raw))return {kind:'handle',value:raw};
  try{const u=new URL(raw.startsWith('youtube.com')||raw.startsWith('www.youtube.com')?`https://${raw}`:raw);if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(u.host))return null;const parts=u.pathname.split('/').filter(Boolean);if(parts[0]==='channel'&&parts[1])return {kind:'id',value:parts[1]};if(parts[0]?.startsWith('@'))return {kind:'handle',value:parts[0]};if(parts[0]==='user'&&parts[1])return {kind:'username',value:parts[1]};}catch{}return null;
}
export async function assertInputChannel(input:string,channel:Channel){const parsed=extractChannelInput(input);if(!parsed)throw new ApiError('지원하는 채널 URL, @핸들 또는 UC 채널 ID를 입력하세요.',400,'invalid_channel');let result=parsed.value;if(parsed.kind!=='id'){const params=parsed.kind==='handle'?{forHandle:parsed.value}:{forUsername:parsed.value};const json=await youtube('channels',{part:'id',...params});result=json.items?.[0]?.id||'';}if(result!==channel.id)throw new ApiError('입력한 채널과 OAuth로 연결한 채널이 다릅니다.',403,'channel_mismatch');return channel;}
export async function videosPage(channel:Channel,pageToken?:string):Promise<ApiPage<Video>>{
  const playlist=await youtube('playlistItems',{part:'snippet,contentDetails',playlistId:channel.uploadsId,maxResults:50,pageToken});
  const source=(playlist.items||[]).filter((it:any)=>it.contentDetails?.videoId);
  const ids=source.map((it:any)=>it.contentDetails.videoId as string);
  // Playlist snippet thumbnails are often only 320x180. Ask videos.list for the
  // best resolution actually published by YouTube; never hardcode a maxres URL.
  let detailed=new Map<string,any>();
  let quotaUnits=1;
  if(ids.length){
    try{
      const response=await youtube('videos',{part:'snippet',id:ids.join(',')});
      detailed=new Map((response.items||[]).map((video:any)=>[video.id,video.snippet]));
      quotaUnits+=1;
    }catch(error){
      // A thumbnail upgrade should not hide otherwise accessible videos.
      console.warn('Unable to retrieve high-resolution video thumbnails:',error instanceof Error?error.message:'YouTube API error');
    }
  }
  const items=source.map((it:any)=>{
    const id=it.contentDetails.videoId as string;
    const snippet=detailed.get(id)||it.snippet||{};
    const thumbs=snippet.thumbnails||{};
    const fallback=it.snippet?.thumbnails||{};
    return {
      id,
      title:snippet.title||it.snippet?.title||'제목 없음',
      description:snippet.description||it.snippet?.description||'',
      publishedAt:it.contentDetails?.videoPublishedAt||it.snippet?.publishedAt||'',
      thumbnail:thumbs.maxres?.url||thumbs.standard?.url||thumbs.high?.url||thumbs.medium?.url||fallback.maxres?.url||fallback.standard?.url||fallback.high?.url||fallback.medium?.url||fallback.default?.url||'',
      channelId:channel.id,
    } satisfies Video;
  });
  return {items,nextPageToken:playlist.nextPageToken,total:channel.videoCount,quotaUnits};
}
export function commentFrom(raw:any):Comment {const s=raw.snippet||{};return {id:raw.id,parentId:s.parentId,author:s.authorDisplayName||'이름 없음',authorChannelId:s.authorChannelId?.value||'',authorAvatar:s.authorProfileImageUrl||'',text:s.textOriginal??s.textDisplay??'',publishedAt:s.publishedAt||'',updatedAt:s.updatedAt||s.publishedAt||'',likeCount:s.likeCount||0};}
export async function repliesAll(parentId:string):Promise<Comment[]> {
  const seen=new Map<string,Comment>();let pageToken: string|undefined;let pages=0;
  do {const page=await youtube('comments',{part:'snippet',parentId,maxResults:100,pageToken,textFormat:'plainText'});for(const raw of page.items||[])seen.set(raw.id,commentFrom(raw));pageToken=page.nextPageToken;pages++;if(pages>250)throw new ApiError('대댓글이 너무 많아 현재 요청에서 전체를 수집하지 못했습니다.',503,'reply_limit');}while(pageToken);
  return [...seen.values()].sort((a,b)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt));
}
async function concurrent<T,R>(values:T[],limit:number,handler:(v:T)=>Promise<R>):Promise<R[]>{const results:R[]=Array(values.length);let index=0;await Promise.all(Array.from({length:Math.min(limit,values.length)},async()=>{while(index<values.length){const at=index++;results[at]=await handler(values[at]);}}));return results;}
export async function threadsPage(channel:Channel,opts:{videoId?:string;pageToken?:string;maxResults?:number}):Promise<ApiPage<Thread>>{
  const params:Record<string,string|number|undefined>={part:'snippet,replies',order:'time',maxResults:opts.maxResults||15,pageToken:opts.pageToken,textFormat:'plainText'};
  if(opts.videoId)params.videoId=opts.videoId;else params.allThreadsRelatedToChannelId=channel.id;
  const json=await youtube('commentThreads',params);
  const source=(json.items||[]).filter((raw:any)=>raw.snippet?.videoId);
  const items=await concurrent(source,4,async(raw:any)=>{
    const count=raw.snippet.totalReplyCount||0;
    const subset=(raw.replies?.comments||[]).map(commentFrom);
    const replies=count>subset.length?await repliesAll(raw.snippet.topLevelComment.id):subset.sort((a:Comment,b:Comment)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt));
    return {id:raw.id,videoId:raw.snippet.videoId,top:commentFrom(raw.snippet.topLevelComment),replies,totalReplyCount:count,checkedAt:Date.now(),canReply:raw.snippet.canReply!==false} satisfies Thread;
  });
  return {items,nextPageToken:json.nextPageToken,quotaUnits:1+source.filter((it:any)=>it.snippet.totalReplyCount>(it.replies?.comments?.length||0)).length};
}
export async function verifyOwnedReply(replyId:string,channelId:string){const json=await youtube('comments',{part:'snippet',id:replyId,textFormat:'plainText'});const reply=json.items?.[0];if(!reply)throw new ApiError('답글을 찾을 수 없습니다.',404,'not_found');if(reply.snippet?.authorChannelId?.value!==channelId)throw new ApiError('내 채널이 작성한 답글만 수정하거나 삭제할 수 있습니다.',403,'not_owned');return commentFrom(reply);}
export async function recheckThreads(_channel:Channel,ids:string[]):Promise<{items:{id:string;replies:Comment[]}[];quotaUnits:number}> {
  const unique=[...new Set(ids)].filter(id=>/^[A-Za-z0-9_.-]{3,200}$/.test(id)).slice(0,10);
  if(!unique.length)return {items:[],quotaUnits:0};
  // The commentThreads.list id filter is restricted to legacy Google+ comments.
  // Fetch current replies by supported comments.list?parentId instead of id filters.
  // The authenticated client merges replies into its already-verified owned threads.
  const checked=await concurrent(unique,3,async id=>{
    try{return {id,replies:await repliesAll(id)};}
    catch(error){
      // A cached thread may have been deleted on YouTube; do not abort the whole batch.
      if(error instanceof ApiError&&error.status===404)return null;
      throw error;
    }
  });
  const items=checked.filter((item):item is {id:string;replies:Comment[]}=>item!==null);
  // One or more 1-unit requests per comment, depending on its reply-page count.
  return {items,quotaUnits:unique.length};
}
