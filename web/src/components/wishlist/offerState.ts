import type { ViewedItem } from "../../types.ts";

export type OfferState = "open" | "mine" | "other";

export function offerState(item: ViewedItem, viewerId?: string): OfferState {
  if (!item.reserved) return "open";
  return item.reserver_user_id === viewerId ? "mine" : "other";
}
