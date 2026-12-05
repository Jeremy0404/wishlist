<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { type Toast, useToasts } from "./useToasts";
import Icon from "./Icon.vue";

const { t } = useI18n();
const { items, clear } = useToasts();

// Filter in script so there's no v-if on the v-for node (avoids the union-type bug)
function runAction(toast: Toast) {
  clear(toast.id);
  toast.action?.run();
}

const visible = computed<Toast[]>(() =>
  items.value.filter((t) => !!t.text && String(t.text).trim().length > 0),
);
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-x-4 bottom-24 z-50 flex justify-center md:inset-x-auto md:bottom-6 md:right-6">
      <TransitionGroup name="toast" tag="div" class="flex flex-col gap-2">
        <div
          v-for="toast in visible"
          :key="toast.id"
          data-test="toast"
          :data-kind="toast.kind || 'info'"
          class="flex min-w-56 max-w-sm items-center gap-3 rounded-pill px-4 py-2 text-control text-on-fill shadow-md"
          :class="{
            'bg-accent-2-600': toast.kind === 'success',
            'bg-danger': toast.kind === 'error',
            'bg-neutral-800': !toast.kind || toast.kind === 'info',
          }"
        >
          <Icon
            :name="
              toast.kind === 'success'
                ? 'checkCircle'
                : toast.kind === 'error'
                  ? 'alertCircle'
                  : 'bell'
            "
          />
          <div class="flex-1 wrap-break-word">
            {{ toast.text }}
          </div>
          <button
            v-if="toast.action"
            type="button"
            data-test="toast-action"
            class="pressable -my-2 min-h-11 flex-none rounded-pill px-3 font-semibold underline underline-offset-4 hover:bg-on-fill/15 active:bg-on-fill/25"
            @click="runAction(toast)"
          >
            {{ toast.action.label }}
          </button>
          <button
            type="button"
            data-test="toast-dismiss"
            class="pressable -m-1 grid h-7 w-7 flex-none place-items-center rounded-full opacity-70 hover:bg-on-fill/15 hover:opacity-100 active:bg-on-fill/25"
            :title="t('common.close')"
            :aria-label="t('common.close')"
            @click="clear(toast.id)"
          >
            <Icon name="close" :size="14" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 150ms ease-out,
    transform 150ms ease-out;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: none;
  }
  .toast-enter-from,
  .toast-leave-to {
    transform: none;
  }
}
</style>
