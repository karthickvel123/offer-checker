import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";

// Run the actual standalone artifact in isolation, without local credentials.
const directory = await mkdtemp(join(tmpdir(), "offer-checker-smoke-"));
const port = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${port}`;
const logPath = directory + ".log";
const http = async (url, options = {}) => { try { return await fetch(url, { ...options, signal: AbortSignal.timeout(10000) }); } catch (error) { throw new Error(`Request failed: ${url}`, {cause:error}); } };
let worker;
async function request(path, options) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await http(base + path, options);
    if (response.status !== 503 || !(await response.clone().text()).includes("Your worker restarted mid-request")) return response;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw Error("Local runtime repeatedly restarted during a request");
}
try {
  await cp(resolve("dist"), join(directory, "dist"), { recursive: true });
  const cleanEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_LOG_PATH: logPath };
  for (const name of Object.keys(cleanEnv)) {
    if (/^(GOOGLE_|OWNER_|WORKSPACE_|SESSION_|DATABASE_|GEMINI_|OPENAI_|OPENROUTER_|RAZORPAY_|APP_)/.test(name)) delete cleanEnv[name];
  }
  worker = spawn(process.execPath, [resolve("node_modules/wrangler/bin/wrangler.js"), "dev",
    "--config", "dist/server/wrangler.json", "--local", "--ip", "127.0.0.1", "--port", String(port),
    "--log-level", "info", "--inspector-port", "0"], { cwd: directory, env: cleanEnv, stdio: "inherit" });
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (worker.exitCode !== null) throw Error("Standalone preview exited before becoming ready.");
    try { ready = (await http(base + "/api/status")).ok; } catch { /* Starting */ }
    if (ready) break;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.ok(ready, "Standalone preview must start");
  assert.equal((await http(base)).status, 200);
  const spoof = { "oai-authenticated-user-id": "owner", "oai-authenticated-user-email": "owner@example.com", Cookie: "__Host-oc_session=forged" };
  const status = await (await http(base + "/api/status", { headers: spoof })).json();
  assert.equal(status.authenticated, false);
  for (const field of ["extraction", "payments", "database", "signing"]) assert.equal(status[field], false);
  for (const path of ["runs", "posters"]) assert.equal((await http(base + "/api/" + path, { headers: spoof })).status, 401);
  for (const path of ["runs", "posters", "extract", "analyze", "checkout", "verify", "reconcile"]) {
    const response = await request("/api/" + path, { method: "POST", headers: { ...spoof, Origin: base, "Content-Type": "application/json" }, body: "{}" });
    assert.equal(response.status, 401, path + ": " + await response.text());
  }
  assert.equal((await request("/api/logout", { method: "POST", headers: { Origin: "https://foreign.example" } })).status, 403);
  const logout = await http(base + "/api/logout", { method: "POST", headers: { Origin: base }, redirect: "manual" });
  assert.equal(logout.status, 303);
  assert.match(logout.headers.get("clear-site-data"), /"storage"/);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
  console.log("Standalone HTTP smoke passed: public access, private route guards, forged identity rejection, logout cleanup.");
} finally {
  if (worker && worker.exitCode === null) {
    await new Promise(resolve => { worker.once("exit", resolve); worker.kill(); });
  }
  assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + "\\") || resolve(directory).startsWith(resolve(tmpdir()) + "/"), "Cleanup must stay within the temporary directory");
  await rm(logPath, { force: true });
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}

