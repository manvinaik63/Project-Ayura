import { Loader2, Mic, Square } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export function MicButton({ state, onPress }: { state: "idle" | "listening" | "working"; onPress: () => void }) {
  const { t } = useLanguage();
  const label = { idle: t("Press and speak"), listening: t("Listening. Press when done"), working: t("One moment…") }[state];
  const Icon = { idle: Mic, listening: Square, working: Loader2 }[state];
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={state === "working"}
      className="mx-auto flex flex-col items-center gap-4 rounded-3xl p-2 focus-visible:outline-4 focus-visible:outline-primary"
    >
      <span className={`grid h-36 w-36 place-items-center rounded-full shadow-soft ${state === "listening" ? "animate-pulse bg-red-600 text-white" : "bg-gradient-primary text-primary-foreground"}`}>
        <Icon className={`h-16 w-16 ${state === "working" ? "animate-spin" : ""}`} />
      </span>
      <span className="text-2xl font-semibold" aria-live="polite">{label}</span>
    </button>
  );
}
