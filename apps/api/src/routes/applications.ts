import { Router } from "express";
import type pg from "pg";
import { z } from "zod";
import { getUserId } from "../current-user.js";

// Columns returned to clients. user_id is deliberately left out.
const COLUMNS = `id, company, role_title, status, deadline, applied_on,
  resume_version_id, posting_url, notes, created_at, updated_at`;

const STATUSES = ["saved", "applied", "oa", "interviewing", "offer", "rejected", "withdrawn"] as const;

// Shape of a valid "create application" request body.
// strictObject rejects unknown fields, so clients can't set user_id or id.
const CreateApplicationSchema = z.strictObject({
  company: z.string().trim().min(1).max(200),
  role_title: z.string().trim().min(1).max(200),
  status: z.enum(STATUSES).optional(),
  deadline: z.iso.date().nullish(),
  applied_on: z.iso.date().nullish(),
  posting_url: z.url().nullish(),
  notes: z.string().max(5000).nullish(),
  resume_version_id: z.uuid().nullish(),
});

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
      `SELECT ${COLUMNS}
         FROM applications
        WHERE user_id = $1
        ORDER BY deadline ASC NULLS LAST, created_at DESC`,
      [userId],
    );
    res.json(rows);
  });

  // Create an application.
  router.post("/", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: "unauthenticated" });
      return;
    }

    const parsed = CreateApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_input", details: z.flattenError(parsed.error).fieldErrors });
      return;
    }
    const input = parsed.data;

    const { rows } = await pool.query(
      `INSERT INTO applications
         (user_id, company, role_title, status, deadline, applied_on, posting_url, notes, resume_version_id)
       VALUES ($1, $2, $3, COALESCE($4, 'saved'), $5, $6, $7, $8, $9)
       RETURNING ${COLUMNS}`,
      [
        userId,
        input.company,
        input.role_title,
        input.status,
        input.deadline,
        input.applied_on,
        input.posting_url,
        input.notes,
        input.resume_version_id,
      ],
    );
    res.status(201).json(rows[0]);
  });

  return router;
}
