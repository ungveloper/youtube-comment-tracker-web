'use client';
import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
type Note={message:string;error?:boolean;label?:string;run?:()=>void;key?:string};
type Item=Note&{id:number};
let counter=0;
export function notify(detail:Note){
  window.dispatchEvent(new CustomEvent('ytct:toast',{detail}));
}
function Toast({item,close}:{item:Item;close:(id:number)=>void}){
  const origin=useRef<{x:number;y:number}|null>(null);
  const dismiss=()=>close(item.id);
  useEffect(()=>{
    if(item.error)return;
    const timer=setTimeout(()=>close(item.id),2000);
    return ()=>clearTimeout(timer);
  },[item,close]);
  return <div className={'ytct-toast'+(item.error?' is-error':'')} role={item.error?'alert':'status'}
    onPointerDown={e=>{if(!item.error){origin.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)}}}
    onPointerCancel={()=>{origin.current=null}}
    onPointerUp={()=>{origin.current=null}}
    onPointerMove={e=>{const p=origin.current;if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>12){origin.current=null;dismiss()}}}
    onClick={item.error?undefined:dismiss}>
    <span>{item.message}</span>
    {item.run&&<button type="button" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();dismiss();item.run?.()}}>{item.label}</button>}
    <button type="button" onPointerDown={e=>e.stopPropagation()} onClick={dismiss} aria-label="알림 닫기"><X size={17}/></button>
  </div>
}
export function ToastStack(){
  const [items,setItems]=useState<Item[]>([]);
  const close=useRef((id:number)=>setItems(list=>list.filter(x=>x.id!==id))).current;
  useEffect(()=>{
    const show=(event:Event)=>{
      const note=(event as CustomEvent<Note>).detail;
      const item={...note,id:++counter};
      setItems(list=>[item,...list.filter(x=>!(item.key&&x.key===item.key)&&!(item.error&&x.message===item.message))]);
    };
    window.addEventListener('ytct:toast',show);
    return ()=>window.removeEventListener('ytct:toast',show);
  },[]);
  return <div className="ytct-stack">{items.map(item=><Toast key={item.id} item={item} close={close}/>)}</div>
}
