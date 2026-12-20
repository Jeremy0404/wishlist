<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import Button from "../ui/Button.vue";
import Icon from "../ui/Icon.vue";
import Sheet from "../ui/Sheet.vue";
import Tag from "../ui/Tag.vue";
import { itemImageSrc } from "../../utils/image";
import { fmtEUR } from "../../utils/money";
import { isFavorite } from "../../utils/favorite";
import type { OfferState } from "./offerState";
import type { ViewedItem } from "../../types.ts";

const props = defineProps<{
  open: boolean;
  item: ViewedItem;
  state: OfferState;
  isNew?: boolean;
  busy?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  reserve: [];
  unreserve: [];
}>();

const { t } = useI18n();

const photoSrc = computed(() => itemImageSrc(props.item.image_url));
const price = computed(() =>
  props.item.price_eur != null ? fmtEUR.format(props.item.price_eur) : "",
);
</script>

<template>
  <Sheet :open="open" :title="item.title" @close="emit('close')">
    <img
      v-if="photoSrc"
      :src="photoSrc"
      :alt="item.title"
      data-test="item-photo-large"
      class="max-h-[45dvh] w-full rounded-md object-contain"
    />

    <p
      v-if="price || isFavorite(item.priority) || isNew"
      class="mb-0 flex flex-wrap items-center gap-2 font-semibold"
    >
      <Tag v-if="isNew" variant="accent-2" data-test="item-detail-new">
        {{ t("view.newTag") }}
      </Tag>
      <span v-if="price" data-test="item-detail-price">{{ price }}</span>
      <span
        v-if="isFavorite(item.priority)"
        class="inline-flex items-center gap-1 text-caption text-accent"
      >
        <Icon name="heart" :size="16" class="fill-current" />
        {{ t("item.favorite") }}
      </span>
    </p>

    <p v-if="item.notes" class="mb-0 whitespace-pre-line" data-test="item-detail-notes">
      {{ item.notes }}
    </p>

    <Button
      v-if="item.url"
      variant="secondary"
      block
      class="min-h-12"
      :href="item.url"
      data-test="item-detail-link"
    >
      <Icon name="externalLink" :size="18" />
      {{ t("view.openSite") }}
    </Button>

    <Button
      v-if="state === 'open'"
      variant="primary"
      block
      class="min-h-14"
      :loading="busy"
      data-test="item-detail-reserve"
      @click="emit('reserve')"
    >
      <Icon name="gift" :size="20" />
      {{ t("view.give") }}
    </Button>

    <div v-else-if="state === 'mine'" class="flex flex-wrap items-center gap-2">
      <span
        class="inline-flex h-9 items-center gap-1.5 rounded-pill bg-tone-green px-3.5 text-caption font-semibold text-tone-green-ink"
        data-test="item-detail-status"
      >
        <Icon name="check" :size="18" />
        {{ t("view.giving") }}
      </span>
      <Button
        variant="secondary"
        class="min-h-11"
        :disabled="busy"
        data-test="item-detail-unreserve"
        @click="emit('unreserve')"
      >
        {{ t("view.cancel") }}
      </Button>
    </div>

    <p
      v-else
      class="mb-0 flex items-center gap-1.5 text-muted"
      data-test="item-detail-status"
    >
      <Icon name="check" :size="18" />
      {{ t("view.takenByOther") }}
    </p>
  </Sheet>
</template>
