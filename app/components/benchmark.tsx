"use client";
import { useEffect, useRef, useState } from "react";
import manifest from "@/evaluation/manifest.json";
import {
  predictionFromExtraction,
  scoreBenchmark,
  type Prediction,
} from "@/lib/benchmark";
import type { Rule } from "@/lib/offer-engine";
type RecordResult = {
  id: string;
  raw?: unknown;
  prediction?: Prediction;
  error?: string;
  latencyMs: number;
  at: string;
};
export function Benchmark({
  ready,
  onConnections,
}: {
  ready: boolean;
  onConnections: () => void;
}) {
  const [records, setRecords] = useState<RecordResult[]>([]),
    [running, setRunning] = useState(false),
    [current, setCurrent] = useState(""),
    [notice, setNotice] = useState("");
  const stop = useRef(false),
    controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      stop.current = true;
      controller.current?.abort();
    },
    [],
  );
  const predictions = Object.fromEntries(
    records.filter((r) => r.prediction).map((r) => [r.id, r.prediction!]),
  );
  const report = scoreBenchmark(manifest.cases, predictions);
  async function run() {
    stop.current = false;
    setRunning(true);
    setRecords([]);
    setNotice("");
    const captured: RecordResult[] = [];
    try {
      for (const item of manifest.cases) {
        if (stop.current) break;
        setCurrent(item.id);
        const started = Date.now();
        let record: RecordResult = {
          id: item.id,
          latencyMs: 0,
          at: new Date().toISOString(),
        };
        try {
          controller.current = new AbortController();
          const img = await fetch(`/benchmark/${item.id}.png`, {
            signal: controller.current.signal,
          });
          if (!img.ok) throw new Error("Fixture image unavailable");
          const buffer = await img.arrayBuffer();
          const hash = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
          )
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
          if (hash !== item.sha256)
            throw new Error("Fixture checksum mismatch");
          let binary = "";
          for (const byte of new Uint8Array(buffer))
            binary += String.fromCharCode(byte);
          const response = await fetch("/api/extract", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image: `data:image/png;base64,${btoa(binary)}`,
            }),
            signal: controller.current.signal,
          });
          const raw = (await response.json()) as { error?: string };
          if (!response.ok) throw new Error(raw.error || "Extraction failed");
          record.raw = raw;
          record.prediction = predictionFromExtraction(
            raw,
            item.settings as Rule,
          );
        } catch (error) {
          record.error =
            error instanceof Error ? error.message : "Extraction failed";
        }
        record.latencyMs = Date.now() - started;
        captured.push(record);
        setRecords([...captured]);
        if (stop.current) break;
      }
    } finally {
      setRunning(false);
      setCurrent("");
      setNotice(
        stop.current
          ? "Stopped. Partial results remain exportable; missing predictions receive no credit."
          : "Run finished. Inspect disagreements before reporting accuracy.",
      );
    }
  }
  function download() {
    const result = {
      dataset: manifest.version,
      datasetStatus: manifest.status,
      kind: "synthetic_extraction_benchmark",
      exportedAt: new Date().toISOString(),
      complete: records.length === manifest.cases.length,
      records,
      report,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "offer-extraction-benchmark.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="panel lab-panel">
      <div className="section-bar">
        <div>
          <span className="eyebrow">REPRODUCIBLE EXTRACTION BENCHMARK</span>
          <h2>Measure the model on 14 posters</h2>
          <p className="section-sub">
            Synthetic development set, not held-out merchant evidence. Each run
            makes up to 14 configured model calls and may incur API charges.
            Expected labels are never sent to the extraction endpoint.
          </p>
        </div>
      </div>
      <div className="demo-tabs">
        <button className="primary" disabled={running || !ready} onClick={run}>
          {running ? `Extracting ${current}?` : "Run extraction benchmark"}
        </button>
        {running && (
          <button
            className="secondary"
            onClick={() => {
              stop.current = true;
              controller.current?.abort();
            }}
          >
            Stop run
          </button>
        )}
        {!ready && (
          <button className="secondary" onClick={onConnections}>
            Configure AI connection
          </button>
        )}
        <button
          className="secondary"
          disabled={!records.length || running}
          onClick={download}
        >
          Export raw outputs & scores
        </button>
      </div>
      <p role="status" className="section-sub">
        {notice ||
          (!records.length
            ? "Not run. No model accuracy has been measured."
            : `${records.length}/${manifest.cases.length} attempted.`)}
      </p>
      <div className="lab-metrics">
        <div>
          <strong>
            {records.length ? `${report.exact}/${report.total}` : "?"}
          </strong>
          <span>Whole-poster exact matches</span>
        </div>
        <div>
          <strong>{records.length ? report.falsePasses : "?"}</strong>
          <span>False match approvals</span>
        </div>
        <div>
          <strong>
            {records.length
              ? `${report.correctHolds}/${report.denominators.clarify}`
              : "?"}
          </strong>
          <span>Correct clarification holds</span>
        </div>
      </div>
      <div className="lab-table-wrap">
        <table className="lab-table">
          <thead>
            <tr>
              <th>Poster</th>
              <th>Expected decision</th>
              <th>Actual decision</th>
              <th>Result / disagreement</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => {
              const record = records.find((r) => r.id === row.id);
              return (
                <tr key={row.id}>
                  <td>
                    <a
                      href={`/benchmark/${row.id}.png`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {row.id} ?
                    </a>
                  </td>
                  <td>{String(row.expected.decision)}</td>
                  <td>{row.actual?.decision ?? "Not measured"}</td>
                  <td>
                    {record?.error ??
                      (row.actual
                        ? row.exact
                          ? "Exact match"
                          : row.errors.join(", ")
                        : "Pending")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="section-sub">
        Missing or failed predictions count against the full dataset
        denominator. Unsupported offers accepted as either match or mismatch:{" "}
        {records.length ? report.unsafeApprovals : "not measured"}. Reports
        preserve raw output, model, prompt version, timestamps, latency and
        failures. Export before leaving this page.
      </p>
    </section>
  );
}
