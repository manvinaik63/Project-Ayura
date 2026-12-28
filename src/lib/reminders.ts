import { currentLang, translate } from "./i18n";

export type Reminder = {
  id: number; title: string; kind: string; time_of_day: string; active: boolean;
  first_day: string | null; last_day: string | null; source: string | null;
};
/** What AYURA found in speech or a photo. time_of_day is empty when no time was given. */
export type FoundReminder = Pick<Reminder, "title" | "kind" | "time_of_day" | "first_day" | "last_day">;

export function shortDate(day: string, lang = currentLang()) {
  return new Date(day.length === 10 ? `${day}T00:00` : day).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "short", year: "numeric" });
}

/** "Every day at 08:00", "Every day at 08:00, until 5 Jan 2027" or "On 5 Jan 2027 at 10:00" */
export function whenText(r: Pick<Reminder, "time_of_day" | "first_day" | "last_day">, lang = currentLang()) {
  const values = { time: r.time_of_day, date: r.last_day ? shortDate(r.last_day, lang) : "" };
  if (r.first_day && r.first_day === r.last_day) return translate("On {date} at {time}", lang, values);
  return translate(r.last_day ? "Every day at {time}, until {date}" : "Every day at {time}", lang, values);
}

export function isForToday(r: Reminder) {
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
  return r.active && (r.first_day ?? today) <= today && today <= (r.last_day ?? today);
}
