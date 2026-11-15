import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './globals.css';

// Self-hosted Latin faces (SIL OFL 1.1). Chinese text uses the reader's system font.
const display = localFont({ src: [{ path: './fonts/oswald-500.woff2', weight: '500' }, { path: './fonts/oswald-700.woff2', weight: '700' }], variable: '--font-display-face', display: 'swap' });
const mono = localFont({ src: [{ path: './fonts/jetbrains-mono-400.woff2', weight: '400' }, { path: './fonts/jetbrains-mono-600.woff2', weight: '600' }], variable: '--font-mono-face', display: 'swap' });
import SiteNav from '@/components/SiteNav';
import { BondColorStyle } from '@/components/BondChip';
import { getIndex } from '@/lib/data';

export const metadata: Metadata = {
  metadataBase: new URL('https://prts.luzi66.de'),
  title: { default: '卫戍协议研究所', template: '%s · 卫戍协议研究所' },
  description: '明日方舟「卫戍协议·规程」数据图鉴与攻略决策平台。数据取自客户端解包与 PRTS，标注来源与可信度。',
  icons: { icon: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: '#0b0b0c', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  const idx = getIndex();
  const seasons = idx.seasons.map((s) => ({ id: s.id, name: s.name, sequence: s.sequence, isCurrent: s.isCurrent, phase: s.phase }));
  return (
    <html lang="zh-CN" className={display.variable + ' ' + mono.variable} suppressHydrationWarning>
      <head>
        {/* apply the stored theme before first paint (no flash); dark is the default */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('pl-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}" }} />
      </head>
      <body>
        <BondColorStyle />
        <SiteNav seasons={seasons} current={idx.current} />
        <main className="mx-auto max-w-7xl px-3 pb-16 md:px-6">{children}</main>
        <footer className="border-t border-line py-6 text-center text-[11px] leading-relaxed text-dim">
          <p className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs" id="footer-links">
            <a href="/sources/" className="text-muted hover:text-accent">来源与可信度</a>
            <a href="/data-status/" className="text-muted hover:text-accent">数据状态</a>
            <a href="/methodology/" className="text-muted hover:text-accent">算法与方法</a>
            <a href="/search/" className="text-muted hover:text-accent">全站搜索</a>
          </p>
          <p>卫戍协议研究所 · 非官方玩家资料站 · 数据生成于 <span className="num">{idx.generatedAt}</span></p>
          <p>游戏内容版权归鹰角网络所有；本站仅以小尺寸缩略图识别干员、盟约、策略与敌人，不使用立绘原图。数据未经实测的部分均按来源等级标注。</p>
          <p>
            部分文本（如盟约带公式的效果文本、装备的 PRTS 原文）来自 <a href="https://prts.wiki/" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 hover:text-accent">PRTS</a>，
            按其许可 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer noopener license" className="underline underline-offset-2 hover:text-accent">知识共享 署名-非商业性使用-相同方式共享 4.0（CC BY-NC-SA 4.0）</a> 使用；
            游戏美术素材版权归上海鹰角网络所有（<a href="/sources/#artwork" className="underline underline-offset-2 hover:text-accent">说明</a>）；<a href="/sources/#license" className="underline underline-offset-2 hover:text-accent">署名与许可说明</a>
          </p>
        </footer>
      </body>
    </html>
  );
}