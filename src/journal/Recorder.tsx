import { useKeys } from "../app/Keys";
import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { client } from "../lib/supabase/client";

const maxSeconds = 29;
type Phase = "idle" | "permission" | "recording" | "ready" | "sending";
export function Recorder({
  onText,
  onActive,
}: {
  onText: (text: string) => void;
  onActive: (value: boolean) => void;
}) {
  const { keys, manage } = useKeys();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, report] = useState("");
  const [seconds, time] = useState(0);
  const [clip, store] = useState<Blob>();
  const meter = useRef<HTMLCanvasElement>(null);
  const session = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  useEffect(() => () => session.current?.abort(), []);
  function reset(message = "") {
    session.current?.abort();
    session.current = null;
    recorder.current = null;
    store(undefined);
    setPhase("idle");
    onActive(false);
    report(message);
  }
  async function record() {
    report("");
    const mime =
      typeof MediaRecorder !== "undefined" &&
      [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mime || !navigator.mediaDevices?.getUserMedia)
      return report(
        "Recording is unavailable here. You can type your reflection.",
      );
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setPhase("permission");
    onActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((t) => t.stop());
      if (signal.aborted) {
        release();
        return;
      }
      signal.addEventListener("abort", release, { once: true });
      const capture = new MediaRecorder(stream, { mimeType: mime });
      recorder.current = capture;
      const chunks: Blob[] = [];
      let ctx: AudioContext | undefined;
      let frame = 0;
      const start = performance.now();
      const stop = () => {
        if (capture.state === "recording") capture.stop();
      };
      const tick = setInterval(
        () =>
          time(
            Math.min(
              maxSeconds,
              Math.floor((performance.now() - start) / 1000),
            ),
          ),
        200,
      );
      const limit = setTimeout(stop, maxSeconds * 1000);
      const cleanup = () => {
        clearInterval(tick);
        clearTimeout(limit);
        cancelAnimationFrame(frame);
        if (ctx && ctx.state !== "closed") void ctx.close();
        release();
      };
      signal.addEventListener(
        "abort",
        () => {
          stop();
          cleanup();
        },
        { once: true },
      );
      capture.ondataavailable = (e) => {
        if (!signal.aborted && e.data.size) chunks.push(e.data);
      };
      capture.onerror = () => {
        if (!signal.aborted)
          reset("Recording stopped unexpectedly. Try again or type instead.");
      };
      capture.onstop = () => {
        if (signal.aborted) return;
        cleanup();
        const audio = new Blob(chunks, { type: mime.split(";")[0] });
        chunks.length = 0;
        if (!audio.size || audio.size > 4194304)
          return reset(
            "No usable recording. Try a shorter note or type instead.",
          );
        store(audio);
        setPhase("ready");
      };
      capture.start();
      time(0);
      setPhase("recording");
      try {
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const samples = new Uint8Array(analyser.frequencyBinCount);
        const draw = () => {
          const surface = meter.current?.getContext("2d");
          if (surface) {
            analyser.getByteFrequencyData(samples);
            surface.clearRect(0, 0, 240, 40);
            surface.fillStyle = "#205b48";
            for (let i = 0; i < 40; i++) {
              const level = Math.max(3, samples[i * 2] / 7);
              surface.fillRect(i * 6, 20 - level / 2, 4, level);
            }
          }
          frame = requestAnimationFrame(draw);
        };
        draw();
      } catch {
        /* The timer remains available when Web Audio is unsupported. */
      }
    } catch {
      if (!signal.aborted)
        reset(
          "Microphone unavailable. Check permissions or type your reflection.",
        );
    }
  }
  async function transcribe() {
    const current = session.current;
    if (!current || !clip) return;
    setPhase("sending");
    try {
      const auth = await client!.auth.getSession();
      if (current.signal.aborted) return;
      const token = auth.data.session?.access_token;
      if (!token) return reset("Sign in again to use voice.");
      const response = await fetch("/api/journal/transcribe", {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + token,
          "X-Sarvam-Key": keys.Sarvam,
          "X-Request-ID": crypto.randomUUID(),
        },
        body: clip,
        signal: AbortSignal.any([current.signal, AbortSignal.timeout(40000)]),
      });
      const data = await response.json();
      if (current.signal.aborted) return;
      if (!response.ok || !data.transcript)
        return reset(
          data.error === "invalid"
            ? "No clear speech detected. Try again or type."
            : response.status === 429
              ? "Voice limit reached. Type instead or try later."
              : "Transcription unavailable. Try recording again or type instead.",
        );
      reset();
      onText(data.transcript);
    } catch {
      if (!current.signal.aborted)
        reset("Transcription interrupted. Try again or type instead.");
    }
  }
  return (
    <div className="voice">
      {phase === "idle" && (
        <>
          <p>
            Record up to {maxSeconds} seconds in English, Hindi or Hinglish.
          </p>
          <button
            type="button"
            onClick={() => (keys.Sarvam ? record() : manage("Sarvam"))}
          >
            <Mic /> Start recording
          </button>
        </>
      )}
      {phase === "permission" && (
        <p role="status">Waiting for microphone permission…</p>
      )}
      {phase === "recording" && (
        <>
          <strong>0:{String(seconds).padStart(2, "0")} / 0:29</strong>
          <canvas aria-hidden="true" ref={meter} width={240} height={40} />
          <button
            type="button"
            onClick={() => {
              if (recorder.current?.state === "recording")
                recorder.current.stop();
            }}
          >
            <Square /> Stop recording
          </button>
        </>
      )}
      {phase === "ready" && (
        <>
          <p>
            Transcribe sends this clip to Sarvam. SkillScape discards the audio
            after processing.
          </p>
          <button type="button" onClick={transcribe}>
            Transcribe
          </button>
        </>
      )}
      {phase === "sending" && <p role="status">Transcribing…</p>}
      {phase !== "idle" && (
        <button type="button" className="plain" onClick={() => reset()}>
          Cancel recording
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
