import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Frown, Meh, Smile, Volume2 } from "lucide-react";
import { AppShell } from "@/components/ayura/AppShell";
import { MicButton } from "@/components/ayura/MicButton";
import { Button } from "@/components/ui/button";
import { useListen } from "@/hooks/use-listen";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { speak } from "@/lib/voice";

export const Route = createFileRoute("/checkin")({
  head: () => ({ meta: [{ title: "Daily check-in - AYURA" }] }),
  component: CheckIn,
});

type Mood = "good" | "okay" | "bad";
const MOODS = [
  { mood: "good", label: "Good", icon: Smile, color: "text-success" },
  { mood: "okay", label: "Okay", icon: Meh, color: "text-warning" },
  { mood: "bad", label: "Not well", icon: Frown, color: "text-destructive" },
] as const;

function CheckIn() {
  const { t } = useLanguage();
  const [mood, setMood] = useState<Mood | null>(null);
  const [result, setResult] = useState<any>(null); // today's check-in, once saved
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { apiFetch("/checkin/today").then(setResult).catch(() => { }); }, []);

  const save = async (text: string) => {
    setSaving(true);
    setError("");
    try {
      const saved = await apiFetch("/checkin", { method: "POST", body: JSON.stringify({ mood, text }) });
      setResult(saved);
      setMood(null);
      speak(saved.reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  const mic = useListen(save);

  const choose = (m: Mood) => {
    setMood(m);
    speak(t("Would you like to tell me more? How did you sleep? Any pain?"));
  };

  return (
    <AppShell title={t("Daily check-in")}>
      <div className="mx-auto max-w-3xl space-y-8 text-center">
        {result && !mood ? (
          <div className="rounded-2xl border border-border bg-card p-8 shadow-card">
            <p className="text-xl font-semibold text-success">✓ {t("You have checked in today")}</p>
            <p className="mt-4 text-2xl leading-relaxed">{result.reply}</p>
            {result.level === "urgent" && (
              <a href="tel:112" className="mt-6 block rounded-xl bg-red-600 p-4 text-xl font-bold text-white">{t("This may be an emergency. Tap to call 112")}</a>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="outline" className="h-14 px-5 text-lg" onClick={() => speak(result.reply)}>
                <Volume2 className="mr-2 h-6 w-6" /> {t("Hear again")}
              </Button>
              <Button variant="outline" className="h-14 px-5 text-lg" onClick={() => setResult(null)}>{t("Check in again")}</Button>
            </div>
          </div>
        ) : !mood ? (
          <>
            <h2 className="text-3xl font-bold">{t("How are you feeling today?")}</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {MOODS.map(({ mood: m, label, icon: Icon, color }) => (
                <button key={m} onClick={() => choose(m)} className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-5 text-2xl font-semibold shadow-card hover:bg-muted">
                  <Icon className={`h-16 w-16 ${color}`} /> {t(label)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold">{t("Would you like to tell me more? How did you sleep? Any pain?")}</h2>
            <MicButton state={saving ? "working" : mic.state} onPress={mic.press} />
            {(mic.error || error) && <p className="text-lg text-destructive">{t(mic.error || error)}</p>}
            {mic.state === "idle" && !saving && (
              <Button variant="outline" className="h-14 px-8 text-xl" onClick={() => save("")}>{t("Nothing more")}</Button>
            )}
          </>
        )}
        <p className="text-base text-muted-foreground">{t("Your linked family can see your check-in.")}</p>
      </div>
    </AppShell>
  );
}
