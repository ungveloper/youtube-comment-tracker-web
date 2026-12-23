'use client';
import {useEffect} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {useTracker} from './tracker-provider';
import {threadStatus} from '@/lib/thread-logic';
import {hasChannelReply,formatCount} from '@/lib/comment-views';
import {notify} from './ytct-toast';

export function NewCommentNotice(){
 const t=useTracker();const router=useRouter();const route=usePathname();
 useEffect(()=>{
   const channel=t.channel?.id;
   if(!channel||!t.work.ready||t.work.offline||!t.newEvents.length)return;
   const key='ytct:notified:v3:'+channel;
   let delivered=new Set<string>();
   try{delivered=new Set(JSON.parse(sessionStorage.getItem(key)||'[]'))}catch{}
   const byId=new Map(t.threads.map(th=>[th.id,th]));
   const fresh=t.newEvents.filter(e=>byId.has(e.threadId)&&!delivered.has(e.id));
   if(!fresh.length)return;
   fresh.forEach(e=>delivered.add(e.id));
   sessionStorage.setItem(key,JSON.stringify([...delivered].slice(-1000)));
   const arrived=fresh.filter(e=>!byId.get(e.threadId)?.excludedIds?.includes(e.id))
     .sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
   if(!arrived.length)return;
   const id=arrived[0].threadId;
   const current=byId.get(id);
   const destination=current&&!threadStatus(current,channel).pending&&hasChannelReply(current,channel)?'/answered':'/';
   notify({key:'new',message:'새 댓글 또는 대댓글 '+formatCount(arrived.length)+'건',label:'확인하기',run:()=>{
     sessionStorage.setItem('ytct:focusThread',id);
     localStorage.setItem('ytct:lastView',destination);
     if(route===destination)window.dispatchEvent(new Event('ytct:focus-thread'));
     else router.push(destination);
   }});
 },[t.channel?.id,t.newEvents,t.threads,t.work.ready,t.work.offline,route,router]);
 return null;
}
