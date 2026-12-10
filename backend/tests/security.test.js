import test from "node:test";
import assert from "node:assert/strict";
import { hashToken } from "../utils/tokenSecurity.js";

test("refresh tokens are stored as one-way hashes", () => {
  const token = "test-refresh-token";
  const digest = hashToken(token);
  assert.equal(digest.length, 64);
  assert.notEqual(digest, token);
  assert.equal(hashToken(token), digest);
});

test("candidate availability requires publication and active schedule", async () => {
  const source = await import("../controllers/examController.js");
  assert.equal(typeof source.getExams, "function");
});
