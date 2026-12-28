import { useRef, useState } from "react";
import { Camera, Check, Loader2, Mic, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useListen } from "@/hooks/use-listen";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { shortDate, type FoundReminder } from "@/lib/reminders";
import { speak } from "@/lib/voice";

type Source = "spoken" | "photo";
const PHOTO = "Reading the photo…";

/** Fills in reminders from speech or a photo of the prescription. Family uses it with their own savePath. */
export function AddReminders({ savePath = "/reminders/several", onSaved }: { savePath?: string; onSaved: () => void }) {
  const { t } = useLanguage();
  const [found, setFound] = useState<{ items: FoundReminder[]; source: Source } | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const photo = useRef<HTMLInputElement>(null);

  const find = async (path: string, body: BodyInit, source: Source) => {
    setMessage("");
    setFound(null);
    setFound({ items: await apiFetch(path, { method: "POST", body }), source });
    speak(t("Is this right? Please check it, then press Yes, add."));
  };
  const mic = useListen((text) => find("/reminders/find", JSON.stringify({ text }), "spoken"));

  const readPhoto = async (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    setBusy(PHOTO);
    try { await find("/reminders/find-in-photo", form, "photo"); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setBusy(""); }
  };
  const micLabel = { idle: "Say it", listening: "Listening. Press when done", working: "One moment…" }[mic.state];

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!!busy || mic.state === "working"} onClick={mic.press} className={`h-14 px-6 text-lg ${mic.state === "listening" ? "animate-pulse bg-red-600 text-white hover:bg-red-700" : "bg-gradient-primary"}`}>
          <Mic className="mr-2 h-6 w-6" /> {t(micLabel)}
        </Button>
        <input ref={photo} hidden type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => { readPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        <Button disabled={!!busy || mic.state !== "idle"} variant="outline" onClick={() => photo.current?.click()} className="h-14 px-6 text-lg">
          {busy ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <Camera className="mr-2 h-6 w-6" />} {t(busy || "Photo of the prescription")}
        </Button>
      </div>
      {(message || mic.error) && <p role="status" className="mt-3 text-base">{t(message || mic.error)}</p>}
      {found && <ConfirmReminders items={found.items} source={found.source} savePath={savePath}
        onDone={(saved) => { setFound(null); if (saved) { setMessage("Added to the reminders."); onSaved(); } }} />}
    </div>
  );
}

/** Shows what AYURA understood. Nothing is saved until "Yes, add" is pressed. */
export function ConfirmReminders({ items, source, savePath = "/reminders/several", onDone }: {
  items: FoundReminder[]; source: Source; savePath?: string; onDone: (saved: boolean) => void;
}) {
  const { t, lang } = useLanguage();
  const [rows, setRows] = useState(items);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const change = (i: number, values: Partial<FoundReminder>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...values } : r)));
  const ready = rows.length > 0 && rows.every((r) => r.title.trim() && r.time_of_day);

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch(savePath, { method: "POST", body: JSON.stringify({ reminders: rows, source }) });
      onDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border-2 border-primary bg-card p-5 text-foreground">
      <h4 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-primary" /> {t("Is this right?")}</h4>
      {source === "photo" && <p className="mt-1 text-base">{t("Compare each name and time with the prescription. Medicines taken only when needed are left out.")}</p>}
      <ul className="mt-3 space-y-3">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/50 p-3">
            <Input value={r.title} aria-label={t("Name")} onChange={(e) => change(i, { title: e.target.value })} className="h-12 min-w-40 flex-1 bg-background text-lg" />
            <Input type="time" value={r.time_of_day} aria-label={t("Time")} onChange={(e) => change(i, { time_of_day: e.target.value })} className={`h-12 w-36 bg-background text-lg ${r.time_of_day ? "" : "border-2 border-destructive"}`} />
            {rows.length > 1 && <Button variant="ghost" size="icon" className="h-12 w-12" onClick={() => setRows(rows.filter((_, n) => n !== i))} aria-label={t("Delete {title}", { title: r.title })}><X className="h-6 w-6" /></Button>}
            {r.last_day && <span className="w-full text-base">{t(r.first_day ? "Only on {date}" : "Until {date}", { date: shortDate(r.last_day, lang) })}</span>}
          </li>
        ))}
      </ul>
      {!ready && <p className="mt-3 text-base text-destructive">{t("Please choose the time.")}</p>}
      {error && <p className="mt-3 text-base text-destructive">{t(error)}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button disabled={!ready || saving} onClick={save} className="h-14 px-6 text-lg"><Check className="mr-2 h-6 w-6" /> {t("Yes, add")}</Button>
        <Button disabled={saving} variant="outline" onClick={() => onDone(false)} className="h-14 px-6 text-lg">{t("No")}</Button>
      </div>
    </div>
  );
}
