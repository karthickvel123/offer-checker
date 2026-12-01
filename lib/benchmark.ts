import { interpretationSchema } from "./contracts.ts";
import { plan, type Rule } from "./offer-engine.ts";
export type Prediction = {
  decision: "match" | "mismatch" | "clarify";
  discount: number | null;
  minimum: number | null;
  inclusive: boolean | null;
  paymentMethod: string;
  currency: string;
};
export type BenchmarkCase = { id: string; expected: Record<string, unknown> };
export function predictionFromExtraction(
  raw: unknown,
  settings: Rule,
): Prediction {
  const value = interpretationSchema.parse(raw);
  let decision: Prediction["decision"] = "clarify";
  if (
    !value.needsClarification &&
    !value.questions.length &&
    !value.unsupportedTerms.length &&
    value.discount !== null &&
    value.minimum !== null &&
    value.inclusive !== null &&
    value.paymentMethod === "upi" &&
    value.currency === "INR"
  ) {
    try {
      decision = plan(
        {
          discount: value.discount,
          minimum: value.minimum,
          inclusive: value.inclusive,
          method: "upi",
          currency: "INR",
        },
        settings,
      ).some((c) => c.difference)
        ? "mismatch"
        : "match";
    } catch {
      decision = "clarify";
    }
  }
  return {
    decision,
    discount: value.discount,
    minimum: value.minimum,
    inclusive: value.inclusive,
    paymentMethod: value.paymentMethod,
    currency: value.currency,
  };
}
export function scoreBenchmark(
  cases: BenchmarkCase[],
  predictions: Record<string, Prediction>,
) {
  const rows = cases.map((item) => {
    const actual = predictions[item.id];
    const errors = actual
      ? Object.keys(item.expected).filter(
          (k) => item.expected[k] !== actual[k as keyof Prediction],
        )
      : ["Missing prediction"];
    return {
      id: item.id,
      expected: item.expected,
      actual: actual ?? null,
      errors,
      exact: errors.length === 0,
    };
  });
  const count = (decision: string) =>
    cases.filter((c) => c.expected.decision === decision).length;
  return {
    total: cases.length,
    completed: rows.filter((r) => r.actual).length,
    exact: rows.filter((r) => r.exact).length,
    falsePasses: rows.filter(
      (r) => r.expected.decision !== "match" && r.actual?.decision === "match",
    ).length,
    mismatchFalsePasses: rows.filter(
      (r) =>
        r.expected.decision === "mismatch" && r.actual?.decision === "match",
    ).length,
    unsafeApprovals: rows.filter(
      (r) =>
        r.expected.decision === "clarify" &&
        r.actual?.decision !== "clarify" &&
        r.actual,
    ).length,
    correctHolds: rows.filter(
      (r) =>
        r.expected.decision === "clarify" && r.actual?.decision === "clarify",
    ).length,
    correctMatches: rows.filter(
      (r) => r.expected.decision === "match" && r.actual?.decision === "match",
    ).length,
    denominators: {
      mismatch: count("mismatch"),
      match: count("match"),
      clarify: count("clarify"),
    },
    rows,
  };
}
