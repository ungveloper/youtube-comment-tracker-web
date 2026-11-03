import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowRight, ClipboardList, MessageSquareReply, Sparkles} from 'lucide-react';
import {PublicPage,SupportContact,styles} from '@/components/public-page';

export const metadata:Metadata={
  title:'서비스 소개 | 혈관구조대 댓글 추적기',
  description:'YouTube 채널 댓글을 확인하고, AI 답글 초안을 검토하여 관리하는 관리자용 서비스 소개',
};

export default function AboutPage(){
 return <PublicPage eyebrow="서비스 안내" title="혈관구조대 댓글 추적기" description="채널에 남겨진 댓글과 대댓글을 살펴보고, 답글 작성과 관리 업무를 돕는 YouTube 채널 운영 도구입니다.">
  <div className={styles.grid}>
   <div className={styles.feature}><ClipboardList size={25} aria-hidden="true"/><h2>댓글 모아보기</h2><p>연결된 채널의 영상, 댓글, 대댓글과 답글 대기 상태를 한 화면에서 확인합니다.</p></div>
   <div className={styles.feature}><Sparkles size={25} aria-hidden="true"/><h2>AI 답글 초안</h2><p>댓글 문맥에 맞는 답글을 AI로 제안합니다. 추천 내용을 검토하고 편집할 수 있습니다.</p></div>
   <div className={styles.feature}><MessageSquareReply size={25} aria-hidden="true"/><h2>관리자 직접 처리</h2><p>답글 등록, 수정, 삭제 및 댓글 숨김은 관리자 확인을 거쳐 실행합니다.</p></div>
  </div>
  <section className={styles.card}>
   <h2>서비스 사용 방식</h2>
   <p>이 서비스는 비밀번호로 보호되는 관리자 전용 도구입니다. Google OAuth로 승인된 YouTube 채널에 대해서만 데이터에 접근합니다.</p>
   <p>YouTube Data API Services를 이용해 채널 정보·영상·댓글·대댓글을 조회하며, 답글 초안 생성 요청 시 관련 댓글 내용을 AI 처리 서비스에 보낼 수 있습니다.</p>
   <p>Google 계정 비밀번호는 요청하거나 저장하지 않습니다. 댓글을 자동 게시하지 않으며, YouTube의 댓글 변경 작업은 관리자가 명시적으로 실행해야 합니다.</p>
   <div className={styles.actions}><Link className={styles.primary} href="/">관리자 로그인 <ArrowRight size={16} aria-hidden="true"/></Link><Link className={styles.secondary} href="/privacy">데이터 처리 방식 확인</Link></div>
  </section>
  <section className={styles.card}>
   <h2>운영 및 문의</h2>
   <p>본 서비스는 혈관구조대 YouTube 채널의 댓글 운영을 보조하기 위한 도구입니다. Google 및 YouTube가 제작하거나 보증하는 서비스는 아닙니다.</p>
   <p>문의 및 개인정보 관련 요청: <SupportContact/></p>
   <p className={styles.note}>서비스 사용 전 <Link href="/privacy">개인정보처리방침</Link>과 <Link href="/terms">서비스 이용약관</Link>을 확인해 주세요.</p>
  </section>
 </PublicPage>
}
