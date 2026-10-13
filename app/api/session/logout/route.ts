import { NextRequest,NextResponse } from 'next/server';
import {clearSession,guard} from '@/lib/auth';
export async function POST(req:NextRequest){const denied=await guard(req,true);if(denied)return denied;return clearSession(NextResponse.json({ok:true}))}
