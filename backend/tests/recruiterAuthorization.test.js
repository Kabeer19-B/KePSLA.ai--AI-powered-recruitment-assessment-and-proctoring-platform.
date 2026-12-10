import test from "node:test";
import assert from "node:assert/strict";
import { requireRole } from "../middleware/roleMiddleware.js";

test("recruiter role is accepted only by explicitly recruiter-enabled routes", () => {
  let called = false;
  requireRole("admin", "recruiter")({ user: { role: "recruiter" } }, {}, () => { called = true; });
  assert.equal(called, true);
  let status = 0;
  assert.throws(() => requireRole("admin")({ user: { role: "recruiter" } }, { status: (value) => { status = value; } }, () => {}));
  assert.equal(status, 403);
});
