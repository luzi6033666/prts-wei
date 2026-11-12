import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: 'https://prts.luzi66.de/sitemap.xml',
    host: 'https://prts.luzi66.de',
  };
}
