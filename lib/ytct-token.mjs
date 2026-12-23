// An exclusion belongs only to this exact conversation revision.
export function revision(channel,thread){
  return JSON.stringify([channel,thread.id,thread.top.id,
    thread.replies.map(r=>[r.id,r.publishedAt]).sort(([a],[b])=>a<b?-1:a>b?1:0)]);
}
export async function fingerprint(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}

// Only viewer messages after the latest channel reply are actionable.
// Older installations stored one hash per entire conversation revision.
export function pendingIds(thread,channel){
  if(!channel||thread.top.authorChannelId===channel)return [];
  const own=thread.replies.filter(r=>r.authorChannelId===channel);
  const cutoff=own.length?Math.max(...own.map(r=>Date.parse(r.publishedAt))):null;
  return (cutoff===null?[thread.top,...thread.replies]:thread.replies)
    .filter(c=>c.authorChannelId!==channel&&(cutoff===null||Date.parse(c.publishedAt)>cutoff))
    .map(c=>c.id);
}
export function itemKey(channel,thread,id){
  return JSON.stringify(['message-v1',channel,thread.id,id]);
}
export function exclusionKeys(channel,thread){
  const ids=pendingIds(thread,channel);
  return ids.length?[revision(channel,thread),...ids.map(id=>itemKey(channel,thread,id))]:[];
}
export function withExclusions(thread,channel,lookup,tokens){
  const ids=pendingIds(thread,channel);
  if(!ids.length)return thread;
  if(tokens.has(lookup.get(revision(channel,thread)))){
    return {...thread,excluded:true,legacyExclusion:true,excludedIds:ids};
  }
  const excludedIds=ids.filter(id=>tokens.has(lookup.get(itemKey(channel,thread,id))));
  return excludedIds.length?{...thread,excludedIds,excluded:excludedIds.length===ids.length}:thread;
}
