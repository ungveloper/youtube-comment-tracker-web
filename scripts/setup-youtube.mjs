#!/usr/bin/env node
/** Interactive local OAuth bootstrap. Uses Node built-ins only. Never pushes secrets. */
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
const file='.env.local';
const existing=existsSync(file)?readFileSync(file,'utf8'):'';
const vars=Object.fromEntries(existing.split(/\r?\n/).filter(l=>/^\w+=/.test(l)).map(l=>{const at=l.indexOf('=');return [l.slice(0,at),l.slice(at+1).replace(/^['"]|['"]$/g,'')]}));
const reader=createInterface({input:process.stdin,output:process.stdout});
console.log('YouTube OAuth 연결 도우미 (기존 Google Cloud 웹 애플리케이션/데스크톱 앱 OAuth 클라이언트 지원)');
console.log('1. Google Cloud에서 YouTube Data API v3 사용 설정\n2. 클라이언트 유형이 웹 애플리케이션이면 승인된 리디렉션 URI를 아래 주소와 일치시켜야 합니다.');
const id=vars.YOUTUBE_CLIENT_ID||await reader.question('Client ID: ');
const secret=vars.YOUTUBE_CLIENT_SECRET||await reader.question('Client Secret: ');
if(!id||!secret){console.error('Client ID/Secret가 필요합니다.');process.exit(1)}
const state=randomBytes(18).toString('hex');
// An existing Web application OAuth client requires an *exact* redirect URI match.
// Keep the loopback port fixed; do not change to listen(0), which selects a random port.
const OAUTH_REDIRECT_URI='http://127.0.0.1:63748/oauth/callback';
const redirect=OAUTH_REDIRECT_URI;
const server=createServer();
console.log(`\nGoogle Cloud 웹 애플리케이션 클라이언트 > 승인된 리디렉션 URI에 추가:\n${redirect}\n`);
try {
 await new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(63748,'127.0.0.1',resolve);
 });
} catch(error) {
 console.error(`로컬 인증 포트 63748을 열 수 없습니다. 다른 프로그램이 사용 중인지 확인하세요 (${error.code||error.message}).`);
 reader.close();
 process.exit(1);
}
const scope='https://www.googleapis.com/auth/youtube.force-ssl';
const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
for(const [k,v] of Object.entries({client_id:id,response_type:'code',redirect_uri:redirect,scope,access_type:'offline',prompt:'consent',state}))url.searchParams.set(k,v);
console.log('\n다음 URL을 복사해 로컬 브라우저에서 Google 인증을 완료하세요:\n\n'+url.toString()+'\n');
const result=await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{server.close();reject(new Error('OAuth 인증 시간이 초과되었습니다.'))},180000);
  server.on('request',(req,res)=>{
    const here=new URL(req.url,'http://127.0.0.1');if(here.pathname!=='/oauth/callback'){res.end('Not found');return;}
    if(here.searchParams.get('state')!==state){res.statusCode=400;res.end('Invalid state');clearTimeout(timeout);server.close();reject(new Error('OAuth state mismatch'));return;}
    const code=here.searchParams.get('code');if(!code){res.statusCode=400;res.end('Authentication denied');clearTimeout(timeout);server.close();reject(new Error(here.searchParams.get('error')||'OAuth denied'));return;}
    res.end('<h2>YouTube authorization completed.</h2><p>You may return to Terminal.</p>');clearTimeout(timeout);server.close();resolve(code);
  });
});
try{
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:result,client_id:id,client_secret:secret,redirect_uri:redirect,grant_type:'authorization_code'})});const auth=await r.json();if(!r.ok||!auth.refresh_token)throw new Error(auth.error_description||'Refresh Token을 받지 못했습니다. 동의 화면과 prompt=consent 설정을 확인하세요.');
 const c=await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',{headers:{Authorization:`Bearer ${auth.access_token}`}});const channel=await c.json();if(!c.ok||!channel.items?.[0])throw new Error('인증된 YouTube 채널을 찾지 못했습니다.');
 const values={YOUTUBE_CLIENT_ID:id,YOUTUBE_CLIENT_SECRET:secret,YOUTUBE_REFRESH_TOKEN:auth.refresh_token,YOUTUBE_CHANNEL_ID:channel.items[0].id};
 let body=existing;for(const [key,value] of Object.entries(values)){const line=`${key}=${value}`;const re=new RegExp(`^${key}=.*$`,'m');body=re.test(body)?body.replace(re,line):`${body.trimEnd()}\n${line}\n`;}writeFileSync(file,body,{mode:0o600});
 console.log(`\n연결 성공: ${channel.items[0].snippet.title} (${channel.items[0].id})\n.env.local에 토큰을 저장했습니다. Git에 커밋하거나 공유하지 마세요. Vercel 배포 시 환경변수에 별도로 등록하세요.`);
}catch(e){console.error('OAuth 연결 실패:',e.message);process.exitCode=1}finally{reader.close()}
