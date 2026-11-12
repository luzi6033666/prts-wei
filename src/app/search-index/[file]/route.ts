import { buildSearchIndex } from '@/lib/search';
import { getView, seasonIds } from '@/lib/view';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((s) => ({ file: s + '.json' }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const season = file.replace(/\.json$/, '');
  return Response.json(buildSearchIndex(getView(season).d));
}
