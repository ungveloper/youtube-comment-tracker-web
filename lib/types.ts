export type Video = {
  id: string; title: string; description: string; publishedAt: string;
  thumbnail: string; channelId: string;
};
export type Comment = {
  id: string; parentId?: string; author: string; authorChannelId: string;
  authorAvatar: string; text: string; publishedAt: string; updatedAt: string;
  likeCount: number;
};
export type Thread = {
  excluded?:boolean;
  excludedIds?:string[];
  legacyExclusion?:boolean;
  id: string; videoId: string; top: Comment; replies: Comment[];
  totalReplyCount: number; checkedAt: number; canReply: boolean;
};
export type Channel = {id:string; title:string; avatar:string; videoCount:number; uploadsId:string};
export type ApiPage<T> = {items:T[]; nextPageToken?:string; total?:number; quotaUnits?:number};
export type Usage = {inputTokens:number; outputTokens:number; totalTokens:number; model:string};
export type RevisionReport = {request:string; status:'applied'|'partial'|'not_applied'|'unverified'; source:'automatic'|'ai'|'unverified'; reason:string};
export type AiResult = {before?:{text:string;source:string};styleWarning?:string;text:string; usage:Usage; revisionReport?:RevisionReport; feedbackLog?:string[]};
export type AiExample = {question:string; answer:string; videoId:string};
