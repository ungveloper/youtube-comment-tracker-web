import type {ReactNode} from 'react';
import Link from 'next/link';
import {ArrowUpRight, MessageSquareText, ShieldCheck} from 'lucide-react';
import styles from './public-page.module.css';

export function SupportContact() {
  // Set APP_SUPPORT_EMAIL on Vercel before submitting the site for OAuth review.
  // No real personal email address is hardcoded in this public repository.
  const email = (process.env.APP_SUPPORT_EMAIL || '').trim();
  return email ? (
    <a href={`mailto:${email}`} className={styles.link}>{email}</a>
  ) : (
    <span className={styles.warning}>운영자 연락 이메일 미설정 — 배포 환경변수 APP_SUPPORT_EMAIL 입력 필요</span>
  );
}

export function PublicPage({eyebrow,title,description,children}:{
  eyebrow:string;
  title:string;
  description:string;
  children:ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <Link href="/about" className={styles.brand} aria-label="혈관구조대 댓글 추적기 소개로 이동">
          <span className={styles.brandMark}><MessageSquareText size={21} aria-hidden="true"/></span>
          <span>혈관구조대 <strong>댓글 추적기</strong></span>
        </Link>
        <nav className={styles.nav} aria-label="서비스 안내">
          <Link href="/about">서비스 소개</Link>
          <Link href="/privacy">개인정보처리방침</Link>
          <Link href="/terms">이용약관</Link>
          <Link href="/" className={styles.login}>관리자 로그인 <ArrowUpRight size={14} aria-hidden="true"/></Link>
        </nav>
      </header>
      <main className={styles.main}>
        <div className={styles.intro}>
          <span className={styles.eyebrow}><ShieldCheck size={15} aria-hidden="true"/> {eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {children}
      </main>
      <footer className={styles.footer}>
        <span>혈관구조대 댓글 추적기 · YouTube 채널 운영 지원 도구</span>
        <nav aria-label="정책 및 외부 서비스 링크">
          <Link href="/about">소개</Link>
          <Link href="/privacy">개인정보처리방침</Link>
          <Link href="/terms">이용약관</Link>
          <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube 약관 <ArrowUpRight size={12} aria-hidden="true"/></a>
        </nav>
      </footer>
    </div>
  );
}

export {styles};
