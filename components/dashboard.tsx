'use client';
import React,{useEffect,useMemo,useRef,useState} from 'react';import {usePathname,useRouter} from 'next/navigation';import {useTracker} from './tracker-provider';
import type {Video} from '@/lib/types';import {visibleBatch,runBatch} from '@/lib/bulk-ai';import type {BulkState} from '@/lib/bulk-ai';import {threadStatus,searchThreads} from '@/lib/thread-logic';import {dateLabel} from '@/lib/utils';
import {Button} from './ui/button';import {Badge} from './ui/badge';import {Input} from './ui/input';import {ThreadCard} from './thread-card';import type {ThreadCardHandle} from './thread-card';
import {Clapperboard,Search,ChevronRight,X,Filter,RefreshCw,MessageCircle,Clock3,Inbox,Sparkles,Square} from 'lucide-react';
import {hasChannelReply,latestOwnReplyAt,formatCount} from '@/lib/comment-views';
type MainTab='all'|'unanswered'|'waiting'|'answered';type VideoFilter='waiting'|'completed'|'all';type Sort='latest'|'oldest'|'most'|'least';
// Split notification sentences into readable lines while keeping the entire toast clickable.
function formatToastLines(message:string){return message.replace(/([.!?])\s+(?=\S)/g,'$1\n')}
function compareVideos(a:Video,b:Video,sort:Sort,counts:Map<string,number>){if(sort==='most')return (counts.get(b.id)||0)-(counts.get(a.id)||0)||b.publishedAt.localeCompare(a.publishedAt);if(sort==='least')return (counts.get(a.id)||0)-(counts.get(b.id)||0)||b.publishedAt.localeCompare(a.publishedAt);return sort==='oldest'?a.publishedAt.localeCompare(b.publishedAt):b.publishedAt.localeCompare(a.publishedAt)}
export function Dashboard(){const t=useTracker();const route=usePathname();const router=useRouter();const {refreshVideo}=t;
 const tab:MainTab=route==='/videos'?'all':route==='/unanswered'?'unanswered':route==='/answered'?'answered':'waiting';const [selected,setSelected]=useState<string|null>(null);const [videoFilter,setVideoFilter]=useState<VideoFilter>('waiting');const [search,setSearch]=useState('');const [commentSearch,setCommentSearch]=useState('');const [videoSelect,setVideoSelect]=useState('');const [sort,setSort]=useState<Sort>('latest');const [commentSort,setCommentSort]=useState<'latest'|'oldest'>('latest');const [visibleVideos,setVisibleVideos]=useState(30);const [visibleThreads,setVisibleThreads]=useState(20);const [width,setWidth]=useState(()=>typeof window==='undefined'?650:Number(localStorage.getItem('ytct:panelWidth')||650));const resizing=useRef(false);const [toast,setToast]=useState('');const [toastTarget,setToastTarget]=useState<string|null>(null);const [focusTarget,setFocusTarget]=useState<string|null>(null);const focusedOnce=useRef<string|null>(null);const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const pending=useMemo(()=>t.threads.filter(x=>threadStatus(x,t.channel?.id||'').pending),[t.threads,t.channel?.id]);
 const answered=useMemo(()=>t.threads.filter(x=>hasChannelReply(x,t.channel?.id||'')),[t.threads,t.channel?.id]);
 const countMap=useMemo(()=>{const counts=new Map<string,number>();pending.forEach(item=>counts.set(item.videoId,(counts.get(item.videoId)||0)+1));return counts},[pending]);
 const allVideoMap=useMemo(()=>new Map(t.videos.map(v=>[v.id,v])),[t.videos]);
 const filteredVideos=useMemo(()=>t.videos.filter(v=>(tab!=='unanswered'||(countMap.get(v.id)||0)>0)&&v.title.toLowerCase().includes(search.toLowerCase().trim())).sort((a,b)=>compareVideos(a,b,sort,countMap)),[t.videos,tab,countMap,search,sort]);
 const filteredThreads=useMemo(()=>searchThreads(tab==='answered'?answered:pending,commentSearch,t.videos).filter(th=>!videoSelect||th.videoId===videoSelect).sort((a,b)=>{const dateA=tab==='answered'?latestOwnReplyAt(a,t.channel?.id||''):a.top.publishedAt;const dateB=tab==='answered'?latestOwnReplyAt(b,t.channel?.id||''):b.top.publishedAt;return commentSort==='latest'?dateB.localeCompare(dateA):dateA.localeCompare(dateB)}),[tab,answered,pending,commentSearch,t.videos,videoSelect,commentSort,t.channel?.id]);
 // The bulk operation takes a snapshot of precisely the cards rendered below.
 const orderedThreads=useMemo(()=>{if((tab!=='waiting'&&tab!=='answered')||!focusTarget)return filteredThreads;const index=filteredThreads.findIndex(th=>th.id===focusTarget);return index>0?[filteredThreads[index],...filteredThreads.slice(0,index),...filteredThreads.slice(index+1)]:filteredThreads},[tab,focusTarget,filteredThreads]);
 const visibleCommentThreads=orderedThreads.slice(0,visibleThreads);
 const visibleWaitingThreads=tab==='waiting'?visibleCommentThreads:[];
 const aiCardRefs=useRef(new Map<string,ThreadCardHandle>());
 const bulkRunning=useRef(false);
 const cancelBulk=useRef(false);
 const [bulkState,setBulkState]=useState<BulkState|null>(null);
 const selectedVideo=selected?allVideoMap.get(selected):undefined;
 const selectedThreads=useMemo(()=>t.threads.filter(th=>th.videoId===selected&&(videoFilter==='all'||threadStatus(th,t.channel?.id||'').pending===(videoFilter==='waiting'))).sort((a,b)=>b.top.publishedAt.localeCompare(a.top.publishedAt)),[t.threads,selected,videoFilter,t.channel?.id]);
 useEffect(()=>{setVisibleVideos(30);setVisibleThreads(20)},[tab]);
 useEffect(()=>{if(!selected)return;void refreshVideo(selected)},[selected,refreshVideo]);
 useEffect(()=>{localStorage.setItem('ytct:panelWidth',String(width))},[width]);
 useEffect(()=>{const onMove=(e:MouseEvent)=>{if(resizing.current)setWidth(Math.max(430,Math.min(window.innerWidth-260,window.innerWidth-e.clientX)))};const onUp=()=>{resizing.current=false;document.body.classList.remove('resizing')};window.addEventListener('mousemove',onMove);window.addEventListener('mouseup',onUp);return()=>{window.removeEventListener('mousemove',onMove);window.removeEventListener('mouseup',onUp)}},[]);
 useEffect(()=>{
  // Session-scoped delivery receipts prevent repeated toasts when switching sidebar pages.
  // Forget acknowledged IDs when their NEW state clears so a later follow-up can notify again.
  const receiptKey=`ytct:notified:${t.channel?.id||''}`;
  let previously:string[]=[];
  try{const loaded=JSON.parse(sessionStorage.getItem(receiptKey)||'[]') as unknown;if(Array.isArray(loaded))previously=loaded.filter((id):id is string=>typeof id==='string');}catch{}
  const stillNew=new Set(previously.filter(id=>t.newIds.has(id)));
  const justArrived=[...t.newIds].filter(id=>!stillNew.has(id));
  sessionStorage.setItem(receiptKey,JSON.stringify([...stillNew,...justArrived].slice(-500)));
  if(!justArrived.length)return;
  // Choose the most recently active thread if one sync discovers several new comments.
  const byId=new Map(t.threads.map(th=>[th.id,th]));
  const lastActivity=(id:string)=>{const th=byId.get(id);return th?Date.parse(th.replies.at(-1)?.publishedAt||th.top.publishedAt)||0:0};
  const target=justArrived.sort((a,b)=>lastActivity(b)-lastActivity(a))[0];
  setToast(`새로운 댓글 또는 대댓글 ${formatCount(justArrived.length)}건이 발견되었습니다. 눌러서 해당 댓글 확인하기`);
  setToastTarget(target);
  if(toastTimer.current)clearTimeout(toastTimer.current);
  toastTimer.current=setTimeout(()=>{setToast('');setToastTarget(null)},12000);
 },[t.newIds,t.threads,t.channel?.id]);
 useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current)},[]);
 const openNewComment=()=>{
  if(!toastTarget)return;
  const id=toastTarget;
  sessionStorage.setItem('ytct:focusThread',id);
  const current=t.threads.find(th=>th.id===id);
  const destination=current&&!threadStatus(current,t.channel?.id||'').pending&&hasChannelReply(current,t.channel?.id||'')?'/answered':'/';
  localStorage.setItem('ytct:lastView',destination);
  setCommentSearch('');setVideoSelect('');setCommentSort('latest');setVisibleThreads(20);
  focusedOnce.current=null;
  setFocusTarget(id);
  if(toastTimer.current)clearTimeout(toastTimer.current);
  setToast('');setToastTarget(null);
  if(route!==destination)router.push(destination);
 };
 // Recover navigation after changing from another sidebar route, without reloading the app.
 useEffect(()=>{
  if(route!=='/'&&route!=='/answered')return;
  const id=sessionStorage.getItem('ytct:focusThread');
  if(id){focusedOnce.current=null;setFocusTarget(id);setCommentSearch('');setVideoSelect('');setCommentSort('latest')}
 },[route]);
 useEffect(()=>{
  if((tab!=='waiting'&&tab!=='answered')||!focusTarget||focusedOnce.current===focusTarget)return;
  const index=orderedThreads.findIndex(th=>th.id===focusTarget);
  if(index<0)return; // Wait for the channel cache or next API sync to include it.
  const required=Math.ceil((index+1)/20)*20;
  if(visibleThreads<required){setVisibleThreads(required);return;}
  const frame=requestAnimationFrame(()=>{
   const card=[...document.querySelectorAll<HTMLElement>('.thread-list .thread-card')].find(el=>el.dataset.threadId===focusTarget);
   if(!card)return;
   card.scrollIntoView({behavior:'smooth',block:'center'});
   focusedOnce.current=focusTarget;
   sessionStorage.removeItem('ytct:focusThread');
  });
  return()=>cancelAnimationFrame(frame);
 },[tab,focusTarget,orderedThreads,visibleThreads]);
 const generateVisibleAi=async()=>{
  if(bulkRunning.current||!visibleWaitingThreads.length)return;
  const ids=visibleBatch(orderedThreads,visibleThreads);
  if(!window.confirm(`현재 화면에 표시된 댓글 ${formatCount(ids.length)}건에 대해 위에서 아래로 AI 답글을 순차 추천할까요?\n이미 AI 추천이 저장된 댓글은 건너뜁니다. 새로운 추천에는 OpenAI API 사용 요금이 발생할 수 있습니다.\n답글은 YouTube에 자동 등록되지 않습니다.`))return;
  bulkRunning.current=true;
  cancelBulk.current=false;
  let progress:BulkState={total:ids.length,processed:0,created:0,skipped:0,failed:0,running:true,cancelled:false};
  setBulkState(progress);
  try{
    progress=await runBatch(ids,async id=>{
      const card=aiCardRefs.current.get(id);
      if(!card){cancelBulk.current=true;return 'failed';}
      return await card.generate(true);
    },()=>cancelBulk.current,next=>setBulkState(next));
  }finally{
    const wasCancelled=cancelBulk.current||progress.cancelled;
    bulkRunning.current=false;
    progress={...progress,running:false,cancelled:wasCancelled};
    setBulkState(progress);
    setToastTarget(null);setToast(wasCancelled?(progress.failed?'AI 추천 도중 오류가 발생해 중단했습니다. 해당 댓글의 오류를 확인해 주세요.':'현재 작업 이후 AI 일괄 추천을 중단했습니다.'):`표시된 댓글 AI 추천 완료 · 신규 ${formatCount(progress.created)}건, 기존 추천 ${formatCount(progress.skipped)}건`);
  }
 };
 useEffect(()=>{if(tab!=='waiting')cancelBulk.current=true},[tab]);
 useEffect(()=>()=>{cancelBulk.current=true},[]);
 // Never move the viewport after a reply is posted. The list updates in place.
 const handleSubmitted=()=>{if(toastTimer.current)clearTimeout(toastTimer.current);setToastTarget(null);setToast('답글이 등록되었습니다. 현재 스크롤 위치를 유지합니다.')};
 return <div className="dashboard"><div className="page-header"><div><h1>{tab==='all'?'전체 영상 보기':tab==='unanswered'?'영상별 답글 대기':tab==='answered'?'전체 댓글 보기':'댓글별 답글 대기'}</h1><p className="subtext">{tab==='all'?'채널 전체 업로드 영상을 검색하고 댓글을 확인하세요.':tab==='unanswered'?'답글 처리가 필요한 영상만 모았습니다.':tab==='answered'?'내 채널이 작성한 답글을 조회·수정·삭제하세요.':'새로운 댓글과 답글 대기 내용을 확인하고 AI 추천으로 빠르게 응답하세요.'}</p></div><div className="phase-label"><span className={t.sync.working?'status-dot active':'status-dot'}/> {t.sync.threadsDone?'전체 수집 완료':t.sync.working?'동기화 진행 중 · 현재 수치는 잠정값':'캐시 데이터 또는 수집 대기'}</div></div>
  {t.sync.working&&<div className="sync-bar"><RefreshCw size={15} className="animate-spin"/><span>{t.sync.phase} · 영상 {formatCount(t.sync.videosFetched)}개, 스레드 {formatCount(t.sync.threadsFetched)}개 확인</span><span className="ml-auto">조회 추정 {formatCount(t.sync.quota)} units</span></div>}
  {(tab==='all'||tab==='unanswered')?<><div className="toolbar toolbar-grouped"><div className="searchbox"><Search size={17}/><Input placeholder="채널 전체 영상 제목 검색" value={search} onChange={e=>{setSearch(e.target.value);setVisibleVideos(30)}}/></div><div className="filter-group"><label className="select-wrap"><Filter size={15}/><select aria-label="영상 정렬" value={sort} onChange={e=>setSort(e.target.value as Sort)}><option value="latest">최신 업로드순</option><option value="oldest">오래된 업로드순</option><option value="most">미답글 많은순</option><option value="least">미답글 적은순</option></select></label></div></div>
    <div className="video-grid">{filteredVideos.slice(0,visibleVideos).map(v=><button key={v.id} type="button" className="video-card" onClick={()=>{setSelected(v.id);setVideoFilter('waiting')}}><div className="video-thumb">{v.thumbnail?<img src={v.thumbnail} alt=""/>:<Clapperboard size={30}/>}<span className="thumb-over"><ChevronRight size={20}/></span></div><div className="video-info"><strong title={v.title}>{v.title}</strong><div className="video-footer"><time>{dateLabel(v.publishedAt)}</time>{countMap.has(v.id)?<Badge kind="warning" className="video-pending-badge">미답글 <span className="video-pending-number">{formatCount(countMap.get(v.id)||0)}</span>건</Badge>:<Badge className="video-pending-empty">미답글 {t.sync.threadsDone?'0건':'확인 중'}</Badge>}</div></div></button>)}</div>
    {!filteredVideos.length&&<Empty text={t.sync.working?'영상을 불러오는 중입니다.':'조건에 맞는 영상이 없습니다.'}/>}{filteredVideos.length>visibleVideos&&<div className="load-more"><Button variant="outline" onClick={()=>setVisibleVideos(s=>s+30)}>영상 30개 더 보기</Button></div>}</>:
    <><div className="toolbar toolbar-grouped"><div className="searchbox"><Search size={17}/><Input placeholder="댓글·작성자·영상 제목 검색" value={commentSearch} onChange={e=>{setCommentSearch(e.target.value);setVisibleThreads(20)}}/></div><div className="filter-group" role="group" aria-label="댓글 필터와 정렬"><label className="select-wrap"><Filter size={15}/><select aria-label="영상 필터" value={videoSelect} onChange={e=>{setVideoSelect(e.target.value);setVisibleThreads(20)}}><option value="">모든 영상</option>{t.videos.map(v=><option value={v.id} key={v.id}>{v.title}</option>)}</select></label><label className="select-wrap"><Clock3 size={15}/><select aria-label="댓글 정렬" value={commentSort} onChange={e=>setCommentSort(e.target.value as 'latest'|'oldest')}><option value="latest">{tab==='answered'?'최근 답글순':'최신 댓글순'}</option><option value="oldest">{tab==='answered'?'오래된 답글순':'오래된 댓글순'}</option></select></label></div></div>
    {tab==='waiting'&&<div className="bulk-ai-toolbar">
      <div className="bulk-ai-status">
        <span>현재 표시된 댓글 <strong>{formatCount(visibleWaitingThreads.length)}건</strong>만 AI 추천합니다. (기존 추천은 건너뜀)</span>
        {bulkState&&<><span aria-live="polite">{bulkState.running?'진행 중':bulkState.cancelled?'중단됨':'완료'} · {formatCount(bulkState.processed)}/{formatCount(bulkState.total)} · 신규 {formatCount(bulkState.created)} · 건너뜀 {formatCount(bulkState.skipped)}{bulkState.failed>0?` · 실패 ${formatCount(bulkState.failed)}`:''}</span><div className="bulk-ai-progress" role="progressbar" aria-label="AI 답글 추천 진행률" aria-valuemin={0} aria-valuemax={bulkState.total} aria-valuenow={bulkState.processed}><span style={{width:`${bulkState.total?bulkState.processed/bulkState.total*100:0}%`}}/></div></>}
      </div>
      <div className="bulk-ai-actions">
        {bulkState?.running&&<Button size="sm" variant="outline" onClick={()=>{cancelBulk.current=true}}><Square size={13}/> 현재 요청 후 중단</Button>}
        <Button className="bulk-ai-primary" size="sm" onClick={()=>void generateVisibleAi()} disabled={Boolean(bulkState?.running)||!visibleWaitingThreads.length||!t.status?.aiReady} title={!t.status?.aiReady?'설정에서 OpenAI API 키를 연결해 주세요.':'현재 화면에 렌더링된 댓글만 순서대로 추천합니다.'}><Sparkles size={17}/> 표시된 {formatCount(visibleWaitingThreads.length)}개 AI 일괄 추천</Button>
      </div>
    </div>}
    {tab==='answered'&&<p className="answered-caption">내 채널이 작성한 답글을 원댓글·작성자·영상 제목·답글 내용으로 검색할 수 있습니다. 새 대댓글로 다시 대기 중인 스레드도 포함됩니다.</p>}
    <div className="thread-list">{visibleCommentThreads.map(th=><ThreadCard key={th.id} focused={focusTarget===th.id} ref={instance=>{if(instance)aiCardRefs.current.set(th.id,instance);else aiCardRefs.current.delete(th.id)}} thread={th} video={allVideoMap.get(th.videoId)} expandRepliesByDefault={tab==='answered'} onSubmitted={handleSubmitted}/>)}</div>
    {!filteredThreads.length&&<Empty text={t.sync.working?'댓글을 확인하는 중입니다.':tab==='answered'?'검색 조건에 맞는 내가 답글한 댓글이 없습니다.':'현재 조건에 맞는 답글 대기 댓글이 없습니다.'}/>}{filteredThreads.length>visibleThreads&&<div className="load-more"><Button variant="outline" onClick={()=>setVisibleThreads(s=>s+20)}>{tab==='answered'?'내 답글':'댓글'} 20개 더 보기</Button></div>}</>}
  {selected&&<div className="panel-shade" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><section className="detail-panel" style={{'--panel-width':`${width}px`} as React.CSSProperties}><div className="resize-handle" title="드래그하여 크기 조절" onMouseDown={e=>{e.preventDefault();resizing.current=true;document.body.classList.add('resizing')}}/><div className="panel-head"><div className="min-w-0"><strong>영상 댓글</strong><p className="truncate muted text-xs">{selectedVideo?.title||selected}</p></div><Button variant="ghost" size="icon" aria-label="닫기" onClick={()=>setSelected(null)}><X/></Button></div><div className="panel-filter">{([{id:'waiting',text:'답글 대기'},{id:'completed',text:'답글 완료'},{id:'all',text:'전체'}] as const).map(f=><button key={f.id} className={videoFilter===f.id?'chip active':'chip'} onClick={()=>setVideoFilter(f.id)}>{f.text}</button>)}<Button variant="ghost" size="sm" className="ml-auto" onClick={()=>void t.refreshVideo(selected)}><RefreshCw size={14}/> 새로고침</Button></div><div className="panel-body"><div className="panel-caption">댓글 {formatCount(selectedThreads.length)}건 {t.sync.threadsDone?'':'· 수집 진행 중'}</div>{selectedThreads.map(th=><ThreadCard key={th.id} thread={th} video={selectedVideo} hideVideoInfo onSubmitted={handleSubmitted}/>)}{!selectedThreads.length&&<Empty text="표시할 댓글이 없습니다."/>}</div></section></div>}
  {toast&&<div className={toastTarget?'toast toast-interactive':'toast'} role="status">{toastTarget?<button type="button" className="toast-main" onClick={openNewComment} aria-label="새 댓글로 이동"><MessageCircle size={18}/><span className="toast-message">{formatToastLines(toast)}</span><ChevronRight size={17}/></button>:<span className="toast-main"><MessageCircle size={18}/><span className="toast-message">{formatToastLines(toast)}</span></span>}<button className="toast-dismiss" type="button" aria-label="알림 닫기" onClick={()=>{setToast('');setToastTarget(null)}}><X size={14}/></button></div>}
 </div>
}
function Empty({text}:{text:string}){return <div className="empty"><Inbox size={32}/><p>{text}</p></div>}
