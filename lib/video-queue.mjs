// Waiting videos and the open panel use the same unfiltered thread counts.
export function shouldCloseWaitingVideo(tab,selected,counts){
  return tab==='unanswered' && !!selected && !counts.has(selected);
}

// Keep new viewer activity even if the insert response was based on an earlier list.
export function includePosted(replies,posted){
  if(!posted?.id||replies.some(r=>r.id===posted.id))return replies;
  return [...replies,posted].sort((a,b)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt));
}

// A read already in flight can be older than a successful insert. Restore only
// the confirmed channel reply from current state; never discard newer questions.
export function protectPosted(incoming,previous,guard,now){
  if(!guard||guard.until<=now||!previous)return incoming;
  const posted=previous.replies.find(r=>r.id===guard.id);
  const replies=includePosted(incoming.replies,posted);
  return replies===incoming.replies?incoming:{...incoming,replies,totalReplyCount:Math.max(incoming.totalReplyCount,replies.length)};
}

// Collapse bursts of actions per video; never run two action checks for one video together.
export function videoChecks(refresh,delay=600){
  const tasks=new Map();
  function request(videoId){
    const old=tasks.get(videoId);
    if(old?.running){old.again=true;return}
    if(old)clearTimeout(old.timer);
    const job={running:false,again:false,timer:setTimeout(async()=>{
      job.running=true;
      try{await refresh(videoId)}finally{
        if(tasks.get(videoId)===job){
          tasks.delete(videoId);
          if(job.again)request(videoId);
        }
      }
    },delay)};
    tasks.set(videoId,job);
  }
  return {request,clear(){for(const job of tasks.values())clearTimeout(job.timer);tasks.clear()}};
}
