import test from "node:test";
import assert from "node:assert/strict";
import { isAttemptExpired } from "../controllers/attemptController.js";

test("server-side attempt expiry is based on expiresAt", () => {
  const now = new Date("2026-12-11T10:00:00.000Z");
  assert.equal(isAttemptExpired({ status: "in_progress", expiresAt: "2026-12-11T09:59:59.000Z" }, now), true);
  assert.equal(isAttemptExpired({ status: "in_progress", expiresAt: "2026-12-11T10:00:01.000Z" }, now), false);
  assert.equal(isAttemptExpired({ status: "submitted", expiresAt: "2026-12-11T09:00:00.000Z" }, now), false);
});
