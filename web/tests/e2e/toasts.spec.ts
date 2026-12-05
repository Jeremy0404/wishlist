import { expect, test } from "@playwright/test";
import { DISMISS_ACTION_AFTER_MS, useToasts } from "../../src/components/ui/useToasts.ts";

const { items, push, clear } = useToasts();

test.describe("useToasts", () => {
  test.beforeEach(() => clear());

  test("stacks the newest toast first", () => {
    push("Article supprimé", "success");
    push("Réservation annulée", "info");

    expect(items.value.map((t) => t.text)).toEqual([
      "Réservation annulée",
      "Article supprimé",
    ]);
  });

  test("dismisses after three seconds unless told otherwise", () => {
    push("Réservé", "success");
    push("Acheté", "success", 8000);

    expect(items.value.map((t) => t.ms)).toEqual([8000, 3000]);
  });

  test("keeps the action a toast offers, with the longer delay", () => {
    let undone = false;
    push("C’est noté", "success", DISMISS_ACTION_AFTER_MS, {
      label: "Annuler",
      run: () => (undone = true),
    });

    const [toast] = items.value;
    expect(toast!.ms).toBe(DISMISS_ACTION_AFTER_MS);
    toast!.action!.run();
    expect(undone).toBe(true);
  });

  test("clears one toast without touching the rest", () => {
    push("Article supprimé", "success");
    push("Réservé", "success");

    clear(items.value[0]!.id);

    expect(items.value.map((t) => t.text)).toEqual(["Article supprimé"]);
  });

  test("ignores an empty message", () => {
    push("   ", "info");

    expect(items.value).toHaveLength(0);
  });
});
