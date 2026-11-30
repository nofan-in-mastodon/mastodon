import type { ApiStatusReactionJSON } from '@/mastodon/api_types/reactions';

export interface DisplayReaction extends ApiStatusReactionJSON {
  ownName?: string;
  merged?: boolean;
  available?: boolean;
}

export function mergeReactionRows(
  rows: ApiStatusReactionJSON[],
): DisplayReaction[] {
  const groups = new Map<string, DisplayReaction>();
  for (const row of rows) {
    const name = row.match ? (row.name.split('@')[0] ?? row.name) : row.name;
    const previous = groups.get(name);
    const image = previous && row.match ? previous : row;
    groups.set(name, {
      ...image,
      name,
      count: row.count + (previous?.count ?? 0),
      me: !!row.me || !!previous?.me,
      ownName: row.me ? row.name : previous?.ownName,
      merged: !!row.match || !!previous?.merged,
      available: !!previous?.available || !row.name.includes('@'),
    });
  }
  return [...groups.values()];
}

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '🥰', '😢', '🤔', '🙏'];

export function stableReactionRows(
  rows: DisplayReaction[],
  previous: string[],
  mode: 'auto' | 'arrival' | 'count' | 'available' = 'auto',
): DisplayReaction[] {
  if (mode === 'arrival') return rows;
  if (mode === 'count') return [...rows].sort((a, b) => b.count - a.count);
  if (mode === 'available') {
    const available = (row: DisplayReaction) =>
      row.available ?? !row.name.includes('@');
    const local = rows.filter(available);
    const remote = rows.filter((row) => !available(row));
    return [
      ...stableReactionRows(local, previous),
      ...stableReactionRows(remote, previous),
    ];
  }
  const remaining = new Map(rows.map((row) => [row.name, row]));
  const result: DisplayReaction[] = [];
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

export function visibleReactionRows(rows: DisplayReaction[], limit: number) {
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
