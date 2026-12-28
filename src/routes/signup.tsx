import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitch } from "@/components/ayura/LanguageSwitch";
import { Logo } from "@/components/ayura/Logo";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { homePath, register } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

export const Route = createFileRoute("/signup")({ head: () => ({ meta: [{ title: "Sign up — AYURA" }] }), component: SignupPage });

function SignupPage() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"elder" | "family">("elder");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");
  const [caregiverName, setCaregiverName] = useState("");
  const [caregiverPhone, setCaregiverPhone] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await register({
        name, email, password, role, language: lang,
        ...(role === "elder" && {
          age: Number(age),
          sex,
          caregiver_name: caregiverName || null,
          caregiver_phone: caregiverPhone || null,
        }),
      });
      await navigate({ to: homePath(user) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between"><Logo /><LanguageSwitch /></div>
          <h1 className="text-3xl font-bold tracking-tight">{t("Create your account")}</h1>
          <p className="mt-2 text-muted-foreground">{t("Smart care starts here.")}</p>
          <form className="mt-8 space-y-5" onSubmit={submit}>
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="mb-2 text-base font-medium">{t("Who is this account for?")}</legend>
              {([["elder", "For me"], ["family", "I look after someone"]] as const).map(([value, label]) => (
                <label key={value} className={`cursor-pointer rounded-xl border p-4 text-center text-base font-medium ${role === value ? "border-primary bg-primary/10" : "border-border"}`}>
                  <input type="radio" name="role" className="sr-only" checked={role === value} onChange={() => setRole(value)} /> {t(label)}
                </label>
              ))}
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="name" className="text-base">{t("Full name")}</Label>
              <Input id="name" value={name} onChange={e => setName(e.target.value)} required placeholder={t("Your name")} className="h-12 text-base" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-base">{t("Email")}</Label>
              <Input id="email" value={email} onChange={e => setEmail(e.target.value)} required type="email" placeholder="you@example.com" className="h-12 text-base" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pw" className="text-base">{t("Password")}</Label>
              <div className="relative">
                <Input id="pw" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} type={show ? "text" : "password"} placeholder={t("At least 8 characters")} className="h-12 pr-12 text-base" />
                <button type="button" onClick={() => setShow(!show)} aria-label={t("Show or hide password")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {role === "elder" && <>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="age" className="text-base">{t("Age")}</Label>
                <Input id="age" type="number" min={18} max={120} required value={age} onChange={e => setAge(e.target.value)} className="h-12 text-base" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sex" className="text-base">{t("Sex")}</Label>
                <select id="sex" required value={sex} onChange={e => setSex(e.target.value)} className="h-12 w-full rounded-md border border-input bg-background px-3 text-base">
                  <option value="">{t("Choose")}</option>
                  <option value="M">{t("Male")}</option>
                  <option value="F">{t("Female")}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cg" className="text-base">{t("Family member to call in an emergency (optional)")}</Label>
              <Input id="cg" value={caregiverName} onChange={e => setCaregiverName(e.target.value)} placeholder={t("Name")} className="h-12 text-base" />
              <Input value={caregiverPhone} onChange={e => setCaregiverPhone(e.target.value)} placeholder={t("Phone number")} aria-label={t("Their phone number")} className="h-12 text-base" />
            </div>
            </>}

            {error && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t(error)}</p>}
            <Button disabled={loading} type="submit" className="h-12 w-full bg-gradient-primary text-base shadow-soft">
              {t(loading ? "Creating…" : "Create account")}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {t("Already have an account?")} <Link to="/login" className="font-medium text-primary hover:underline">{t("Sign in")}</Link>
            </p>
          </form>
        </div>
      </div>
      <div className="hidden bg-gradient-hero p-12 lg:flex lg:flex-col lg:justify-end">
        <h2 className="text-4xl font-bold tracking-tight">{t("Healthier days, gently guided.")}</h2>
        <p className="mt-4 max-w-md text-muted-foreground">{t("AYURA combines AI insights with caring design — built especially for elders.")}</p>
      </div>
    </div>
  );
}
