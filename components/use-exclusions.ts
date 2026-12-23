'use client';
import {useState,useRef,useCallback,useEffect,useMemo} from 'react';
import type {Thread} from '@/lib/types';
import {api} from '@/lib/utils';
import {fingerprint,revision,exclusionKeys,itemKey,withExclusions} from '@/lib/ytct-token.mjs';
import {notify} from './ytct-toast';

export function useExclusions(channel:string,threads:Thread[]){
  const [state,setState]=useState<{channel:string;tokens:Set<string>;error:boolean}|null>(null);
  const [lookup,setLookup]=useState(new Map<string,string>());
  const cache=useRef(new Map<string,Promise<string>>());
  const serial=useRef(0);
  const active=useRef(new Set<string>());
  const [busy,setBusy]=useState<string[]>([]);
  const load=useCallback(async()=>{
    if(!channel||active.current.size)return;
    const id=++serial.current;
    try{
      const res=await api<{tokens:string[]}>('/api/ytct',{method:'POST',body:JSON.stringify({channel,action:'list'})});
      if(id===serial.current)setState({channel,tokens:new Set(res.tokens),error:false});
    }catch(e){
      if(id!==serial.current)return;
      setState(old=>({channel,tokens:old?.channel===channel?old.tokens:new Set(),error:true}));
      notify({message:(e as Error).message,error:true});
    }
  },[channel]);
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden)void load()};
    void load();
    const timer=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('ytct:refresh-exclusions',refresh);
    return ()=>{serial.current++;clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('ytct:refresh-exclusions',refresh)};
  },[load]);
  const revisions=useMemo(()=>threads.flatMap(t=>exclusionKeys(channel,t)),[threads,channel]);
  useEffect(()=>{
    let live=true;
    const next=new Map<string,Promise<string>>();
    const fill=async()=>{
      const result=new Map<string,string>();
      for(const s of revisions){
        if(!s)continue;
        const promise=cache.current.get(s)??fingerprint(s);
        next.set(s,promise);
      }
      cache.current=next;
      await Promise.all([...next].map(async ([s,p])=>{result.set(s,await p)}));
      if(live)setLookup(result);
    };
    void fill().catch(()=>notify({message:'답글 제외 상태 확인 실패 · HTTPS 연결을 확인하세요.',error:true}));
    return ()=>{live=false};
  },[revisions]);
  const synced=state?.channel===channel;
  const ready=synced&&revisions.every(s=>!s||lookup.has(s));
  const visible=useMemo<Thread[]>(()=>synced&&state
    ?threads.map(t=>withExclusions(t,channel,lookup,state.tokens))
    :threads,[threads,channel,lookup,synced,state]);
  const keyFor=(t:Thread,id:string)=>t.legacyExclusion?revision(channel,t):itemKey(channel,t,id);
  async function toggle(t:Thread,id:string,exclude:boolean){
    const token=lookup.get(keyFor(t,id));
    if(!token||active.current.has(token))return;
    active.current.add(token);serial.current++;setBusy([...active.current]);
    try{
      await api('/api/ytct',{method:'POST',body:JSON.stringify({channel,token,action:exclude?'exclude':'restore'})});
      setState(old=>{
        if(!old||old.channel!==channel)return old;
        const tokens=new Set(old.tokens);
        if(exclude)tokens.add(token);else tokens.delete(token);
        return {...old,tokens};
      });
      notify(exclude?{message:'답글 불필요로 이동했습니다.',label:'실행 취소',run:()=>void toggle(t,id,false)}:{message:'답글 대기로 복원했습니다.'});
      return true;
    }catch(e){notify({error:true,message:(e as Error).message});return false}
    finally{active.current.delete(token);setBusy([...active.current]);void load()}
  }
  return {visible,ready,offline:state?.error??false,toggle,
    isBusy:(t:Thread,id:string)=>busy.includes(lookup.get(keyFor(t,id))||'')};
}
