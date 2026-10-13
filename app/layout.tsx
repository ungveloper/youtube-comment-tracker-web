import type {Metadata} from 'next';import './globals.css';import {Providers} from '@/components/providers';
export const metadata:Metadata={title:'CommentTracker | YouTube 댓글 관리',description:'내 유튜브 채널 전체 댓글 추적과 AI 답글 관리'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ko"><body><Providers>{children}</Providers></body></html>}
