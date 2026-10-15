import type {Thread} from './types';
export function withoutModerated(threads:Thread[],ignoredIds:Set<string>):Thread[];
export function removeModerated(threads:Thread[],commentId:string,parentId?:string):Thread[];
