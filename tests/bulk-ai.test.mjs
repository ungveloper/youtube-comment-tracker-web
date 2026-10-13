import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visibleBatch,runBatch} from '../lib/bulk-ai.mjs';

const threads=Array.from({length:51},(_,i)=>({id:`thread-${i+1}`}));
test('Visible AI snapshot includes only the currently rendered first 20 in their order',()=>{
 const ids=visibleBatch(threads,20);
 assert.equal(ids.length,20);
 assert.equal(ids.at(0),'thread-1');
 assert.equal(ids.at(-1),'thread-20');
 assert.ok(!ids.includes('thread-21'));
});
test('After clicking load more, visible AI snapshot includes only first 40',()=>{
 assert.equal(visibleBatch(threads,40).length,40);
 assert.equal(visibleBatch(threads,40).at(-1),'thread-40');
 assert.equal(visibleBatch(threads,0).length,0);
});
test('AI batch waits sequentially and skips existing suggestions',async()=>{
 const called=[];let concurrent=0,maxConcurrent=0;
 const progress=await runBatch(['a','b','c'],async id=>{
  concurrent++;maxConcurrent=Math.max(concurrent,maxConcurrent);called.push(id);
  await new Promise(resolve=>setImmediate(resolve));
  concurrent--;
  return id==='b'?'skipped':'created';
 },()=>false,()=>{});
 assert.deepEqual(called,['a','b','c']);
 assert.equal(maxConcurrent,1);
 assert.deepEqual([progress.processed,progress.created,progress.skipped,progress.failed],[3,2,1,0]);
});
test('AI batch stops on first failed call without processing remaining IDs',async()=>{
 const called=[];
 const progress=await runBatch(['a','b','c'],async id=>{called.push(id);return id==='b'?'failed':'created'},()=>false,()=>{});
 assert.deepEqual(called,['a','b']);
 assert.equal(progress.failed,1);
 assert.equal(progress.cancelled,true);
});
test('AI batch cancellation stops after the current request',async()=>{
 let stop=false;const called=[];
 const progress=await runBatch(['a','b','c'],async id=>{called.push(id);stop=true;return 'created'},()=>stop,()=>{});
 assert.deepEqual(called,['a']);
 assert.equal(progress.cancelled,true);
});
