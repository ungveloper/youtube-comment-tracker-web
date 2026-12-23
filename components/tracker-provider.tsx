'use client';
import {protectPosted,videoChecks} from '@/lib/video-queue.mjs';
import {useExclusions} from './use-exclusions';
import {ToastStack} from './ytct-toast';
import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import type {Channel,Thread,Video,ApiPage,Usage} from '@/lib/types';
import {api} from '@/lib/utils';
import {cacheKey,clearDrafts,loadSnapshot,storageDelete,storageSet} from '@/lib/client-store';
import {stats} from '@/lib/thread-logic';
import {removeModerated,withoutModerated} from '@/lib/moderation-state.mjs';
import {verifiedNewViewerEvents} from '@/lib/comment-freshness.mjs';
import type {VerifiedNewViewerEvent} from '@/lib/comment-freshness.mjs';
type Status={authorized:boolean;configured:boolean;youtubeReady?:boolean;aiReady?:boolean;defaultModel?:string;allowedModels?:string[]};
type SyncState={phase:string;videosFetched:number;threadsFetched:number;videosDone:boolean;threadsDone:boolean;working:boolean;quota:number;lastRun?:number};
type TrackerContextType={work:ReturnType<typeof useExclusions>;status:Status|null;booting:boolean;channel:Channel|null;connected:boolean;connecting:boolean;videos:Video[];threads:Thread[];sync:SyncState;error:string;newIds:Set<string>;newEvents:VerifiedNewViewerEvent[];sessionUsage:Usage&{calls:number};login:(password:string)=>Promise<void>;logout:()=>Promise<void>;retryChannel:()=>Promise<void>;refresh:()=>Promise<void>;refreshVideo:(videoId:string)=>Promise<void>;recheckVideo:(videoId:string)=>void;upsertThread:(threadId:string,replies:Thread['replies'],postedId?:string)=>void;moderateComment:(commentId:string,parentId?:string)=>void;clearCache:()=>Promise<void>;deleteDrafts:()=>Promise<void>;recordUsage:(u:Usage)=>void;markSeen:(id:string)=>void;};
const initialSync:SyncState={phase:'대기 중',videosFetched:0,threadsFetched:0,videosDone:false,threadsDone:false,working:false,quota:0};
const TrackerContext=createContext<TrackerContextType|null>(null);
const cacheDelay=750;
// Active-tab YouTube refresh cadence; initial sync and manual refresh remain immediate.
const AUTO_SYNC_INTERVAL_MS=60*1000;
// Reuse a recent complete snapshot, but check the latest page on every new tab.
// A cache miss alone must never be presented as new user activity.
const FULL_SYNC_REUSE_MS=60*60*1000;
const RECENT_THREAD_RECHECK_PER_MINUTE=2;
const MODERATION_HIDE_MS=30*24*60*60*1000;
function moderationKey(channelId:string){return `ytct:moderated:${channelId}`;}
function readModerated(channelId:string):Map<string,number>{
  try{const parsed=JSON.parse(localStorage.getItem(moderationKey(channelId))||'{}');const entries=Object.entries(parsed as Record<string,number>).filter(([id,until])=>/^[A-Za-z0-9_.-]{3,200}$/.test(id)&&typeof until==='number'&&until>Date.now());return new Map(entries);}catch{return new Map();}
}
export function TrackerProvider({children}:{children:React.ReactNode}){
  const queryClient=useQueryClient();const [status,setStatus]=useState<Status|null>(null);const [booting,setBooting]=useState(true);const [channel,setChannel]=useState<Channel|null>(null);const [connected,setConnected]=useState(false);const [connecting,setConnecting]=useState(false);
  const [videos,setVideos]=useState<Video[]>([]);const [threads,setThreads]=useState<Thread[]>([]);const [error,setError]=useState('');const [sync,setSync]=useState<SyncState>(initialSync);const [newIds,setNewIds]=useState<Set<string>>(new Set());const [newEvents,setNewEvents]=useState<VerifiedNewViewerEvent[]>([]);
  const [sessionUsage,setSessionUsage]=useState<Usage&{calls:number}>({inputTokens:0,outputTokens:0,totalTokens:0,model:'',calls:0});
  // Cache restoration is asynchronous. A real state transition is needed before starting the initial sync.
  const [hydratedChannelId,setHydratedChannelId]=useState('');
  const channelRef=useRef<Channel|null>(null);const connectedRef=useRef(false);const syncing=useRef(false);const started=useRef(false);const baseline=useRef(false);
  const postedGuards=useRef(new Map<string,{id:string;until:number}>());
  const hiddenModerated=useRef<Map<string,number>>(new Map());const currentThreads=useRef<Thread[]>([]);const currentVideos=useRef<Video[]>([]);const lastVerified=useRef(0);const lastFeedChecked=useRef(0);const deliveredActivity=useRef(new Set<string>());const firstForegroundCheck=useRef(false);const checkingRecent=useRef(false);const lastFullVerified=useRef(0);const shouldFullSync=useRef(true);const roundRobin=useRef(0);const pauseUntil=useRef(0);const clearedCache=useRef(false);const channelToken=useRef(0);
  const setVideosSafe=useCallback((updater:(prev:Video[])=>Video[])=>{const next=updater(currentVideos.current);currentVideos.current=next;setVideos(next)},[]);
  const setThreadsSafe=useCallback((updater:(prev:Thread[])=>Thread[])=>{const next=updater(currentThreads.current);currentThreads.current=next;setThreads(next)},[]);
  // NEW is produced by a verified foreground poll only. Cached/old comments and
  // manual thread refreshes must never generate an alert.
  const mergeThreads=useCallback((items:Thread[],notify=false,feedSince=0)=>{
    const hidden=new Set(hiddenModerated.current.keys());items=withoutModerated(items,hidden);
    const existing=new Map(withoutModerated(currentThreads.current,hidden).map(t=>[t.id,t]));
    const discoveries:VerifiedNewViewerEvent[]=[];
    const now=Date.now();
    for(const [key,g] of postedGuards.current)if(g.until<=now)postedGuards.current.delete(key);
    for(const raw of items){
      const previous=existing.get(raw.id);
      const item:Thread=protectPosted(raw,previous,postedGuards.current.get(raw.id),now);
      if(notify&&baseline.current){
        const since=previous?.checkedAt&&previous.checkedAt<=Date.now()?previous.checkedAt:feedSince;
        discoveries.push(...verifiedNewViewerEvents(previous,item,channelRef.current?.id||'',since));
      }
      existing.set(item.id,item);
    }
    setThreadsSafe(()=>[...existing.values()]);
    const unique=discoveries.filter(event=>{
      if(deliveredActivity.current.has(event.id))return false;
      deliveredActivity.current.add(event.id);return true;
    });
    if(unique.length){
      setNewIds(old=>new Set([...old,...unique.map(event=>event.threadId)]));
      setNewEvents(old=>[...old,...unique].slice(-200));
    }
    return unique.length;
  },[setThreadsSafe]);
  const mergeVideos=useCallback((items:Video[])=>{const map=new Map(currentVideos.current.map(v=>[v.id,v]));items.forEach(v=>map.set(v.id,v));setVideosSafe(()=>[...map.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)))},[setVideosSafe]);
  const loadChannel=useCallback(async()=>{const result=await api<{channel:Channel}>('/api/channel');channelRef.current=result.channel;setChannel(result.channel);return result.channel},[]);
  // Channel selection happens only on the server through YOUTUBE_CHANNEL_ID and OAuth.
  // Legacy browser channel selections no longer influence authorization.
  const retryChannel=useCallback(async()=>{
    setConnecting(true);
    setError('');
    try{
      await loadChannel(); // GET /api/channel verifies OAuth account and configured channel ID.
      connectedRef.current=true;
      setConnected(true);
    }catch(e){
      connectedRef.current=false;
      setConnected(false);
      channelRef.current=null;
      setChannel(null);
      setError(e instanceof Error?e.message:'서버에 설정된 YouTube 채널을 확인하지 못했습니다.');
    }finally{setConnecting(false)}
  },[loadChannel]);
  useEffect(()=>{(async()=>{
    try{
      const response=await fetch('/api/status',{cache:'no-store'});
      const st=await response.json() as Status;
      setStatus(st);
      if(st.authorized)await retryChannel();
    }catch{setStatus({authorized:false,configured:false})}
    finally{setBooting(false)}
  })()},[retryChannel]);
  const login=async(password:string)=>{
    await api('/api/session/login',{method:'POST',body:JSON.stringify({password})});
    const st=await api<Status>('/api/status');
    setStatus(st);
    await retryChannel();
  };
  const logout=async()=>{await api('/api/session/logout',{method:'POST'});setStatus({authorized:false,configured:true});setConnected(false);setHydratedChannelId('');connectedRef.current=false;channelRef.current=null;setChannel(null);setError('');setVideosSafe(()=>[]);setThreadsSafe(()=>[]);channelToken.current++};
  useEffect(()=>{if(!connected||!channel)return;const token=++channelToken.current;started.current=false;baseline.current=false;firstForegroundCheck.current=false;checkingRecent.current=false;lastFeedChecked.current=0;deliveredActivity.current.clear();setNewIds(new Set());setNewEvents([]);setHydratedChannelId('');(async()=>{const cached=await loadSnapshot(channel.id);if(channelToken.current!==token)return;hiddenModerated.current=readModerated(channel.id);if(cached){setVideosSafe(()=>cached.videos||[]);setThreadsSafe(()=>withoutModerated(cached.threads||[],new Set(hiddenModerated.current.keys())));baseline.current=true;lastVerified.current=cached.lastSynced;lastFeedChecked.current=cached.lastFeedChecked||0;lastFullVerified.current=cached.lastFullSynced??cached.lastSynced}else{setVideosSafe(()=>[]);setThreadsSafe(()=>[]);lastVerified.current=0;lastFeedChecked.current=0;lastFullVerified.current=0}shouldFullSync.current=!cached||Date.now()-lastFullVerified.current>=FULL_SYNC_REUSE_MS;setSync({...initialSync,videosFetched:cached?.videos.length||0,threadsFetched:cached?.threads.length||0,videosDone:!!cached,threadsDone:!!cached,phase:cached?'저장된 데이터 표시':'대기 중',lastRun:cached?.lastSynced});started.current=true;setHydratedChannelId(channel.id)})();},[channel,connected,setVideosSafe,setThreadsSafe]);
  useEffect(()=>{if(!connected||!channel||!started.current||clearedCache.current)return;const timer=setTimeout(()=>{void storageSet(cacheKey(channel.id),{videos:currentVideos.current,threads:currentThreads.current,lastSynced:lastVerified.current||Date.now(),lastFullSynced:lastFullVerified.current,lastFeedChecked:lastFeedChecked.current});queryClient.setQueryData(['videos',channel.id],currentVideos.current);queryClient.setQueryData(['threads',channel.id],currentThreads.current)},cacheDelay);return ()=>clearTimeout(timer)},[channel,connected,queryClient,videos,threads,sync.lastRun,sync.threadsDone]);
  const refresh=useCallback(async()=>{
    const own=channelRef.current;if(!own||!connectedRef.current||syncing.current||document.hidden)return;
    syncing.current=true;const generation=channelToken.current;let videoTotal=0,threadTotal=0,partial=false;
    setSync(s=>({...s,working:true,videosDone:false,threadsDone:false,phase:'전체 영상 수집 중'}));setError('');
    try{
      let cursor:string|undefined;
      do{const page:ApiPage<Video>=await api<ApiPage<Video>>(`/api/videos${cursor?`?cursor=${encodeURIComponent(cursor)}`:''}`);if(generation!==channelToken.current)return;mergeVideos(page.items);clearedCache.current=false;lastVerified.current=Date.now();videoTotal+=page.items.length;setSync(s=>({...s,phase:'영상 수집 중',videosFetched:videoTotal,quota:s.quota+(page.quotaUnits||1)}));cursor=page.nextPageToken;if(document.hidden){partial=true;break}}while(cursor);
      if(!partial){setSync(s=>({...s,videosDone:true,phase:'댓글 스레드 수집 중'}));cursor=undefined;
        do{const page:ApiPage<Thread>=await api<ApiPage<Thread>>(`/api/threads${cursor?`?cursor=${encodeURIComponent(cursor)}`:''}`);if(generation!==channelToken.current)return;mergeThreads(page.items,false);clearedCache.current=false;lastVerified.current=Date.now();threadTotal+=page.items.length;setSync(s=>({...s,phase:'댓글 수집 중',threadsFetched:threadTotal,quota:s.quota+(page.quotaUnits||1)}));cursor=page.nextPageToken;if(document.hidden){partial=true;break}}while(cursor);
      }
      baseline.current=true;
      if(!partial){lastFullVerified.current=Date.now();shouldFullSync.current=false;lastVerified.current=lastFullVerified.current;lastFeedChecked.current=lastFeedChecked.current||lastFullVerified.current}
      setSync(s=>({...s,phase:partial?'일시 중지':'동기화 완료',videosDone:!partial,threadsDone:!partial,working:false,lastRun:Date.now()}));
    }catch(e){const msg=e instanceof Error?e.message:'동기화 오류';pauseUntil.current=Date.now()+(msg.includes('할당량')||msg.includes('quota')?60*60*1000:2*60*1000);setError(msg);setSync(s=>({...s,working:false,phase:'오류 발생 · 재시도 가능'}))}finally{syncing.current=false}
  },[mergeThreads,mergeVideos]);
  const refreshVideo=useCallback(async(videoId:string,afterAction=false)=>{
    if(!channelRef.current)return;
    const generation=channelToken.current;
    try{
      let cursor:string|undefined;
      do{
        const params=new URLSearchParams({videoId});
        if(cursor)params.set('cursor',cursor);
        if(afterAction)params.set('verify','1');
        const page=await api<ApiPage<Thread>>(`/api/threads?${params}`);
        if(generation!==channelToken.current)return;
        mergeThreads(page.items.filter(item=>item.videoId===videoId),false);
        setSync(s=>({...s,quota:s.quota+(page.quotaUnits||1)}));
        cursor=page.nextPageToken;
        if(document.hidden)break;
      }while(cursor);
    }catch(e){
      if(generation===channelToken.current)setError(e instanceof Error?e.message:'영상 댓글 갱신 오류');
    }
  },[mergeThreads]);
  const checks=useMemo(()=>videoChecks((videoId:string)=>refreshVideo(videoId,true)),[refreshVideo]);
  useEffect(()=>{
    const guards=postedGuards.current;
    return ()=>{checks.clear();guards.clear()};
  },[checks,channel?.id]);
  useEffect(()=>{
    if(!connected||!channel||hydratedChannelId!==channel.id||!started.current||syncing.current||!shouldFullSync.current)return;
    void refresh();
  },[connected,channel,hydratedChannelId,refresh]);
  useEffect(()=>{
    const onActive=()=>{
      if(!started.current||hydratedChannelId!==channelRef.current?.id||document.hidden||!connectedRef.current||
         Date.now()<pauseUntil.current||syncing.current||checkingRecent.current)return;
      // Always check the newest YouTube page once when a new tab opens, even if its
      // IndexedDB snapshot was just written by another tab. Avoid a full scan here.
      const enteringTab=!firstForegroundCheck.current;
      if(!enteringTab&&lastVerified.current&&Date.now()-lastVerified.current<AUTO_SYNC_INTERVAL_MS)return;
      firstForegroundCheck.current=true;
      if(!sync.threadsDone){void refresh();return;}
      checkingRecent.current=true;
      const check=async()=>{
        try{
          const pollStartedAt=Date.now();
          const previousFeedCheck=lastFeedChecked.current;
          const page=await api<ApiPage<Thread>>('/api/threads');
          if(!connectedRef.current||document.hidden)return;
          mergeThreads(page.items,previousFeedCheck>0,previousFeedCheck);
          // Update only after a successful response; failed polls do not create a false baseline.
          lastFeedChecked.current=pollStartedAt;
          setSync(s=>({...s,quota:s.quota+(page.quotaUnits||1),lastRun:Date.now()}));
          // Recheck two existing threads per minute on a rolling basis. This limits
          // YouTube API quota usage; older threads will not all be checked instantly.
          const all=currentThreads.current;
          if(all.length){
            const count=Math.min(RECENT_THREAD_RECHECK_PER_MINUTE,all.length);
            const ids=Array.from({length:count},(_,i)=>all[(roundRobin.current+i)%all.length].id);
            roundRobin.current=(roundRobin.current+count)%all.length;
            const p=await api<{items:{id:string;replies:Thread['replies']}[];quotaUnits:number}>(`/api/recheck?ids=${encodeURIComponent(ids.join(','))}`);
            if(!connectedRef.current||document.hidden)return;
            const existing=new Map(currentThreads.current.map(item=>[item.id,item]));
            const refreshed=p.items.map(item=>{const old=existing.get(item.id);return old?{...old,replies:item.replies,totalReplyCount:item.replies.length,checkedAt:Date.now()}:null}).filter((item):item is Thread=>item!==null);
            mergeThreads(refreshed,previousFeedCheck>0,previousFeedCheck);
            setSync(s=>({...s,quota:s.quota+(p.quotaUnits||1),lastRun:Date.now()}));
          }
          lastVerified.current=Date.now();
        }catch(e){
          const message=e instanceof Error?e.message:String(e);
          setError(message);
          pauseUntil.current=Date.now()+60*1000;
        }finally{checkingRecent.current=false;}
      };
      void check();
    };
    // Check every 60 seconds while the tab is visible. Reactivate after switching
    // back to the tab/window or regaining connectivity, respecting the same throttle.
    const onVisibility=()=>{if(!document.hidden)onActive()};
    const timer=setInterval(onActive,AUTO_SYNC_INTERVAL_MS);
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('focus',onActive);
    window.addEventListener('online',onActive);
    onActive();return()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('focus',onActive);
      window.removeEventListener('online',onActive);
    };
  },[refresh,mergeThreads,sync.threadsDone,hydratedChannelId]);
  const upsertThread=useCallback((threadId:string,replies:Thread['replies'],postedId?:string)=>{
    if(postedId&&replies.some(r=>r.id===postedId&&r.authorChannelId===channelRef.current?.id)){
      postedGuards.current.set(threadId,{id:postedId,until:Date.now()+90000});
    }else if(!postedId)postedGuards.current.delete(threadId);
    const cleanReplies=(Array.isArray(replies)?replies:[]).filter(r=>r&&typeof r.id==='string'&&!hiddenModerated.current.has(r.id));setThreadsSafe(old=>withoutModerated(old,new Set(hiddenModerated.current.keys())).map(t=>t.id===threadId?{...t,replies:cleanReplies,totalReplyCount:cleanReplies.length,checkedAt:Date.now()}:t));setNewIds(old=>{const next=new Set(old);next.delete(threadId);return next})},[setThreadsSafe]);
  const moderateComment=useCallback((commentId:string,parentId?:string)=>{
    const id=channelRef.current?.id;if(!id)return;
    hiddenModerated.current.set(commentId,Date.now()+MODERATION_HIDE_MS);
    try{localStorage.setItem(moderationKey(id),JSON.stringify(Object.fromEntries(hiddenModerated.current)));}catch{}
    setThreadsSafe(old=>removeModerated(old,commentId,parentId));
    setNewIds(old=>{const next=new Set(old);next.delete(parentId||commentId);return next});
  },[setThreadsSafe]);
  const clearCache=async()=>{if(!channel)return;await storageDelete(cacheKey(channel.id));setVideosSafe(()=>[]);setThreadsSafe(()=>[]);baseline.current=false;clearedCache.current=true;started.current=true;lastFullVerified.current=0;lastVerified.current=0;lastFeedChecked.current=0;setNewIds(new Set());setNewEvents([]);shouldFullSync.current=true;setSync(initialSync)};
  const deleteDrafts=async()=>{if(channel)await clearDrafts(channel.id)};
  const recordUsage=(u:Usage)=>setSessionUsage(old=>({...u,inputTokens:old.inputTokens+u.inputTokens,outputTokens:old.outputTokens+u.outputTokens,totalTokens:old.totalTokens+u.totalTokens,calls:old.calls+1}));
  const markSeen=(id:string)=>setNewIds(old=>{const next=new Set(old);next.delete(id);return next});
  useEffect(()=>{const channel=new BroadcastChannel('ytct:reply');channel.onmessage=(ev)=>{if(ev.data?.type==='moderated'&&ev.data?.channelId===channelRef.current?.id&&typeof ev.data.commentId==='string'){moderateComment(ev.data.commentId,ev.data.parentId);return;}if(ev.data?.type==='changed'&&ev.data?.channelId===channelRef.current?.id&&ev.data?.threadId){if(Array.isArray(ev.data.replies))upsertThread(ev.data.threadId,ev.data.replies,ev.data.postedId);else void refreshVideo(ev.data.videoId)}};return()=>channel.close()},[upsertThread,refreshVideo,moderateComment]);
  // Callbacks close over the latest channel/authorization state; do not memoize with missing dependencies.
  const work=useExclusions(connected?channel?.id||'':'',threads);
  const value:TrackerContextType={recheckVideo:checks.request,work,status,booting,channel,connected,connecting,videos,threads:work.visible,sync,error,newIds,newEvents,sessionUsage,login,logout,retryChannel,refresh,refreshVideo,upsertThread,moderateComment,clearCache,deleteDrafts,recordUsage,markSeen};
  return <TrackerContext.Provider value={value}><ToastStack key={channel?.id||'guest'}/>{children}</TrackerContext.Provider>;
}
export function useTracker(){const context=useContext(TrackerContext);if(!context)throw new Error('Missing TrackerProvider');return context;}
export function useSummary(){const {videos,threads,channel,sync}=useTracker();return useMemo(()=>stats(videos,threads,channel?.id||'',sync.threadsDone),[videos,threads,channel?.id,sync.threadsDone]);}
