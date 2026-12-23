"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 60;
// First one the browser can record: Chrome, Edge and Firefox use WebM, Safari uses MP4.
const FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

export const canRecord = () =>
  typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/**
 * Records one short voice question. `onAudio` gets the recording when `finish` is called
 * or the time limit is reached; `cancel` throws it away. The microphone is released
 * as soon as recording stops.
 */
export function useRecorder(onAudio: (audio: Blob) => void, onDenied: () => void) {
  const [state, setState] = useState<"off" | "asking" | "on">("off");
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<{ recorder: MediaRecorder; stream: MediaStream; timer: ReturnType<typeof setInterval>; keep: boolean } | null>(null);
  const request = useRef(0); // guards against a permission prompt answered after cancel

  const stop = useCallback((keep: boolean) => {
    request.current += 1;
    const r = rec.current;
    rec.current = null;
    setState("off");
    if (!r) return;
    clearInterval(r.timer);
    r.keep = keep;
    if (r.recorder.state !== "inactive") r.recorder.stop();
    r.stream.getTracks().forEach((t) => t.stop());
  }, []);

  const start = useCallback(async () => {
    if (rec.current) return;
    const id = ++request.current;
    setState("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      if (id === request.current) {
        setState("off");
        onDenied();
      }
      return;
    }
    if (id !== request.current) return stream.getTracks().forEach((t) => t.stop());

    const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    const parts: Blob[] = [];
    const t0 = performance.now();
    const timer = setInterval(() => {
      const s = (performance.now() - t0) / 1000;
      setSeconds(Math.floor(s));
      if (s >= MAX_SECONDS) stop(true);
    }, 250);
    const current = { recorder, stream, timer, keep: false };
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    recorder.onstop = () => { if (current.keep) onAudio(new Blob(parts, { type: recorder.mimeType.split(";")[0] })); };
    rec.current = current;
    setSeconds(0);
    setState("on");
    recorder.start();
  }, [onAudio, onDenied, stop]);

  useEffect(() => () => stop(false), [stop]);

  return { state, seconds, start, finish: () => stop(true), cancel: () => stop(false) };
}
