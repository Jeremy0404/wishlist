import { expect, test } from "@playwright/test";
import { latestNews, NEWS_SHOWN_AT_MOST, unseenNews } from "../../src/news/entries.ts";

const entries = [
  { id: "newest", publishedOn: "2026-12-20" },
  { id: "middle", publishedOn: "2026-12-10" },
  { id: "older", publishedOn: "2026-11-15" },
  { id: "oldest", publishedOn: "2026-10-01" },
];

test.describe("unseenNews", () => {
  test("keeps only what was published after the last visit", () => {
    const shown = unseenNews(entries, new Date("2026-12-05T18:00:00Z"));

    expect(shown.map((entry) => entry.id)).toEqual(["newest", "middle"]);
  });

  test("an entry published the day the news was last closed counts as seen", () => {
    const shown = unseenNews(entries, new Date("2026-12-10T09:00:00Z"));

    expect(shown.map((entry) => entry.id)).toEqual(["newest"]);
  });

  test("never shows more than a few, newest first", () => {
    const shown = unseenNews(entries, new Date("2020-01-01T00:00:00Z"));

    expect(shown).toHaveLength(NEWS_SHOWN_AT_MOST);
    expect(shown[0].id).toBe("newest");
  });

  test("shows nothing once everything was seen", () => {
    expect(unseenNews(entries, new Date("2027-01-01T00:00:00Z"))).toEqual([]);
  });
});

test("latestNews reads back the newest entries, seen or not", () => {
  expect(latestNews(entries).map((entry) => entry.id)).toEqual(["newest", "middle", "older"]);
});
