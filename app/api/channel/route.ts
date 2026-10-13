import { NextRequest,NextResponse } from 'next/server';
import {guard} from '@/lib/auth';import {ownChannel,assertInputChannel,safeError} from '@/lib/youtube';
export async function GET(req:NextRequest){const denied=await guard(req);if(denied)return denied;try{const channel=await ownChannel();const input=req.nextUrl.searchParams.get('input');if(input)await assertInputChannel(input,channel);return NextResponse.json({channel});}catch(e){const x=safeError(e);return NextResponse.json({error:x.error,code:x.code},{status:x.status})}}
