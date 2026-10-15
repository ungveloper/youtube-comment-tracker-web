'use client';
import {useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {ChevronRight,MessageCircle,X} from 'lucide-react';
import {useTracker} from './tracker-provider';
import {threadStatus} from '@/lib/thread-logic';
import {hasChannelReply,formatCount} from '@/lib/comment-views';
import type {Thread} from '@/lib/types';

type Notice={target:string;count:number};
const noticeKey=(channelId:string)=>`ytct:pendingNotice:${channelId}`;
const deliveredKey=(channelId:string)=>`ytct:notified:${channelId}`;
function readNotice(channelId:string):Notice|null{
 try{
  const value=JSON.parse(sessionStorage.getItem(noticeKey(channelId))||'null') as Notice|null;
  return value&&typeof value.target==='string'&&value.target.length>0&&Number.isInteger(value.count)&&value.count>0?value:null;
 }catch{return null;}
}
function readDelivered(channelId:string):string[]{
 try{
  const value=JSON.parse(sessionStorage.getItem(deliveredKey(channelId))||'[]') as unknown;
  return Array.isArray(value)?value.filter((id):id is string=>typeof id==='string'):[];
 }catch{return [];}
}
function recentActivity(thread:Thread|undefined){return thread?Date.parse(thread.replies.at(-1)?.publishedAt||thread.top.publishedAt)||0:0;}

// Mounted by Shell on every route. The notice survives sidebar navigation and page refresh
// within this browser tab; only the destination button or X acknowledges it.
export function NewCommentNotice(){
 const t=useTracker();const router=useRouter();const route=usePathname();
 const [notice,setNotice]=useState<Notice|null>(null);
 const [noticeChannel,setNoticeChannel]=useState('');
 useEffect(()=>{
  const channelId=t.channel?.id;
  if(!channelId){setNotice(null);setNoticeChannel('');return;}
  const restored=readNotice(channelId);
  const delivered=readDelivered(channelId);
  const stillNew=new Set(delivered.filter(id=>t.newIds.has(id)));
  const byId=new Map(t.threads.map(th=>[th.id,th]));
  const arrived=[...t.newIds].filter(id=>!stillNew.has(id)&&byId.has(id));
  sessionStorage.setItem(deliveredKey(channelId),JSON.stringify([...stillNew,...arrived].slice(-500)));
  if(!arrived.length){
   // Restore only when mounting or changing channels; never resurrect a dismissed notice.
   if(noticeChannel!==channelId){setNotice(restored);setNoticeChannel(channelId);}
   return;
  }
  const target=arrived.sort((a,b)=>recentActivity(byId.get(b))-recentActivity(byId.get(a)))[0];
  if(!target)return;
  const next={target,count:(restored?.count||0)+arrived.length};
  sessionStorage.setItem(noticeKey(channelId),JSON.stringify(next));
  setNotice(next);setNoticeChannel(channelId);
 },[t.channel?.id,t.newIds,t.threads,noticeChannel]);
 const dismiss=()=>{
  if(t.channel?.id)sessionStorage.removeItem(noticeKey(t.channel.id));
  setNotice(null);
 };
 const openNewComment=()=>{
  if(!notice)return;
  const id=notice.target;
  const current=t.threads.find(th=>th.id===id);
  const destination=current&&!threadStatus(current,t.channel?.id||'').pending&&hasChannelReply(current,t.channel?.id||'')?'/answered':'/';
  sessionStorage.setItem('ytct:focusThread',id);
  localStorage.setItem('ytct:lastView',destination);
  dismiss();
  if(route===destination)window.dispatchEvent(new Event('ytct:focus-thread'));
  else router.push(destination);
 };
 if(!notice||!t.connected)return null;
 return <div className="toast toast-interactive new-comment-toast" role="status" aria-live="polite">
  <button type="button" className="toast-main" onClick={openNewComment} aria-label="새 댓글로 이동"><MessageCircle size={18}/><span className="toast-message">{`새로운 댓글 또는 대댓글 ${formatCount(notice.count)}건이 발견되었습니다.\n눌러서 해당 댓글 확인하기`}</span><ChevronRight size={17}/></button>
  <button className="toast-dismiss" type="button" aria-label="알림 닫기" onClick={dismiss}><X size={14}/></button>
 </div>;
}
