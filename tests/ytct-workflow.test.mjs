import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {threadStatus,stats} from '../lib/thread-logic.mjs';
import {revision,fingerprint} from '../lib/ytct-token.mjs';
import {features,sample,rules,styleContext} from '../lib/ytct-style.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const t={id:'a',videoId:'v',top:{authorChannelId:'viewer',text:'네',updatedAt:'1'},replies:[]};
test('exclusion suppresses queue and count without changing YouTube content',()=>{
 const hidden={...t,excluded:true};
 assert.equal(threadStatus(t,'owner').pending,true);
 assert.equal(threadStatus(hidden,'owner').reason,'excluded');
 assert.equal(stats([{}],[hidden],'owner').pendingThreads,0);
 assert.equal(stats([{}],[t],'owner').pendingThreads,1);
 assert.equal(t.top.text,'네');
});
test('new follow-up restores waiting state and channels have distinct keys',async()=>{
 const done={...t,replies:[{id:'x',authorChannelId:'owner',publishedAt:'2026-01-01'},{id:'y',authorChannelId:'viewer',publishedAt:'2026-01-02'}]};
 const next={...done,replies:[...done.replies,{id:'z',authorChannelId:'viewer',publishedAt:'2026-01-03'}]};
 const token=await fingerprint(revision('own',done));
 assert.match(token,/^[a-f0-9]{64}$/);
 assert.notEqual(token,await fingerprint(revision('other',done)));
 assert.notEqual(token,await fingerprint(revision('own',next)));
 assert.equal(token,await fingerprint(revision('own',{...done,replies:[...done.replies].reverse()})));
 assert.equal(threadStatus(next,'owner').pending,true);
});
test('manual, unchanged, edited and text minimization',()=>{
 const copy='안녕하세요! 감사합니다 😊';
 assert.equal(sample(copy,null).kind,'manual');
 assert.equal(sample(copy,features(copy)).kind,'accepted');
 const edit=sample('짧은 비공개 문구',features(copy),true);
 assert.equal(edit.kind,'edited');
 assert.ok(edit.changes.includes('emoji'));
 assert.ok(!JSON.stringify(edit).includes('비공개'));
});
test('local patterns, manual instructions, muted rules and off switch',()=>{
 const manual=sample('안녕하세요! 감사합니다 😊',null);
 const local=Array(3).fill(manual);
 const all=Array(12).fill(sample('감사합니다.',null));
 const prefs={enabled:true,notes:'점잖게',muted:[]};
 assert.deepEqual(rules([manual]),[]);
 assert.match(styleContext(all,local,prefs),/동일 영상:.*이모지/);
 assert.doesNotMatch(styleContext(all,local,{...prefs,muted:['emoji']}),/이모지/);
 assert.equal(styleContext(all,local,{...prefs,enabled:false}),'');
 assert.match(styleContext(all,local,prefs),/점잖게/);
});
test('write order and applied draft provenance',()=>{
 const route=read('app/api/replies/route.ts');
 assert.ok(route.indexOf('await db.record')>route.indexOf("result=await youtube('comments'"));
 assert.match(route,/catch\{warning=failure\}/);
 const card=read('components/thread-card.tsx');
 assert.match(card,/appliedDraft:appliedDraft.current/);
 assert.ok(card.includes('appliedDraft.current=version.source'));
 assert.ok(card.includes('writeVersion(manualVersion(text,appliedDraft.current))'));
 assert.match(card,/updateDraft\(e.target.value\)/);
});
test('toast timeout, dismissal and separate action are connected',()=>{
 const toast=read('components/ytct-toast.tsx');
 assert.match(toast,/if\(item.error\)return;/);
 assert.match(toast,/close\(item.id\),2000/);
 assert.match(toast,/onPointerMove/);
 assert.match(read('components/new-comment-notice.tsx'),/label:'확인하기'/);
});
test('schema only provisions namespaced objects, with RLS',()=>{
 const sql=read('supabase/ytct-workflow.sql');
 assert.equal((sql.match(/enable row level security/g)||[]).length,3);
 assert.doesNotMatch(sql,/public\.(?!ytct_)/);
 assert.doesNotMatch(sql,/drop table/i);
});
test('repeated operator edits drive phrasing without storing the source sentences',()=>{
 const edit=sample('가까운 병원에서 확인해 보시면 좋겠습니다.',features('의료기관 방문을 권장드립니다.'),true);
 assert.ok(edit.changes.includes('recommendation'));
 assert.ok(edit.changes.includes('vocabulary'));
 assert.match(styleContext([edit,edit,edit],[],{enabled:true,muted:[],notes:''}),/부드럽게 표현/);
});
