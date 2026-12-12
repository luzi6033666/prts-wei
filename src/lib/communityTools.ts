/**
 * Player-made tools (data/community-tools.json): what each does, where its data comes from, what this site actually looked at.
 * Not a data source for the wiki; listed on /<season>/tools/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const Url = z.string().regex(/^https:\/\//);
export const CommunityTool = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  /** 站位模拟 / 伤害估算 / 实时战报 / 对局助手 */
  kind: z.string().min(1),
  aka: z.string().optional(),
  author: z.string().min(1),
  platforms: z.array(z.string()).min(1),
  license: z.string().nullable(),
  links: z.array(z.object({ label: z.string().min(1), url: Url })).min(1),
  dataFrom: z.string().min(1),
  does: z.array(z.string().min(1)).min(1),
  seen: z.string().min(1),
  vsSite: z.string().min(1),
});
export const CommunityToolsFile = z.object({
  _meta: z.object({ checkedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string() }),
  tools: z.array(CommunityTool),
});
export type CommunityTool = z.infer<typeof CommunityTool>;
export type CommunityToolsFile = z.infer<typeof CommunityToolsFile>;

let cache: CommunityToolsFile | null = null;
export function loadCommunityTools(): CommunityToolsFile {
  return (cache ??= CommunityToolsFile.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'community-tools.json'), 'utf8'))));
}
