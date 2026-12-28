import { createFileRoute } from "@tanstack/react-router";
import { AppShell, useLogOut } from "@/components/ayura/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Eye, LogOut, Sun, Moon, User, Users } from "lucide-react";
import { useState, useEffect } from "react";
import { apiFetch, getToken, setAuth } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings - AYURA" }, { name: "description", content: "Customize your AYURA experience." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { t } = useLanguage();
  const logOut = useLogOut();
  const [dark, setDark] = useState(false);
  const [font, setFont] = useState([100]);
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // Load saved preferences and the profile (browser only)
  useEffect(() => {
    try {
      setFont([Number(localStorage.getItem("ayura_font")) || 100]);
      setDark(localStorage.getItem("ayura_dark") === "1");
    } catch { /* storage blocked: keep defaults */ }
    setLoaded(true);
    apiFetch("/auth/me").then(setProfile).catch(() => { });
  }, []);

  // Apply dark mode to the whole app and remember it
  useEffect(() => {
    if (!loaded) return;
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("ayura_dark", dark ? "1" : "0"); } catch { }
  }, [dark, loaded]);

  // Apply font size to the whole app and remember it
  useEffect(() => {
    if (!loaded) return;
    document.documentElement.style.fontSize = `${font[0]}%`;
    try { localStorage.setItem("ayura_font", String(font[0])); } catch { }
  }, [font, loaded]);

  const update = (field: string, value: string) => setProfile({ ...profile, [field]: value });

  async function saveProfile() {
    setSaving(true);
    setMessage("");
    try {
      const { name, age, sex, caregiver_name, caregiver_phone } = profile;
      const user = await apiFetch("/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          name,
          age: age ? Number(age) : null,
          sex: sex || null,
          caregiver_name: caregiver_name || null,
          caregiver_phone: caregiver_phone || null,
        }),
      });
      setAuth(getToken()!, user); // keeps the saved name in sync for the avatar
      setProfile(user);
      setMessage("Profile saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={t("Settings")}>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={User} title={t("My profile")} className="lg:col-span-2">
          {!profile ? (
            <p className="text-muted-foreground">{t("Loading your profile…")}</p>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-base">{t("Full name")}</Label>
                  <Input id="name" value={profile.name ?? ""} onChange={(e) => update("name", e.target.value)} className="h-12 text-base" />
                </div>
                {profile.role === "elder" && <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="age" className="text-base">{t("Age")}</Label>
                    <Input id="age" type="number" min={18} max={120} value={profile.age ?? ""} onChange={(e) => update("age", e.target.value)} className="h-12 text-base" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sex" className="text-base">{t("Sex")}</Label>
                    <select id="sex" value={profile.sex ?? ""} onChange={(e) => update("sex", e.target.value)} className="h-12 w-full rounded-md border border-input bg-background px-3 text-base">
                      <option value="M">{t("Male")}</option>
                      <option value="F">{t("Female")}</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cgname" className="text-base">{t("Family member to call in an emergency")}</Label>
                  <Input id="cgname" value={profile.caregiver_name ?? ""} onChange={(e) => update("caregiver_name", e.target.value)} placeholder={t("Name")} className="h-12 text-base" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cgphone" className="text-base">{t("Their phone number")}</Label>
                  <Input id="cgphone" type="tel" value={profile.caregiver_phone ?? ""} onChange={(e) => update("caregiver_phone", e.target.value)} placeholder={t("Phone number")} className="h-12 text-base" />
                </div>
                </>}
              </div>
              <div className="mt-5 flex items-center gap-4">
                <Button onClick={saveProfile} disabled={saving} className="h-12 bg-gradient-primary px-6 text-base shadow-soft">
                  {t(saving ? "Saving…" : "Save profile")}
                </Button>
                {message && <span className="text-base text-muted-foreground">{t(message)}</span>}
              </div>
            </>
          )}
        </Section>

        {profile?.role === "elder" && <FamilySection />}

        <Section icon={dark ? Moon : Sun} title={t("Appearance")}>
          <div className="flex items-center justify-between rounded-xl bg-muted/50 p-4">
            <span className="text-base">{t("Dark mode")}</span>
            <Switch checked={dark} onCheckedChange={setDark} />
          </div>
        </Section>

        <Section icon={Eye} title={t("Text size")}>
          <Label className="text-base">{t("Font size: {n}%", { n: font[0] })}</Label>
          <Slider value={font} onValueChange={setFont} min={90} max={140} step={5} className="mt-4" />
          <p className="mt-3 text-sm text-muted-foreground">{t("Makes all pages bigger or smaller.")}</p>
        </Section>

        <Section icon={LogOut} title={t("Log out")}>
          <p className="text-base">{t("Your chats, reports and reminders stay saved. You need your email and password to come back.")}</p>
          <Button variant="outline" onClick={logOut} className="mt-4 h-12 px-6 text-base"><LogOut className="mr-2 h-5 w-5" /> {t("Log out")}</Button>
        </Section>
      </div>
    </AppShell>
  );
}

/** The elder shares the code, and can remove a family member at any time. */
function FamilySection() {
  const { t } = useLanguage();
  const [code, setCode] = useState("");
  const [members, setMembers] = useState<any[]>([]);
  const load = () => {
    apiFetch("/family/code").then((r) => setCode(r.code)).catch(() => { });
    apiFetch("/family/members").then(setMembers).catch(() => { });
  };
  useEffect(load, []);

  const remove = async (m: any) => {
    if (!confirm(t("Stop sharing with {name}?", { name: m.name }))) return;
    await apiFetch(`/family/members/${m.id}`, { method: "DELETE" });
    load();
  };

  return (
    <Section icon={Users} title={t("Family")} className="lg:col-span-2">
      <p className="text-base">{t("Give this code to a family member you trust. They make their own account and enter it. It works once.")}</p>
      <p className="mt-3 w-fit rounded-xl bg-muted px-5 py-3 font-mono text-3xl font-bold tracking-widest">{code}</p>
      <p className="mt-3 text-sm text-muted-foreground">{t("They will see your medicines, check-ins, SOS alerts and latest heart check, and can add medicines and reports for you. They can't see your chats.")}</p>
      <ul className="mt-4 space-y-2">
        {members.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 p-4">
            <span>{m.name} <span className="text-muted-foreground">({m.email})</span></span>
            <Button variant="outline" onClick={() => remove(m)}>{t("Remove")}</Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Section({
  icon: Icon, title, children, className = "",
}: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-6 shadow-card ${className}`}>
      <h3 className="flex items-center gap-2 text-lg font-semibold">
        <Icon className="h-5 w-5 text-primary" /> {title}
      </h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}
