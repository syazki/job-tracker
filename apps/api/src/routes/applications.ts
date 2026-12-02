import { Router } from "express";
import type pg from "pg";
import { getUserId } from "../current-user.js";

/** Routes for the logged-in user's job applications. */
export function applicationsRouter(pool: pg.Pool) {
  const router = Router();

  // List my applications, soonest deadline first.
  router.get("/", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: "unauthenticated" });
      return;
    }

    const { rows } = await pool.query(
      `SELECT id, company, role_title, status, deadline, applied_on,
              resume_version_id, posting_url, notes, created_at, updated_at
         FROM applications
        WHERE user_id = $1
        ORDER BY deadline ASC NULLS LAST, created_at DESC`,
      [userId],
    );
    res.json(rows);
  });

  return router;
}