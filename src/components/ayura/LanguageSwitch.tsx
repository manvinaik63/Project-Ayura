import { Languages } from "lucide-react";
import { changeLanguage, LANGUAGES, useLanguage, type Lang } from "@/lib/i18n";

/** Three buttons on a computer, a dropdown on a phone. */
export function LanguageSwitch() {
  const { t, lang } = useLanguage();
  const options = Object.entries(LANGUAGES) as [Lang, string][];
  return (
    <>
      <div role="group" aria-label={t("Language")} className="hidden items-center rounded-xl border border-border bg-card p-1 xl:flex">
        <Languages className="mx-2 h-5 w-5 text-primary" />
        {options.map(([value, label]) => (
          <button key={value} type="button" lang={value} aria-pressed={lang === value} onClick={() => changeLanguage(value)}
            className={`h-9 rounded-lg px-3 text-base font-medium ${lang === value ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {label}
          </button>
        ))}
      </div>
      <select aria-label={t("Language")} value={lang} onChange={(e) => changeLanguage(e.target.value as Lang)}
        className="h-11 rounded-xl border border-border bg-card px-2 text-base font-medium xl:hidden">
        {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </>
  );
}
