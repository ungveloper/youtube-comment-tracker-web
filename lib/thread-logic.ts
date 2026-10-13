import type {Thread,Video,AiExample} from './types';
// Runtime kept in plain JS for dependency-free Node regression tests.
import * as logic from './thread-logic.mjs';
export const threadStatus = logic.threadStatus as (thread:Thread,channelId:string)=>{pending:boolean;newReplies:number;reason:string};
export const stats = logic.stats as (videos:Video[],threads:Thread[],channelId:string,complete?:boolean)=>{videos:number;pendingVideos:number;pendingThreads:number;complete:boolean};
export const findExamples = logic.findExamples as (threads:Thread[],channelId:string,videoId:string,question:string,limit?:number)=>AiExample[];
export const searchThreads = logic.searchThreads as (threads:Thread[],query:string,videos:Video[])=>Thread[];
