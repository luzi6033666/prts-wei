import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './globals.css';

// Text uses the reader's system fonts (DESIGN.md §3); only the code / ID face is self-hosted (SIL OFL 1.1).
const mono = localFont({ src: [{ path: './fonts/jetbrains-mono-400.woff2', weight: '400' }, { path: './fonts/jetbrains-mono-600.woff2', weight: '600' }], variable: '--font-mono-face', display: 'swap' });
import SiteNav from '@/components/SiteNav';
import HashOpen from '@/components/HashOpen';
import Motion from '@/components/Motion';
import RunBar from '@/components/RunBar';
import ReportLink from '@/components/ReportLink';
import { REPO } from '@/lib/site';
import { BondColorStyle } from '@/components/BondChip';
import { getIndex } from '@/lib/data';

export const metadata: Metadata = {
  metadataBase: new URL('https://prts.luzi66.de'),
  title: { default: '卫戍协议研究所', template: '%s · 卫戍协议研究所' },
  description: '明日方舟「卫戍协议·规程」数据图鉴与攻略。数据取自客户端解包与 PRTS，标注来源与可信度。',
  icons: { icon: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f6f6f3' }, { media: '(prefers-color-scheme: dark)', color: '#0f1012' }], width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  const idx = getIndex();
  const seasons = idx.seasons.map((s) => ({ id: s.id, name: s.name, sequence: s.sequence, isCurrent: s.isCurrent, phase: s.phase, label: s.label }));
  return (
    <html lang="zh-CN" className={mono.variable} suppressHydrationWarning>
      <head>
        {/* apply a stored theme before first paint (no flash); with none stored the system setting applies. Also the notice the visitor closed (SeasonNotice) */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('pl-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;var n=localStorage.getItem('pl-notice');if(n)document.documentElement.dataset.notice=n}catch(e){}" }} />
      </head>
      <body>
        <BondColorStyle />
        <SiteNav seasons={seasons} current={idx.current} />
        <main className="mx-auto max-w-[1200px] px-4 pb-20 md:px-8">{children}</main>
        <footer className="mt-8 border-t border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-8 text-xs leading-relaxed text-dim md:px-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <span className="flex items-center gap-2 text-[13px] text-muted">
              <img src="/brand/logo.svg" alt="" aria-hidden="true" width={18} height={18} className="h-[18px] w-[18px]" />
              卫戍协议研究所 · 非官方玩家资料站
            </span>
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]" id="footer-links">
              <a href="/sources/" className="text-muted hover:text-ink">来源与可信度</a>
              <a href="/data-status/" className="text-muted hover:text-ink">数据状态</a>
              <a href="/methodology/" className="text-muted hover:text-ink">算法与方法</a>
              <a href="/search/" className="text-muted hover:text-ink">全站搜索</a>
              <a href={REPO} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-ink" id="footer-github">GitHub</a>
              <ReportLink className="text-muted hover:text-ink" />
            </p>
          </div>
          <p>游戏数据更新于 <span className="num">{idx.generatedAt}</span>。源码公开在 <a href={REPO} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-accent">GitHub</a>，数据或说法有错、页面有问题，或者想要什么功能，欢迎<a href={REPO + '/issues/new/choose'} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-accent">提 issue</a>。</p>
          <p>游戏内容版权归鹰角网络所有；仅以小尺寸缩略图识别干员、盟约、策略与敌人，不使用立绘原图。没实测过的内容都标了出处。</p>
          <p>
            部分文本（如盟约带公式的效果文本、装备的 PRTS 原文）来自 <a href="https://prts.wiki/" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 hover:text-accent">PRTS</a>，
            按其许可 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer noopener license" className="underline underline-offset-2 hover:text-accent">知识共享 署名-非商业性使用-相同方式共享 4.0（CC BY-NC-SA 4.0）</a> 使用；
            游戏美术素材版权归上海鹰角网络所有（<a href="/sources/#artwork" className="underline underline-offset-2 hover:text-accent">说明</a>）；<a href="/sources/#license" className="underline underline-offset-2 hover:text-accent">署名与许可说明</a>
          </p>
          </div>
        </footer>
        <RunBar seasons={seasons.map((s) => s.id)} current={idx.current} />
        <HashOpen />
        <Motion />
      </body>
    </html>
  );
}