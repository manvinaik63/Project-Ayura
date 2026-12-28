import { useEffect, useSyncExternalStore } from "react";
import { apiFetch, getToken, getUser, setAuth } from "./api";
import { TRANSLATIONS } from "./translations";

export type Lang = "en" | "hi" | "kn";
export const LANGUAGES: Record<Lang, string> = { en: "English", hi: "हिन्दी", kn: "ಕನ್ನಡ" };

export function currentLang(): Lang {
  if (typeof window === "undefined") return "en"; // the server does not know the user, so it starts in English
  const saved = localStorage.getItem("ayura_lang") ?? getUser()?.language;
  return saved in LANGUAGES ? saved : "en";
}

/** Changes the whole site at once. When signed in, it is also saved to the account so the AI answers in it. */
export async function changeLanguage(lang: Lang) {
  localStorage.setItem("ayura_lang", lang);
  if (!getToken()) localStorage.setItem("ayura_lang_new", lang); // login() saves it to the account
  window.dispatchEvent(new Event("ayura-lang"));
  if (getToken()) {
    try {
      setAuth(getToken()!, await apiFetch("/auth/me", { method: "PUT", body: JSON.stringify({ language: lang }) }));
    } catch {
      localStorage.setItem("ayura_lang_new", lang); // backend offline: saved at the next login
    }
  }
}

export function translate(text: string, lang: Lang, values: Record<string, string | number> = {}) {
  const found = lang === "en" ? text : TRANSLATIONS[text]?.[lang === "hi" ? 0 : 1] ?? text;
  return found.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole));
}

function onLanguageChange(run: () => void) {
  window.addEventListener("ayura-lang", run);
  return () => window.removeEventListener("ayura-lang", run);
}

/** const { t, lang } = useLanguage(); then t("Save profile") or t("{n} days", { n: 3 }) */
export function useLanguage() {
  const lang = useSyncExternalStore<Lang>(onLanguageChange, currentLang, () => "en");
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return { lang, t: (text: string, values?: Record<string, string | number>) => translate(text, lang, values) };
}
