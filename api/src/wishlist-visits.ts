import type { Knex } from "knex";

/**
 * The moment a viewer's "new" wishes on a list are counted from: their last
 * visit to that list or, for a list they never opened, the day they joined the
 * family. Bindings: the viewer's id, twice. `w` is the list's alias.
 *
 * Only ever read for a viewer who is not the list's owner: nothing answers
 * "who saw my list".
 */
export const VISIT_BASELINE = `coalesce(
  (select v.seen_at from wishlist_visits v
    where v.viewer_user_id = ? and v.wishlist_id = w.id),
  (select m.created_at from family_memberships m
    where m.user_id = ? and m.family_id = w.family_id)
)`;

export const NEW_COUNT = `(
  select count(*) from wishlist_items i
  where i.wishlist_id = w.id and i.created_at > ${VISIT_BASELINE}
)::int as new_count`;

/** The ids of a list's wishes added since the viewer's baseline, compared in
 *  the database so they always agree with `NEW_COUNT`. */
export async function newItemIds(
  dbConn: Knex,
  viewerId: string,
  wishlistId: string,
): Promise<Set<string>> {
  const rows: Array<{ id: string }> = await dbConn("wishlist_items as i")
    .join("wishlists as w", "w.id", "i.wishlist_id")
    .where("w.id", wishlistId)
    .whereRaw(`i.created_at > ${VISIT_BASELINE}`, [viewerId, viewerId])
    .select("i.id");

  return new Set(rows.map((row) => row.id));
}

export async function recordVisit(
  dbConn: Knex,
  viewerId: string,
  wishlistId: string,
) {
  await dbConn("wishlist_visits")
    .insert({ viewer_user_id: viewerId, wishlist_id: wishlistId })
    .onConflict(["viewer_user_id", "wishlist_id"])
    .merge({ seen_at: dbConn.fn.now() });
}
