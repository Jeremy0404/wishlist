import type { Knex } from "knex";

/** When each member last opened each other list of their family. The release
 *  backfills a visit for every pair, so it shows nothing new on day one. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("wishlist_visits", (t) => {
    t.uuid("viewer_user_id")
      .notNullable()
      .references("users.id")
      .onDelete("CASCADE");
    t.uuid("wishlist_id")
      .notNullable()
      .references("wishlists.id")
      .onDelete("CASCADE");
    t.timestamp("seen_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.primary(["viewer_user_id", "wishlist_id"]);
  });

  await knex.raw(`
    insert into wishlist_visits (viewer_user_id, wishlist_id, seen_at)
    select fm.user_id, w.id, now()
    from family_memberships fm
    join wishlists w on w.family_id = fm.family_id and w.user_id <> fm.user_id
    on conflict do nothing
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable("wishlist_visits");
}
