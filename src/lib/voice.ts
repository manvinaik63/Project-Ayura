import { API_BASE, apiFetch, getToken } from "./api";
import type { Lang } from "./i18n";

/** Starts recording. Call the returned function to stop and get the audio. */
export async function startRecording(): Promise<() => Promise<Blob>> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.start();
    return () =>
        new Promise<Blob>((resolve) => {
            recorder.onstop = () => {
                stream.getTracks().forEach((t) => t.stop());     // turns the mic light off
                resolve(new Blob(chunks, { type: recorder.mimeType }));
            };
            recorder.stop();
        });
}

/** "/voice/transcribe" returns {text}; "/voice/values" also returns {values} found in the speech. */
export function transcribe(audio: Blob, endpoint: "/voice/transcribe" | "/voice/values" = "/voice/transcribe") {
    const form = new FormData();
    form.append("audio", audio, "speech.webm");
    return apiFetch(endpoint, { method: "POST", body: form });
}

let playing: HTMLAudioElement | null = null;
if (typeof window !== "undefined") window.speechSynthesis?.getVoices(); // the browser loads its voices only after the first request

/** Stops the voice. */
export function quiet() {
    playing?.pause();
    window.speechSynthesis?.cancel();
}

/** The language most of a text is written in, from its letters. */
function languageOf(text: string): Lang {
    const kannada = text.match(/[\u0c80-\u0cff]/g)?.length ?? 0;
    const hindi = text.match(/[\u0900-\u097f]/g)?.length ?? 0;
    if (!kannada && !hindi) return "en";
    return kannada > hindi ? "kn" : "hi";
}

/** Reads text aloud in the language it is written in. Uses the browser's own voice if it has one for this language, otherwise asks the backend. */
export async function speak(text: string) {
    if (typeof window === "undefined") return;
    const lang = languageOf(text);
    quiet();
    const voice = window.speechSynthesis?.getVoices().find((v) => v.lang.startsWith(lang));
    if (voice || lang === "en") {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = `${lang}-IN`;
        if (voice && lang !== "en") utterance.voice = voice;
        utterance.rate = 0.9;                             // a little slower for elderly listeners
        window.speechSynthesis?.speak(utterance);
        return;
    }
    if (!getToken()) return;                              // the online voice is only for signed-in people
    try {
        const response = await fetch(`${API_BASE}/voice/speak`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({ text: text.slice(0, 1500) }),
        });
        if (!response.ok) return;                         // no sound, the text is still on the screen
        const url = URL.createObjectURL(await response.blob());
        playing = new Audio(url);
        playing.onended = () => URL.revokeObjectURL(url);
        await playing.play();
    } catch { /* offline, or the browser blocked sound before the first tap */ }
}
