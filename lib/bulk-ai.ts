import * as runtime from './bulk-ai.mjs';
export type BatchOutcome='created'|'skipped'|'failed';
export type BulkState={total:number;processed:number;created:number;skipped:number;failed:number;running:boolean;cancelled:boolean};
export const visibleBatch=runtime.visibleBatch as (items:ReadonlyArray<{id:string}>,limit:number)=>string[];
export const runBatch=runtime.runBatch as (
 ids:string[],
 generate:(id:string)=>Promise<BatchOutcome>,
 isCancelled:()=>boolean,
 onProgress:(progress:BulkState)=>void
)=>Promise<BulkState>;
