import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createLogger } from "../src/logger.js";
import { createUser, testPool } from "./helpers.js";

const pool = testPool();
const app = createApp({ pool, logger: createLogger("silent", false) });
afterAll(() => pool.end());

describe("GET /api/applications", () => {
  it("returns 401 without a user", async () => {
    const res = await request(app).get("/api/applications");
    expect(res.status).toBe(401);
  });

  it("returns only the requesting user's applications", async () => {
    const me = await createUser(pool);
    const someoneElse = await createUser(pool);
    await pool.query(
      `INSERT INTO applications (user_id, company, role_title) VALUES ($1, 'Mine', 'SWE'), ($2, 'Theirs', 'SWE')`,
      [me, someoneElse],
    );

    const res = await request(app).get("/api/applications").set("x-user-id", me);

    expect(res.status).toBe(200);
    expect(res.body.map((a: { company: string }) => a.company)).toEqual(["Mine"]);
  });

  it("returns deadlines as plain dates", async () => {
    const me = await createUser(pool);
    await pool.query(
      `INSERT INTO applications (user_id, company, role_title, deadline) VALUES ($1, 'Shopify', 'SWE', '2027-01-15')`,
      [me],
    );

    const res = await request(app).get("/api/applications").set("x-user-id", me);

    expect(res.body[0].deadline).toBe("2027-01-15");
  });
});