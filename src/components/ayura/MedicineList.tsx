import { useEffect, useState } from "react";
import { Check, Pill, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

export type Medicine = { id: number; title: string; time: string; status: "taken" | "skipped" | "missed" | "due" | "upcoming" };

export const MEDICINE_LABEL: Record<Medicine["status"], string> = {
  taken: "taken", skipped: "skipped", missed: "missed", due: "take now", upcoming: "later",
};

export const MEDICINE_STYLE: Record<Medicine["status"], string> = {
  taken: "bg-success/15 text-success",
  skipped: "bg-warning/15 text-foreground",
  missed: "bg-destructive/15 text-destructive",
  due: "bg-primary text-primary-foreground",
  upcoming: "bg-muted text-muted-foreground",
};

/** Today's medicines with a big "I took it" button. Pass a new `reload` number to load it again. */
export function MedicineList({ reload = 0 }: { reload?: number }) {
  const { t } = useLanguage();
  const [items, setItems] = useState<Medicine[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () => apiFetch("/medicines/today").then(setItems).catch((e) => setError(e.message));
    load();
    const id = setInterval(load, 60_000); // "later" turns into "take now" by itself
    return () => clearInterval(id);
  }, [reload]);

  const send = async (path: string, options: RequestInit) => {
    try {
      setItems(await apiFetch(path, options));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Please try again.");
    }
  };
  const mark = (m: Medicine, status: "taken" | "skipped") =>
    send(`/medicines/${m.id}/mark`, { method: "POST", body: JSON.stringify({ status }) });

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
      <h2 className="flex items-center gap-2 text-2xl font-semibold"><Pill className="h-6 w-6 text-primary" /> {t("Today's medicines")}</h2>
      {error && <p className="mt-3 text-base text-destructive">{t(error)}</p>}
      {items?.length === 0 && <p className="mt-3 text-lg text-muted-foreground">{t("No medicines added yet.")}</p>}
      <ul className="mt-4 space-y-3">
        {items?.map((m) => {
          const done = m.status === "taken" || m.status === "skipped";
          return (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 p-4">
              <div>
                <div className="text-xl font-semibold">{t(m.title)}</div>
                <div className="mt-1 flex items-center gap-3 text-lg">
                  <span>{m.time}</span>
                  <span className={`rounded-full px-3 py-0.5 text-base font-medium ${MEDICINE_STYLE[m.status]}`}>{t(MEDICINE_LABEL[m.status])}</span>
                </div>
              </div>
              {done ? (
                <Button variant="outline" className="h-14 px-5 text-lg" onClick={() => send(`/medicines/${m.id}/mark`, { method: "DELETE" })}>
                  <Undo2 className="mr-2 h-5 w-5" /> {t("Undo")}
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button className="h-14 px-6 text-lg" onClick={() => mark(m, "taken")}><Check className="mr-2 h-6 w-6" /> {t("I took it")}</Button>
                  <Button variant="outline" className="h-14 px-5 text-lg" onClick={() => mark(m, "skipped")}>{t("Skip")}</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
