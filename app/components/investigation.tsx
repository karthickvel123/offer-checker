"use client";
import { useState } from "react";
import { investigate } from "@/lib/investigation";
import { money, type Case } from "@/lib/offer-engine";
import type { RunInput } from "@/lib/contracts";
export function Investigation({
  run,
  onRepair,
  onCase,
  onConnections,
  ready,
}: {
  run: RunInput & {
    evidence: Record<
      string,
      { verified: boolean; posterAgreement: boolean | null }
    >;
  };
  onRepair: () => void;
  onCase: (c: Case) => void;
  onConnections: () => void;
  ready: boolean;
}) {
  const result = investigate(run.poster, run.settings, run.replay);
  const [demoStep, setDemoStep] = useState(0);
  const verified = result.cases.filter(
    (c) => run.evidence[c.id]?.verified,
  ).length;
  const disagree = result.cases.filter(
    (c) =>
      run.evidence[c.id]?.verified &&
      run.evidence[c.id]?.posterAgreement === false,
  ).length;
  function exportReport() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              runId: run.id,
              version: run.version,
              generatedAt: new Date().toISOString(),
              investigation: result,
              paymentEvidence: run.evidence,
              verifiedPayments: verified,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `investigation-v${run.version}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="agent-lab">
      <section className="evaluation-hero">
        <div>
          <span className="eyebrow">INVESTIGATE ? PROPOSE ? VERIFY</span>
          <h2>Every conclusion has a test.</h2>
          <p>{result.summary}</p>
        </div>
        <span className="tag neutral">Deterministic investigation</span>
      </section>
      <div className="lab-metrics">
        <div>
          <strong>{result.cases.filter((c) => c.difference).length}</strong>
          <span>Prediction mismatches</span>
        </div>
        <div>
          <strong>
            {verified}/{result.cases.filter((c) => c.method === "upi").length}
          </strong>
          <span>Verified UPI payments</span>
        </div>
        <div>
          <strong>{disagree}</strong>
          <span>Verified charge disagreements</span>
        </div>
      </div>
      <section className="panel lab-panel">
        <div className="section-bar">
          <div>
            <h2>Investigation trace</h2>
            <p className="section-sub">
              Auditable rule-engine actions. AI is used for poster extraction
              when configured.
            </p>
          </div>
          <button className="secondary" onClick={exportReport}>
            Export investigation
          </button>
        </div>
        <ol className="agent-trace">
          {result.trace.map((step, i) => (
            <li key={step.tool}>
              <span>{i + 1}</span>
              <div>
                <strong>{step.tool.replaceAll("_", " ")}</strong>
                <p>{step.result}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel lab-panel">
        <h2>What explains the mismatch?</h2>
        <p className="section-sub">
          Each candidate changes one setting and repeats the original purchases.
          Combined errors can require several changes.
        </p>
        {result.hypotheses.length ? (
          <div className="lab-table-wrap">
            <table className="lab-table">
              <thead>
                <tr>
                  <th>Candidate correction</th>
                  <th>Before ? after</th>
                  <th>Mismatches remaining</th>
                </tr>
              </thead>
              <tbody>
                {result.hypotheses.map((h) => (
                  <tr key={h.field}>
                    <td>
                      {h.field === "inclusive"
                        ? "Threshold comparison"
                        : h.field}
                    </td>
                    <td>
                      {h.field === "inclusive"
                        ? `${h.before ? "?" : ">"} ? ${h.after ? "?" : ">"}`
                        : `${money(Number(h.before))} ? ${money(Number(h.after))}`}
                    </td>
                    <td>{h.valid ? h.remaining : "Invalid in isolation"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>There are no supported field differences to correct.</p>
        )}
        {result.proposal && (
          <button className="primary" onClick={onRepair}>
            Review combined correction & replay
          </button>
        )}
      </section>
      <section className="panel lab-panel">
        <h2>Next best checks</h2>
        <p className="section-sub">
          Prioritized by predicted charge difference. Checkout remains an
          explicit merchant action.
        </p>
        {!ready && (
          <button className="secondary" onClick={onConnections}>
            Configure Test Mode connections
          </button>
        )}
        {result.priority.map((p) => (
          <div className="evidence-row" key={p.id}>
            <div>
              <strong>
                {money(p.amount)} ? {p.method.toUpperCase()}
              </strong>
              <p>
                {p.reason}{" "}
                {run.evidence[p.id]?.verified
                  ? "Captured payment evidence exists."
                  : "No verified payment yet."}
              </p>
            </div>
            <button
              className="secondary"
              onClick={() => onCase(result.cases.find((c) => c.id === p.id)!)}
            >
              Inspect evidence
            </button>
          </div>
        ))}
      </section>
      <section className="panel lab-panel">
        <span className="eyebrow">PRESENTATION WALKTHROUGH</span>
        <h2>Explain this run in four steps</h2>
        <div className="demo-tabs">
          {["Promise", "Mismatch", "Correction", "Verification"].map((s, i) => (
            <button
              key={s}
              className={demoStep === i ? "primary" : "secondary"}
              aria-pressed={demoStep === i}
              onClick={() => setDemoStep(i)}
            >
              {i + 1}. {s}
            </button>
          ))}
        </div>
        <p className="demo-explanation">
          {
            [
              run.sourceText,
              result.summary,
              result.proposal
                ? `Align ${result.proposal.changedFields.join(", ")} with the confirmed poster, then replay ${result.cases.length} unchanged purchases. This does not modify Razorpay.`
                : "The configured fields already match the poster.",
              `${verified} captured UPI payments verified; ${disagree} disagree with the poster. Offer causation remains unresolved. Complete fresh Test Mode checkouts to demonstrate the actual integration.`,
            ][demoStep]
          }
        </p>
        <p className="section-sub">
          This walkthrough uses the selected run. Sample predictions are never
          presented as live payments.
        </p>
      </section>
    </div>
  );
}
