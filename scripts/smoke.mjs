import assert from "node:assert/strict";
const base = process.env.APP_URL || "http://127.0.0.1:5173";
const rule = {
  discount: 20000,
  minimum: 99900,
  inclusive: true,
  method: "upi",
  currency: "INR",
};
const run = {
  id: "02c31c5a-4a3c-44a0-9d1c-131946513304",
  title: "API smoke test",
  poster: rule,
  settings: { ...rule, inclusive: false },
  sourceText: "INR 200 off UPI orders of INR 999 or more.",
  source: "manual",
  version: 1,
  confirmed: true,
};
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw new Error(
    "This smoke script is restricted to the local mock-auth preview.",
  );
const login = await fetch(base + "/signin-with-chatgpt?return_to=/", {
  redirect: "manual",
});
const cookie = login.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "Local mock sign-in must return a cookie.");
const post = (path, data, origin = base) =>
  fetch(base + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      Cookie: cookie,
    },
    body: JSON.stringify(data),
  });
assert.equal((await fetch(base)).status, 200);
const response = await post("/api/analyze", run);
assert.equal(response.status, 200);
const analysis = await response.json();
assert.equal(analysis.cases.filter((c) => c.difference).length, 1);
assert.equal(
  analysis.cases.find((c) => c.amount === 99900 && c.method === "upi")
    .difference,
  20000,
);
assert.equal(
  (await post("/api/analyze", { ...run, poster: { ...rule, discount: -1 } }))
    .status,
  400,
);
assert.equal(
  (await post("/api/analyze", run, "https://untrusted.example")).status,
  403,
);
assert.equal(
  (await post("/api/analyze", { ...run, confirmed: false })).status,
  400,
);
const status = await (await fetch(base + "/api/status")).json();
if (!status.extraction)
  assert.equal((await post("/api/extract", {})).status, 503);
if (!status.database)
  assert.equal(
    (
      await post("/api/checkout", {
        run,
        caseId: "upi-99900",
        offerId: "offer_Test",
      })
    ).status,
    503,
  );
console.log(
  "API smoke checks passed: page, boundary analysis, invalid money, confirmation, origin checks, and explicit missing-configuration states.",
);

for (const change of [{source:"ai"},{version:2,parentVersion:1,replay:[]},{version:2,replay:[{id:"x",amount:99900,method:"upi",reason:"edited"}]}]) {
  for (const path of ["/api/analyze", "/api/runs", "/api/checkout"]) {
    const invalid = {...run,...change};
    assert.equal((await post(path,path.endsWith("checkout")?{run:invalid,caseId:"x",offerId:"offer_Test"}:invalid)).status,400);
  }
}
if (!status.database) assert.equal((await post("/api/reconcile",{orderId:"order_Test"})).status,503);
assert.equal((await post("/api/reconcile",{orderId:"bad"})).status,400);
console.log("Regression HTTP checks passed: all three run entry points reject invalid AI/replay requests; recovery fails closed without configuration.");

assert.equal(analysis.investigation.mode,"deterministic");
assert.equal(analysis.investigation.hypotheses.find(h=>h.field==="inclusive").remaining,0);
assert.ok(analysis.investigation.proposal.corrected.every(c=>c.difference===0));
assert.equal(analysis.investigation.priority[0].amount,99900);
const image=await fetch(base+"/benchmark/S01.png");
assert.equal(image.status,200);
assert.match(image.headers.get("content-type"),/image\/png/);
console.log("Investigation API and published benchmark fixture checks passed.");
