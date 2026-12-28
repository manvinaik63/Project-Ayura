import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/ayura/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mic, Send, Plus, Sparkles, FileText, History, Trash2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { startRecording, transcribe, speak } from "@/lib/voice";
import { ConfirmReminders } from "@/components/ayura/AddReminders";
import type { FoundReminder } from "@/lib/reminders";

export const Route = createFileRoute("/assistant")({
  head: () => ({ meta: [{ title: "AYURA AI Assistant" }] }),
  component: Assistant,
});

type Msg = { role: "user" | "ai"; text: string; reminders?: FoundReminder[] };
type Chat = { id: string; title: string; updated_at: string };

const GENERAL = "general"; // value of the "no specific report" option
const LAST_CHAT = "ayura_chat"; // keeps the open chat when moving between pages

const reportPrompts = ["Explain this report simply", "Which value should I worry about most?", "What should I eat with these results?", "What should I ask my doctor?"];
const generalPrompts = ["What should I eat today?", "Remind me to take my BP tablet at 8 in the morning", "How can I lower my BP?", "How much water should I drink?"];

function Assistant() {
  const { t, lang } = useLanguage();
  const fmtDate = (d: string) => new Date(d).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "short", year: "numeric" });
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [selected, setSelected] = useState<string>(GENERAL); // analysis id as string, or GENERAL
  const [chats, setChats] = useState<Chat[]>([]); // all saved chats, latest first
  const [sessionId, setSessionId] = useState<string | null>(null); // null = a new chat that is not saved yet
  const [showChats, setShowChats] = useState(false); // phones only, computers always show the list
  const [messages, setMessages] = useState<Msg[]>([]); // the greeting is shown above these
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const stopRef = useRef<null | (() => Promise<Blob>)>(null);

  const current = analyses.find((a) => String(a.id) === selected) ?? null;
  const analysisId = selected === GENERAL ? null : Number(selected);
  const prompts = current ? reportPrompts : generalPrompts;
  const greeting: Msg = {
    role: "ai",
    text: current
      ? t("I have read your report from {date}. Ask me anything about it.", { date: fmtDate(current.created_at) })
      : t("Namaste 🙏 I'm AYURA. Ask me anything about your heart health, food or exercise."),
  };

  const loadChats = () => apiFetch("/assistant/sessions").then(setChats).catch(() => { });

  // Load the reports and saved chats. Then open the report in ?analysis=ID, or the chat that was open before
  useEffect(() => {
    loadChats();
    const fromUrl = new URLSearchParams(window.location.search).get("analysis");
    const lastChat = sessionStorage.getItem(LAST_CHAT);
    if (!fromUrl && lastChat) openChat(lastChat);
    apiFetch("/analysis")
      .then((list: any[]) => {
        const newestFirst = [...list].reverse();
        setAnalyses(newestFirst);
        if (fromUrl && newestFirst.some((a) => String(a.id) === fromUrl)) startChat(fromUrl);
      })
      .catch(() => { });
  }, []);

  const showChat = (id: string | null, about: string, saved: Msg[]) => {
    setSessionId(id);
    setSelected(about);
    setMessages(saved);
    setEmergency(false);
    setShowChats(false);
    if (id) sessionStorage.setItem(LAST_CHAT, id);
    else sessionStorage.removeItem(LAST_CHAT);
  };

  /** An empty chat. It is saved, and gets its id, with the first answer. */
  const startChat = (about: string = GENERAL) => showChat(null, about, []);

  const openChat = async (id: string) => {
    try {
      const chat = await apiFetch(`/assistant/sessions/${id}`);
      showChat(id, chat.analysis_id === null ? GENERAL : String(chat.analysis_id),
        chat.messages.map((m: any) => ({ role: m.role === "assistant" ? "ai" : "user", text: m.content })));
    } catch {
      startChat(); // it was deleted, or belongs to someone else who used this browser
    }
  };

  const deleteChat = async (chat: Chat) => {
    if (!confirm(t("Delete this chat?"))) return;
    try {
      await apiFetch(`/assistant/sessions/${chat.id}`, { method: "DELETE" });
      if (chat.id === sessionId) startChat();
    } catch (err) {
      alert(t(err instanceof Error ? err.message : "Something went wrong"));
    }
    loadChats();
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const send = async (text: string, spoken = false) => {
    if (!text.trim() || typing) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setTyping(true);
    try {
      // The backend remembers the conversation itself, so only the new message is sent
      const data = await apiFetch("/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, analysis_id: analysisId, session_id: sessionId }),
      });
      setMessages((m) => [...m, { role: "ai", text: data.reply, reminders: data.reminders }]);
      setEmergency(Boolean(data.emergency));
      if (data.session_id) {
        setSessionId(data.session_id);
        sessionStorage.setItem(LAST_CHAT, data.session_id);
        loadChats();
      }
      if (spoken || data.emergency) speak(data.reply);
    } catch (err) {
      setMessages((m) => [...m, { role: "ai", text: t(err instanceof Error ? err.message : "Something went wrong") }]);
    } finally {
      setTyping(false);
    }
  };

  const handleVoiceClick = async () => {
    if (!isListening) {
      try {
        stopRef.current = await startRecording();
        setIsListening(true);
      } catch {
        alert(t("Please allow the microphone."));
      }
      return;
    }
    setIsListening(false);
    const audio = await stopRef.current!();
    try {
      const text = await transcribe(audio);
      if (text) send(text, true);
    } catch (err) {
      alert(t(err instanceof Error ? err.message : "Something went wrong"));
    }
  };

  return (
    <AppShell title={t("AYURA AI")}>
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className={`${showChats ? "flex" : "hidden"} max-h-[calc(100vh-12rem)] flex-col rounded-2xl border border-border bg-card p-4 shadow-card lg:flex`}>
          <Button disabled={typing} onClick={() => startChat()} className="h-12 w-full shrink-0 bg-gradient-primary text-base shadow-soft">
            <Plus className="mr-2 h-5 w-5" /> {t("New chat")}
          </Button>
          <h2 className="mt-4 text-base font-semibold">{t("Past chats")}</h2>
          {chats.length === 0 && <p className="mt-2 text-muted-foreground">{t("No saved chats yet.")}</p>}
          <ul className="mt-2 space-y-1 overflow-y-auto">
            {chats.map((c) => (
              <li key={c.id} className={`flex items-center rounded-xl ${c.id === sessionId ? "bg-primary/10" : "hover:bg-muted"}`}>
                <button disabled={typing} onClick={() => openChat(c.id)} aria-current={c.id === sessionId} className="min-w-0 flex-1 px-3 py-2 text-left">
                  <span className="block truncate text-base">{c.title}</span>
                  <span className="block text-sm text-muted-foreground">{fmtDate(c.updated_at)}</span>
                </button>
                <Button disabled={typing} variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={() => deleteChat(c)} aria-label={t("Delete {title}", { title: c.title })}>
                  <Trash2 className="h-5 w-5" />
                </Button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="flex h-[calc(100vh-12rem)] flex-col rounded-2xl border border-border bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-11 w-11 lg:hidden" onClick={() => setShowChats(!showChats)} aria-label={t("Past chats")} aria-expanded={showChats}>
                <History className="h-5 w-5" />
              </Button>
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-semibold">{t("AYURA Assistant")}</span>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="sr-only">{t("Chat about")}</span>
              <select
                value={selected}
                disabled={typing}
                onChange={(e) => startChat(e.target.value)} // another report means another chat
                className="h-10 rounded-md border border-input bg-background px-3 text-base"
              >
                <option value={GENERAL}>{t("General questions")}</option>
                {analyses.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {t("Report of {date}", { date: fmtDate(a.created_at) })}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {emergency && (
            <div className="mx-5 mt-4 rounded-xl bg-red-600 p-4 text-base font-semibold text-white">
              <a href="tel:112" className="underline">{t("This may be an emergency. Tap to call 112")}</a>
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {[greeting, ...messages].map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "user" ? (
                  <div className="max-w-[75%] rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-soft">{m.text}</div>
                ) : (
                  <div className="flex max-w-[80%] gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-primary text-primary-foreground">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="whitespace-pre-line rounded-2xl bg-muted px-4 py-3 text-foreground">{m.text}</div>
                      {m.reminders && <ConfirmReminders items={m.reminders} source="spoken" onDone={(saved) => {
                        const answer = t(saved ? "Added to the reminders." : "All right, I did not add it.");
                        setMessages((all) => all.map((x) => (x === m ? { ...x, reminders: undefined, text: answer } : x)));
                        speak(answer);
                      }} />}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {typing && <div className="w-fit rounded-2xl bg-muted px-4 py-3 text-sm">{t("AYURA is thinking…")}</div>}
            <div ref={chatEndRef} />
          </div>

          {messages.length === 0 && (
            <div className="px-5 pb-2">
              <div className="flex flex-wrap gap-2">
                {prompts.map((p) => (
                  <button key={p} onClick={() => send(t(p))} className="rounded-full border border-border bg-background px-4 py-2 text-sm hover:bg-muted">
                    {t(p)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 border-t border-border p-4">
            <Button
              onClick={handleVoiceClick}
              type="button"
              size="icon"
              variant="ghost"
              aria-label={t(isListening ? "Listening. Press when done" : "Press and speak")}
              className={`h-12 w-12 ${isListening ? "animate-pulse" : ""}`}
            >
              <Mic className={`h-6 w-6 ${isListening ? "text-red-500" : "text-primary"}`} />
            </Button>
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(isListening ? "Listening. Press when done" : current ? "Ask about this report…" : "Ask AYURA anything…")}
              className="h-12 flex-1 text-base"
            />
            <Button disabled={typing} type="submit" size="icon" aria-label={t("Send")} className="h-12 w-12 bg-gradient-primary">
              <Send className="h-5 w-5" />
            </Button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
