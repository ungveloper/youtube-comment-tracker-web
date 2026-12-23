// Only features of drafts and text entered in the composer. Never retain viewer content.
export function features(value){
  const s=value.trim();
  return {
    length:[...s].length,
    recommendation:/좋겠습니다|좋을 것 같/.test(s)?'soft':/권장드|권해 드|권해드/.test(s)?'direct':'other',
    vocabulary:/의료기관/.test(s)?'formal':/병원에|병원을|병원에서/.test(s)?'simple':'other',
    greeting:/^안녕하세요[!！]/u.test(s)?'bright':/^안녕/u.test(s)?'standard':'none',
    emoji:/\p{Extended_Pictographic}/u.test(s),
    paragraphs:/\n\s*\n/.test(s),
    thanks:/감사|고맙/.test(s),
    tone:/(?:요|죠)[.!?~\s]|(?:요|죠)$/u.test(s)?'soft':'formal',
    closing:/감사합니다|고맙습니다/.test(s.slice(-22)),
    exclamation:/[!！]/u.test(s)
  };
}
export function sample(text,base,wasEdited=false){
  const featuresNow=features(text);
  const changes=base?Object.keys(featuresNow).filter(k=>base[k]!==featuresNow[k]):[];
  return {kind:base?(wasEdited?'edited':'accepted'):'manual',baseline:base,features:featuresNow,changes};
}
const phrases={
 recommendation:{soft:'권유가 필요한 경우 “해 보시면 좋겠습니다”처럼 부드럽게 표현',direct:'권유가 필요한 경우 “권해 드립니다”처럼 간결하게 표현'},
 vocabulary:{formal:'관련 장소는 상황에 맞으면 “의료기관”으로 표현',simple:'문맥이 허용하면 “의료기관”보다 쉬운 “병원” 선호'},
 greeting:{bright:'인사가 필요하면 안녕하세요! 로 시작',standard:'차분한 인사로 시작',none:'불필요한 첫인사 생략'},
 tone:{soft:'부드러운 해요체 선호',formal:'정중한 합니다체 선호'},
 emoji:['이모지 생략','상황에 맞을 때 이모지 한 개 정도 사용'],
 exclamation:['느낌표 자제','긍정적 상황에서 느낌표 사용 가능'],
 paragraphs:['한 문단 선호','주제별로 문단 구분'],
 thanks:['반복적인 감사 표현 자제','자연스럽게 감사 표현 사용'],
 closing:['관성적인 감사 인사로 마무리하지 않기','끝에 짧은 감사 인사 선호']
};
export function rules(rows,muted=[]){
  if(rows.length<3)return [];
  const result=[];
  for(const [key,labels] of Object.entries(phrases)){
    if(muted.includes(key))continue;
    const scores=new Map();let total=0;
    for(const row of rows){
      const v=row.features[key];
      const w=row.changes.includes(key)?2:1;
      scores.set(v,(scores.get(v)||0)+w);total+=w;
    }
    const [winner,weight]=[...scores].sort((a,b)=>b[1]-a[1])[0];
    if(winner!=='other'&&weight>=total*0.67&&rows.filter(r=>r.features[key]===winner).length>=3){
      result.push({key,text:labels[typeof winner==='boolean'?Number(winner):winner]});
    }
  }
  const lengths=rows.map(r=>r.features.length).sort((a,b)=>a-b);
  if(!muted.includes('length'))result.push({key:'length',text:'평소 답글 길이 약 '+lengths[Math.floor(lengths.length/2)]+'자. 질문에 맞게 조절'});
  return result;
}
export function styleContext(rows,local,prefs){
  if(!prefs.enabled)return '';
  const video=rules(local,prefs.muted);
  const general=rules(rows,prefs.muted).filter(item=>!video.some(v=>v.key===item.key));
  return [prefs.notes,...video.map(v=>'동일 영상: '+v.text),...general.map(v=>'채널: '+v.text)].filter(Boolean).join('\n');
}
