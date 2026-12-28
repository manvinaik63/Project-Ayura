import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/ayura/AppShell";
import { Button } from "@/components/ui/button";
import { HeartPulse, Phone, CheckCircle2, Circle, Bell, AlertTriangle, Printer } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { isForToday } from "@/lib/reminders";

export const Route = createFileRoute("/caretaker")({
  head: () => ({ meta: [{ title: "For my caregiver - AYURA" }] }),
  component: Caretaker,
});

const STATUS_STYLE: Record<string, string> = {
  normal: "bg-success/15 text-success",
  borderline: "bg-warning/15 text-warning",
  high: "bg-destructive/15 text-destructive",
  critical: "bg-destructive text-destructive-foreground",
};
const RISK_STYLE: Record<string, string> = {
  low: STATUS_STYLE.normal,
  moderate: STATUS_STYLE.borderline,
  high: STATUS_STYLE.high,
};

function Caretaker() {
  const { t, lang } = useLanguage();
  const [user, setUser] = useState<any>(null);
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [today, setToday] = useState<any>({ tasks: [], streak: 0 });
  const [reminders, setReminders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch("/auth/me").then(setUser),
      apiFetch("/analysis").then(setAnalyses),
      apiFetch("/tasks/today").then(setToday),
      apiFetch("/reminders").then(setReminders),
    ])
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  const latest = analyses[analyses.length - 1]; // GET /analysis is oldest first
  const problems = latest ? latest.flags.filter((f: any) => f.status !== "normal") : [];
  const done = today.tasks.filter((task: any) => task.done).length;
  const active = reminders
    .filter(isForToday)
    .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day));

  if (loading) {
    return <AppShell title={t("For my caregiver")}><p className="text-muted-foreground">{t("Loading…")}</p></AppShell>;
  }

  return (
    <AppShell title={t("For my caregiver")}>
      <p className="mb-6 max-w-2xl text-base text-muted-foreground">
        {t("A one-page summary to show or print for your family member or doctor.")}
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Caregiver contact */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Phone className="h-5 w-5 text-primary" /> {t("Caregiver")}</h3>
          {user?.caregiver_phone ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xl font-semibold">{user.caregiver_name || t("Caregiver")}</div>
                <div className="text-base text-muted-foreground">{user.caregiver_phone}</div>
              </div>
              <Button asChild className="h-12 bg-gradient-primary px-6 text-base shadow-soft">
                <a href={`tel:${user.caregiver_phone}`}><Phone className="mr-2 h-5 w-5" /> {t("Call now")}</a>
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-muted-foreground">
              {t("No caregiver added yet.")} <Link to="/settings" className="font-medium text-primary underline">{t("Add one in Settings")}</Link>
            </p>
          )}
          {user && (
            <p className="mt-4 text-sm text-muted-foreground">
              {t("Patient: {name}", { name: user.name })}, {t("{n} years", { n: user.age })}, {t(user.sex === "F" ? "Female" : "Male")}
            </p>
          )}
        </div>

        {/* Latest heart check */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><HeartPulse className="h-5 w-5 text-primary" /> {t("Latest heart check")}</h3>
          {!latest ? (
            <p className="mt-4 text-muted-foreground">
              {t("No report analysed yet.")} <Link to="/reports" className="font-medium text-primary underline">{t("Upload one")}</Link>
            </p>
          ) : (
            <>
              <div className="mt-4 flex items-center gap-3">
                <span className={`rounded-full px-4 py-1 text-base font-semibold ${RISK_STYLE[latest.risk_level] ?? ""}`}>
                  {t("Heart risk")}: {t(latest.risk_level).toUpperCase()}
                </span>
                <span className="text-sm text-muted-foreground">
                  {latest.method === "model" ? `${Math.round(latest.risk_score * 100)}% · ` : ""}{new Date(latest.created_at).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </div>
              {problems.length === 0 ? (
                <p className="mt-4 flex items-center gap-2 text-base"><CheckCircle2 className="h-5 w-5 text-success" /> {t("All values in the normal range.")}</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {problems.map((f: any) => (
                    <li key={f.label} className="flex items-center justify-between rounded-xl bg-muted/50 p-3">
                      <span className="text-base">{t(f.label)}: <b>{t(String(f.value))}</b></span>
                      <span className={`rounded-full px-3 py-0.5 text-sm font-medium ${STATUS_STYLE[f.status] ?? ""}`}>{t(f.status)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {problems.some((f: any) => f.status === "critical") && (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-destructive p-3 text-base font-semibold text-destructive-foreground">
                  <AlertTriangle className="h-5 w-5" /> {t("A critical value was found. Please see a doctor soon.")}
                </p>
              )}
            </>
          )}
        </div>

        {/* Today's tasks */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><CheckCircle2 className="h-5 w-5 text-primary" /> {t("Today's tasks")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("{done} of {total} done", { done, total: today.tasks.length })} · {t("Streak")}: {t("{n} days", { n: today.streak })}</p>
          <ul className="mt-4 space-y-2">
            {today.tasks.map((task: any) => (
              <li key={task.id} className="flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-base">
                {task.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />}
                <span className={task.done ? "text-muted-foreground line-through" : ""}>{t(task.title)}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Reminders */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Bell className="h-5 w-5 text-primary" /> {t("Daily reminders")}</h3>
          {active.length === 0 ? (
            <p className="mt-4 text-muted-foreground">
              {t("No reminders yet.")} <Link to="/notifications" className="font-medium text-primary underline">{t("Add one")}</Link>
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {active.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-xl bg-muted/50 p-3 text-base">
                  <span>{t(r.title)}</span>
                  <span className="font-medium">{r.time_of_day}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Button variant="outline" onClick={() => window.print()} className="mt-6 h-12 text-base">
        <Printer className="mr-2 h-5 w-5" /> {t("Print this summary")}
      </Button>
    </AppShell>
  );
}
