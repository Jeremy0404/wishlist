/** Each entry's title and body live under `news.entries.<id>` in `web/src/i18n.ts`. */
export type NewsEntry = {
  id: string;
  publishedOn: string;
};

/** Newest first. `publishedOn` is the release day, as `YYYY-MM-DD`. */
export const NEWS_ENTRIES: readonly NewsEntry[] = [
  { id: "newWishes", publishedOn: "2026-12-20" },
  { id: "itemSheet", publishedOn: "2026-12-05" },
];

export const NEWS_SHOWN_AT_MOST = 3;

function publishedAt(entry: NewsEntry) {
  return new Date(`${entry.publishedOn}T00:00:00Z`);
}

export function unseenNews(entries: readonly NewsEntry[], seenUntil: Date) {
  return entries
    .filter((entry) => publishedAt(entry) > seenUntil)
    .slice(0, NEWS_SHOWN_AT_MOST);
}

export function latestNews(entries: readonly NewsEntry[]) {
  return entries.slice(0, NEWS_SHOWN_AT_MOST);
}
