"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ScanLine,
  LayoutDashboard,
  History,
  ShieldCheck,
  FlaskConical,
  Settings2,
  Plus,
  Check,
  AlertTriangle,
  RefreshCw,
  Download,
  ArrowUpRight,
  FileImage,
  CircleHelp,
  X,
  Upload,
  Sparkles,
  LoaderCircle,
  LockKeyhole,
  Link2,
  CreditCard,
} from "lucide-react";
import {
  plan,
  money,
  paise,
  validateRule,
  samplePoster,
  sampleSettings,
  type Rule,
  type Case,
  type Purchase,
} from "@/lib/offer-engine";
import { checkoutDisplay } from "@/lib/checkout-policy";
import { latestEvidence } from "@/lib/evidence-selection";
import { runSchema } from "@/lib/contracts";
import { Investigation } from "@/app/components/investigation";
import { Benchmark } from "@/app/components/benchmark";
import type { RunInput } from "@/lib/contracts";
type Evidence = {
  verified: boolean;
  observedCharge: number | null;
  posterAgreement: boolean | null;
  captured: boolean;
  offerAssociation: boolean;
  explanation: string;
  paymentId: string;
};
type Run = RunInput & {
  cases: Case[];
  createdAt: string;
  evidence: Record<string, Evidence>;
  cloud?: boolean;
  attempts?: Record<string, string>;
  analysisAt?: string;
  analysisMode?: "local" | "server";
};
type Status = {
  authenticated?: boolean;
  extraction: boolean;
  payments: boolean;
  database: boolean;
  signing: boolean;
  defaultOfferId?: string;
};
const sample: Run = {
  id: "2f8f9530-a108-4c0a-936b-e949774817a0",
  title: "UPI weekend offer",
  poster: samplePoster,
  settings: sampleSettings,
  sourceText:
    "Get ₹200 OFF on UPI orders of ₹999 or more. Flat instant discount. INR. No additional conditions.",
  source: "sample",
  version: 1,
  confirmed: true,
  cases: plan(samplePoster, sampleSettings),
  createdAt: "2026-11-30T00:00:00Z",
  evidence: {},
};
const inputOf = (r: Run): RunInput => ({
  id: r.id,
  title: r.title,
  poster: r.poster,
  settings: r.settings,
  sourceText: r.sourceText,
  source: r.source,
  ...(r.sourceImageKey ? { sourceImageKey: r.sourceImageKey } : {}),
  ...(r.interpretation ? { interpretation: r.interpretation } : {}),
  ...(r.clarification ? { clarification: r.clarification } : {}),
  ...(r.parentVersion ? { parentVersion: r.parentVersion } : {}),
  version: r.version,
  confirmed: true,
  ...(r.replay ? { replay: r.replay } : {}),
});
async function api(path: string, payload?: unknown): Promise<any> {
  const response = await fetch(
    `/api/${path}`,
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      : undefined,
  );
  const data = (await response.json()) as any;
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
function download(run: Run) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(run, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `offer-check-v${run.version}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Home() {
  const [tab, setTab] = useState("Overview"),
    [runs, setRuns] = useState<Run[]>([]),
    [selected, setSelected] = useState(0),
    [status, setStatus] = useState<Status>({
      extraction: false,
      payments: false,
      database: false,
      signing: false,
    }),
    [modal, setModal] = useState<string | null>(null),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(""),
    [detail, setDetail] = useState<Case | null>(null),
    [offerId, setOfferId] = useState(""),
    [ready, setReady] = useState(false);
  const run = runs[selected] ?? sample,
    mismatches = run.cases.filter((c) => c.difference !== 0),
    paymentCases = run.cases.filter((c) => c.method === "upi"),
    verified = paymentCases.filter((c) => run.evidence[c.id]?.verified).length,
    paymentsComplete =
      paymentCases.length > 0 && verified === paymentCases.length,
    replayComplete =
      !!run.parentVersion &&
      !!run.analysisAt &&
      run.analysisMode === "server" &&
      paymentsComplete &&
      paymentCases.every((c) => run.evidence[c.id]?.posterAgreement === true) &&
      mismatches.length === 0,
    checkoutReady = status.payments && status.database && status.signing;
  useEffect(() => {
    try {
      const stored = localStorage.getItem("offer-checker-v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          parsed.forEach((r) => {
            validateRule(r.poster);
            validateRule(r.settings);
            if (!r.evidence || !Array.isArray(r.cases)) throw new Error();
          });
          setRuns(parsed);
        }
      }
    } catch {
      setNotice("Saved drafts could not be loaded. You can start a new review or load saved reviews.");
    }
    let savedOfferId: string | null = null;
    try { savedOfferId = localStorage.getItem("offer-checker-offer-id"); } catch { /* Storage may be disabled. */ }
    if (savedOfferId) setOfferId(savedOfferId);
    api("status")
      .then((next: Status) => {
        setStatus(next);
        if (!savedOfferId && next.defaultOfferId) setOfferId(next.defaultOfferId);
      })
      .catch(() => setNotice("Could not read connection status."));
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("offer-checker-v1", JSON.stringify(runs));
      } catch {
        setNotice("Browser storage is full. Export your report to keep it.");
      }
  }, [runs, ready]);
  useEffect(() => {
    if (ready) {
      try { localStorage.setItem("offer-checker-offer-id", offerId); } catch { /* Optional local preference. */ }
    }
  }, [offerId, ready]);
  useEffect(() => {
    if (status.authenticated && status.database) void sync();
  }, [status.authenticated, status.database]);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModal(null);
      if (e.key === "Tab") {
        const nodes = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".modal button:not(:disabled), .modal a[href], .modal input:not([hidden]), .modal textarea, .modal select",
          ),
        );
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = oldOverflow;
      previous?.focus();
    };
  }, [modal]);
  function add(next: Run) {
    setRuns((prev) => [next, ...prev]);
    setSelected(0);
    setTab("Overview");
    setModal(null);
  }
  async function analyze() {
    setBusy("analyze");
    try {
      if (!status.database) {
        const cases = plan(run.poster, run.settings, run.replay);
        setRuns((prev) =>
          prev.map((r) =>
            r.id === run.id && r.version === run.version
              ? {
                  ...r,
                  cases,
                  analysisAt: new Date().toISOString(),
                  analysisMode: "local",
                }
              : r,
          ),
        );
        setNotice(
          "Local comparison complete. These are predictions, not verified payments. Cloud services are restricted to the workspace owner.",
        );
        return;
      }
      await saveParents(run);
      const result = await api("analyze", inputOf(run));
      setRuns((prev) =>
        prev.map((r) =>
          r.id === run.id && r.version === run.version
            ? {
                ...r,
                cases: result.cases,
                analysisAt: result.analyzedAt,
                analysisMode: "server",
              }
            : r,
        ),
      );
      setNotice(
        `Checked ${result.cases.length} purchases. ${result.cases.filter((c: Case) => c.difference).length} prediction mismatch found. No payment was made.`,
      );
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function saveParents(target: Run, visited = new Set<number>()) {
    if (!target.parentVersion) return;
    if (visited.has(target.version) || target.parentVersion >= target.version)
      throw new Error("Invalid replay history.");
    visited.add(target.version);
    const parent = runs.find(
      (r) => r.id === target.id && r.version === target.parentVersion,
    );
    if (!parent)
      throw new Error("Load the original saved version before replaying.");
    await saveParents(parent, visited);
    await api("runs", inputOf(parent));
  }
  async function save() {
    setBusy("save");
    try {
      await saveParents(run);
      await api("runs", inputOf(run));
      setRuns((prev) =>
        prev.map((r, i) => (i === selected ? { ...r, cloud: true } : r)),
      );
      setNotice("Immutable version saved to PostgreSQL.");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function sync() {
    setBusy("sync");
    try {
      const data = await api("runs");
      const fetched: Run[] = data.runs.map((r: any) => ({
        ...r.snapshot,
        cases: plan(r.snapshot.poster, r.snapshot.settings, r.snapshot.replay),
        createdAt: r.created_at,
        cloud: true,
        attempts: Object.fromEntries(
          [...data.attempts]
            .reverse()
            .filter(
              (a: any) =>
                a.run_id === r.snapshot.id && a.version === r.snapshot.version,
            )
            .map((a: any) => [a.case_id, a.order_id]),
        ),
        evidence: latestEvidence<Evidence>(
          data.evidence.filter(
            (e: any) =>
              e.run_id === r.snapshot.id && e.version === r.snapshot.version,
          ),
        ),
      }));
      if (fetched.length) {
        setRuns((prev) => [
          ...fetched.map((f) => {
            const local = prev.find(
              (r) =>
                r.id === f.id &&
                r.version === f.version &&
                JSON.stringify(inputOf(r)) === JSON.stringify(inputOf(f)),
            );
            return {
              ...f,
              analysisAt: local?.analysisAt,
              analysisMode: local?.analysisMode,
            };
          }),
          ...prev.filter(
            (r) =>
              !fetched.some((f) => f.id === r.id && f.version === r.version),
          ),
        ]);
        setSelected(0);
      }
      setNotice(`Loaded ${fetched.length} saved versions.`);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function verify(c: Case, payload: any, id: string, version: number) {
    const evidence = await api("verify", payload);
    setRuns((prev) =>
      prev.map((r) =>
        r.id === id &&
        r.version === version &&
        (!r.attempts?.[c.id] || r.attempts[c.id] === payload.razorpay_order_id)
          ? { ...r, evidence: { ...r.evidence, [c.id]: evidence }, cloud: true }
          : r,
      ),
    );
    setNotice(evidence.explanation);
  }
  async function checkout(c: Case) {
    if (!checkoutReady) {
      setModal("settings");
      return;
    }
    if (c.method === "upi" && !/^offer_[A-Za-z0-9]+$/.test(offerId)) {
      setNotice("Enter an active Test Mode offer ID in Connections.");
      setModal("settings");
      return;
    }
    setBusy(c.id);
    try {
      if (!(window as any).Razorpay)
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () =>
            reject(new Error("Could not load Razorpay Checkout."));
          document.body.appendChild(script);
        });
      await saveParents(run);
      const result = await api("checkout", {
        run: inputOf(run),
        caseId: c.id,
        ...(c.method === "upi" ? { offerId } : {}),
      });
      const id = run.id,
        version = run.version;
      setRuns((prev) =>
        prev.map((r) =>
          r.id === id && r.version === version
            ? {
                ...r,
                cloud: true,
                attempts: { ...r.attempts, [c.id]: result.orderId },
              }
            : r,
        ),
      );
      const payment = new (window as any).Razorpay({
        key: result.key,
        order_id: result.orderId,
        amount: result.amount,
        currency: "INR",
        name: "Offer Checker",
        description: `Test purchase · ${money(c.amount)}`,
        theme: { color: "#235b49" },
        config: checkoutDisplay(c.method),
        handler: async (response: any) => {
          const payload = { ...response, token: result.token };
          try {
            await verify(c, payload, id, version);
          } catch (e) {
            setNotice((e as Error).message);
          } finally {
            setBusy("");
          }
        },
        modal: {
          ondismiss: () => {
            setBusy("");
            setNotice("Checkout closed. No new verified charge recorded.");
          },
        },
      });
      payment.on("payment.failed", () => {
        setBusy("");
        setNotice("Payment failed. No verified charge recorded.");
      });
      payment.open();
    } catch (e) {
      setBusy("");
      setNotice((e as Error).message);
    }
  }
  async function retry(c: Case) {
    setBusy(c.id);
    try {
      const evidence = await api("reconcile", {
        orderId: run.attempts?.[c.id],
      });
      setRuns((prev) =>
        prev.map((r) =>
          r.id === run.id && r.version === run.version
            ? { ...r, evidence: { ...r.evidence, [c.id]: evidence } }
            : r,
        ),
      );
      setNotice(evidence.explanation);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  const nav = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Investigation", icon: Sparkles },
    { name: "Quality checks", icon: FlaskConical },
    { name: "Payment evidence", icon: ShieldCheck },
    { name: "Run history", icon: History },
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href="/">
          <span className="brandmark">
            <ScanLine size={24} />
          </span>
          <span>
            offer<b>checker</b>
            <small>CAMPAIGN CONFIDENCE</small>
          </span>
        </a>
        <div className="workspace-switch">
          <span>OC</span>
          <div>
            Merchant workspace<small>Custom Razorpay Checkout</small>
          </div>
        </div>
        <div className="navlabel">OFFER REVIEW</div>
        <nav>
          {nav.map((n) => (
            <button
              key={n.name}
              className={`navitem ${tab === n.name ? "active" : ""}`}
              onClick={() => setTab(n.name)}
            >
              <n.icon size={19} />
              <span>{n.name}</span>
              {n.name === "Overview" && <small>{runs.length}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="test-callout">
            <FlaskConical size={23} />
            <strong>Payment verification</strong>
            <p>
              Razorpay Test Mode only.
              <br />
              No real money moves.
            </p>
            <small>RAZORPAY TEST MODE</small>
          </div>
          <button className="navitem" onClick={() => setModal("settings")}>
            <Settings2 size={19} />
            <span>Connections</span>
          </button>
          <a
            className="navitem"
            href="https://razorpay.com/docs/payments/offers/standard-integration"
            target="_blank"
            rel="noreferrer"
          >
            <CircleHelp size={19} />
            <span>Integration guide</span>
          </a>
          <div className="profile">
            <span>OC</span>
            <div>
              Merchant account<small>Offer Checker</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            Offer review <span>/</span>
            <b>{tab}</b>
          </div>
          <div className="top-actions">
            {!status.authenticated && (
              <a
                className="text-button"
                href={import.meta.env.VITE_STANDALONE === "true" ? "/api/owner-login" : "/signin-with-chatgpt?return_to=/"}
                target="_top"
              >
                {import.meta.env.VITE_STANDALONE === "true" ? "Owner sign-in" : "Sign in"}
              </a>
            )}
            {status.authenticated && import.meta.env.VITE_STANDALONE === "true" && <form action="/api/logout" method="post"><button className="text-button" type="submit">Sign out</button></form>}
            <span className="environment">
              <i />
              {checkoutReady ? "Test mode connected" : "Setup required"}
            </span>
            <button
              className="icon-button"
              aria-label="Connections"
              onClick={() => setModal("settings")}
            >
              <Settings2 size={18} />
            </button>
            <span className="avatar">OC</span>
          </div>
        </header>
        <main>
          <nav className="mobile-nav" aria-label="Workspace sections">
            {nav.map((n) => (
              <button
                key={n.name}
                onClick={() => setTab(n.name)}
                className={tab === n.name ? "selected" : ""}
              >
                {n.name}
              </button>
            ))}
          </nav>
          <div className="page-heading">
            <div>
              <p className="eyebrow">MERCHANT OFFER VERIFICATION</p>
              <h1>
                {tab === "Overview"
                  ? "Offer overview"
                  : tab === "Investigation"
                    ? "Investigate the mismatch"
                    : tab === "Run history"
                      ? "Review history"
                      : tab === "Payment evidence"
                        ? "Payment evidence"
                        : "Extraction quality"}
              </h1>
              <p className="subtitle">
                {tab === "Overview"
                  ? "Review advertised terms, check purchase thresholds, and verify payment outcomes."
                  : tab === "Investigation"
                    ? "Trace the evidence, compare corrections, and choose the next test."
                    : tab === "Run history"
                      ? "Replay the same purchases. Keep the before and after."
                      : tab === "Payment evidence"
                        ? "Predictions and observed payment outcomes stay separate."
                        : "An inspectable benchmark, including the cases that need clarification."}
              </p>
            </div>
            <button className="primary" onClick={() => setModal("new")}>
              <Plus size={18} />
              Start a review
            </button>
          </div>
          {notice && (
            <div className="notice" role="status">
              <CircleHelp size={18} />
              <span>{notice}</span>
              <button
                aria-label="Dismiss message"
                onClick={() => setNotice("")}
              >
                <X size={17} />
              </button>
            </div>
          )}
          {ready && runs.length === 0 && tab !== "Quality checks" && (
            <section className="panel workspace-empty">
              <div className="empty-icon"><FileImage size={32} /></div>
              <span className="eyebrow">YOUR OFFER WORKSPACE</span>
              <h2>Start with an offer worth checking.</h2>
              <p>Upload your poster or enter its terms. We will compare the advertised discount with checkout settings and prepare the purchases you need to verify.</p>
              <div className="empty-actions">
                <button className="primary" onClick={() => setModal("new")}><Plus size={18} /> Create your first review</button>
                <button className="secondary" onClick={() => add({ ...sample, createdAt: new Date().toISOString() })}>Explore an example</button>
              </div>
              <div className="empty-connections">
                <span>{status.extraction ? "Extraction configured" : "Extraction needs setup"}</span>
                <span>{checkoutReady ? "Test payments configured" : "Test payments need setup"}</span>
                <button className="text-button" onClick={() => setModal("settings")}>Manage connections</button>
              </div>
              <p className="empty-note">Payments use Razorpay Test Mode. No real money moves.</p>
            </section>
          )}
          {!ready && <div className="notice" role="status">Loading your workspace...</div>}
          {runs.length > 0 && tab === "Overview" && (
            <>
              <section className="review-hero">
                <div className="review-hero-copy">
                  <span className="review-kicker">
                    <span className="status-dot" /> OFFER VALIDATION
                  </span>
                  <h2>Catch the checkout gap before customers do.</h2>
                  <p>
                    {status.extraction
                      ? "Extract the terms from your poster, find differences at checkout, and keep the evidence behind every result."
                      : "Upload an offer or enter its terms to start a review. Connect your services to enable extraction and payment verification."}
                  </p>
                  <div className="review-hero-actions">
                    <button className="primary" onClick={() => setModal("new")}>
                      <Plus size={17} /> Upload an offer
                    </button>
                    <button
                      className="hero-link"
                      onClick={() => setTab("Payment evidence")}
                    >
                      View payment evidence
                    </button>
                  </div>
                </div>
                <div className="review-hero-result">
                  <span className="result-label">
                    CURRENT RUN ·{" "}
                    {run.source === "sample"
                      ? "EXAMPLE OFFER"
                      : `VERSION ${run.version}`}
                  </span>
                  <strong>
                    {mismatches.length
                      ? `${mismatches.length} gap${mismatches.length === 1 ? "" : "s"} found`
                      : "No predicted gaps"}
                  </strong>
                  <span>
                    {verified} of{" "}
                    {run.cases.filter((c) => c.method === "upi").length} UPI
                    payments verified
                  </span>
                  <div className="hero-progress">
                    <i
                      style={{
                        width: `${paymentCases.length ? (verified / paymentCases.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <small>
                    {run.source === "sample"
                      ? "Example offer | No payment recorded"
                      : "Only server-verified captured payments count"}
                  </small>
                </div>
              </section>
              <section
                className="review-steps"
                aria-label="Offer verification workflow"
              >
                <div className="review-steps-head">
                  <div>
                    <span className="overline">THE WORKFLOW</span>
                    <h2>From offer promise to verified outcome</h2>
                  </div>
                  <span className="tag neutral">
                    Human approval before changes
                  </span>
                </div>
                <div className="review-step-grid">
                  {[
                    {
                      title: "Read & confirm",
                      detail:
                        "Extract terms with source quotes. Hold unclear or unsupported conditions.",
                      done: run.source !== "sample",
                      active: run.source === "sample",
                      icon: <FileImage size={18} />,
                    },
                    {
                      title: "Investigate",
                      detail:
                        "Plan threshold boundaries and compare predicted charges.",
                      done: !!run.analysisAt,
                      active: run.source !== "sample" && !run.analysisAt,
                      icon: <Sparkles size={18} />,
                    },
                    {
                      title: "Verify in Test Mode",
                      detail:
                        "Merchant completes checkout; server checks the captured payment.",
                      done: paymentsComplete,
                      active: !!run.analysisAt && !paymentsComplete,
                      icon: <CreditCard size={18} />,
                    },
                    {
                      title: "Approve & replay",
                      detail:
                        "Review a proposed rule, approve it, then repeat the same carts.",
                      done: replayComplete,
                      active:
                        !replayComplete &&
                        (verified > 0 || !!run.parentVersion),
                      icon: <RefreshCw size={18} />,
                    },
                  ].map((step, i) => (
                    <div
                      className={`review-step ${step.done ? "done" : ""} ${step.active ? "active" : ""}`}
                      key={step.title}
                    >
                      <div className="review-step-top">
                        <span className="review-step-icon">{step.icon}</span>
                        <span className="review-step-number">0{i + 1}</span>
                      </div>
                      <strong>{step.title}</strong>
                      <p>{step.detail}</p>
                      <span className="review-step-state">
                        {step.done
                          ? "Complete"
                          : step.active
                            ? "Next step"
                            : "Queued"}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="review-step-actions">
                  {!run.analysisAt && (
                    <button
                      className="secondary"
                      onClick={analyze}
                      disabled={!!busy}
                    >
                      {busy === "analyze"
                        ? "Investigating…"
                        : run.source === "sample"
                          ? "Review example"
                          : "Run investigation"}
                      <ArrowUpRight size={15} />
                    </button>
                  )}
                  {run.analysisAt && !paymentsComplete && (
                    <>
                      <button
                        className="secondary"
                        onClick={() => setTab("Investigation")}
                      >
                        Review findings
                        <ArrowUpRight size={15} />
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          if (!checkoutReady) {
                            setModal("settings");
                            return;
                          }
                          const c =
                            run.cases.find(
                              (c) =>
                                c.method === "upi" &&
                                c.difference !== 0 &&
                                !run.evidence[c.id]?.verified,
                            ) ??
                            paymentCases.find(
                              (c) => !run.evidence[c.id]?.verified,
                            );
                          if (c) {
                            setDetail(c);
                            setModal("evidence");
                          }
                        }}
                      >
                        {checkoutReady
                          ? "Start Test Mode check"
                          : "Connect Test Mode"}
                        <CreditCard size={15} />
                      </button>
                    </>
                  )}
                  {run.analysisAt && mismatches.length > 0 && (
                    <button
                      className="secondary"
                      onClick={() => setModal("repair")}
                    >
                      Review proposed correction
                      <ArrowUpRight size={15} />
                    </button>
                  )}
                  {run.analysisMode === "local" && (
                    <span>
                      Local prediction replay; server validation is pending.
                    </span>
                  )}
                  <span>
                    <LockKeyhole size={14} /> Rule changes and payment actions
                    stay merchant-gated.
                  </span>
                </div>
              </section>
              <div className="overview-grid">
                <Metric
                  label="PURCHASES PLANNED"
                  value={String(run.cases.length).padStart(2, "0")}
                  text="Boundary tests + a method control"
                  icon={<FlaskConical size={20} />}
                />
                <Metric
                  label="PREDICTION MISMATCHES"
                  value={String(mismatches.length).padStart(2, "0")}
                  text={
                    mismatches.length
                      ? "A checkout rule needs your review"
                      : "Rules agree on planned purchases"
                  }
                  icon={<AlertTriangle size={20} />}
                  warning={!!mismatches.length}
                />
                <Metric
                  label="VERIFIED PAYMENTS"
                  value={String(verified).padStart(2, "0")}
                  text={
                    verified
                      ? "Captured and checked server-side"
                      : "Awaiting merchant-assisted checkout"
                  }
                  icon={<ShieldCheck size={20} />}
                />
              </div>
              <section className="panel">
                <div className="section-bar">
                  <div>
                    <span className="overline">CURRENT CHECK</span>
                    <h2>
                      {run.title}
                      <span className="version">v{run.version}</span>
                    </h2>
                  </div>
                  <div className="inline">
                    <span className="tag neutral">
                      {run.source === "sample"
                        ? "Example offer"
                        : run.source === "ai"
                          ? "AI-assisted · confirmed"
                          : "Manually confirmed"}
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Export report"
                      onClick={() => download(run)}
                    >
                      <Download size={18} />
                    </button>
                  </div>
                </div>
                <div className="steps">
                  <span
                    className={run.source !== "sample" ? "complete" : "current"}
                  >
                    <Check size={16} />
                    Confirm terms
                  </span>
                  <i />
                  <span className={run.analysisAt ? "complete" : "current"}>
                    <FlaskConical size={16} />
                    Compare & test
                  </span>
                  <i />
                  <span
                    className={
                      paymentsComplete
                        ? "complete"
                        : run.analysisAt
                          ? "current"
                          : ""
                    }
                  >
                    <ShieldCheck size={16} />
                    Verify evidence
                  </span>
                  <i />
                  <span
                    className={
                      replayComplete
                        ? "complete"
                        : verified || run.parentVersion
                          ? "current"
                          : ""
                    }
                  >
                    <RefreshCw size={16} />
                    Repair & replay
                  </span>
                </div>
                <div className="comparison">
                  <div>
                    <div className="column-label">
                      <FileImage size={16} />
                      THE ADVERTISED PROMISE<span>POSTER</span>
                    </div>
                    <div className="offer-poster">
                      <div className="poster-top">
                        THE WEEKEND EDIT<span>✳</span>
                      </div>
                      <div className="poster-money">
                        {money(run.poster.discount).replace(".00", "")}
                        <em>OFF</em>
                      </div>
                      <p>
                        A little more joy.
                        <br />A little less to pay.
                      </p>
                      <div className="poster-rule">
                        Pay with UPI
                        <small>
                          On orders {run.poster.inclusive ? "of" : "above"}{" "}
                          {money(run.poster.minimum).replace(".00", "")}
                          {run.poster.inclusive ? " or more" : ""}
                        </small>
                      </div>
                      <div className="poster-footer">
                        {run.source === "sample"
                          ? "EXAMPLE OFFER"
                          : "CONFIRMED TERMS PREVIEW"}
                        <span>INR · INSTANT DISCOUNT</span>
                      </div>
                    </div>
                    {run.sourceImageKey && (
                      <a
                        className="original-poster"
                        href={`/api/posters?key=${encodeURIComponent(run.sourceImageKey)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <FileImage size={16} />
                        View original uploaded poster
                        <ArrowUpRight size={15} />
                      </a>
                    )}
                    <div className="source-quote">
                      <span>Source text</span>
                      <p>“{run.sourceText}”</p>
                    </div>
                  </div>
                  <div>
                    <div className="column-label">
                      <Settings2 size={16} />
                      MERCHANT CHECKOUT RULES<span>v{run.version}</span>
                    </div>
                    <RuleRow
                      label="Discount type"
                      value="Flat instant discount"
                    />
                    <RuleRow
                      label="Discount amount"
                      value={money(run.settings.discount)}
                    />
                    <RuleRow label="Payment method" value="UPI" />
                    <RuleRow
                      label="Minimum purchase"
                      value={`${run.settings.inclusive ? "≥" : ">"} ${money(run.settings.minimum)}`}
                      flag={
                        run.poster.inclusive !== run.settings.inclusive ||
                        run.poster.minimum !== run.settings.minimum
                      }
                    />
                    <RuleRow label="Currency" value="INR · Indian rupee" />
                    <div className="rule-note">
                      <CircleHelp size={15} />
                      <p>
                        Merchant-declared settings. Razorpay native offer
                        minimums are inclusive; custom cart logic may differ.
                      </p>
                    </div>
                    <div
                      className={`finding ${mismatches.length ? "" : "good"}`}
                    >
                      <span>
                        {mismatches.length ? (
                          <AlertTriangle size={20} />
                        ) : (
                          <Check size={20} />
                        )}
                      </span>
                      <div>
                        <strong>
                          {mismatches.length
                            ? "The promise and the rule disagree."
                            : "The planned predictions agree."}
                        </strong>
                        <p>
                          {mismatches.length
                            ? `At ${money(mismatches[0].amount)}, the poster predicts ${money(mismatches[0].posterCharge)}. Settings predict ${money(mismatches[0].settingsCharge)}.`
                            : "Next, verify the observed charge through Test Mode checkout."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
              <section className="panel">
                <div className="section-bar">
                  <div>
                    <h2>Test the edges. Find the gap.</h2>
                    <p className="section-sub">
                      Targeted purchases that a round-number test can miss.
                    </p>
                  </div>
                  <button
                    className="secondary"
                    disabled={!!busy}
                    onClick={analyze}
                  >
                    <RefreshCw
                      size={16}
                      className={busy === "analyze" ? "spin" : ""}
                    />
                    Run checks
                  </button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>TEST PURCHASE</th>
                        <th>METHOD</th>
                        <th>POSTER PREDICTS</th>
                        <th>SETTINGS PREDICT</th>
                        <th>RESULT</th>
                        <th>OBSERVED CHARGE</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {run.cases.map((c) => (
                        <tr
                          key={c.id}
                          className={c.difference ? "mismatch-row" : ""}
                        >
                          <td>
                            <strong>{money(c.amount)}</strong>
                            <small>{c.reason}</small>
                          </td>
                          <td>
                            <span className="method-tag">
                              {c.method.toUpperCase()}
                            </span>
                          </td>
                          <td>{money(c.posterCharge)}</td>
                          <td>{money(c.settingsCharge)}</td>
                          <td>
                            <span
                              className={`tag ${c.difference ? "warning" : "success"}`}
                            >
                              {c.difference ? (
                                <AlertTriangle size={13} />
                              ) : (
                                <Check size={13} />
                              )}
                              {c.difference ? "Mismatch" : "Match"}
                            </span>
                          </td>
                          <td>
                            {run.evidence[c.id]?.verified ? (
                              money(run.evidence[c.id].observedCharge!)
                            ) : (
                              <span className="pending">
                                {c.method === "card"
                                  ? "Prediction only"
                                  : "Not verified"}
                              </span>
                            )}
                          </td>
                          <td>
                            <button
                              className="table-action"
                              aria-label={`Inspect ${money(c.amount)} ${c.method} test`}
                              onClick={() => {
                                setDetail(c);
                                setModal("evidence");
                              }}
                            >
                              <ArrowUpRight size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-footer">
                  <span>
                    <LockKeyhole size={14} />
                    All amounts are predictions until a captured payment is
                    verified.
                  </span>
                  <button
                    className="text-button"
                    onClick={() => setTab("Payment evidence")}
                  >
                    Inspect evidence
                    <ArrowUpRight size={15} />
                  </button>
                </div>
              </section>
              <div className="bottom-grid">
                <section className="repair-card">
                  <span className="repair-icon">
                    <RefreshCw size={24} />
                  </span>
                  <div>
                    <span className="overline">CLOSE THE LOOP</span>
                    <h3>A better rule. The same tests.</h3>
                    <p>
                      Review a correction, create a new version, and replay
                      these exact purchases.
                    </p>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => setModal("repair")}
                  >
                    Review correction
                  </button>
                </section>
                <section className="save-card">
                  <ShieldCheck size={25} />
                  <div>
                    <h3>Keep the evidence</h3>
                    <p>
                      {run.cloud
                        ? "This version is saved to PostgreSQL."
                        : "Drafts stay in this browser. Save a durable version or export your report."}
                    </p>
                    <button
                      className="text-button"
                      disabled={!!busy}
                      onClick={save}
                    >
                      {busy === "save" ? "Saving…" : "Save run"}
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}
          {runs.length > 0 && tab === "Investigation" && (
            <Investigation
              key={`${run.id}:${run.version}`}
              run={run}
              ready={checkoutReady}
              onRepair={() => setModal("repair")}
              onConnections={() => setModal("settings")}
              onCase={(c) => {
                setDetail(c);
                setModal("evidence");
              }}
            />
          )}
          {tab === "Run history" && (
            <section className="panel">
              <div className="section-bar">
                <div>
                  <h2>Version history</h2>
                  <p className="section-sub">
                    Browser drafts and immutable server versions.
                  </p>
                </div>
                <button className="secondary" disabled={!!busy} onClick={sync}>
                  <RefreshCw size={16} />
                  Load saved runs
                </button>
              </div>
              {runs.map((r, i) => (
                <button
                  className="history-row"
                  key={`${r.id}-${r.version}-${i}`}
                  onClick={() => {
                    setSelected(i);
                    setTab("Overview");
                  }}
                >
                  <History size={23} />
                  <div>
                    <strong>{r.title}</strong>
                    <small>
                      {r.source === "sample"
                        ? "Example offer"
                        : new Date(r.createdAt).toLocaleString("en-IN")}{" "}
                      · {r.cloud ? "PostgreSQL" : "Browser draft"}
                    </small>
                  </div>
                  <span className="tag neutral">v{r.version}</span>
                  <span
                    className={`tag ${r.cases.some((c) => c.difference) ? "warning" : "success"}`}
                  >
                    {r.cases.filter((c) => c.difference).length} mismatches
                  </span>
                  <ArrowUpRight size={19} />
                </button>
              ))}
            </section>
          )}
          {runs.length > 0 && tab === "Payment evidence" && (
            <>
              <div className="evidence-intro">
                <ShieldCheck size={32} />
                <div>
                  <h2>Three questions. Three separate answers.</h2>
                  <p>
                    Was a payment captured? Did its charge agree with the
                    poster? Can the result be attributed to the offer?
                  </p>
                </div>
              </div>
              <section className="panel">
                <div className="section-bar">
                  <div>
                    <h2>
                      {run.title}
                      <span className="version">v{run.version}</span>
                    </h2>
                    <p className="section-sub">
                      {verified} verified payments · {run.cases.length} planned
                      purchases
                    </p>
                  </div>
                  <button className="secondary" onClick={() => download(run)}>
                    <Download size={16} />
                    Export evidence
                  </button>
                </div>
                {run.cases.map((c) => (
                  <div className="evidence-row" key={c.id}>
                    <div>
                      <strong>
                        {money(c.amount)}{" "}
                        <span className="method-tag">
                          {c.method.toUpperCase()}
                        </span>
                      </strong>
                      <p>
                        {run.evidence[c.id]?.explanation ||
                          "No captured payment has been verified for this purchase."}
                      </p>
                    </div>
                    <button
                      className="secondary"
                      onClick={() => {
                        setDetail(c);
                        setModal("evidence");
                      }}
                    >
                      Inspect case
                    </button>
                  </div>
                ))}
              </section>
            </>
          )}
          {tab === "Quality checks" && (
            <>
              <Benchmark
                ready={status.extraction}
                onConnections={() => setModal("settings")}
              />
              <section className="panel evaluation-list">
                <h2>Understand your results</h2>
                <p>Run the reference posters against your connected model to check extracted terms, matching offers, and cases that need clarification.</p>
                <p>Results apply to these reference images only. Review each source poster before confirming an offer, and use payment evidence to verify checkout outcomes.</p>
              </section>
            </>
          )}
          <footer className="page-footer">
            <span>
              <ScanLine size={15} />
              Built to check the promise, not assume it.
            </span>
            <span>Offer Checker | Payments in Test Mode</span>
          </footer>
        </main>
      </div>
      {modal && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <section
            className={`modal ${modal === "new" ? "wide" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "new"
                ? "New offer check"
                : modal === "repair"
                  ? "Review correction"
                  : modal === "settings"
                    ? "Connections"
                    : "Payment evidence"
            }
          >
            <button
              className="close-modal"
              autoFocus
              aria-label="Close dialog"
              onClick={() => setModal(null)}
            >
              <X size={21} />
            </button>
            {modal === "new" && (
              <NewCheck
                extractionReady={status.extraction}
                onCreate={(r) => {
                  add(r);
                  setNotice(
                    "Terms confirmed. Boundary tests generated. Payment outcomes are not yet verified.",
                  );
                }}
                onCancel={() => setModal(null)}
              />
            )}
            {modal === "settings" && (
              <>
                <span className="eyebrow">SERVER CONNECTIONS</span>
                <h2>Connect the evidence.</h2>
                <p className="modal-intro">
                  Review your server connections and select the offer to use for test payments.
                </p>
                <div className="connection-list">
                  {[
                    {
                      name: "Poster extraction",
                      ok: status.extraction,
                      detail: "Reads offer terms from uploaded posters",
                    },
                    {
                      name: "Razorpay Test Mode",
                      ok: status.payments,
                      detail: "Creates test orders and verifies payment outcomes",
                    },
                    {
                      name: "PostgreSQL evidence store",
                      ok: status.database,
                      detail: "DATABASE_URL · apply db/postgres.sql",
                    },
                    {
                      name: "Signed checkout context",
                      ok: status.signing,
                      detail: "APP_SIGNING_SECRET · minimum 32 characters",
                    },
                  ].map((c) => (
                    <div key={c.name}>
                      <span className="connection-icon">
                        {c.ok ? <Check size={18} /> : <Link2 size={18} />}
                      </span>
                      <div>
                        <strong>{c.name}</strong>
                        <small>{c.detail}</small>
                      </div>
                      <span className={`tag ${c.ok ? "success" : "neutral"}`}>
                        {c.ok ? "Configured" : "Not configured"}
                      </span>
                    </div>
                  ))}
                </div>
                <label className="field">
                  Razorpay Test Mode offer ID
                  <input
                    value={offerId}
                    placeholder="offer_…"
                    onChange={(e) => setOfferId(e.target.value.trim())}
                  />
                  <small>
                    Use an active flat UPI offer in your Test Mode Dashboard.
                    This ID is not a secret.
                  </small>
                </label>
                <div className="info-box">
                  <LockKeyhole size={18} />
                  <p>
                    API secrets belong in server environment variables. These
                    badges indicate configuration, not a successful integration
                    test.
                  </p>
                </div>
                <button
                  className="primary full"
                  onClick={() => {
                    api("status")
                      .then(setStatus)
                      .catch((e) => setNotice(e.message));
                    setModal(null);
                  }}
                >
                  Save connections
                </button>
              </>
            )}
            {modal === "repair" && (
              <Repair
                run={run}
                onApply={(settings) => {
                  const purchases: Purchase[] = run.cases.map(
                    ({ id, amount, method, reason }) => ({
                      id,
                      amount,
                      method,
                      reason,
                    }),
                  );
                  const version =
                    Math.max(
                      ...runs
                        .filter((r) => r.id === run.id)
                        .map((r) => r.version),
                    ) + 1;
                  add({
                    ...inputOf(run),
                    settings,
                    version,
                    parentVersion: run.version,
                    replay: purchases,
                    cases: plan(run.poster, settings, purchases),
                    createdAt: new Date().toISOString(),
                    evidence: {},
                  });
                  setNotice(
                    "New prediction version created. Razorpay was not changed. Update the actual offer or custom cart logic, then run fresh checkout tests.",
                  );
                }}
              />
            )}
            {modal === "evidence" && detail && (
              <>
                <span className="eyebrow">PURCHASE EVIDENCE</span>
                <h2>
                  {money(detail.amount)}{" "}
                  <span className="method-tag">
                    {detail.method.toUpperCase()}
                  </span>
                </h2>
                <p className="modal-intro">
                  {detail.reason}. Poster predicts {money(detail.posterCharge)};
                  settings predict {money(detail.settingsCharge)}.
                </p>
                <div className="evidence-checks">
                  <EvidenceLine
                    title="Captured payment"
                    value={
                      run.evidence[detail.id]?.captured
                        ? "Captured"
                        : "Not verified"
                    }
                  />
                  <EvidenceLine
                    title="Observed charge"
                    value={
                      run.evidence[detail.id]?.observedCharge != null
                        ? money(run.evidence[detail.id].observedCharge!)
                        : "Unresolved"
                    }
                  />
                  <EvidenceLine
                    title="Agreement with poster"
                    value={
                      run.evidence[detail.id]?.posterAgreement == null
                        ? "Unresolved"
                        : run.evidence[detail.id].posterAgreement
                          ? "Agrees"
                          : "Disagrees"
                    }
                  />
                  <EvidenceLine
                    title="Order-level offer association"
                    value={
                      run.evidence[detail.id]?.offerAssociation
                        ? "Associated"
                        : "Unresolved"
                    }
                  />
                  <EvidenceLine
                    title="Attribution to offer"
                    value="Unresolved"
                  />
                </div>
                <div className="info-box">
                  <CircleHelp size={18} />
                  <p>
                    {detail.method === "card"
                      ? "This card control checks payment processing at the full cart amount. It does not test or verify the UPI discount. The selected UPI offer is not attached to this order."
                      : "The order starts at the original cart amount. Select the offer in Checkout if available. Only a captured payment can establish the final charge; the opening price is not proof of a discount."}
                  </p>
                </div>
                {detail.method === "upi" ? (
                  <div className="info-box">
                    <AlertTriangle size={18} />
                    <div>
                      <strong>UPI Test Mode availability</strong>
                      <p>If Razorpay offers a UPI ID field, use success@razorpay. If only a QR code appears, close Checkout; this app cannot simulate that QR payment. Do not use a real banking app. This case stays unverified.</p>
                      <button className="text-button" onClick={() => {
                        const control = run.cases.find(c => c.method === "card");
                        if (control) setDetail(control);
                      }}>Use the separate card test control</button>
                    </div>
                  </div>
                ) : (
                  <div className="info-box">
                    <CreditCard size={18} />
                    <div>
                      <strong>Razorpay test card</strong>
                      <p>Use 4100 2800 0000 1007, any three-digit CVV, and a future expiry date. Follow the mock bank screen; if an OTP is requested, use a random 4-10 digit value. Never enter a real card.</p>
                      <a href="https://razorpay.com/docs/payments/payments/test-card-details" target="_blank" rel="noreferrer">Official test card instructions</a>
                    </div>
                  </div>
                )}
                {(
                  <button
                    className="primary full"
                    disabled={!!busy}
                    onClick={() => checkout(detail)}
                  >
                    {busy === detail.id ? (
                      <LoaderCircle size={17} className="spin" />
                    ) : (
                      <CreditCard size={17} />
                    )}
                    {checkoutReady
                      ? (detail.method === "card" ? "Open card test checkout" : "Open UPI test checkout")
                      : "Configure checkout"}
                  </button>
                )}
                {run.attempts?.[detail.id] && (
                  <button
                    className="secondary full"
                    disabled={!!busy}
                    onClick={() => retry(detail)}
                  >
                    <RefreshCw size={16} />
                    Retry server verification
                  </button>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function Metric({
  label,
  value,
  text,
  icon,
  warning = false,
}: {
  label: string;
  value: string;
  text: string;
  icon: ReactNode;
  warning?: boolean;
}) {
  return (
    <section className={`metric ${warning ? "metric-warning" : ""}`}>
      <div>
        <span>{label}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
      <p>{text}</p>
    </section>
  );
}
function RuleRow({
  label,
  value,
  flag = false,
}: {
  label: string;
  value: string;
  flag?: boolean;
}) {
  return (
    <div className={`rule-row ${flag ? "flagged" : ""}`}>
      <span>{label}</span>
      <strong>
        {value}
        {flag && <AlertTriangle size={15} />}
      </strong>
    </div>
  );
}
function EvidenceLine({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}
function RuleFields({
  rule,
  onChange,
  prefix,
}: {
  rule: Rule;
  onChange: (r: Rule) => void;
  prefix: string;
}) {
  const [discount, setDiscount] = useState(String(rule.discount / 100)),
    [minimum, setMinimum] = useState(String(rule.minimum / 100)),
    [error, setError] = useState("");
  function change(key: "discount" | "minimum", value: string) {
    key === "discount" ? setDiscount(value) : setMinimum(value);
    try {
      onChange({ ...rule, [key]: paise(value) });
      setError("");
    } catch (e) {
      onChange({ ...rule, [key]: NaN });
      setError((e as Error).message);
    }
  }
  return (
    <>
      <div className="field-pair">
        <label className="field">
          {prefix} discount (₹)
          <input
            inputMode="decimal"
            value={discount}
            onChange={(e) => change("discount", e.target.value)}
          />
        </label>
        <label className="field">
          Minimum purchase (₹)
          <input
            inputMode="decimal"
            value={minimum}
            onChange={(e) => change("minimum", e.target.value)}
          />
        </label>
      </div>
      <label className="field">
        Threshold comparison
        <select
          value={rule.inclusive ? "inclusive" : "exclusive"}
          onChange={(e) =>
            onChange({ ...rule, inclusive: e.target.value === "inclusive" })
          }
        >
          <option value="inclusive">At least the minimum (≥)</option>
          <option value="exclusive">More than the minimum (&gt;)</option>
        </select>
      </label>
      {error && <p className="error-text">{error}</p>}
    </>
  );
}
function NewCheck({
  extractionReady,
  onCreate,
  onCancel,
}: {
  extractionReady: boolean;
  onCreate: (r: Run) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("New UPI offer"),
    [poster, setPoster] = useState<Rule>({ ...samplePoster }),
    [settings, setSettings] = useState<Rule>({ ...sampleSettings }),
    [sourceText, setSourceText] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [image, setImage] = useState(""),
    [fileName, setFileName] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [extraction, setExtraction] = useState<any>(null),
    [resolved, setResolved] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  function read(file?: File) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setError("Choose a PNG, JPEG or WebP image under 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImage(String(reader.result));
      setFileName(file.name);
      setExtraction(null);
      setConfirmed(false);
      setResolved("");
      setSourceText("");
      setError("");
    };
    reader.readAsDataURL(file);
  }
  async function extract() {
    setBusy(true);
    setError("");
    try {
      const data = await api("extract", { image });
      setExtraction(data);
      setSourceText(data.sourceText);
      setConfirmed(false);
      setResolved("");
      if (
        data.discount !== null &&
        data.minimum !== null &&
        data.inclusive !== null
      )
        setPoster({
          ...samplePoster,
          discount: data.discount,
          minimum: data.minimum,
          inclusive: data.inclusive,
        });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    try {
      validateRule(poster);
      validateRule(settings);
      if (!title.trim() || !sourceText.trim())
        throw new Error("Add an offer name and complete source terms.");
      if (!confirmed)
        throw new Error("Confirm the complete terms before generating tests.");
      if (extraction?.unsupportedTerms.length)
        throw new Error(
          "This offer has unsupported conditions and remains held for clarification.",
        );
      if (extraction?.needsClarification && resolved.trim().length < 10)
        throw new Error("Resolve the clarification questions first.");
      setBusy(true);
      const uploaded = image ? await api("posters", { image }) : null;
      const input: RunInput = {
        id: crypto.randomUUID(),
        title: title.trim(),
        poster,
        settings,
        sourceText,
        source: extraction ? "ai" : "manual",
        ...(uploaded ? { sourceImageKey: uploaded.key } : {}),
        ...(extraction ? { interpretation: extraction } : {}),
        ...(resolved.trim() ? { clarification: resolved.trim() } : {}),
        version: 1,
        confirmed: true,
      };
      runSchema.parse(input);
      onCreate({
        ...input,
        cases: plan(poster, settings),
        createdAt: new Date().toISOString(),
        evidence: {},
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <span className="eyebrow">NEW OFFER CHECK</span>
      <h2>Start with the promise.</h2>
      <p className="modal-intro">
        One flat instant discount. UPI. INR. Confirm the complete terms before
        testing.
      </p>
      <div className="new-grid">
        <div>
          <label className="field">
            Offer name
            <input
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => read(e.target.files?.[0])}
          />
          <button
            className="upload-zone"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              read(e.dataTransfer.files[0]);
            }}
          >
            {image ? (
              <img src={image} alt="Uploaded offer poster" />
            ) : (
              <>
                <Upload size={28} />
                <strong>Drop your offer poster here</strong>
                <span>or click to upload · PNG, JPG, WebP · 5 MB</span>
              </>
            )}
          </button>
          {fileName && <p className="field-help">{fileName}</p>}
          <button
            className="secondary full"
            disabled={!image || busy}
            onClick={extract}
          >
            {busy ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <Sparkles size={17} />
            )}
            Extract poster terms
          </button>
          {!extractionReady && (
            <p className="field-help">
              AI is not configured. You can enter the poster text and terms
              manually.
            </p>
          )}
          <label className="field">
            Complete poster text, including fine print
            <textarea
              rows={4}
              value={sourceText}
              maxLength={12000}
              placeholder="Paste the exact words from the poster…"
              onChange={(e) => {
                setSourceText(e.target.value);
                setConfirmed(false);
              }}
            />
          </label>
          {extraction && (
            <div className="extraction">
              <strong>Source evidence</strong>
              {extraction.evidence.map((e: any, i: number) => (
                <p key={i}>
                  <b>{e.field}</b> “{e.quote}”
                </p>
              ))}
              <small>
                {extraction.model} · {(extraction.latencyMs / 1000).toFixed(1)}s
              </small>
              {extraction.questions.map((q: string, i: number) => (
                <p key={i} className="error-text">
                  {q}
                </p>
              ))}
              {extraction.unsupportedTerms.length > 0 ? (
                <p className="error-text">
                  Held: {extraction.unsupportedTerms.join("; ")}
                </p>
              ) : (
                extraction.needsClarification && (
                  <label className="check-field">
                    Merchant clarification (required; at least 10 characters)
                    <textarea
                      value={resolved}
                      onChange={(e) => setResolved(e.target.value)}
                      placeholder="Record the merchant's answers and correct the terms below."
                    />
                  </label>
                )
              )}
            </div>
          )}
        </div>
        <div className="term-editor">
          <h3>Advertised terms</h3>
          <RuleFields
            key={extraction ? JSON.stringify(extraction) : "manual"}
            rule={poster}
            onChange={(r) => {
              setPoster(r);
              setConfirmed(false);
            }}
            prefix="Poster"
          />
          <h3>Merchant checkout settings</h3>
          <RuleFields
            rule={settings}
            onChange={setSettings}
            prefix="Configured"
          />
          <div className="info-box">
            <CircleHelp size={18} />
            <p>
              Percentages, cashback, dates, caps, exclusions and tax conditions
              are outside this flat-discount release.
            </p>
          </div>
          <label className="check-field">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I checked the complete poster: one flat UPI discount in INR, with no
            additional conditions.
          </label>
        </div>
      </div>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary" disabled={busy} onClick={submit}>
          <FlaskConical size={17} />
          Confirm & generate tests
        </button>
      </div>
    </>
  );
}
function Repair({ run, onApply }: { run: Run; onApply: (r: Rule) => void }) {
  const [settings, setSettings] = useState({ ...run.poster }),
    [confirmed, setConfirmed] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <span className="eyebrow">REVIEW BEFORE REPLAY</span>
      <h2>Bring the rules into agreement.</h2>
      <p className="modal-intro">
        Suggested configuration based on the confirmed poster. Review against
        your actual offer and custom cart logic.
      </p>
      <RuleFields rule={settings} onChange={setSettings} prefix="Revised" />
      <div className="info-box">
        <RefreshCw size={19} />
        <p>
          This creates a new prediction version and reuses all{" "}
          {run.cases.length} purchases. It does not modify Razorpay. Old payment
          evidence stays with the old version.
        </p>
      </div>
      <label className="check-field">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        I reviewed the proposed correction and want to compare it.
      </label>
      {error && <p className="error-text">{error}</p>}
      <button
        className="primary full"
        onClick={() => {
          try {
            validateRule(settings);
            if (!confirmed)
              throw new Error("Review and confirm the correction first.");
            onApply(settings);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <RefreshCw size={17} />
        Create version & replay
      </button>
    </>
  );
}
