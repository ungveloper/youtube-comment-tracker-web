import type {Metadata} from 'next';
import Link from 'next/link';
import {PublicPage,SupportContact,styles} from '@/components/public-page';

export const metadata:Metadata={
  title:'서비스 이용약관 | 혈관구조대 댓글 추적기',
  description:'YouTube 댓글 관리 서비스 이용 조건, 관리자의 책임, YouTube 약관 및 문의 안내',
};

export default function TermsPage(){
 return <PublicPage eyebrow="서비스 이용 안내" title="서비스 이용약관" description="관리자용 YouTube 댓글 관리 도구의 사용 조건과 주의사항을 안내합니다.">
  <section className={styles.card}>
   <h2>1. 서비스 목적 및 이용 대상</h2>
   <p>혈관구조대 댓글 추적기는 인증된 YouTube 채널 관리자를 위한 댓글 조회·답글 작성 보조 도구입니다. 채널 관리 권한과 서비스 접속 권한이 있는 사용자만 관리 기능을 이용할 수 있습니다.</p>
   <p>서비스의 AI 답글은 검토용 초안이며, 자동으로 YouTube에 게시되지 않습니다.</p>
  </section>
  <section className={styles.card}>
   <h2>2. YouTube 및 Google 서비스 이용</h2>
   <p>서비스는 YouTube API Services를 이용합니다. 서비스를 이용하는 사용자는 <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube 서비스 약관</a>에도 동의하고 이를 준수해야 합니다.</p>
   <p>관련 데이터의 처리는 <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google 개인정보처리방침</a> 및 본 서비스의 <Link href="/privacy">개인정보처리방침</Link>을 참고하세요.</p>
  </section>
  <section className={styles.card}>
   <h2>3. 관리자 책임 및 댓글 관리</h2>
   <ul>
    <li>관리자는 AI 추천 답글의 사실관계·표현을 검토한 후 게시 여부를 직접 결정합니다.</li>
    <li>댓글 등록·수정·삭제·숨김은 관리자의 명시적 확인 후 실행됩니다.</li>
    <li>원댓글·대댓글 숨김 처리와 본인이 작성한 답글 영구 삭제의 동작은 다를 수 있습니다.</li>
    <li>타인의 권리 침해, 스팸, 허위 정보 등 YouTube 정책을 위반하는 용도로 이용해서는 안 됩니다.</li>
   </ul>
  </section>
  <section className={styles.card}>
   <h2>4. 이용 제한 및 서비스 변경</h2>
   <p>Google OAuth 권한 만료·취소, YouTube API 할당량, 네트워크 문제, 외부 서비스의 정책 변경 등에 따라 일부 기능을 사용할 수 없을 수 있습니다. 관리자는 민감한 답글이나 의료 관련 안내를 게시하기 전에 내용이 정확한지 확인해야 합니다.</p>
   <p>서비스 기능이나 운영 정책이 변경되면 관련 안내를 업데이트합니다.</p>
  </section>
  <section className={styles.card}>
   <h2>5. 운영자 문의</h2>
   <p>서비스 이용, 개인정보, 데이터 삭제와 관련된 문의는 아래 연락처로 요청할 수 있습니다.</p>
   <p>운영자 연락처: <SupportContact/></p>
   <p><Link href="/about">서비스 소개로 돌아가기</Link></p>
  </section>
 </PublicPage>
}
