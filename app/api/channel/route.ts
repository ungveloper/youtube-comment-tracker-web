import { NextRequest,NextResponse } from 'next/server';
import {guard} from '@/lib/auth';import {ownChannel,safeError} from '@/lib/youtube';
export async function GET(req:NextRequest){const denied=await guard(req);if(denied)return denied;try{const channel=await ownChannel();return NextResponse.json({channel});}catch(e){const x=safeError(e);return NextResponse.json({error:x.error,code:x.code},{status:x.status})}}
