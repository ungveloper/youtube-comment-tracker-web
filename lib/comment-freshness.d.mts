import type {Thread} from './types';
export declare const NEW_ACTIVITY_WINDOW_MS:number;
export declare function recentlyPublished(publishedAt:unknown,now?:number):boolean;
export declare function hasFreshViewerActivity(previous:Thread|undefined,incoming:Thread,channelId:string,now?:number):boolean;
export declare const LIVE_ACTIVITY_WINDOW_MS:number;
export type VerifiedNewViewerEvent={id:string;threadId:string;publishedAt:string};
export declare function verifiedNewViewerEvents(previous:Thread|undefined,incoming:Thread,channelId:string,checkedAfter:number,now?:number):VerifiedNewViewerEvent[];
