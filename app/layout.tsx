import type {Metadata} from 'next';import './globals.css';import {PublicAwareProviders} from '@/components/public-aware-providers';
export const metadata:Metadata={title:'혈관구조대 댓글 추적기 | YouTube 댓글 관리',description:'내 유튜브 채널 전체 댓글 추적과 AI 답글 관리',verification:{google:'P0E1G7l2QmI9JwYHJoroaLCu18-RMdDf-AYEitdo-KQ'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ko"><body><PublicAwareProviders>{children}</PublicAwareProviders></body></html>}
