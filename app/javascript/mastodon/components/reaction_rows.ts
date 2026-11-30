import type { ApiStatusReactionJSON } from '@/mastodon/api_types/reactions';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🥰', '😢', '🤔', '🙏'];

export function stableReactionRows(
  rows: ApiStatusReactionJSON[],
  previous: string[],
  mode: 'auto' | 'arrival' | 'count' | 'available' = 'auto',
): ApiStatusReactionJSON[] {
  if (mode === 'arrival') return rows;
  if (mode === 'count') return [...rows].sort((a, b) => b.count - a.count);
  if (mode === 'available') {
    const local = rows.filter((row) => !row.name.includes('@'));
    const remote = rows.filter((row) => row.name.includes('@'));
    return [
      ...stableReactionRows(local, previous),
      ...stableReactionRows(remote, previous),
    ];
  }
  const remaining = new Map(rows.map((row) => [row.name, row]));
  const result: ApiStatusReactionJSON[] = [];
  for (const name of previous) {
    const row = remaining.get(name);
    if (row) {
      result.push(row);
      remaining.delete(name);
    }
  }
  return result.concat(
    [...remaining.values()].sort((a, b) => b.count - a.count),
  );
}

export function visibleReactionRows(
  rows: ApiStatusReactionJSON[],
  limit: number,
) {
  const result = rows.slice(0, limit);
  for (const row of rows) if (row.me && !result.includes(row)) result.push(row);
  return result;
}

export function reactionTray(raw: string | undefined): ApiStatusReactionJSON[] {
  let saved: unknown;
  try {
    saved = raw ? JSON.parse(raw) : [];
  } catch {
    saved = [];
  }
  const rows: ApiStatusReactionJSON[] = [];
  if (Array.isArray(saved))
    for (const row of saved as unknown[]) {
      if (
        !row ||
        typeof row !== 'object' ||
        !('name' in row) ||
        typeof row.name !== 'string' ||
        row.name.length > 200
      )
        continue;
      const url =
        'url' in row &&
        typeof row.url === 'string' &&
        /^https?:\/\//.test(row.url)
          ? row.url
          : undefined;
      const staticUrl =
        'static_url' in row &&
        typeof row.static_url === 'string' &&
        /^https?:\/\//.test(row.static_url)
          ? row.static_url
          : url;
      if (!rows.some((r) => r.name === row.name))
        rows.push({ name: row.name, count: 0, url, static_url: staticUrl });
    }
  for (const name of QUICK_REACTIONS)
    if (!rows.some((row) => row.name === name)) rows.push({ name, count: 0 });
  return rows.slice(0, 8);
}
