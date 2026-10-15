import type {Thread} from './types';
export declare const NEW_ACTIVITY_WINDOW_MS:number;
export declare function recentlyPublished(publishedAt:unknown,now?:number):boolean;
export declare function hasFreshViewerActivity(previous:Thread|undefined,incoming:Thread,channelId:string,now?:number):boolean;
