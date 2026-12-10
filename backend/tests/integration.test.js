import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import mongoose from "mongoose";

const mongoUrl = process.env.TEST_MONGO_URL;

const runIntegration = async () => {
  const port = 5127;
  const adminEmail = "phase1-admin@example.test";
  const adminPassword = "Phase1-Admin-Password-Only-Test";
  const server = spawn(process.execPath, ["backend/server.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: String(port), MONGO_URL: mongoUrl, ADMIN_EMAIL: adminEmail, ADMIN_PASSWORD: adminPassword, ADMIN_NAME: "Phase 1 Test Admin" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stdout.on("data", (chunk) => { output += chunk.toString(); });
  server.stderr.on("data", (chunk) => { output += chunk.toString(); });
  const base = `http://127.0.0.1:${port}`;
  const waitForServer = async () => {
    for (let i = 0; i < 40; i += 1) {
      try { if ((await fetch(`${base}/`)).ok) return; } catch {}
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Server did not start: ${output}`);
  };
  const cookies = (response) => (response.headers.getSetCookie?.() || []).map((value) => value.split(";", 1)[0]).join("; ");
  const request = async (path, options = {}, cookie = "", csrf = "") => {
    const headers = { "content-type": "application/json", ...(options.headers || {}) };
    if (cookie) headers.cookie = cookie;
    if (csrf) headers["x-csrf-token"] = csrf;
    return fetch(`${base}${path}`, { ...options, headers });
  };
  const json = (value) => JSON.stringify(value);
  try {
    await mongoose.connect(mongoUrl);
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
    await waitForServer();
    const login = await request("/api/users/auth", { method: "POST", body: json({ email: adminEmail, password: adminPassword }) });
    assert.equal(login.status, 201);
    const adminCookie = cookies(login);
    const refreshCookie = adminCookie.split("; ").find((item) => item.startsWith("refreshToken="));
    assert.ok(refreshCookie);
    const csrfResponse = await request("/api/users/csrf-token");
    const csrf = (await csrfResponse.json()).csrfToken;
    const csrfCookie = cookies(csrfResponse);
    const adminSession = `${adminCookie}; ${csrfCookie}`;
    const missingCsrf = await request("/api/users/candidates", { method: "POST", body: json({ name: "x", email: "x@example.test" }) }, adminCookie);
    assert.equal(missingCsrf.status, 403);

    const candidateResponse = await request("/api/users/candidates", { method: "POST", body: json({ name: "Candidate One", email: "candidate-one@example.test", password: "Candidate-Password-1" }) }, adminSession, csrf);
    assert.equal(candidateResponse.status, 201);
    const candidate = await candidateResponse.json();
    const candidate2Response = await request("/api/users/candidates", { method: "POST", body: json({ name: "Candidate Two", email: "candidate-two@example.test", password: "Candidate-Password-2" }) }, adminSession, csrf);
    assert.equal(candidate2Response.status, 201);
    const candidate2 = await candidate2Response.json();

    const createExam = async (name, liveDate, deadDate) => {
      const response = await request("/api/users/exam", { method: "POST", body: json({ examName: name, totalQuestions: 1, duration: 30, liveDate, deadDate }) }, adminSession, csrf);
      assert.equal(response.status, 201);
      const exam = await response.json();
      const question = await request("/api/users/exam/questions", { method: "POST", body: json({ examId: exam.examId, question: "One?", ansmarks: 1, options: [{ optionText: "A", isCorrect: true }, { optionText: "B", isCorrect: false }] }) }, adminSession, csrf);
      assert.equal(question.status, 201);
      const published = await request(`/api/users/exam/${exam.examId}/publish`, { method: "POST", body: "{}" }, adminSession, csrf);
      assert.equal(published.status, 200);
      return exam;
    };
    const now = Date.now();
    const activeExam = await createExam("Active Phase 1 Exam", new Date(now - 60000).toISOString(), new Date(now + 3600000).toISOString());
    const expiredExam = await createExam("Expired Phase 1 Exam", new Date(now - 3600000).toISOString(), new Date(now - 60000).toISOString());
    const draftExamResponse = await request("/api/users/exam", { method: "POST", body: json({ examName: "Draft Phase 1 Exam", totalQuestions: 1, duration: 30, liveDate: new Date(now - 60000).toISOString(), deadDate: new Date(now + 3600000).toISOString() }) }, adminSession, csrf);
    assert.equal(draftExamResponse.status, 201);
    const draftExam = await draftExamResponse.json();
    await request(`/api/users/exam/${activeExam.examId}/assign`, { method: "PUT", body: json({ candidateIds: [candidate._id] }) }, adminSession, csrf);
    await request(`/api/users/exam/${expiredExam.examId}/assign`, { method: "PUT", body: json({ candidateIds: [candidate._id] }) }, adminSession, csrf);

    const candidateLogin = await request("/api/users/auth", { method: "POST", body: json({ email: candidate.email, password: "Candidate-Password-1" }) });
    assert.equal(candidateLogin.status, 201);
    const candidateCookie = cookies(candidateLogin);
    const candidateCsrfResponse = await request("/api/users/csrf-token");
    const candidateCsrf = (await candidateCsrfResponse.json()).csrfToken;
    const candidateSession = `${candidateCookie}; ${cookies(candidateCsrfResponse)}`;
    const candidateLogout = await request("/api/users/logout", { method: "POST", body: "{}" }, candidateSession, candidateCsrf);
    assert.equal(candidateLogout.status, 200);
    assert.equal((await request("/api/users/profile", {}, candidateSession)).status, 401);
    const candidateLoginAgain = await request("/api/users/auth", { method: "POST", body: json({ email: candidate.email, password: "Candidate-Password-1" }) });
    assert.equal(candidateLoginAgain.status, 201);
    const candidateCookieAgain = cookies(candidateLoginAgain);
    const candidateCsrfResponseAgain = await request("/api/users/csrf-token");
    const candidateCsrfAgain = (await candidateCsrfResponseAgain.json()).csrfToken;
    const candidateSessionAgain = `${candidateCookieAgain}; ${cookies(candidateCsrfResponseAgain)}`;
    const visibleExams = await request("/api/users/exam", {}, candidateSessionAgain);
    assert.equal(visibleExams.status, 200);
    const visibleIds = (await visibleExams.json()).map((exam) => exam.examId);
    assert.deepEqual(visibleIds, [activeExam.examId]);
    assert.equal((await request(`/api/users/exam/questions/${draftExam.examId}`, {}, candidateSessionAgain)).status, 403);
    assert.equal((await request(`/api/users/exam/questions/${expiredExam.examId}`, {}, candidateSessionAgain)).status, 403);

    const start = await request(`/api/users/exam/${activeExam.examId}/attempts`, { method: "POST", body: json({ verification: { camera: true, microphone: true, speaker: true, screen: true, internet: true, consent: true } }) }, candidateSessionAgain, candidateCsrfAgain);
    assert.equal(start.status, 200);
    const attempt = await start.json();
    assert.equal((await request(`/api/users/attempts/${attempt.attemptId}/proctor-events`, { method: "POST", body: json({ events: [{ type: "mobile_phone", source: "webcam", confidence: 0.9 }] }) }, candidateSessionAgain, candidateCsrfAgain)).status, 201);
    assert.equal((await request(`/api/users/attempts/${attempt.attemptId}/proctor-events`, { method: "POST", body: json({ events: [{ type: "mobile_phone", source: "webcam", confidence: 0.9 }] }) }, adminSession, csrf)).status, 403);
    assert.equal((await request("/api/users/candidates", { method: "GET" }, candidateSession)).status, 403);
    const candidate2Login = await request("/api/users/auth", { method: "POST", body: json({ email: "candidate-two@example.test", password: "Candidate-Password-2" }) });
    const candidate2Cookie = cookies(candidate2Login);
    const candidate2CsrfResponse = await request("/api/users/csrf-token");
    const candidate2Csrf = (await candidate2CsrfResponse.json()).csrfToken;
    assert.equal((await request(`/api/users/attempts/${attempt.attemptId}/proctor-events`, { method: "POST", body: json({ events: [{ type: "multiple_faces", source: "webcam", confidence: 0.9 }] }) }, `${candidate2Cookie}; ${cookies(candidate2CsrfResponse)}`, candidate2Csrf)).status, 404);

    const refreshed = await request("/api/users/refresh", { method: "POST" }, refreshCookie, csrf);
    assert.equal(refreshed.status, 200);
    const rotatedCookie = cookies(refreshed).split("; ").find((item) => item.startsWith("refreshToken="));
    assert.ok(rotatedCookie && rotatedCookie !== refreshCookie);
    assert.equal((await request("/api/users/refresh", { method: "POST" }, refreshCookie, csrf)).status, 401);
    assert.equal((await request("/api/users/refresh", { method: "POST" }, rotatedCookie, csrf)).status, 401);
    assert.equal((await request("/api/users/profile", {}, adminSession)).status, 401);
  } finally {
    server.kill("SIGTERM");
  }
};

test("Phase 1 security integration workflow", { skip: !mongoUrl }, runIntegration);
