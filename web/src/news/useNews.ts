import { defineStore } from "pinia";
import { api } from "../services/api.ts";
import { latestNews, NEWS_ENTRIES, unseenNews, type NewsEntry } from "./entries.ts";

export type NewsView = "sinceLastVisit" | "latest";

export const useNews = defineStore("news", {
  state: () => ({
    open: false,
    view: "sinceLastVisit" as NewsView,
    shown: [] as NewsEntry[],
    checkedFor: null as string | null,
  }),
  getters: {
    hasAny: () => NEWS_ENTRIES.length > 0,
  },
  actions: {
    /** Asked once per page load and account; a failed check waits for the next tab visit. */
    async offerUnseen(userId: string) {
      if (!this.hasAny || this.checkedFor === userId) return;
      this.checkedFor = userId;
      try {
        const unseen = unseenNews(NEWS_ENTRIES, await api.newsSeenUntil());
        if (unseen.length) this.show(unseen, "sinceLastVisit");
      } catch {
        this.checkedFor = null;
      }
    },
    showLatest() {
      this.show(latestNews(NEWS_ENTRIES), "latest");
    },
    show(entries: NewsEntry[], view: NewsView) {
      this.shown = entries;
      this.view = view;
      this.open = true;
    },
    /** A failed save only means the same news comes back next visit. */
    async close() {
      this.open = false;
      await api.markNewsSeen().catch(() => null);
    },
  },
});
