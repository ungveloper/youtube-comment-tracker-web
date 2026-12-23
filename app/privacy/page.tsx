import type {Metadata} from 'next';
import Link from 'next/link';
import {PublicPage,SupportContact,styles} from '@/components/public-page';

export const metadata:Metadata={
  title:'개인정보처리방침 | 혈관구조대 댓글 추적기',
  description:'YouTube 및 Google 사용자 데이터 접근, AI 처리, 브라우저 저장과 삭제·권한 철회 안내',
};

export default function PrivacyPage(){
 return <PublicPage eyebrow="개인정보 보호" title="개인정보처리방침" description="혈관구조대 댓글 추적기가 YouTube 데이터에 접근하고 사용하는 방법을 안내합니다.">
  <section className={styles.card}>
   <h2>1. 서비스와 처리 목적</h2>
   <p>혈관구조대 댓글 추적기(이하 ‘서비스’)는 채널 관리자가 댓글과 대댓글을 조회하고, 답글 대기를 분류하며, AI 답글 초안을 검토하고, 관리자의 명시적 요청에 따라 답글·댓글을 관리하도록 지원합니다.</p>
   <p>서비스는 <a href="https://developers.google.com/youtube/v3" target="_blank" rel="noopener noreferrer">YouTube API Services</a>를 사용합니다. Google 계정에 대한 접근은 OAuth로 승인된 권한 범위에서만 이루어지며, Google 계정 비밀번호를 수집하지 않습니다.</p>
  </section>
  <section className={styles.card}>
   <h2>2. 접근·이용하는 정보</h2>
   <ul>
    <li>OAuth 인증에 필요한 YouTube 채널 정보와 승인된 접근 토큰</li>
    <li>채널 동영상의 ID, 제목, 설명, 게시 일시, 썸네일</li>
    <li>영상 댓글·대댓글의 내용, 작성자 표시 이름·프로필 이미지·작성자 채널 ID, 작성 일시, 좋아요 수 및 답글 상태</li>
    <li>관리자가 작성하거나 수정하는 답글 초안과 AI 추천 답글 및 생성 요청에 첨부하는 대화 문맥</li>
    <li>서비스 로그인 유지에 필요한 세션 쿠키와 동기화·검색을 위한 브라우저 저장 데이터</li>
   </ul>
   <p>이 데이터는 채널 댓글 관리, 답글 생성·검토, 동기화 및 운영 기능 제공을 위해 사용합니다.</p>
  </section>
  <section className={styles.card}>
   <h2>3. 데이터 처리 및 외부 서비스</h2>
   <p>서비스는 Google의 YouTube Data API를 통해 채널·영상·댓글 정보를 조회하고, 관리자가 요청한 댓글 작업을 YouTube에 반영합니다.</p>
   <p>관리자가 AI 답글 생성을 요청하면 관련 댓글 내용, 대화 내역, 영상 제목·설명 및 관리자가 입력한 지침·수정 요청이 <a href="https://openai.com/policies/privacy-policy/" target="_blank" rel="noopener noreferrer">OpenAI API</a>로 전송될 수 있습니다. 앱의 API 요청에는 결과 저장을 비활성화하는 <code>store: false</code> 설정을 사용합니다. 이 설정이 서비스 제공자의 모든 보존 정책을 없애는 것은 아닙니다.</p>
   <p>로그인한 관리자만 승인된 채널의 데이터를 조회하도록 서버에서 세션과 채널 소유권을 확인합니다. 서비스는 채널 데이터의 광고 목적 판매 기능을 제공하지 않습니다.</p>
  </section>
  <section className={styles.card}>
       <h2>채널 공용 업무 기록</h2>
    <p>답글 불필요 표시와 문체 관리를 위해 채널 및 대화의 해시 식별값, 앱에서 입력한 답글과 적용한 AI 초안의 문체 특성 및 변경 항목, 관리자가 작성한 공통 지침을 Supabase에 저장합니다. 이 기능은 시청자 댓글 원문이나 사용자 이름을 공용 DB에 저장하지 않습니다. 문체 지침과 분석된 경향은 다음 추천 시 OpenAI에 전달될 수 있습니다.</p>
    <p>공용 업무 기록은 관리자가 삭제하거나 적용되는 보존 의무에 따라 정리할 때까지 유지됩니다. 설정의 AI 학습 관리에서 학습 중지 및 기록 삭제, 답글 불필요 전체 해제가 가능합니다. 브라우저 데이터 삭제만으로는 공용 기록이 삭제되지 않습니다. 접근 권한 철회 또는 삭제 요청 시 아래 연락처로 알려 주세요.</p>
    <h2>4. 저장 위치, 기간 및 보안</h2>
   <ul>
    <li>동영상·댓글 동기화 데이터는 관리자가 사용하는 브라우저의 IndexedDB에 임시 저장될 수 있으며, 30일 이상 갱신되지 않은 캐시는 로드할 때 만료 처리합니다.</li>
    <li>답글 초안과 AI 추천 내역은 같은 브라우저에 별도로 저장될 수 있으며, 캐시 정리와 별개로 관리자의 삭제 조치가 필요할 수 있습니다.</li>
    <li>사이트 로그인에는 HttpOnly 세션 쿠키를 사용하고, 세션의 최대 유효기간은 7일입니다.</li>
    <li>OAuth Refresh Token과 API 비밀키는 서버 환경변수로 관리하며 일반 웹페이지에서 표시하지 않습니다.</li>
   </ul>
   <p>브라우저 저장소의 데이터는 브라우저의 사이트 데이터 삭제 또는 앱의 데이터 정리 기능으로 삭제할 수 있습니다. 브라우저 내 데이터 삭제는 YouTube에 등록된 댓글 자체를 삭제하지 않습니다.</p>
  </section>
  <section className={styles.card}>
   <h2>5. 접근 권한 철회 및 데이터 삭제 요청</h2>
   <p>Google 계정의 <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">서드 파티 앱 접근 권한 관리</a>에서 언제든 서비스의 YouTube 접근 권한을 철회할 수 있습니다. 권한 철회 후에는 YouTube API 연결 기능이 중단될 수 있습니다.</p>
   <p>접근 권한 철회와 별개로, 서비스에 저장된 데이터 및 서버 환경변수에 남아 있는 인증정보 삭제를 요청할 수 있습니다. 삭제·처리 확인을 원할 때는 아래 운영자 연락처로 문의해 주세요. 운영자는 요청에 따라 관련 저장 데이터와 인증정보 정리 여부를 확인해야 합니다.</p>
   <p>문의 및 삭제 요청: <SupportContact/></p>
   <p className={styles.note}>앱에 저장된 데이터 삭제와 YouTube 플랫폼의 댓글 삭제는 서로 다른 작업입니다. YouTube에 게시된 콘텐츠는 YouTube 또는 승인된 댓글 관리 기능에서 별도로 삭제해야 합니다.</p>
  </section>
  <section className={styles.card}>
   <h2>6. 관련 정책 및 변경 안내</h2>
   <p>서비스는 <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube 서비스 약관</a>, <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google 개인정보처리방침</a> 및 관련 YouTube API 정책을 따르도록 운영합니다.</p>
   <p>데이터 처리 방식이 변경되는 경우 이 페이지의 내용을 업데이트하고, 필요한 경우 이용자에게 다시 고지하거나 동의를 요청합니다.</p>
   <p className={styles.note}>본 안내문은 공개된 애플리케이션 코드에서 확인 가능한 동작을 기준으로 작성되었습니다. 운영 환경의 실제 보관·삭제 절차와 문의 연락처를 확인한 후 게시해야 합니다.</p>
   <p><Link href="/terms">서비스 이용약관 확인</Link></p>
  </section>
 </PublicPage>
}
