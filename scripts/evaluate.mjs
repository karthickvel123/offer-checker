import { readFileSync, existsSync } from "node:fs";
const manifest = JSON.parse(
  readFileSync(new URL("../evaluation/manifest.json", import.meta.url), "utf8"),
);
const path = process.argv[2];
if (!path || !existsSync(path)) {
  console.log(
    JSON.stringify(
      {
        status: "not_run",
        syntheticPosters: manifest.cases.length,
        merchantPosters: 0,
        target: 20,
        message:
          "Provide a predictions JSON file. No extraction scores have been measured.",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}
const predictions = JSON.parse(readFileSync(path, "utf8"));
const report = {
  wholePosterExact: 0,
  total: manifest.cases.length,
  missing: 0,
  falsePasses: 0,
  mismatchCount: 0,
  correctMatches: 0,
  matchCount: 0,
  correctHolds: 0,
  ambiguousCount: 0,
  fieldErrors: {},
  disagreements: [],
};
for (const item of manifest.cases) {
  const predicted = predictions[item.id];
  const expected = item.expected;
  if (expected.decision === "mismatch") report.mismatchCount++;
  if (expected.decision === "match") report.matchCount++;
  if (expected.decision === "clarify") report.ambiguousCount++;
  if (!predicted) {
    report.missing++;
    report.disagreements.push({
      id: item.id,
      error: "Missing prediction",
      expected,
    });
    continue;
  }
  if (expected.decision === "mismatch" && predicted.decision === "match")
    report.falsePasses++;
  if (expected.decision === "match" && predicted.decision === "match")
    report.correctMatches++;
  if (expected.decision === "clarify" && predicted.decision === "clarify")
    report.correctHolds++;
  const errors = Object.keys(expected).filter(
    (key) => JSON.stringify(expected[key]) !== JSON.stringify(predicted[key]),
  );
  for (const key of errors)
    report.fieldErrors[key] = (report.fieldErrors[key] || 0) + 1;
  if (!errors.length) report.wholePosterExact++;
  else
    report.disagreements.push({
      id: item.id,
      expected,
      actual: predicted,
      errors,
    });
}
console.log(JSON.stringify(report, null, 2));
