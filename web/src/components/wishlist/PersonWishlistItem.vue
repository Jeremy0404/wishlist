<template>
  <div class="flex flex-col gap-3 px-1 py-4">
    <button
      type="button"
      class="pressable -m-1 flex min-h-11 items-start gap-3.5 rounded-md p-1 text-left hover:bg-ink/7 active:bg-ink/14"
      :aria-label="t('view.details', { title: item.title })"
      data-test="item-open"
      @click="detailOpen = true"
    >
      <ItemTile :image-url="item.image_url" :tone="tileTone" />
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          class="flex items-center gap-1.5 font-semibold"
          :class="state === 'other' && 'text-muted'"
        >
          <span class="min-w-0" data-test="item-title">{{ item.title }}</span>
          <Tag v-if="isNew" variant="accent-2" class="flex-none" data-test="item-new">
            {{ t("view.newTag") }}
          </Tag>
          <template v-if="isFavorite(item.priority)">
            <Icon name="heart" :size="16" class="fill-current text-accent" />
            <span class="sr-only">{{ t("item.favorite") }}</span>
          </template>
          <Icon name="chevronRight" :size="18" class="ml-auto flex-none text-muted" />
        </span>
        <span v-if="price" class="text-caption font-semibold" data-test="wishlist-price">
          {{ price }}
        </span>
        <span
          v-if="item.notes"
          class="line-clamp-2 whitespace-pre-line text-caption"
          data-test="wishlist-notes"
        >
          {{ item.notes }}
        </span>
      </span>
    </button>

    <div class="pl-[66px]">
      <Button
        v-if="state === 'open'"
        variant="secondary"
        class="min-h-11"
        :loading="busy"
        data-test="wishlist-reserve"
        @click="emit('reserve')"
      >
        {{ t("view.give") }}
      </Button>

      <div v-else-if="state === 'mine'" class="flex flex-wrap items-center gap-2">
        <span
          class="inline-flex h-9 items-center gap-1.5 rounded-pill bg-tone-green px-3.5 text-caption font-semibold text-tone-green-ink"
          data-test="wishlist-status"
        >
          <Icon name="check" :size="18" />
          {{ t("view.giving") }}
        </span>
        <button
          type="button"
          class="pressable min-h-11 rounded-md px-2 text-caption text-muted underline underline-offset-4 hover:bg-ink/7 hover:text-ink active:bg-ink/14 disabled:opacity-50"
          :disabled="busy"
          data-test="wishlist-unreserve"
          @click="emit('unreserve')"
        >
          {{ t("view.cancel") }}
        </button>
      </div>

      <span
        v-else
        class="flex items-center gap-1.5 text-caption text-muted"
        data-test="wishlist-status"
      >
        <Icon name="check" :size="18" />
        {{ t("view.takenByOther") }}
      </span>
    </div>

    <ItemDetailSheet
      :open="detailOpen"
      :item="item"
      :state="state"
      :is-new="isNew"
      :busy="busy"
      @close="detailOpen = false"
      @reserve="reserveFromSheet"
      @unreserve="unreserveFromSheet"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import Button from "../ui/Button.vue";
import Icon from "../ui/Icon.vue";
import Tag from "../ui/Tag.vue";
import ItemDetailSheet from "./ItemDetailSheet.vue";
import ItemTile from "./ItemTile.vue";
import { offerState } from "./offerState";
import { fmtEUR } from "../../utils/money";
import { isFavorite } from "../../utils/favorite";
import { QUIET_TONE } from "../../utils/tones";
import type { ViewedItem } from "../../types.ts";

const props = defineProps<{
  item: ViewedItem;
  viewerId?: string;
  tone: string;
  isNew?: boolean;
  busy?: boolean;
}>();

const emit = defineEmits<{
  reserve: [];
  unreserve: [];
}>();

const { t } = useI18n();

const state = computed(() => offerState(props.item, props.viewerId));

const price = computed(() =>
  props.item.price_eur != null ? fmtEUR.format(props.item.price_eur) : "",
);

const tileTone = computed(() => (state.value === "other" ? QUIET_TONE : props.tone));
const detailOpen = ref(false);

/** The sheet closes on an offer so the toast and its "Annuler" are not hidden behind it. */
function reserveFromSheet() {
  detailOpen.value = false;
  emit("reserve");
}

function unreserveFromSheet() {
  detailOpen.value = false;
  emit("unreserve");
}
</script>
