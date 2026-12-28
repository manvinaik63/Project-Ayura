import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ayura/Logo";
import { LanguageSwitch } from "@/components/ayura/LanguageSwitch";
import { useLanguage } from "@/lib/i18n";
import heroImg from "@/assets/hero.jpg";
import {
  Brain, HeartPulse, Shield, Mic, Users, Sparkles, Activity, Bell, Stethoscope,
  ArrowRight, Check
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AYURA — Smart Care for Healthier Living" },
      {
        name: "description",
        content:
          "AYURA is an AI helper for elderly people: medicines, a daily check-in, and heart reports explained, by voice.",
      },
      { property: "og:title", content: "AYURA — Smart Care for Healthier Living" },
      { property: "og:description", content: "AI-powered elderly healthcare assistant." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground lg:flex">
            <a href="#features" className="hover:text-foreground">{t("Features")}</a>
            <a href="#how" className="hover:text-foreground">{t("How it works")}</a>
            <a href="#caretaker" className="hover:text-foreground">{t("Caretakers")}</a>
            <a href="#privacy" className="hover:text-foreground">{t("Privacy")}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            <Link to="/login"><Button variant="ghost">{t("Login")}</Button></Link>
            <Link to="/signup" className="hidden sm:block"><Button className="bg-gradient-primary shadow-soft">{t("Sign up")}</Button></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-hero">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> {t("Everyday help for seniors")}
            </div>
            <h1 className="mt-5 text-5xl font-bold leading-[1.05] tracking-tight text-foreground lg:text-6xl">
              {t("Smart Care for")} <span className="text-primary">{t("Healthier Living")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              {t("AYURA helps with everyday life by voice: medicines on time, a daily check-in that keeps family informed, and heart reports explained in simple words.")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup">
                <Button size="lg" className="h-12 bg-gradient-primary px-6 text-base shadow-soft">
                  {t("Get Started")} <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/assistant">
                <Button size="lg" variant="outline" className="h-12 px-6 text-base">
                  <Mic className="mr-2 h-4 w-4" /> {t("Talk to AYURA AI")}
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex items-center gap-6 text-sm text-muted-foreground">
              <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {t("Family login")}</div>
              <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {t("Voice-first")}</div>
              <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {t("English, Hindi and Kannada")}</div>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-6 rounded-[3rem] bg-primary/10 blur-3xl" />
            <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
              <img
                src={heroImg}
                alt={t("Elderly couple with AI healthcare insights")}
                width={1280}
                height={1024}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <SectionHeader eyebrow="Features" title="Everything seniors need, in one calm place" />
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: HeartPulse, title: "Daily check-in", desc: "Say how you feel. Family is told if something seems wrong." },
            { icon: Brain, title: "Diet and exercise plan", desc: "Simple suggestions based on your own report." },
            { icon: Mic, title: "Voice Assistant", desc: "Speak in English, Hindi or Kannada and hear the answer." },
            { icon: Users, title: "Family login", desc: "Family sees missed medicines, check-ins and SOS alerts." },
            { icon: Bell, title: "Smart Reminders", desc: "Mark each medicine as taken, and see what was missed." },
            { icon: Stethoscope, title: "Report Analysis", desc: "Upload a heart report and get it explained simply." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-soft">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <f.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{t(f.title)}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t(f.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-secondary/40 py-20">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <SectionHeader eyebrow="How AYURA Works" title="Three simple steps" />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { n: "01", t: "Set up your profile", d: "Add basic health info and emergency contacts." },
              { n: "02", t: "Track your day", d: "Mark your medicines and do a short check-in, by voice or tap." },
              { n: "03", t: "Stay connected", d: "Family sees how you are doing on their own login." },
            ].map((s) => (
              <div key={s.n} className="rounded-2xl border border-border bg-card p-6 shadow-card">
                <div className="text-sm font-bold text-primary">{s.n}</div>
                <h3 className="mt-2 text-xl font-semibold">{t(s.t)}</h3>
                <p className="mt-2 text-muted-foreground">{t(s.d)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Health Monitoring */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 lg:grid-cols-2 lg:px-8">
        <div>
          <SectionHeader align="left" eyebrow="AI Health Monitoring" title="Your heart report in simple words" />
          <p className="mt-4 text-muted-foreground">
            {t("AYURA reads your cholesterol, blood pressure, sugar and heart test values, and checks them against healthy ranges. With treadmill test results, a trained model also predicts heart risk. It explains everything in plain language.")}
          </p>
          <ul className="mt-6 space-y-3">
            {["Heart risk prediction with reasons", "Diet and exercise plan", "Risk trend over time"].map((x) => (
              <li key={x} className="flex items-center gap-3"><Check className="h-5 w-5 text-success" />{t(x)}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Activity className="h-4 w-4 text-primary" /> {t("Example")}</div>
          <div className="mt-2 text-5xl font-bold">87<span className="text-2xl text-muted-foreground">/100</span></div>
          <div className="mt-6 grid grid-cols-7 items-end gap-2 h-32">
            {[60, 72, 65, 80, 75, 90, 87].map((v, i) => (
              <div key={i} className="rounded-t-lg bg-gradient-primary" style={{ height: `${v}%` }} />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-xs text-muted-foreground">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (<div key={i}>{d}</div>))}
          </div>
        </div>
      </section>

      {/* Caretaker */}
      <section id="caretaker" className="bg-secondary/40 py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-2 lg:px-8">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div className="font-semibold">{t("Example")}</div>
              <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">{t("All good")}</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[{ l: "Heart risk", v: t("low") }, { l: "Tasks", v: "3/4" }, { l: "Streak", v: t("{n} days", { n: 5 }) }].map(x => (
                <div key={x.l} className="rounded-xl bg-muted p-3">
                  <div className="text-xs text-muted-foreground">{t(x.l)}</div>
                  <div className="mt-1 text-lg font-semibold">{x.v}</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <SectionHeader align="left" eyebrow="Caretaker Support" title="Peace of mind for the whole family" />
            <p className="mt-4 text-muted-foreground">
              {t("With their own login, your family sees medicines, check-ins and SOS alerts, and you can stop sharing at any time.")}
            </p>
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="mx-auto max-w-5xl px-4 py-20 text-center lg:px-8">
        <Shield className="mx-auto h-10 w-10 text-primary" />
        <h2 className="mt-4 text-4xl font-bold tracking-tight">{t("Your data, your choice")}</h2>
        <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
          {t("Only family members you give a code to can see your information, and you can remove them in Settings. Questions and voice are sent to an online AI service to get answers.")}
        </p>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 lg:px-8">
        <div className="rounded-3xl bg-gradient-primary p-10 text-center shadow-soft lg:p-16">
          <h2 className="text-4xl font-bold text-primary-foreground lg:text-5xl">{t("Start caring smarter today")}</h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/85">
            {t("Set up an account for yourself or for someone you look after.")}
          </p>
          <Link to="/signup">
            <Button size="lg" variant="secondary" className="mt-8 h-12 px-8 text-base">
              {t("Get Started")} <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground md:flex-row lg:px-8">
          <Logo />
          <div>© {new Date().getFullYear()} AYURA. {t("Smart Care for Healthier Living.")}</div>
        </div>
      </footer>
    </div>
  );
}

/** Pass the English words, they are translated here. */
function SectionHeader({ eyebrow, title, align = "center" }: { eyebrow: string; title: string; align?: "left" | "center" }) {
  const { t } = useLanguage();
  return (
    <div className={align === "center" ? "text-center" : ""}>
      <div className="text-sm font-semibold uppercase tracking-widest text-primary">{t(eyebrow)}</div>
      <h2 className="mt-2 text-4xl font-bold tracking-tight lg:text-5xl">{t(title)}</h2>
    </div>
  );
}