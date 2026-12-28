import { useRef, useState } from "react";
import { startRecording, transcribe } from "@/lib/voice";

/** One button for speaking: first press records, second press returns the words. Show the error with t(error).
 * With "/voice/values" it also returns the health values that were said. */
export function useListen(
  onText: (text: string, values: Record<string, number>) => void | Promise<void>,
  endpoint: "/voice/transcribe" | "/voice/values" = "/voice/transcribe",
) {
  const [state, setState] = useState<"idle" | "listening" | "working">("idle");
  const [error, setError] = useState("");
  const stop = useRef<null | (() => Promise<Blob>)>(null);

  const press = async () => {
    setError("");
    if (state === "idle") {
      try {
        stop.current = await startRecording();
        setState("listening");
      } catch {
        setError("Please allow the microphone.");
      }
      return;
    }
    if (state !== "listening") return;
    setState("working");
    try {
      const { text, values } = await transcribe(await stop.current!(), endpoint);
      await onText(text, values ?? {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setState("idle");
    }
  };
  /** Stops the microphone and throws the recording away. */
  const cancel = () => {
    if (state !== "listening") return;
    stop.current?.();
    setState("idle");
  };
  return { state, error, press, cancel };
}
