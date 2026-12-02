import type { Request } from "express";
import { z } from "zod";

/**
 * Returns the ID of the user making the request, or undefined if unknown.
 *
 * TEMPORARY: reads the `x-user-id` header so endpoints can be built before auth
 * exists. Replace with the logged-in user from the session before merging to main.
 */
export function getUserId(req: Request): string | undefined {
  const parsed = z.uuid().safeParse(req.header("x-user-id"));
  return parsed.success ? parsed.data : undefined;
}