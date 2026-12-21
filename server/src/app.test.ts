import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";
import { createDb } from "./db.js";
import { matchResume, tokenize } from "./match.js";

describe("matcher", () => {
  it("normalizes aliases", () => {
    expect(tokenize("Node.js and ReactJS")).toEqual(["node", "react"]);
  });
  it("scores overlapping text higher than unrelated text", () => {
    const jd = "Full stack developer: Node.js, React, TypeScript, WordPress";
    const good = matchResume("Built apps with React, TypeScript and Node.js. WordPress plugin author.", jd);
    const bad = matchResume("Chef with ten years in French cuisine", jd);
    expect(good.score).toBeGreaterThan(bad.score);
    expect(good.missing).not.toContain("react");
    expect(bad.missing).toContain("react");
  });
  it("handles empty input", () => {
    expect(matchResume("", "").score).toBe(0);
  });
});

describe("api", () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp(createDb(":memory:"), "test-secret");
  });

  const register = async (email = "a@b.com") =>
    (await request(app).post("/api/auth/register").send({ email, password: "password123" })).body.token as string;

  it("registers, rejects duplicates, logs in", async () => {
    await register();
    const dup = await request(app).post("/api/auth/register").send({ email: "a@b.com", password: "password123" });
    expect(dup.status).toBe(409);
    const bad = await request(app).post("/api/auth/login").send({ email: "a@b.com", password: "wrongpass1" });
    expect(bad.status).toBe(401);
    const ok = await request(app).post("/api/auth/login").send({ email: "a@b.com", password: "password123" });
    expect(ok.status).toBe(200);
  });

  it("requires auth", async () => {
    expect((await request(app).get("/api/applications")).status).toBe(401);
  });

  it("CRUD + match score, scoped per user", async () => {
    const t1 = await register("one@x.com");
    const t2 = await register("two@x.com");
    const h = (t: string) => ({ Authorization: `Bearer ${t}` });

    await request(app).put("/api/resume").set(h(t1)).send({ resume: "React TypeScript Node.js developer" });
    const created = await request(app)
      .post("/api/applications")
      .set(h(t1))
      .send({ company: "Acme", title: "Full stack", jobDescription: "Need React, Node.js, TypeScript, WordPress" });
    expect(created.status).toBe(201);
    expect(created.body.matchScore).toBeGreaterThan(40);

    const id = created.body.id;
    const upd = await request(app)
      .put(`/api/applications/${id}`)
      .set(h(t1))
      .send({ company: "Acme", title: "Full stack", status: "applied", jobDescription: "" });
    expect(upd.body.status).toBe("applied");

    expect((await request(app).get("/api/applications").set(h(t2))).body).toEqual([]);
    expect((await request(app).delete(`/api/applications/${id}`).set(h(t2))).status).toBe(404);
    expect((await request(app).delete(`/api/applications/${id}`).set(h(t1))).status).toBe(204);
  });

  it("validates input", async () => {
    const t = await register();
    const r = await request(app).post("/api/applications").set({ Authorization: `Bearer ${t}` }).send({ company: "" });
    expect(r.status).toBe(400);
  });
});
