import type {Thread} from './types';
import * as helpers from './comment-views.mjs';
export const hasChannelReply=helpers.hasChannelReply as (thread:Thread,channelId:string)=>boolean;
export const latestOwnReplyAt=helpers.latestOwnReplyAt as (thread:Thread,channelId:string)=>string;
export const formatCount=helpers.formatCount as (value:number)=>string;
