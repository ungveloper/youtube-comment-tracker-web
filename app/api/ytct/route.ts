import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/auth';
import {ownChannel} from '@/lib/youtube';
import {store,configured} from '@/lib/ytct-store';
export async function POST(req:NextRequest){
  const denied=await guard(req,true);
  if(denied)return denied;
  const fail=(error:string,status=400)=>NextResponse.json({error},{status});
  if(!configured)return fail('공유 DB 미설정 · 답글 제외와 문체 학습을 사용할 수 없습니다.',503);
  try{
    const body=await req.json();
    const {action,token,enabled,notes,muted}=body;
    const channel=await ownChannel();
    if(body.channel!==channel.id)return fail('채널을 다시 확인하세요.',409);
    const db=store(channel.id);
    if(action==='list')return NextResponse.json({tokens:await db.list()});
    if(action==='info')return NextResponse.json(await db.info());
    if(action==='save'&&typeof enabled==='boolean'&&typeof notes==='string'&&notes.length<=1200&&Array.isArray(muted)&&muted.length<=20&&muted.every(v=>typeof v==='string'&&v.length<40)){
      await db.save({enabled,notes,muted});
    }else if(action==='reset')await db.reset();
    else if(action==='clearExcluded')await db.clearExcluded();
    else if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)){
      if(action==='forget')await db.forget(token);
      else if(action==='exclude'||action==='restore')await db.exclude(token,action==='exclude');
      else return fail('알 수 없는 작업입니다.');
    }else return fail('입력값을 확인하세요.');
    return NextResponse.json({ok:true});
  }catch{return fail('공유 DB 연결 또는 저장에 실패했습니다. 설정과 연결 상태를 확인하세요.',503);}
}
