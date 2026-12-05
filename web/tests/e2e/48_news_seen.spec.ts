import { expect, test } from "@playwright/test";
import { registerUser } from "./helpers";

const CLOCK_SKEW_MS = 60_000;

async function seenUntil(page: import("@playwright/test").Page) {
  const res = await page.request.get("/api/news/seen");
  expect(res.status()).toBe(200);
  return new Date((await res.json()).seenUntil);
}

test("a new account starts with nothing to read, and closing the news moves the mark forward", async ({
  page,
}) => {
  const before = Date.now();
  await registerUser(page, "Nouvelle");

  const atSignUp = await seenUntil(page);
  expect(Math.abs(atSignUp.getTime() - before)).toBeLessThan(CLOCK_SKEW_MS);

  const marked = await page.request.post("/api/news/seen");
  expect(marked.status()).toBe(200);
  const closedAt = new Date((await marked.json()).seenUntil);

  expect(closedAt.getTime()).toBeGreaterThanOrEqual(atSignUp.getTime());
  expect(await seenUntil(page)).toEqual(closedAt);
});

test("a guest cannot read or move the mark", async ({ request }) => {
  expect((await request.get("/api/news/seen")).status()).toBe(401);
  expect((await request.post("/api/news/seen")).status()).toBe(401);
});
