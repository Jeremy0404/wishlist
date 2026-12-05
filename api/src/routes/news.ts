import { Router } from "express";
import type { Knex } from "knex";
import { db } from "../db/knex.js";
import { authRequired } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { NotFoundError } from "../errors.js";

const router = Router();

/** A newcomer counts as having read everything published before their account existed. */
export async function newsSeenUntil(dbConn: Knex, userId: string) {
  const row = await dbConn("users")
    .where({ id: userId })
    .first(dbConn.raw("coalesce(news_seen_until, created_at, now()) as seen_until"));

  return (row?.seen_until as Date | undefined) ?? null;
}

export async function markNewsSeen(dbConn: Knex, userId: string) {
  const [row] = await dbConn("users")
    .where({ id: userId })
    .update({ news_seen_until: dbConn.fn.now() })
    .returning(["news_seen_until"]);

  return (row?.news_seen_until as Date | undefined) ?? null;
}

router.get(
  "/seen",
  authRequired,
  asyncHandler(async (req, res) => {
    const seenUntil = await newsSeenUntil(db, req.user!.id);
    if (!seenUntil) throw new NotFoundError("user not found");
    res.json({ seenUntil });
  }),
);

router.post(
  "/seen",
  authRequired,
  asyncHandler(async (req, res) => {
    const seenUntil = await markNewsSeen(db, req.user!.id);
    if (!seenUntil) throw new NotFoundError("user not found");
    res.json({ seenUntil });
  }),
);

export default router;
