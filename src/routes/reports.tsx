import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/ayura/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Upload, FileText, Sparkles, Mic, Volume2, AlertTriangle, Bell } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { whenText } from "@/lib/reminders";
import { speak, startRecording, transcribe } from "@/lib/voice";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Medical Reports — AYURA" }] }),
  component: Reports,
});

// [backend field, label, unit] for every number the user can check or type
const FIELDS = [
  ["total_cholesterol", "Total cholesterol", "mg/dL"],
  ["ldl", "LDL cholesterol", "mg/dL"],
  ["hdl", "HDL cholesterol", "mg/dL"],
  ["triglycerides", "Triglycerides", "mg/dL"],
  ["systolic_bp", "Blood pressure, upper", "mm Hg"],
  ["diastolic_bp", "Blood pressure, lower", "mm Hg"],
  ["heart_rate", "Resting heart rate", "bpm"],
  ["fasting_glucose", "Fasting blood sugar", "mg/dL"],
  ["hba1c", "HbA1c", "%"],
  ["max_hr", "Highest heart rate in treadmill test", "bpm"],
  ["oldpeak", "ST depression in treadmill test", "mm"],
] as const;

const CHOICES = [
  ["chest_pain_type", "Kind of chest pain (from the doctor)", [["ASY", "No chest pain"], ["TA", "Typical angina"], ["ATA", "Atypical angina"], ["NAP", "Pain not from the heart"]]],
  ["st_slope", "ST slope in treadmill test", [["Up", "Up"], ["Flat", "Flat"], ["Down", "Down"]]],
  ["resting_ecg", "Resting ECG", [["Normal", "Normal"], ["ST", "ST-T changes"], ["LVH", "Thickened heart wall (LVH)"]]],
] as const;

const STATUS_STYLE: Record<string, string> = {
  normal: "bg-success/15 text-success",
  borderline: "bg-warning/15 text-warning",
  high: "bg-destructive/15 text-destructive",
  critical: "bg-destructive text-destructive-foreground",
};
const RISK_STYLE: Record<string, string> = { low: STATUS_STYLE.normal, moderate: STATUS_STYLE.borderline, high: STATUS_STYLE.high };

type Values = Record<string, number | boolean | string>;

function Reports() {
  const { t, lang } = useLanguage();
  const fileInput = useRef<HTMLInputElement>(null);
  const stopRecording = useRef<null | (() => Promise<Blob>)>(null);
  const top = useRef<HTMLDivElement>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [analyses, setAnalyses] = useState<any[]>([]);              // oldest first
  const [reportId, setReportId] = useState<number | null>(null);   // null = typed or spoken values
  const [values, setValues] = useState<Values | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);

  const loadReports = () => {
    apiFetch("/reports").then(setReports).catch(() => { });
    apiFetch("/analysis").then(setAnalyses).catch(() => { });
  };
  useEffect(() => {
    loadReports();
    const wanted = new URLSearchParams(window.location.search).get("analysis");   // from the dashboard
    if (wanted) apiFetch(`/analysis/${wanted}`).then(show).catch(() => { });
  }, []);

  const resultOf = (id: number) => analyses.filter((a) => a.report_id === id).pop();

  /** Shows a saved result with the plan it gave. */
  function show(saved: any) {
    setReportId(saved.report_id);
    setValues(saved.inputs);
    setAnalysis(saved);
    setError("");
  }

  function openReport(report: any) {
    const saved = resultOf(report.id);
    if (saved) show(saved);
    else {                                           // never analysed, so check the values first
      setReportId(report.id);
      setValues(report.values);
      setAnalysis(null);
    }
    top.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function run(message: string, task: () => Promise<void>) {
    setBusy(message);
    setError("");
    try { await task(); }
    catch (e) { setError(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setBusy(""); }
  }

  const upload = (file?: File) => file && run("Reading your report…", async () => {
    const form = new FormData();
    form.append("file", file);                       // the backend expects the field name "file"
    const report = await apiFetch("/reports/upload", { method: "POST", body: form });
    setReportId(report.id);
    setValues(report.values);
    setAnalysis(null);
    loadReports();
    // Everything was read clearly, so there is nothing for them to fill in
    if (Object.keys(report.values).length && !report.needs_review.length) await analyse(report.id, report.values);
  });

  function typeValues() {
    setReportId(null);
    setValues({});
    setAnalysis(null);
  }

  async function toggleVoice() {
    if (!recording) {
      try { stopRecording.current = await startRecording(); setRecording(true); }
      catch { setError("Please allow the microphone."); }
      return;
    }
    setRecording(false);
    const audio = await stopRecording.current!();
    run("Listening…", async () => {
      const result = await transcribe(audio, "/voice/values");
      if (!values) setReportId(null);
      setValues((v) => ({ ...(v ?? {}), ...result.values }));
      setAnalysis(null);
    });
  }

  async function analyse(id: number | null, checked: Values) {
    setBusy("Checking your values…");
    const clean = Object.fromEntries(Object.entries(checked).filter(([, v]) => v !== "" && v !== null));
    const report = id
      ? await apiFetch(`/reports/${id}/values`, { method: "PUT", body: JSON.stringify(clean) })
      : await apiFetch("/reports/manual", { method: "POST", body: JSON.stringify(clean) });
    const result = await apiFetch(`/analysis/report/${report.id}`, { method: "POST" });
    setReportId(report.id);
    setAnalysis(result);
    if (result.urgent) speak(t("Some results need a doctor today. Press SOS or call 112."));
    await makePlan(result.id);
  }

  async function makePlan(id: number) {
    setBusy("Preparing your diet and lifestyle plan. This can take up to a minute…");
    const withPlan = await apiFetch(`/analysis/${id}/plan`, { method: "POST" });
    setAnalysis(withPlan);
    loadReports();
    speak(t(withPlan.plan.speak_text));
  }

  const setField = (key: string, value: number | boolean | string) => setValues((v) => ({ ...(v ?? {}), [key]: value }));

  return (
    <AppShell title={t("Medical Reports")}>
      <div className="grid gap-6 lg:grid-cols-3">
        <div ref={top} className="scroll-mt-20 space-y-6 lg:col-span-2">
          {/* Step 1: get values */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}
            className="rounded-3xl border-2 border-dashed border-border bg-card p-10 text-center"
          >
            <input ref={fileInput} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => upload(e.target.files?.[0])} />
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary"><Upload className="h-8 w-8" /></div>
            <h3 className="mt-4 text-2xl font-semibold">{t("Add a heart report")}</h3>
            <p className="mt-2 text-muted-foreground">{t("Choose a PDF or a clear photo, and AYURA does the rest. You can also type your values or say them.")}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button disabled={!!busy} onClick={() => fileInput.current?.click()} className="h-12 bg-gradient-primary px-6 text-base shadow-soft">{t("Choose file")}</Button>
              <Button disabled={!!busy} variant="outline" onClick={typeValues} className="h-12 text-base">{t("Type values")}</Button>
              <Button disabled={!!busy && !recording} variant="outline" onClick={toggleVoice} className="h-12 text-base">
                <Mic className={`mr-2 h-5 w-5 ${recording ? "animate-pulse text-red-500" : ""}`} />
                {t(recording ? "Stop and use" : "Speak values")}
              </Button>
            </div>
            {busy && <p className="mt-4 text-sm text-muted-foreground">{t(busy)}</p>}
            {error && <p className="mt-4 text-sm text-destructive">{t(error)}</p>}
          </div>

          {/* Step 2: check values */}
          {values && !analysis && (
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <h3 className="text-lg font-semibold">{t("Please check these values")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("Correct anything that looks wrong and leave unknown ones empty. The trained heart model needs the chest pain and treadmill answers. Without them, the risk level comes from your other values.")}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {FIELDS.map(([key, label, unit]) => (
                  <label key={key} className="text-sm font-medium">
                    {t(label)} ({unit})
                    <Input type="number" step="any" className="mt-1 h-12 text-base"
                      value={(values[key] as number | string) ?? ""}
                      onChange={(e) => setField(key, e.target.value === "" ? "" : Number(e.target.value))} />
                  </label>
                ))}
                <label className="text-sm font-medium">
                  {t("Chest pain when walking or climbing stairs?")}
                  <select className="mt-1 h-12 w-full rounded-md border border-input bg-background px-3 text-base"
                    value={values.exercise_angina === undefined ? "" : String(values.exercise_angina)}
                    onChange={(e) => setField("exercise_angina", e.target.value === "" ? "" : e.target.value === "true")}>
                    <option value="">{t("Not sure")}</option><option value="false">{t("No")}</option><option value="true">{t("Yes")}</option>
                  </select>
                </label>
                {CHOICES.map(([key, label, options]) => (
                  <label key={key} className="text-sm font-medium">
                    {t(label)}
                    <select className="mt-1 h-12 w-full rounded-md border border-input bg-background px-3 text-base"
                      value={(values[key] as string) ?? ""} onChange={(e) => setField(key, e.target.value)}>
                      <option value="">{t("Not sure")}</option>
                      {options.map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <Button disabled={!!busy} onClick={() => run("Checking your values…", () => analyse(reportId, values))} className="mt-6 h-12 w-full bg-gradient-primary text-base">{t("Analyse my report")}</Button>
            </div>
          )}

          {/* Steps 3 and 4: results and plan */}
          {analysis && <Results analysis={analysis} busy={busy} onPlan={() => run("Preparing your plan…", () => makePlan(analysis.id))} />}

          {analysis && (
            <div className="flex flex-wrap gap-3">
              <a href={`/assistant?analysis=${analysis.id}`} className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-primary px-6 text-base font-semibold text-primary-foreground shadow-soft">
                {t("Ask AYURA about this report")}
              </a>
              <Button disabled={!!busy} variant="outline" onClick={() => setAnalysis(null)} className="h-12 px-6 text-base">{t("A number is wrong")}</Button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="text-lg font-semibold">{t("Your reports")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("Press a report to see its results and suggestions again.")}</p>
          <ul className="mt-4 space-y-1">
            {reports.length === 0
              ? <li className="py-4 text-sm text-muted-foreground">{t("No reports yet.")}</li>
              : reports.map((r) => {
                const saved = resultOf(r.id);
                return (
                <li key={r.id}>
                  <button disabled={!!busy} onClick={() => openReport(r)} aria-current={r.id === reportId} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${r.id === reportId ? "bg-primary/10" : "hover:bg-muted"}`}>
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-muted"><FileText className="h-5 w-5 text-primary" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{t(r.filename)}</div>
                    <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString(`${lang}-IN`)}</div>
                  </div>
                  {saved
                    ? <span className={`rounded-full px-3 py-1 text-xs font-semibold ${RISK_STYLE[saved.risk_level]}`}>{t(saved.risk_level)}</span>
                    : <span className="text-xs text-muted-foreground">{t("not checked")}</span>}
                  </button>
                </li>
                );
              })}
          </ul>
        </div>
      </div>
    </AppShell>
  );
}

function Results({ analysis, busy, onPlan }: { analysis: any; busy: string; onPlan: () => void }) {
  const { t, lang } = useLanguage();
  const plan = analysis.plan;
  return (
    <div className="space-y-6">
      {analysis.urgent && (
        <div className="flex items-center gap-3 rounded-2xl bg-destructive p-5 text-destructive-foreground">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <span className="text-lg font-semibold">{t("Some results need a doctor today. Press SOS or call 112.")}</span>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{t("Your results")}</h3>
          <span className={`rounded-full px-4 py-1 text-sm font-semibold ${RISK_STYLE[analysis.risk_level]}`}>
            {t("Heart risk")}: {t(analysis.risk_level)}{analysis.method === "model" ? ` (${Math.round(analysis.risk_score * 100)}%)` : ""}
          </span>
        </div>
        <ul className="mt-4 divide-y divide-border">
          {analysis.flags.map((f: any) => (
            <li key={f.field} className="flex items-center justify-between gap-3 py-3">
              <div>
                <div className="font-medium">{t(f.label)}: {t(String(f.value))} {f.unit}</div>
                <div className="text-sm text-muted-foreground">{t(f.note)}</div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[f.status]}`}>{t(f.status)}</span>
            </li>
          ))}
        </ul>
        {analysis.reasons.length > 0 && (
          <p className="mt-4 text-sm">{t("Main reasons:")} {analysis.reasons.map((r: any) => t(r.factor)).join(", ")}</p>
        )}
        <p className="mt-4 text-xs text-muted-foreground">{t(analysis.disclaimer)}</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-primary" /> {t("Your diet and lifestyle plan")}</h3>
          {plan && <Button variant="outline" onClick={() => speak(t(plan.speak_text))}><Volume2 className="mr-2 h-4 w-4" /> {t("Read aloud")}</Button>}
        </div>
        {!plan && !busy ? (
          <Button onClick={onPlan} className="mt-4 h-12 px-6 text-base">{t("Make my plan")}</Button>
        ) : !plan ? (
          <p className="mt-4 animate-pulse text-sm text-muted-foreground">{t(busy || "Preparing your plan…")}</p>
        ) : (
          <div className="mt-4 space-y-4 text-base">
            <p>{t(plan.summary)}</p>
            <PlanList title="Eat more" items={plan.eat_more} />
            <PlanList title="Eat less" items={plan.limit} />
            <div>
              <div className="font-semibold">{t("A sample day")}</div>
              <ul className="mt-1 list-disc pl-5">
                {Object.entries(plan.sample_day).map(([meal, food]) => (
                  <li key={meal}><span className="capitalize">{t(meal).replace("_", " ")}</span>: {t(String(food))}</li>
                ))}
              </ul>
            </div>
            <PlanList title="Exercise" items={plan.exercise} />
            <PlanList title="Daily habits" items={plan.lifestyle} />
            <p className="font-medium">{t(plan.see_doctor)}</p>
            {plan.reminders?.length > 0 && (
              <div className="rounded-xl bg-primary/10 p-4">
                <div className="flex items-center gap-2 font-semibold"><Bell className="h-5 w-5 text-primary" /> {t("AYURA set these reminders for you")}</div>
                <ul className="mt-1 list-disc pl-5">
                  {plan.reminders.map((r: any) => <li key={r.title}>{t(r.title)}: {whenText({ time_of_day: r.time, first_day: r.day, last_day: r.day }, lang)}</li>)}
                </ul>
                <Link to="/notifications" className="mt-2 inline-block font-medium text-primary underline">{t("See or change my reminders")}</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PlanList({ title, items }: { title: string; items: string[] }) {
  const { t } = useLanguage();
  return (
    <div>
      <div className="font-semibold">{t(title)}</div>
      <ul className="mt-1 list-disc pl-5">{items.map((item) => <li key={item}>{t(item)}</li>)}</ul>
    </div>
  );
}