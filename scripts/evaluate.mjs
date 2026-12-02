import { readFileSync, existsSync } from "node:fs";
import { scoreBenchmark } from "../lib/benchmark.ts";
const manifest = JSON.parse(
  readFileSync(process.argv[3] || new URL("../evaluation/manifest.json", import.meta.url), "utf8"),
);
const path = process.argv[2];
if (!path || path === "-") {
  console.log(
    JSON.stringify(
      {
        status: "not_run",
        dataset: manifest.version,
        syntheticPosters: manifest.cases.length,
        merchantPosters: 0,
        message:
          "Provide collected model predictions for this dataset. The in-app batch benchmark covers synthetic-v1 only. No extraction scores measured.",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}
if (!existsSync(path)) throw new Error("Predictions file not found.");
const input = JSON.parse(readFileSync(path, "utf8"));
if (input.dataset && input.dataset !== manifest.version)
  throw new Error("Dataset version mismatch.");
const predictions = Array.isArray(input.records)
  ? Object.fromEntries(
      input.records
        .filter((r) => r.prediction)
        .map((r) => [r.id, r.prediction]),
    )
  : input;
console.log(
  JSON.stringify(
    {
      dataset: manifest.version,
      provenance:
        "Scores supplied outputs; model provenance is not independently authenticated.",
      ...scoreBenchmark(manifest.cases, predictions),
    },
    null,
    2,
  ),
);
