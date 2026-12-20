import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";

import cookieParser from "cookie-parser";
import express from "express";

process.env.JWT_SECRET = process.env.JWT_SECRET ?? "test-secret";

const { NEW_COUNT, VISIT_BASELINE, newItemIds, recordVisit } = await import(
  "./wishlist-visits.js"
);
const { errorHandler } = await import("./middleware/error-handler.js");
const wishlistRouter = (await import("./routes/wishlist.js")).default;

const NOW = { now: true };

test("the baseline is the viewer's last visit, then the day they joined the family", () => {
  const visit = VISIT_BASELINE.indexOf("wishlist_visits");
  const joined = VISIT_BASELINE.indexOf("family_memberships");

  assert.match(VISIT_BASELINE, /^coalesce\(/);
  assert.ok(visit > 0 && joined > visit, "the visit comes first in the coalesce");
  assert.match(VISIT_BASELINE, /v\.wishlist_id = w\.id/);
  assert.match(VISIT_BASELINE, /m\.family_id = w\.family_id/);
  assert.equal(VISIT_BASELINE.match(/\?/g)?.length, 2);
});

test("a wish is new when it was added strictly after the baseline", () => {
  assert.match(NEW_COUNT, /i\.created_at > coalesce\(/);
  assert.match(NEW_COUNT, /as new_count$/);
});

function createVisitDb() {
  const recorded: {
    table?: string;
    inserted?: unknown;
    conflict?: unknown;
    merged?: unknown;
  } = {};

  const db = (table: string) => {
    recorded.table = table;
    return {
      insert(row: unknown) {
        recorded.inserted = row;
        return this;
      },
      onConflict(columns: unknown) {
        recorded.conflict = columns;
        return this;
      },
      async merge(changes: unknown) {
        recorded.merged = changes;
      },
    };
  };
  db.fn = { now: () => NOW };

  return { db: db as never, recorded };
}

test("a visit is one upsert that moves seen_at to now", async () => {
  const { db, recorded } = createVisitDb();

  await recordVisit(db, "viewer-1", "list-1");

  assert.equal(recorded.table, "wishlist_visits");
  assert.deepEqual(recorded.inserted, {
    viewer_user_id: "viewer-1",
    wishlist_id: "list-1",
  });
  assert.deepEqual(recorded.conflict, ["viewer_user_id", "wishlist_id"]);
  assert.deepEqual(recorded.merged, { seen_at: NOW });
});

test("the new wishes of a list are picked in the database, for that viewer", async () => {
  const recorded: { where: unknown[]; whereRaw: unknown[] } = {
    where: [],
    whereRaw: [],
  };
  const db = ((table: string) => {
    assert.equal(table, "wishlist_items as i");
    return {
      join() {
        return this;
      },
      where(...args: unknown[]) {
        recorded.where.push(args);
        return this;
      },
      whereRaw(sql: string, bindings: unknown[]) {
        recorded.whereRaw.push([sql, bindings]);
        return this;
      },
      async select() {
        return [{ id: "a" }, { id: "b" }];
      },
    };
  }) as never;

  const ids = await newItemIds(db, "viewer-1", "list-1");

  assert.deepEqual([...ids], ["a", "b"]);
  assert.deepEqual(recorded.where, [["w.id", "list-1"]]);
  const [[sql, bindings]] = recorded.whereRaw as Array<[string, unknown[]]>;
  assert.match(sql, /^i\.created_at > coalesce\(/);
  assert.deepEqual(bindings, ["viewer-1", "viewer-1"]);
});

test("recording a visit needs a session", async () => {
  const app = express();
  app.use(cookieParser());
  app.use("/wishlists", wishlistRouter);
  app.use(errorHandler);

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/wishlists/someone/visit`, {
      method: "POST",
    });
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
