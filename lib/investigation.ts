import { plan, money, type Rule, type Purchase } from "./offer-engine.ts";

export function investigate(poster: Rule, settings: Rule, replay?: Purchase[]) {
  const cases = plan(poster, settings, replay);
  const mismatches = cases.filter((c) => c.difference !== 0);
  const fields = (["discount", "minimum", "inclusive"] as const).filter(
    (k) => poster[k] !== settings[k],
  );
  const hypotheses = fields.map((field) => {
    const candidate = { ...settings, [field]: poster[field] };
    try {
      const remaining = plan(poster, candidate, cases).filter(
        (c) => c.difference !== 0,
      ).length;
      return {
        field,
        before: settings[field],
        after: poster[field],
        remaining,
        resolved: mismatches.length - remaining,
        valid: true,
      };
    } catch {
      return {
        field,
        before: settings[field],
        after: poster[field],
        remaining: mismatches.length,
        resolved: 0,
        valid: false,
      };
    }
  });
  const corrected = plan(poster, poster, cases);
  const priority = [...cases].sort(
    (a, b) =>
      Math.abs(b.difference) - Math.abs(a.difference) ||
      (a.amount === poster.minimum
        ? -1
        : b.amount === poster.minimum
          ? 1
          : a.amount - b.amount),
  );
  return {
    policyVersion: "investigation-v1",
    mode: "deterministic" as const,
    verdict: mismatches.length ? "mismatch" : "prediction_match",
    summary: mismatches.length
      ? `${mismatches.length} of ${cases.length} planned purchases disagree with the advertised terms. Largest predicted charge difference: ${money(Math.max(...mismatches.map((c) => Math.abs(c.difference))))}.`
      : "All planned charges agree. This is a prediction result; captured payment evidence is still required.",
    hypotheses,
    cases,
    priority: priority.map((c) => ({
      id: c.id,
      amount: c.amount,
      method: c.method,
      reason: c.difference
        ? `Reproduce the ${money(Math.abs(c.difference))} discrepancy first.`
        : c.method === "card"
          ? "Keep the ineligible-method control as a prediction."
          : "Verify a control purchase after the discrepancy.",
    })),
    proposal: fields.length
      ? {
          settings: poster,
          corrected,
          changedFields: fields,
          requiresMerchantAction: true,
        }
      : null,
    trace: [
      {
        tool: "validate_rules",
        result: "Confirmed rules fit the supported flat UPI / INR offer model.",
      },
      {
        tool: "plan_boundaries",
        result: `${cases.length} purchases cover the original thresholds and payment-method control.`,
      },
      {
        tool: "compare_charges",
        result: `${mismatches.length} predicted mismatches; no payment evidence inferred.`,
      },
      {
        tool: "test_counterfactuals",
        result: `${hypotheses.length} single-field corrections evaluated on the same purchases.`,
      },
      {
        tool: "replay_proposal",
        result: `${corrected.filter((c) => c.difference).length} predicted mismatches after aligning all supported fields. Merchant approval and fresh payments remain required.`,
      },
    ],
  };
}
