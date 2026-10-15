import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('login no longer displays security notice or manual channel entry',()=>{
 const shell=read('components/shell.tsx');
 assert.doesNotMatch(shell,/인증된 사용자만 YouTube API와 AI API에 접근할 수 있습니다/);
 assert.doesNotMatch(shell,/채널 URL \/ @핸들|이 채널로 시작하기|OAuth로 인증한 채널과 동일한/);
 assert.doesNotMatch(shell,/t\.connect\(|setInput\(|<Link2/);
 assert.match(shell,/!t\.connected\).*?return|if\(!t\.connected\)return/);
 assert.match(shell,/t\.retryChannel\(\)/);
 assert.match(shell,/t\.connecting/);
});

test('authorized startup and successful password login attempt server-verified channel automatically',()=>{
 const provider=read('components/tracker-provider.tsx');
 assert.match(provider,/if\(st\.authorized\)await retryChannel\(\)/);
 assert.match(provider,/const login=async\(password:string\)=>\{/);
 assert.match(provider,/await retryChannel\(\)/);
 assert.match(provider,/const loadChannel=useCallback\(async\(\)=>\{const result=await api<\{channel:Channel\}>\('\/api\/channel'\)/);
 assert.doesNotMatch(provider,/localStorage\.getItem\('ytct:channelInput'\)/);
 assert.doesNotMatch(provider,/localStorage\.setItem\('ytct:channelInput'/);
 assert.doesNotMatch(provider,/\/api\/channel\?input=/);
});

test('channel mismatch never marks the UI connected and lets the user retry',()=>{
 const provider=read('components/tracker-provider.tsx');
 const channel=provider.slice(provider.indexOf('const retryChannel=useCallback'),provider.indexOf('const login=async'));
 assert.match(channel,/await loadChannel\(\)/);
 assert.match(channel,/connectedRef\.current=true;\s*setConnected\(true\)/);
 assert.match(channel,/catch\(e\)\{[\s\S]*?connectedRef\.current=false;\s*setConnected\(false\)/);
 assert.match(channel,/setError\(/);
 assert.match(read('components/shell.tsx'),/채널 연결 다시 확인/);
});

test('server requires configured channel ID matching OAuth-owned channel',()=>{
 const youtube=read('lib/youtube.ts');
 const own=youtube.slice(youtube.indexOf('export async function ownChannel()'),youtube.indexOf('export function extractChannelInput'));
 assert.match(own,/process\.env\.YOUTUBE_CHANNEL_ID\?\.trim\(\)/);
 assert.match(own,/if\(!expectedId\)throw new ApiError/);
 assert.match(own,/items\.find\(\(it:any\)=>it\.id===expectedId\)/);
 assert.doesNotMatch(own,/items\[0\]/);
 const route=read('app/api/channel/route.ts');
 assert.match(route,/await guard\(req\)/);
 assert.match(route,/await ownChannel\(\)/);
 assert.doesNotMatch(route,/assertInputChannel|searchParams\.get\('input'\)/);
});
