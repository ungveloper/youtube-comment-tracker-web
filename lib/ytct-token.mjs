// An exclusion belongs only to this exact conversation revision.
export function revision(channel,thread){
  return JSON.stringify([channel,thread.id,thread.top.id,
    thread.replies.map(r=>[r.id,r.publishedAt]).sort(([a],[b])=>a<b?-1:a>b?1:0)]);
}
export async function fingerprint(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
