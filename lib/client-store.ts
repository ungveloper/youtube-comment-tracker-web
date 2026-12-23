import type {Thread,Video,AiResult} from './types';
const DB='ytct-v1';const STORE='records';const MAX_AGE=30*24*60*60*1000;
export type Snapshot={videos:Video[];threads:Thread[];lastSynced:number;lastFullSynced?:number;lastFeedChecked?:number};
let dbPromise:Promise<IDBDatabase>|undefined;
function db(){if(typeof indexedDB==='undefined')return Promise.reject(new Error('IndexedDB unavailable'));return dbPromise??=new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});}
export async function storageGet<T>(key:string):Promise<T|undefined>{try{const conn=await db();return await new Promise((resolve,reject)=>{const tx=conn.transaction(STORE,'readonly');const request=tx.objectStore(STORE).get(key);request.onsuccess=()=>resolve(request.result as T|undefined);request.onerror=()=>reject(request.error)})}catch{return undefined}}
export async function storageSet(key:string,value:unknown):Promise<void>{try{const conn=await db();await new Promise<void>((resolve,reject)=>{const tx=conn.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}catch{/* Graceful degradation when browser storage unavailable */}}
export async function storageDelete(key:string):Promise<void>{try{const conn=await db();await new Promise<void>((resolve,reject)=>{const tx=conn.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}catch{}}
export const cacheKey=(channelId:string)=>`cache:${channelId}`;
export const draftKey=(channelId:string,commentId:string)=>`draft:${channelId}:${commentId}`;
export const historyKey=(channelId:string,commentId:string)=>`ai:${channelId}:${commentId}`;
export async function loadSnapshot(channelId:string):Promise<Snapshot|undefined>{const snapshot=await storageGet<Snapshot>(cacheKey(channelId));if(!snapshot)return undefined;if(!snapshot.lastSynced||Date.now()-snapshot.lastSynced>MAX_AGE){await storageDelete(cacheKey(channelId));return undefined;}return snapshot;}
export async function clearDrafts(channelId:string){try{const conn=await db();await new Promise<void>((resolve,reject)=>{const tx=conn.transaction(STORE,'readwrite');const store=tx.objectStore(STORE);const req=store.openKeyCursor();req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;const key=String(cursor.key);if(key.startsWith(`draft:${channelId}:`)||key.startsWith(`ai:${channelId}:`))store.delete(key);cursor.continue()};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}catch{}}
export async function saveAiHistory(channelId:string,threadId:string,history:AiResult[]){await storageSet(historyKey(channelId,threadId),history.slice(-3))}

// Keep the two legacy keys readable while committing both values together.
export async function saveComposer(channelId:string,threadId:string,text:string,source:string,history?:AiResult[]){
  try{
    const conn=await db();
    const key=draftKey(channelId,threadId);
    await new Promise<void>((resolve,reject)=>{
      const tx=conn.transaction(STORE,'readwrite');
      const store=tx.objectStore(STORE);
      store.put(text,key);
      store.put(source,key+':source');
      if(history)store.put(history.slice(-3),historyKey(channelId,threadId));
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error);
    });
    return true;
  }catch{return false}
}
