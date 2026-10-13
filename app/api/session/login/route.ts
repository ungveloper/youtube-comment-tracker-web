import { NextRequest,NextResponse } from 'next/server';
import {configured,equals,setSession,sameOrigin} from '@/lib/auth';
const attempts=new Map<string,{count:number;since:number}>();
export async function POST(req:NextRequest){
  if(!sameOrigin(req))return NextResponse.json({error:'잘못된 요청입니다.'},{status:403});
  if(!configured())return NextResponse.json({error:'APP_PASSWORD와 SESSION_SECRET을 먼저 설정하세요.'},{status:503});
  const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'local';const now=Date.now();const record=attempts.get(ip)||{count:0,since:now};if(now-record.since>15*60000){record.count=0;record.since=now}
  if(record.count>=12)return NextResponse.json({error:'로그인 시도가 너무 많습니다. 15분 후 다시 시도하세요.'},{status:429});
  const payload=await req.json().catch(()=>({}));const pass=typeof payload.password==='string'?payload.password:'';
  if(!equals(pass,process.env.APP_PASSWORD||'')){record.count++;attempts.set(ip,record);return NextResponse.json({error:'비밀번호가 올바르지 않습니다.'},{status:401})}
  attempts.delete(ip);return setSession(NextResponse.json({ok:true}));
}
