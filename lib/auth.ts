import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
const COOKIE='ytct_session';
function secret(){return process.env.SESSION_SECRET||'';}
export function configured() {return Boolean(process.env.APP_PASSWORD && secret().length>=24);}
function sign(payload:string){return createHmac('sha256',secret()).update(payload).digest('hex');}
export function equals(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function issueSession(){const content=`${Date.now()+7*24*3600*1000}`;return `${content}.${sign(content)}`;}
export function sessionValid(value?:string){if(!configured()||!value)return false;const [stamp,hmac]=value.split('.');const until=Number(stamp);return Number.isFinite(until)&&until>Date.now()&&until<Date.now()+8*24*3600*1000 &&Boolean(hmac)&&equals(sign(stamp),hmac);}
export async function authenticated(){const c=await cookies();return sessionValid(c.get(COOKIE)?.value);}
export function setSession(response:NextResponse){response.cookies.set(COOKIE,issueSession(),{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:604800});return response;}
export function clearSession(response:NextResponse){response.cookies.set(COOKIE,'',{httpOnly:true,path:'/',maxAge:0});return response;}
export function sameOrigin(req:NextRequest){const origin=req.headers.get('origin');if(!origin)return true;try{return new URL(origin).host===req.nextUrl.host;}catch{return false;}}
export async function guard(req:NextRequest,mutation=false){if(!(await authenticated()))return NextResponse.json({error:'인증이 필요합니다.'},{status:401});if(mutation&&!sameOrigin(req))return NextResponse.json({error:'요청 출처가 올바르지 않습니다.'},{status:403});return null;}
