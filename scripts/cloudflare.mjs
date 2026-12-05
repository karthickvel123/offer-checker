import { spawnSync } from "node:child_process";
const action = process.argv[2];
if (!["build", "deploy", "dry-run"].includes(action)) throw Error("Expected build, deploy or dry-run");
const build = spawnSync(process.execPath, ["scripts/run-framework.mjs", "build"], {stdio:"inherit",env:{...process.env,OFFER_CHECKER_HOST:"cloudflare"}});
if (build.status !== 0) process.exit(build.status ?? 1);
if (action !== "build") {
 const result = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js","deploy","--config","dist/server/wrangler.json",...(action === "dry-run" ? ["--dry-run"] : [])], {stdio:"inherit"});
 process.exit(result.status ?? 1);
}
