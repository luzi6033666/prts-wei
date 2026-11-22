import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="num text-6xl text-warn">404</h1>
      <p className="mt-4 text-muted">没有找到这个页面。可能不在当前赛季，或链接已失效。</p>
      <div className="mt-6 flex justify-center gap-3 text-sm">
        <Link href="/" className="border border-accent px-3 py-1 text-accent hover:bg-accent/10">返回首页</Link>
        <Link href="/search/" className="border border-line2 px-3 py-1 hover:border-accent">全站搜索</Link>
      </div>
    </div>
  );
}
