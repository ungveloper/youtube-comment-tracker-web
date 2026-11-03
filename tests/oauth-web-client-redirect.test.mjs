import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../scripts/setup-youtube.mjs',import.meta.url),'utf8');

test('web OAuth setup has a fixed 127.0.0.1:63748 callback for an exact redirect match',()=>{
 assert.match(source,/const OAUTH_REDIRECT_URI='http:\/\/127\.0\.0\.1:63748\/oauth\/callback'/);
 assert.match(source,/const redirect=OAUTH_REDIRECT_URI/);
 assert.match(source,/server\.listen\(63748,'127\.0\.0\.1',resolve\)/);
 assert.doesNotMatch(source,/server\.listen\(0,/);
 assert.doesNotMatch(source,/address\.port/);
});

test('authorization and token exchange use exactly the same fixed redirect URI',()=>{
 assert.match(source,/redirect_uri:redirect,scope,access_type:'offline',prompt:'consent',state/);
 assert.match(source,/client_secret:secret,redirect_uri:redirect,grant_type:'authorization_code'/);
 assert.match(source,/here\.pathname!=='\/oauth\/callback'/);
 assert.match(source,/here\.searchParams\.get\('state'\)!==state/);
});

test('OAuth script keeps credentials local, YouTube scope and saves refresh token',()=>{
 assert.match(source,/const file='\.env\.local'/);
 assert.match(source,/vars\.YOUTUBE_CLIENT_ID/);
 assert.match(source,/vars\.YOUTUBE_CLIENT_SECRET/);
 assert.match(source,/https:\/\/www\.googleapis\.com\/auth\/youtube\.force-ssl/);
 assert.match(source,/YOUTUBE_REFRESH_TOKEN:auth\.refresh_token/);
 assert.match(source,/writeFileSync\(file,body,\{mode:0o600\}\)/);
});

test('occupied localhost port fails instead of changing URI silently',()=>{
 assert.match(source,/server\.once\('error',reject\)/);
 assert.match(source,/로컬 인증 포트 63748을 열 수 없습니다/);
 assert.doesNotMatch(source,/server\.listen\(0,/);
});
