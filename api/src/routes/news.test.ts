import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";

import cookieParser from "cookie-parser";
import express from "express";

process.env.JWT_SECRET = process.env.JWT_SECRET ?? "test-secret";

const { errorHandler } = await import("../middleware/error-handler.js");
const newsRouter = (await import("./news.js")).default;
const { markNewsSeen } = await import("./news.js");

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(cookieParser());
  app.use("/news", newsRouter);
  app.use(errorHandler);

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("reading what was seen needs a session", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/news/seen`);

    assert.equal(res.status, 401);
  });
});

test("marking the news as seen needs a session", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/news/seen`, { method: "POST" });

    assert.equal(res.status, 401);
  });
});

const NOW = { now: true };

function createFakeDb(rows: unknown[]) {
  const recorded = {
    where: [] as Array<Record<string, unknown>>,
    updated: [] as Array<Record<string, unknown>>,
  };

  const db = (table: string) => {
    if (table !== "users") throw new Error(`Unexpected table ${table}`);

    return {
      where(criteria: Record<string, unknown>) {
        recorded.where.push(criteria);
        return this;
      },
      update(values: Record<string, unknown>) {
        recorded.updated.push(values);
        return this;
      },
      async returning() {
        return rows;
      },
    };
  };
  db.fn = { now: () => NOW };

  return { db: db as never, recorded };
}

test("marking the news as seen stamps the caller's own row with the database clock", async () => {
  const seenAt = new Date("2026-12-05T10:00:00Z");
  const { db, recorded } = createFakeDb([{ news_seen_until: seenAt }]);

  assert.equal(await markNewsSeen(db, "user-1"), seenAt);
  assert.deepEqual(recorded.where, [{ id: "user-1" }]);
  assert.deepEqual(recorded.updated, [{ news_seen_until: NOW }]);
});

test("marking the news as seen for an account that no longer exists yields nothing", async () => {
  const { db } = createFakeDb([]);

  assert.equal(await markNewsSeen(db, "gone"), null);
});
