'use client';
export default function NoticeClose({ k }: { k: string }) {
  const close = () => {
    document.documentElement.dataset.notice = k;
    try { localStorage.setItem('pl-notice', k); } catch { /* private mode: hidden for this page only */ }
  };
  return (
    <button type="button" onClick={close} aria-label="关闭这条提示" title="不再显示这条" className="grid h-7 w-7 shrink-0 place-items-center text-dim hover:bg-panel hover:text-ink">
      <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" /></svg>
    </button>
  );
}
