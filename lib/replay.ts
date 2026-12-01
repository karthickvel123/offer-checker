import { plan } from "./offer-engine.ts";
import type { RunInput } from "./contracts.ts";
function canonical(value: unknown): string | undefined {
  if (Array.isArray(value))
    return JSON.stringify(value.map((v) => JSON.parse(canonical(v)!)));
  if (value && typeof value === "object")
    return JSON.stringify(
      Object.fromEntries(
        Object.entries(value)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => [k, JSON.parse(canonical(v)!)]),
      ),
    );
  return JSON.stringify(value);
}
export function validateReplay(run: RunInput, parent: RunInput) {
  if (parent.id !== run.id || parent.version !== run.parentVersion)
    throw new Error("Replay parent mismatch.");
  for (const key of [
    "poster",
    "source",
    "sourceText",
    "sourceImageKey",
    "interpretation",
    "clarification",
  ] as const) {
    if (canonical(run[key]) !== canonical(parent[key]))
      throw new Error(
        "Replay must preserve original advertised terms and interpretation.",
      );
  }
  const purchases = plan(parent.poster, parent.settings, parent.replay).map(
    ({ id, amount, method, reason }) => ({ id, amount, method, reason }),
  );
  if (canonical(run.replay) !== canonical(purchases))
    throw new Error(
      "Replay must contain every original purchase unchanged and in order.",
    );
  return purchases;
}
