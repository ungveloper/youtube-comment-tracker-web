import {createHash} from 'node:crypto';
import {sample,rules,styleContext} from './ytct-style.mjs';

const url=process.env.YTCT_SUPABASE_URL?.replace(/\/+$/,'');
const key=process.env.YTCT_SUPABASE_SECRET_KEY;
export const configured=Boolean(url&&key);
function digest(kind:string,value:string){
  return createHash('sha256').update(JSON.stringify([kind,value])).digest('hex');
}
type Table='samples'|'preferences'|'exclusions';
type Prefs={enabled:boolean;notes:string;muted:string[]};
type Row=ReturnType<typeof sample>&{video_key:string;reply_key:string;saved_at:string};
const defaults:Prefs={enabled:true,notes:'',muted:[]};
export function store(channel:string){
  const channel_key=digest('channel',channel);
  async function request<T>(table:Table,query:string,method='GET',data?:object):Promise<T[]>{
    if(!url||!key||!url.startsWith('https://'))throw Error('DB 설정 확인');
    const headers:Record<string,string>={apikey:key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'};
    if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
    const scope=method==='POST'?'':'channel_key=eq.'+channel_key+'&';
    const res=await fetch(url+'/rest/v1/ytct_'+table+'?'+scope+query,{
      method,headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500),
      body:data?JSON.stringify({...data,channel_key}):undefined
    });
    if(!res.ok)throw Error('DB 요청 실패 '+res.status);
    return method==='GET'?await res.json():[];
  }
  const preferences=async():Promise<Prefs>=>{
    const [row]=await request<Prefs>('preferences','select=enabled,notes,muted');
    return row??defaults;
  };
  const recent=(video?:string)=>request<Row>('samples','select=*&order=saved_at.desc,reply_key.asc&limit='+(video?'40&video_key=eq.'+digest('video',video):'200'));
  return {
    async list(){
      const tokens:string[]=[];
      for(;;){
        const batch=await request<{token:string}>('exclusions','select=token&order=token.asc&limit=500'+(tokens.length?'&token=gt.'+tokens.at(-1):''));
        tokens.push(...batch.map(b=>b.token));
        if(!batch.length)break;
      }
      return tokens;
    },
    exclude:(token:string,add:boolean)=>add?request('exclusions','','POST',{token}):request('exclusions','token=eq.'+token,'DELETE'),
    async record(id:string,video:string,text:string,initial:string,update:boolean){
      const reply_key=digest('reply',channel+'|'+id);
      const prefs=await preferences();
      if(!prefs.enabled){
        if(update)await request('samples','reply_key=eq.'+reply_key,'DELETE');
        return;
      }
      const old=update?(await request<Row>('samples','reply_key=eq.'+reply_key))[0]:undefined;
      const baseline=old?.baseline??(initial?sample(initial,null).features:null);
      const entry=sample(text,baseline,update||initial.trim()!==text.trim());
      await request('samples','','POST',{...entry,reply_key,video_key:old?.video_key??digest('video',video),saved_at:new Date().toISOString()});
    },
    remove:(id:string)=>request('samples','reply_key=eq.'+digest('reply',channel+'|'+id),'DELETE'),
    async info(){
      const [prefs,rows]=await Promise.all([preferences(),recent()]);
      return {prefs,rules:rules(rows,[]),rows:rows.map(({reply_key,kind,saved_at,changes,baseline,features})=>({reply_key,kind,saved_at,changes,before:baseline?.length,after:features.length}))};
    },
    async style(video:string){
      const prefs=await preferences();
      if(!prefs.enabled)return '';
      const [rows,local]=await Promise.all([recent(),recent(video)]);
      return styleContext(rows,local,prefs);
    },
    save:(prefs:Prefs)=>request('preferences','','POST',prefs),
    forget:(token:string)=>request('samples','reply_key=eq.'+token,'DELETE'),
    async reset(){
      await request('samples','','DELETE');
      await request('preferences','','POST',{...defaults,enabled:false});
    },
    clearExcluded:()=>request('exclusions','','DELETE')
  };
}
