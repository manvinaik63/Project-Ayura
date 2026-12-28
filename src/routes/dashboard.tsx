import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { HeartPulse, Activity, CheckCircle2, Flame, Plus, Camera, Mic, Salad, Volume2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { apiFetch, getUser } from "@/lib/api";
import { speak } from "@/lib/voice";
import { useLanguage } from "@/lib/i18n";
import { isForToday } from "@/lib/reminders";
import { useListen } from "@/hooks/use-listen";
import { AppShell } from "@/components/ayura/AppShell";
import { StatCard } from "@/components/ayura/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard - AYURA" }] }),
  component: Dashboard,
});

/** The meal that comes next, as it is named in the plan. */
function nextMeal(hour = new Date().getHours()) {
  return hour < 10 ? "breakfast" : hour < 15 ? "lunch" : hour < 18 ? "evening_snack" : "dinner";
}

const RISK_TONE = { low: "success", moderate: "warning", high: "warning" } as const;

function Dashboard() {
  const { t, lang } = useLanguage();
  const [name, setName] = useState("");
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [today, setToday] = useState<any>({ tasks: [], streak: 0 });
  const [reminders, setReminders] = useState<any[]>([]);
  const [bp, setBp] = useState({ systolic_bp: "", diastolic_bp: "", heart_rate: "" });
  const [checking, setChecking] = useState(false);

  const [reading, setReading] = useState(false);
  const [bpMessage, setBpMessage] = useState("");
  const photo = useRef<HTMLInputElement>(null);

  const load = () => {
    setName(getUser()?.name ?? "");
    apiFetch("/analysis").then(setAnalyses).catch(() => { });
    apiFetch("/tasks/today").then(setToday).catch(() => { });
    apiFetch("/reminders").then(setReminders).catch(() => { });
  };
  useEffect(load, []);

  const latest = analyses[analyses.length - 1];          // GET /analysis is oldest first
  const done = today.tasks.filter((task: any) => task.done).length;
  const now = new Date().toTimeString().slice(0, 5);    // "HH:MM"
  const active = reminders.filter(isForToday).sort((a, b) => a.time_of_day.localeCompare(b.time_of_day));
  const next = active.find((r) => r.time_of_day >= now) ?? active[0];
  const withPlan = [...analyses].reverse().find((a) => a.plan);
  const meal = nextMeal();
  const advice = withPlan && [`${t(meal).replace("_", " ")}: ${t(withPlan.plan.sample_day[meal])}`, t(withPlan.plan.exercise[0] ?? withPlan.plan.summary)];
  const trend = analyses.map((a) => ({
    date: new Date(a.created_at).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "short" }),
    risk: a.method === "model" ? Math.round(a.risk_score * 100) : null,   // only the trained model gives a %
    bp: a.inputs?.systolic_bp ?? null,
  }));

  const complete = async (id: string) => {
    await apiFetch(`/tasks/${id}/complete`, { method: "POST" });
    apiFetch("/tasks/today").then(setToday);
  };

  // Fills in the machine reading, so they only have to press Check
  const fillIn = (values: Record<string, number>) => {
    if (!values.systolic_bp) {
      setBpMessage("I did not hear the numbers. Say, for example: my BP is 130 over 85.");
      return;
    }
    const text = (key: string) => (values[key] ? String(values[key]) : "");
    setBp({ systolic_bp: text("systolic_bp"), diastolic_bp: text("diastolic_bp"), heart_rate: text("heart_rate") });
    setBpMessage("If the numbers are right, press Check.");
    speak(`${text("systolic_bp")}, ${text("diastolic_bp")}. ${t("If the numbers are right, press Check.")}`);
  };
  const mic = useListen((_, values) => fillIn(values), "/voice/values");
  const readPhoto = async (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    setReading(true);
    setBpMessage("Reading the photo…");
    try { fillIn((await apiFetch("/reports/machine-photo", { method: "POST", body: form })).values); }
    catch (e) { setBpMessage(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setReading(false); }
  };

  const quickCheck = async () => {
    const clean = Object.fromEntries(Object.entries(bp).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)]));
    if (!Object.keys(clean).length) return;
    setChecking(true);
    setBpMessage("");
    try {
      const report = await apiFetch("/reports/manual", { method: "POST", body: JSON.stringify(clean) });
      const result = await apiFetch(`/analysis/report/${report.id}`, { method: "POST" });
      const problems = result.flags.filter((f: any) => f.status !== "normal");
      speak(problems.length ? `${t("Please note:")} ${problems.map((f: any) => `${t(f.label)}: ${t(f.status)}`).join(", ")}.` : t("Your readings look normal. Well done."));
      setBp({ systolic_bp: "", diastolic_bp: "", heart_rate: "" });
      load();
    } finally {
      setChecking(false);
    }
  };

  return (
    <AppShell title={name ? t("Namaste, {name}", { name }) : t("Dashboard")}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={HeartPulse} label={t("Heart risk")} value={latest ? t(latest.risk_level).toUpperCase() : t("No report yet")}
          sub={latest ? (latest.method === "model" ? t("{n}% risk score", { n: Math.round(latest.risk_score * 100) }) : t("Based on your values")) : t("Upload a report to start")}
          tone={latest ? RISK_TONE[latest.risk_level as keyof typeof RISK_TONE] : "primary"} />
        <StatCard icon={Activity} label={t("Blood pressure")}
          value={latest?.inputs?.systolic_bp ? `${latest.inputs.systolic_bp}/${latest.inputs.diastolic_bp ?? "-"}` : "-"} sub={t("mm Hg, latest")} />
        <StatCard icon={CheckCircle2} label={t("Today's tasks")} value={`${done}/${today.tasks.length}`} tone="success" />
        <StatCard icon={Flame} label={t("Streak")} value={t("{n} days", { n: today.streak })} tone="accent"
          sub={next ? t("Next reminder: {title} at {time}", { title: t(next.title), time: next.time_of_day }) : t("No reminders yet")} />
      </div>

      {advice && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-lg font-semibold"><Salad className="h-5 w-5 text-primary" /> {t("For you today")}</h3>
            <Button variant="outline" className="h-12 text-base" onClick={() => speak(advice.join(". "))}><Volume2 className="mr-2 h-5 w-5" /> {t("Read aloud")}</Button>
          </div>
          {advice.map((line: string) => <p key={line} className="mt-3 text-lg first-letter:uppercase">{line}</p>)}
          <Link to="/reports" search={{ analysis: withPlan.id } as any} className="mt-3 inline-block text-base font-medium text-primary underline">{t("See my full plan")}</Link>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="text-lg font-semibold">{t("Heart risk and BP over time")}</h3>
          {trend.length < 2 ? (
            <p className="mt-4 text-muted-foreground">{t("Analyse two or more reports to see your trend.")}</p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" /><YAxis />
                  <Tooltip />
                  <Line dataKey="risk" name={t("Risk %")} stroke="var(--primary)" strokeWidth={3} connectNulls />
                  <Line dataKey="bp" name={t("Upper BP")} stroke="#ef4444" strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="text-lg font-semibold">{t("Today's tasks")}</h3>
          <ul className="mt-4 space-y-3">
            {today.tasks.map((task: any) => (
              <li key={task.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 p-4">
                <span className={`text-base ${task.done ? "text-muted-foreground line-through" : ""}`}>{t(task.title)}</span>
                {task.done ? <CheckCircle2 className="h-6 w-6 text-success" /> :
                  <Button size="lg" onClick={() => complete(task.id)}>{t("Done")}</Button>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card">
        <h3 className="text-lg font-semibold">{t("Quick BP check")}</h3>
        <p className="text-sm text-muted-foreground">{t("Say today's machine reading, take a photo of the machine, or type it. For a full report, open:")} <Link to="/reports" className="underline">{t("Medical Reports")}</Link></p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button disabled={reading || mic.state === "working"} onClick={mic.press} className={`h-12 px-5 text-base ${mic.state === "listening" ? "animate-pulse bg-red-600 text-white hover:bg-red-700" : ""}`}>
            <Mic className="mr-2 h-5 w-5" /> {t({ idle: "Say it", listening: "Listening. Press when done", working: "One moment…" }[mic.state])}
          </Button>
          <input ref={photo} hidden type="file" accept="image/png,image/jpeg" onChange={(e) => { readPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <Button disabled={reading || mic.state !== "idle"} variant="outline" onClick={() => photo.current?.click()} className="h-12 px-5 text-base"><Camera className="mr-2 h-5 w-5" /> {t("Photo of the machine")}</Button>
        </div>
        {(mic.error || bpMessage) && <p role="status" className="mt-3 text-base">{t(mic.error || bpMessage)}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <Input type="number" placeholder={t("Upper (e.g. 130)")} value={bp.systolic_bp} onChange={(e) => setBp({ ...bp, systolic_bp: e.target.value })} className="h-12 text-base" />
          <Input type="number" placeholder={t("Lower (e.g. 85)")} value={bp.diastolic_bp} onChange={(e) => setBp({ ...bp, diastolic_bp: e.target.value })} className="h-12 text-base" />
          <Input type="number" placeholder={t("Pulse (e.g. 72)")} value={bp.heart_rate} onChange={(e) => setBp({ ...bp, heart_rate: e.target.value })} className="h-12 text-base" />
          <Button onClick={quickCheck} disabled={checking} className="h-12 text-base"><Plus className="mr-2 h-5 w-5" />{t(checking ? "Checking..." : "Check")}</Button>
        </div>
      </div>
    </AppShell>
  );
}