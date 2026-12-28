import { useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowRight, Loader2, MessageCircleQuestion, Mic, Send, Square, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useListen } from "@/hooks/use-listen";
import { apiFetch, getToken, getUser } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { quiet, speak } from "@/lib/voice";

type Topic = { q: string; a: string; page?: string };
type Msg = { role: "user" | "assistant"; content: string; page?: string | null; emergency?: boolean; topics?: boolean };

// Ready answers. They work without the AI and before signing in.
const LANGUAGE: Topic = { q: "How do I change the language?", a: "Use the language choice at the top of the page." };
const LOG_OUT: Topic = { q: "How do I log out?", a: "Press Log out at the bottom of the menu, or in Settings.", page: "/settings" };
const TOPICS: Record<"elder" | "family" | "visitor", Topic[]> = {
  elder: [
    { q: "How do I add a medicine?", a: "Open Reminders and press Say it, or take a photo of the prescription. Check it, then press Yes, add.", page: "/notifications" },
    { q: "How do I mark a medicine as taken?", a: "Open Reminders. Press I took it next to the medicine.", page: "/notifications" },
    { q: "How do I tell how I feel today?", a: "Open Daily check-in and press the face that fits. Then speak, or press Nothing more.", page: "/checkin" },
    { q: "How do I add a report?", a: "Open Medical Reports and press Choose file. AYURA reads it, makes your plan and sets the reminders.", page: "/reports" },
    { q: "How do I see an old report?", a: "Open Medical Reports and press the report under Your reports. Its results and suggestions open again.", page: "/reports" },
    { q: "How do I see my old chats?", a: "Open AYURA AI. Your past chats are on the left. On a phone, press the clock button first.", page: "/assistant" },
    { q: "How do I connect my family?", a: "Open Settings and find the family code. Read it to your family member. They type it in their own account.", page: "/settings" },
    { q: "How do I make the letters bigger?", a: "Open Settings and move the Text size slider to the right.", page: "/settings" },
    LANGUAGE,
    LOG_OUT,
    { q: "What do I do in an emergency?", a: "Press the red SOS button at the top, or call 112." },
  ],
  family: [
    { q: "How do I link to my family member?", a: "Ask them for the family code in their Settings. Type it on the My family page and press Link.", page: "/family" },
    { q: "How do I add medicines for them?", a: "On the My family page, use the buttons under their name to speak, take a photo of the prescription, or add a report.", page: "/family" },
    { q: "Where do I see alerts?", a: "Alerts are at the top of the My family page. Keep the page open to get notifications.", page: "/family" },
    LANGUAGE,
    LOG_OUT,
  ],
  visitor: [
    { q: "How do I make an account?", a: "Press Sign up. Choose who the account is for, fill in the details, then press Create account.", page: "/signup" },
    { q: "I already have an account. What now?", a: "Open the sign in page and type your email and password.", page: "/login" },
    LANGUAGE,
  ],
};

/** Help chat on the right side. It opens on hover, tap or keyboard, and stays open once it is used. */
export function HelpBot() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [who, setWho] = useState<"elder" | "family" | "visitor">("visitor");
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const used = useRef(false); // true after a click inside, so moving the mouse away does not close it
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Checked on every page change, because signing in or out does not reload the site
    const now = !getToken() ? "visitor" : getUser()?.role === "family" ? "family" : "elder";
    if (now !== who) setMessages([]); // the next person must not see this chat
    setWho(now);
  }, [path]);
  useEffect(() => () => clearTimeout(leaving.current), []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, busy]);

  const close = () => {
    used.current = false;
    mic.cancel();
    quiet();
    setOpen(false);
  };
  const go = (page: string) => {
    navigate({ to: page });
    if (window.innerWidth < 1024) close(); // on a phone the chat would hide the page
  };
  const add = (...more: Msg[]) => setMessages((m) => [...m, ...more]);

  const pick = (topic: Topic) => {
    add({ role: "user", content: t(topic.q) }, { role: "assistant", content: t(topic.a), page: topic.page });
    speak(t(topic.a));
  };

  const ask = async (text: string, spoken = false) => {
    if (!text.trim() || busy) return;
    const history = messages.slice(-6).map(({ role, content }) => ({ role, content }));
    add({ role: "user", content: text });
    setInput("");
    setBusy(true);
    try {
      const data = await apiFetch("/assistant/help", { method: "POST", body: JSON.stringify({ message: text, page: path, history }) });
      add({ role: "assistant", content: data.reply, page: data.page, emergency: data.emergency });
      if (spoken || data.emergency) speak(data.reply);
    } catch {
      add({ role: "assistant", content: t("Sorry, I can't answer right now. These may help:"), topics: true });
    } finally {
      setBusy(false);
    }
  };
  const mic = useListen((text) => ask(text, true));
  const MicIcon = { idle: Mic, listening: Square, working: Loader2 }[mic.state];

  // Esc works wherever the focus is
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const topicButtons = (
    <ul className="space-y-2">
      {TOPICS[who].map((topic) => (
        <li key={topic.q}>
          <button type="button" onClick={() => pick(topic)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-left text-lg hover:bg-muted">
            {t(topic.q)}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className="fixed bottom-5 right-5 z-40 print:hidden"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        clearTimeout(leaving.current);
        setOpen(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && !used.current) leaving.current = setTimeout(close, 700);
      }}
    >
      {open ? (
        <section
          aria-label={t("Help")}
          onPointerDown={() => { used.current = true; }}
          onFocus={() => { used.current = true; }}
          className="flex h-[min(40rem,calc(100dvh-6.5rem))] w-[min(26rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
        >
          <header className="flex items-center gap-3 bg-gradient-primary px-5 py-3 text-primary-foreground">
            <MessageCircleQuestion className="h-7 w-7" />
            <h2 className="flex-1 text-xl font-semibold">{t("Help")}</h2>
            <button type="button" onClick={close} aria-label={t("Close")} className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/15"><X className="h-6 w-6" /></button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            <p className="text-lg">{t(who === "visitor" ? "Choose a question. After you sign in, you can also type or speak to me." : "I can show you how to use AYURA. Choose a question, type, or speak.")}</p>
            {messages.length === 0 && topicButtons}
            {messages.map((m, i) => m.role === "user" ? (
              <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-lg text-primary-foreground">{m.content}</p>
            ) : (
              <div key={i} className="max-w-[95%] rounded-2xl bg-muted px-4 py-3">
                <p className="whitespace-pre-line text-lg">{m.content}</p>
                {m.topics && <div className="mt-3">{topicButtons}</div>}
                {m.emergency && <a href="tel:112" className="mt-3 block rounded-xl bg-red-600 p-3 text-center text-lg font-bold text-white">{t("This may be an emergency. Tap to call 112")}</a>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.page && <Button className="h-12 text-base" onClick={() => go(m.page!)}>{t("Take me there")} <ArrowRight className="ml-1 h-5 w-5" /></Button>}
                  <Button variant="outline" size="icon" className="h-12 w-12" aria-label={t("Read aloud")} onClick={() => speak(m.content)}><Volume2 className="h-5 w-5" /></Button>
                </div>
              </div>
            ))}
            {busy && <p className="w-fit rounded-2xl bg-muted px-4 py-3 text-lg">{t("One moment…")}</p>}
            {messages.length > 0 && !busy && (
              <button type="button" onClick={() => setMessages([])} className="text-base font-medium text-primary underline">{t("Other questions")}</button>
            )}
            <div ref={end} />
          </div>

          {who !== "visitor" && (
            <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="border-t border-border p-3">
              {mic.error && <p className="mb-2 text-base text-destructive">{t(mic.error)}</p>}
              <div className="flex items-center gap-2">
                <Button type="button" size="icon" onClick={mic.press} disabled={mic.state === "working" || busy}
                  aria-label={t(mic.state === "listening" ? "Listening. Press when done" : "Press and speak")}
                  className={`h-14 w-14 shrink-0 rounded-full ${mic.state === "listening" ? "animate-pulse bg-red-600 text-white hover:bg-red-700" : "bg-gradient-primary"}`}>
                  <MicIcon className={`h-7 w-7 ${mic.state === "working" ? "animate-spin" : ""}`} />
                </Button>
                <Input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} aria-label={t("Type your question")}
                  placeholder={t(mic.state === "listening" ? "Listening. Press when done" : "Type your question")} className="h-14 flex-1 text-lg" />
                <Button type="submit" size="icon" disabled={busy || !input.trim()} aria-label={t("Send")} className="h-14 w-14 shrink-0"><Send className="h-6 w-6" /></Button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <button type="button" onClick={() => { used.current = true; setOpen(true); }}
          className="flex h-16 items-center gap-3 rounded-full bg-gradient-primary px-6 text-lg font-semibold text-primary-foreground shadow-soft">
          <MessageCircleQuestion className="h-8 w-8" /> {t("Need help?")}
        </button>
      )}
    </div>
  );
}
