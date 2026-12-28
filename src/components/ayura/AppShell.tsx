import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell, FileText, HeartPulse, LayoutDashboard, LogOut, Menu, MessageCircle, Settings, Siren, Smile, Users,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LanguageSwitch } from "./LanguageSwitch";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { apiFetch, clearAuth, getToken, getUser, homePath } from "@/lib/api";
import { currentLang, translate, useLanguage } from "@/lib/i18n";
import { speak } from "@/lib/voice";

const elderNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/assistant", label: "AYURA AI", icon: MessageCircle },
  { to: "/reports", label: "Medical Reports", icon: FileText },
  { to: "/caretaker", label: "Caretaker", icon: HeartPulse },
  { to: "/notifications", label: "Reminders", icon: Bell },
  { to: "/checkin", label: "Daily check-in", icon: Smile },
  { to: "/settings", label: "Settings", icon: Settings },
];
const familyNav = [
  { to: "/family", label: "My family", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];
const familyPages = ["/family", "/settings"];

/** Asks first, then signs the person out of this browser. */
export function useLogOut() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  return () => {
    if (!confirm(t("Do you want to log out?"))) return;
    clearAuth();
    navigate({ to: "/login" });
  };
}

export function AppShell({ children, title }: { children: ReactNode; title?: string }) {
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [initial, setInitial] = useState("");
  const [isFamily, setIsFamily] = useState(false);
  const shown = useRef(new Set<string>());

  // 1. Login guard + avatar letter (runs in the browser only, so SSR is safe)
  useEffect(() => {
    if (!getToken()) {
      navigate({ to: "/login" });
      return;
    }
    const user = getUser();
    const family = user?.role === "family";
    setInitial((user?.name ?? "?").charAt(0).toUpperCase());
    setIsFamily(family);
    // A family login has its own page, and the elder's pages are not for it
    if (family ? !familyPages.includes(path) : path === "/family") navigate({ to: homePath(user) });
    // Dark mode and text size chosen in Settings
    document.documentElement.classList.toggle("dark", localStorage.getItem("ayura_dark") === "1");
    document.documentElement.style.fontSize = `${Number(localStorage.getItem("ayura_font")) || 100}%`;
  }, []);

  // 2. Reminder alerts: ask permission once, then check every minute
  useEffect(() => {
    if (!getToken()) return;
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
    if (getUser()?.role === "family") return;
    const check = async () => {
      try {
        const due = await apiFetch("/reminders/due");
        const minute = new Date().toISOString().slice(0, 16);
        for (const r of due ?? []) {
          const key = `${r.id}-${minute}`;
          if (shown.current.has(key)) continue;
          shown.current.add(key);
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification(translate("AYURA reminder", currentLang()), { body: translate(r.title, currentLang()) });
          }
          speak(translate("It is time for: {title}", currentLang(), { title: translate(r.title, currentLang()) }));
        }
      } catch {
        /* backend offline: try again next minute */
      }
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, []);

  // 3. SOS: tell the backend, speak the message, show caregiver, open the dialler
  const sos = async () => {
    if (!confirm(t("Call emergency help now?"))) return;
    try {
      const data = await apiFetch("/emergency", { method: "POST" });
      speak(t(data.message));
      if (data.caregiver?.phone) {
        alert(`${t(data.message)}\n\n${t("Also call {name}: {phone}", { name: data.caregiver.name ?? "", phone: data.caregiver.phone })}`);
      }
    } finally {
      window.location.href = "tel:112"; // opens even if the backend is down
    }
  };

  const nav = isFamily ? familyNav : elderNav;

  const logOut = useLogOut();

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 transform flex-col border-r border-sidebar-border bg-sidebar transition-transform lg:sticky lg:h-screen lg:shrink-0 lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex h-16 shrink-0 items-center px-6">
          <Logo />
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-2">
          {nav.map((item) => {
            const active = path === item.to || path.startsWith(item.to + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-base font-medium transition ${active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-soft"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                  }`}
              >
                <item.icon className="h-5 w-5" />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-sidebar-border p-4">
          <button
            onClick={logOut}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-base font-medium text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <LogOut className="h-5 w-5" /> {t("Log out")}
          </button>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" onClick={() => setOpen(false)} />
      )}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border bg-background/80 px-4 backdrop-blur lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label={t("Open menu")}>
            <Menu className="h-6 w-6" />
          </Button>
          {title && <h1 className="hidden min-w-0 truncate text-xl font-semibold tracking-tight sm:block">{title}</h1>}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <LanguageSwitch />
            {!isFamily && <Button
              onClick={sos}
              className="h-11 bg-red-600 px-4 text-base font-bold text-white hover:bg-red-700"
              aria-label={t("Emergency SOS")}
            >
              <Siren className="mr-2 h-5 w-5" /> SOS
            </Button>}
            {!isFamily && <Link
              to="/notifications"
              aria-label={t("Reminders")}
              className="hidden h-10 w-10 place-items-center rounded-md hover:bg-muted sm:grid"
            >
              <Bell className="h-5 w-5" />
            </Link>}
            <div className="hidden h-9 w-9 place-items-center rounded-full bg-gradient-primary text-sm font-semibold text-primary-foreground sm:grid">
              {initial}
            </div>
          </div>
        </header>

        {/* pb-28 leaves room for the help button */}
        <main className="flex-1 px-4 pb-28 pt-6 lg:px-8 lg:pt-8">
          {title && <h1 className="mb-4 text-2xl font-semibold tracking-tight sm:hidden">{title}</h1>}
          {children}
        </main>
      </div>
    </div>
  );
}
