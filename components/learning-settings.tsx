'use client';
import {useEffect,useState} from 'react';
import {Button} from './ui/button';
import {api} from '@/lib/utils';
import {notify} from './ytct-toast';
type Info={
 prefs:{enabled:boolean;notes:string;muted:string[]};
 rules:{key:string;text:string}[];
 rows:{reply_key:string;kind:'manual'|'accepted'|'edited';changes:string[];before?:number;after:number;saved_at:string}[];
};
const labels:Record<string,string>={recommendation:'권유 표현',vocabulary:'어휘',length:'길이',tone:'어미',emoji:'이모지',paragraphs:'문단',greeting:'인사말',exclamation:'느낌표',thanks:'감사 표현',closing:'마무리'};
export function LearningSettings({channel}:{channel:string}){
 const [data,setData]=useState<Info|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{
   let live=true;
   api<Info>('/api/ytct',{method:'POST',body:JSON.stringify({channel,action:'info'})})
     .then(info=>{if(live)setData(info)}).catch(e=>{if(live)setError(e.message)});
   return ()=>{live=false};
 },[channel]);
 async function change(action:string,token?:string){
   if(busy||!data)return;
   if(action!=='save'&&!window.confirm(({reset:'이 채널의 모든 문체 사례와 설정을 지우고 학습을 끕니다.',forget:'선택한 문체 사례를 삭제합니다.',clearExcluded:'채널의 답글 불필요 기록을 모두 해제합니다.'} as Record<string,string>)[action]+' YouTube 게시물은 유지됩니다. 계속할까요?'))return;
   setBusy(true);setError('');
   try{
     await api('/api/ytct',{method:'POST',body:JSON.stringify({channel,action,token,...data.prefs})});
     if(action==='clearExcluded')window.dispatchEvent(new Event('ytct:refresh-exclusions'));
     const fresh=await api<Info>('/api/ytct',{method:'POST',body:JSON.stringify({channel,action:'info'})});
     setData(fresh);notify({message:'채널 설정에 반영했습니다.'});
   }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const prefs=data?.prefs;
 return <section className="settings-section ytct-learning">
  <h2>AI 답글 학습 관리</h2>
  <p className="muted">채널 공용 설정입니다. 이 앱에서 등록한 답글의 문체를 즉시 분석합니다. 기존 YouTube 답글을 예시로 참고하는 기능은 별도로 유지됩니다.</p>
  {error&&<p role="alert" className="error-text">{error}</p>}
  {!data&&!error&&<p>공유 DB 확인 중…</p>}
  {data&&prefs&&<>
   <label><input type="checkbox" checked={prefs.enabled} onChange={e=>setData({...data,prefs:{...prefs,enabled:e.target.checked}})}/> 문체 수집 및 추천 반영</label>
   <label>공통 문체 지침
    <textarea maxLength={1200} value={prefs.notes} placeholder="예) 딱딱한 권유보다 부드러운 표현을 사용해 주세요. 개인정보는 입력하지 마세요." onChange={e=>setData({...data,prefs:{...prefs,notes:e.target.value}})}/>
   </label>
   <strong>자동으로 파악한 채널 문체</strong>
   <p className="muted">최근 200건을 기준으로 3건부터 경향을 표시합니다. 체크를 해제하면 동일 영상에서도 해당 항목을 사용하지 않습니다.</p>
   {data.rules.map(r=><label key={r.key}><input type="checkbox" checked={!prefs.muted.includes(r.key)} onChange={e=>setData({...data,prefs:{...prefs,muted:e.target.checked?prefs.muted.filter(x=>x!==r.key):[...prefs.muted,r.key]}})}/> {r.text}</label>)}
   <div><Button disabled={busy} onClick={()=>void change('save')}>문체 설정 저장</Button></div>
   <details><summary>최근 문체 분석 기록 {data.rows.length}건</summary>
    {data.rows.map(r=><div key={r.reply_key} className="ytct-sample"><span>{new Date(r.saved_at).toLocaleString('ko-KR')} · {({manual:'직접 작성',accepted:'AI 그대로',edited:'AI 수정'})[r.kind]} · {r.before!=null?r.before+' → ':''}{r.after}자<br/>{r.changes.map(k=>labels[k]).join(' · ')}</span><Button size="sm" variant="outline" disabled={busy} onClick={()=>void change('forget',r.reply_key)}>기록 삭제</Button></div>)}
   </details>
   <div className="flex gap-2 flex-wrap"><Button variant="outline" disabled={busy} onClick={()=>void change('reset')}>문체 학습 초기화</Button>
   <Button variant="outline" disabled={busy} onClick={()=>void change('clearExcluded')}>답글 불필요 전체 해제</Button></div>
  </>}
 </section>
}
