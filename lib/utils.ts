import { clsx, type ClassValue } from 'clsx';import { twMerge } from 'tailwind-merge';
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs));}
export async function api<T>(path:string,init?:RequestInit):Promise<T>{let response:Response;try{response=await fetch(path,{...init,cache:'no-store',headers: {...(init?.body?{'Content-Type':'application/json'}:{}),...init?.headers}})}catch{throw new Error('서버에 연결할 수 없습니다. 네트워크를 확인하세요.')}const json=await response.json().catch(()=>({}));if(!response.ok)throw new Error(json.error||`서버 오류 (${response.status})`);return json as T;}
export const dateLabel=(stamp:string)=>{if(!stamp)return '-';try{return new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp))}catch{return stamp}};
