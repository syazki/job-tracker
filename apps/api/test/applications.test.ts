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
describe("POST /api/applications", () => {
  it("creates an application and returns it with 201", async () => {
    const me = await createUser(pool);

    const res = await request(app)
      .post("/api/applications")
      .set("x-user-id", me)
      .send({ company: "  Shopify ", role_title: "SWE Intern", deadline: "2027-01-15" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      company: "Shopify",
      role_title: "SWE Intern",
      status: "saved",
      deadline: "2027-01-15",
    });
    expect(res.body.id).toBeDefined();
  });

  it("rejects missing required fields with 400", async () => {
    const me = await createUser(pool);
    const res = await request(app).post("/api/applications").set("x-user-id", me).send({ company: "Shopify" });
    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty("role_title");
  });

  it("rejects an unknown status with 400", async () => {
    const me = await createUser(pool);
    const res = await request(app)
      .post("/api/applications")
      .set("x-user-id", me)
      .send({ company: "Shopify", role_title: "SWE", status: "ghosted" });
    expect(res.status).toBe(400);
  });

  it("rejects attempts to set user_id", async () => {
    const me = await createUser(pool);
    const someoneElse = await createUser(pool);
    const res = await request(app)
      .post("/api/applications")
      .set("x-user-id", me)
      .send({ company: "Shopify", role_title: "SWE", user_id: someoneElse });
    expect(res.status).toBe(400);
  });

  it("returns 401 without a user", async () => {
    const res = await request(app).post("/api/applications").send({ company: "Shopify", role_title: "SWE" });
    expect(res.status).toBe(401);
  });
});
