import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, HeartHandshake, HeartPulse, Pill, Smile, UserPlus } from "lucide-react";
import { AppShell } from "@/components/ayura/AppShell";
import { MEDICINE_LABEL, MEDICINE_STYLE, type Medicine } from "@/components/ayura/MedicineList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { translate, currentLang, useLanguage } from "@/lib/i18n";
import { AddReminders } from "@/components/ayura/AddReminders";

export const Route = createFileRoute("/family")({
  head: () => ({ meta: [{ title: "My family - AYURA" }] }),
  component: Family,
});

const CARD = "rounded-2xl border border-border bg-card p-6 shadow-card";
const MOOD: Record<string, string> = { good: "Good", okay: "Okay", bad: "Not well" };

/** Alerts come from the backend as a sentence with values, for example "{title} was missed today." */
function alertText(a: any, lang = currentLang()) {
  const values = Object.fromEntries(Object.entries(a.values).map(([key, value]) => [key, translate(String(value), lang)]));
  return translate(a.text, lang, values);
}

function Family() {
  const { t, lang } = useLanguage();
  const [people, setPeople] = useState<any[] | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const told = useRef<Set<string> | null>(null); // alerts already shown as a notification

  const load = async () => {
    try {
      const list = await apiFetch("/family/people");
      setPeople(list);
      setError("");
      const alerts = list.flatMap((p: any) => p.alerts.map((a: any) => ({ ...a, name: p.name })));
      if (told.current && "Notification" in window && Notification.permission === "granted") {
        for (const a of alerts) if (!told.current.has(a.key)) new Notification(`AYURA: ${a.name}`, { body: alertText(a) });
      }
      told.current = new Set(alerts.map((a: any) => a.key));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  };
  useEffect(() => {
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, [lang]); // check-in summaries come in the chosen language

  const link = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/family/link", { method: "POST", body: JSON.stringify({ code }) });
      setCode("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  return (
    <AppShell title={t("My family")}>
      <div className="space-y-8">
        {error && <p className="rounded-lg bg-destructive/10 p-3 text-destructive">{t(error)}</p>}
        {people?.map((p) => <Person key={p.id} person={p} reload={load} />)}

        <form onSubmit={link} className={CARD}>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><UserPlus className="h-5 w-5 text-primary" /> {t("Add a family member")}</h2>
          <p className="mt-1 text-muted-foreground">{t("Ask them to open Settings in their AYURA account and read you the family code.")}</p>
          <div className="mt-4 flex max-w-md gap-3">
            <Input value={code} onChange={(e) => setCode(e.target.value)} required aria-label={t("Family code")} placeholder={t("8-letter code")} className="h-12 text-base uppercase" />
            <Button type="submit" className="h-12 text-base">{t("Link")}</Button>
          </div>
        </form>
        <p className="text-sm text-muted-foreground">{t("Alerts show here and as browser notifications while this page is open. AYURA does not send SMS or email.")}</p>
      </div>
    </AppShell>
  );
}

function Person({ person: p, reload }: { person: any; reload: () => void }) {
  const { t, lang } = useLanguage();
  return (
    <section aria-label={p.name}>
      <h2 className="text-2xl font-bold">{p.name}{p.age ? <span className="text-lg font-normal text-muted-foreground">, {t("{n} years", { n: p.age })}</span> : null}</h2>

      <div className="mt-4 space-y-2">
        {p.alerts.length === 0 && (
          <p className="flex items-center gap-2 rounded-xl bg-success/15 p-4 font-medium"><CheckCircle2 className="h-5 w-5 text-success" /> {t("No alerts right now.")}</p>
        )}
        {p.alerts.map((a: any) => (
          <p key={a.key} className={`flex items-center gap-3 rounded-xl p-4 font-medium ${a.level === "urgent" ? "bg-destructive text-destructive-foreground" : "bg-warning/20"}`}>
            <AlertTriangle className="h-5 w-5 shrink-0" /> {alertText(a, lang)}
          </p>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className={CARD}>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Smile className="h-5 w-5 text-primary" /> {t("Today's check-in")}</h3>
          {p.checkin ? (
            <>
              <p className="mt-3 text-xl font-semibold">{t(MOOD[p.checkin.mood])}</p>
              <p className="mt-1">{p.checkin.summary}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.checkin.created_at.slice(11, 16)}</p>
            </>
          ) : <p className="mt-3 text-muted-foreground">{t("Not done yet.")}</p>}
        </div>

        <div className={CARD}>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Pill className="h-5 w-5 text-primary" /> {t("Today's medicines")}</h3>
          {p.medicines.length === 0 && <p className="mt-3 text-muted-foreground">{t("None added.")}</p>}
          <ul className="mt-3 space-y-2">
            {p.medicines.map((m: Medicine) => (
              <li key={m.id} className="flex items-center justify-between gap-2">
                <span>{m.time} {t(m.title)}</span>
                <span className={`rounded-full px-3 py-0.5 text-sm font-medium ${MEDICINE_STYLE[m.status]}`}>{t(MEDICINE_LABEL[m.status])}</span>
              </li>
            ))}
          </ul>
          <h4 className="mt-5 text-sm font-semibold">{t("Last 7 days (taken of total)")}</h4>
          <ul className="mt-2 grid grid-cols-7 gap-1 text-center text-sm">
            {p.week.map((d: any) => (
              <li key={d.day} className={`rounded-lg py-2 ${d.missed ? "bg-destructive/15" : d.taken ? "bg-success/15" : "bg-muted"}`}>
                <div className="text-xs">{new Date(d.day).toLocaleDateString(`${lang}-IN`, { weekday: "short" })}</div>
                <div className="font-semibold">{d.taken + d.missed ? `${d.taken}/${d.taken + d.missed}` : "-"}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className={CARD}>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><HeartPulse className="h-5 w-5 text-primary" /> {t("Latest heart check")}</h3>
          {p.heart ? (
            <>
              <p className="mt-3 text-xl font-semibold">{t("Heart risk")}: {t(p.heart.risk_level)}</p>
              <p className="text-sm text-muted-foreground">{new Date(p.heart.created_at).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "short", year: "numeric" })}</p>
              <ul className="mt-2 space-y-1">
                {p.heart.problems.map((f: any) => <li key={f.label}>{t(f.label)}: <b>{t(String(f.value))}</b> ({t(f.note)})</li>)}
              </ul>
            </>
          ) : <p className="mt-3 text-muted-foreground">{t("No report yet.")}</p>}
        </div>
      </div>

      <div className={`mt-4 ${CARD}`}>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><HeartHandshake className="h-5 w-5 text-primary" /> {t("Do it for {name}", { name: p.name })}</h3>
        <p className="mb-4 mt-1 text-muted-foreground">{t("Add their medicines or a heart report here, so they don't have to.")}</p>
        <AddReminders savePath={`/family/people/${p.id}/reminders`} onSaved={reload} />
        <SendReport id={p.id} onDone={reload} />
      </div>
    </section>
  );
}

/** Uploads a report for the elder. The backend also makes the plan and the reminders. */
function SendReport({ id, onDone }: { id: number; onDone: () => void }) {
  const { t } = useLanguage();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (report?: File) => {
    if (!report) return;
    const form = new FormData();
    form.append("file", report);
    setBusy(true);
    setMessage("Reading the report and making the plan. This can take up to a minute…");
    try {
      await apiFetch(`/family/people/${id}/report`, { method: "POST", body: form });
      setMessage("Done. They can see the results, the plan and the new reminders in their account.");
      onDone();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3">
      <input ref={file} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { send(e.target.files?.[0]); e.target.value = ""; }} />
      <Button disabled={busy} variant="outline" onClick={() => file.current?.click()} className="h-14 px-6 text-lg"><FileText className="mr-2 h-6 w-6" /> {t("Add a heart report")}</Button>
      {message && <p role="status" className="mt-3 text-base">{t(message)}</p>}
    </div>
  );
}
