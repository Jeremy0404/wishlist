<script setup lang="ts">
import { useI18n } from "vue-i18n";
import Button from "../components/ui/Button.vue";
import Sheet from "../components/ui/Sheet.vue";
import { useNews } from "./useNews.ts";

const { t } = useI18n();
const news = useNews();
</script>

<template>
  <Sheet :open="news.open" :title="t('news.title')" @close="news.close()">
    <p v-if="news.view === 'sinceLastVisit'" class="mb-0" data-test="news-lead">
      {{ t("news.lead") }}
    </p>

    <ul class="m-0 list-none border-t border-divider p-0">
      <li
        v-for="entry in news.shown"
        :key="entry.id"
        class="border-b border-divider py-4"
        data-test="news-entry"
      >
        <h3 class="mb-1 text-body font-semibold">
          {{ t(`news.entries.${entry.id}.title`) }}
        </h3>
        <p class="mb-0 whitespace-pre-line">{{ t(`news.entries.${entry.id}.body`) }}</p>
      </li>
    </ul>

    <Button
      variant="primary"
      block
      class="min-h-14"
      data-test="news-close"
      @click="news.close()"
    >
      {{ t("news.close") }}
    </Button>
  </Sheet>
</template>
