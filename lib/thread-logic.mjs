/** Pure business logic: threads, not individual sub-replies, are the work units. */
export function threadStatus(thread, channelId) {
  if (!channelId || !thread?.top) return { pending: false, newReplies: 0, reason: 'unknown' };
  if (thread.excluded) return { pending:false, newReplies:0, reason:"excluded" };
  if (thread.top.authorChannelId === channelId) return { pending: false, newReplies: 0, reason: 'own-thread' };
  const replies = (thread.replies || []).filter(r=>!thread.excludedIds?.includes(r.id)).sort((a,b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
  const own = replies.filter(reply => reply.authorChannelId === channelId);
  if (!own.length) return { pending: true, newReplies: replies.filter(r => r.authorChannelId !== channelId).length, reason: 'never-replied' };
  const latestOwn = Math.max(...own.map(r => Date.parse(r.publishedAt)));
  const newer = replies.filter(r => r.authorChannelId !== channelId && Date.parse(r.publishedAt) > latestOwn);
  return { pending: newer.length > 0, newReplies: newer.length, reason: newer.length ? 'follow-up' : 'answered' };
}
export function stats(videos, threads, channelId, complete=false) {
  const pendingThreads = threads.filter(t => threadStatus(t,channelId).pending);
  return { videos: videos.length, pendingVideos: new Set(pendingThreads.map(t=>t.videoId)).size, pendingThreads: pendingThreads.length, complete };
}
function normalized(text) {return String(text||'').toLocaleLowerCase().replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();}
export function scoreSimilarity(a,b) {
  const aa = new Set(normalized(a).split(' ').filter(w=>w.length>1));
  const bb = new Set(normalized(b).split(' ').filter(w=>w.length>1));
  if(!aa.size || !bb.size) return 0;
  let common=0; for(const w of aa) if(bb.has(w)) common++;
  return common/Math.sqrt(aa.size*bb.size);
}
/** Prefer existing answers on the same video, then semantically adjacent lexical matches. */
export function findExamples(threads, channelId, videoId, question, limit=20) {
  const pairs=[];
  for (const thread of threads) {
    const conversation = [thread.top,...thread.replies].sort((a,b)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt));
    for(let i=1;i<conversation.length;i++) {
      const reply=conversation[i];
      if(reply.authorChannelId!==channelId) continue;
      const prior=conversation.slice(0,i).reverse().find(r=>r.authorChannelId!==channelId);
      if(!prior) continue;
      const score=scoreSimilarity(question,prior.text);
      pairs.push({question:prior.text.slice(0,1000),answer:reply.text.slice(0,1300),videoId:thread.videoId,score,time:Date.parse(reply.publishedAt)||0});
    }
  }
  return pairs.sort((a,b)=>
    Number(b.videoId===videoId)-Number(a.videoId===videoId) ||
    b.score-a.score || b.time-a.time
  ).slice(0,Math.min(20,Math.max(1,limit))).map(({question,answer,videoId})=>({question,answer,videoId}));
}
export function searchThreads(threads, query, videos) {
  const term=normalized(query); if(!term) return threads;
  const titles=new Map(videos.map(v=>[v.id,normalized(v.title)]));
  return threads.filter(t=>[t.top.author,t.top.text,...t.replies.flatMap(r=>[r.author,r.text]),titles.get(t.videoId)||''].some(s=>normalized(s).includes(term)));
}
