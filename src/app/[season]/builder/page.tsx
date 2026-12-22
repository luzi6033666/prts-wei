import { seasonMeta } from '@/lib/pageMeta';
import Builder from '@/components/Builder';
import { PageHead } from '@/components/ui';
import { seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('手动配队', (_, name) => `明日方舟卫戍协议配队器：点干员上场，马上看到激活了哪些盟约、还差几人，再加谁能多激活一个。能存下来，也能发链接。数据是${name}的。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  return (
    <div>
      <PageHead kicker="工具 / 手动配队" title="手动配队" sub="自己摆阵容，边摆边看盟约凑到几人、再加谁能多激活一个。想让程序从头配，用阵容计算器。" />
      <Builder season={season} />
    </div>
  );
}
