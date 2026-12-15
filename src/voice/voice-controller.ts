import { invoke } from "@tauri-apps/api/core";
import type { ActionPlanEnvelope } from "../actions/schema";
import type { ExecutionRunReport } from "../agent/orchestrator";

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export type VoiceInputBackend = "speech-recognition" | "media-recorder" | "unavailable";

export interface VoiceCallbacks {
  onInterim(transcript: string): void;
  onFinal(transcript: string): void;
  onError(message: string): void;
  onListeningChange(listening: boolean): void;
  onTranscribingChange?: (transcribing: boolean) => void;
}

export type VoiceDecision = "approve" | "cancel" | "ambiguous";

const APPROVE_PHRASES = new Set([
  "approve",
  "approved",
  "execute",
  "yes",
  "yes please",
  "yes execute",
  "confirm",
  "run",
  "run it",
  "go ahead",
  "do it",
  "start",
  "proceed",
]);

const CANCEL_PHRASES = new Set([
  "cancel",
  "no",
  "stop",
  "discard",
  "abort",
  "never mind",
  "nevermind",
  "don't run",
  "do not run",
]);

/**
 * Parses a spoken confirmation transcript strictly so ambiguous audio never triggers execution.
 */
export function parseVoiceDecision(transcript: string): VoiceDecision {
  const normalized = transcript
    .trim()
    .toLowerCase()
    .replace(/[.!?,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return "ambiguous";
  if (CANCEL_PHRASES.has(normalized)) return "cancel";
  if (APPROVE_PHRASES.has(normalized)) return "approve";
  return "ambiguous";
}

export function summarizePlanForSpeech(plan: ActionPlanEnvelope): string {
  const count = plan.actions.length;
  const actionWord = count === 1 ? "action" : "actions";
  return `${plan.summary} ${count} ${actionWord} ready. Say Approve to execute, or Cancel to discard.`;
}

export function summarizeExecutionForSpeech(report: ExecutionRunReport): string {
  const completed = report.steps.filter((s) => s.status === "completed").length;
  const failed = report.steps.filter((s) => s.status === "failed").length;
  switch (report.outcome) {
    case "completed":
      return `Done. Completed all ${completed} action${completed === 1 ? "" : "s"}.`;
    case "partial_failure":
      return `Completed ${completed} action${completed === 1 ? "" : "s"}, and ${failed} failed.`;
    case "cancelled":
      return `Execution cancelled. Completed ${completed} action${completed === 1 ? "" : "s"} before stopping.`;
    case "failed":
      return `Execution failed. ${report.steps[0]?.detail ?? "Please review the error details."}`;
  }
}

/**
 * Encodes mono Float32 PCM samples into a standard 16-bit PCM WAV byte buffer.
 */
export function encodePcm16Wav(samples: Float32Array, sampleRate: number): Uint8Array {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export interface SpeechSynthesisBackend {
  speak(text: string): Promise<void>;
  stop(): void;
  isSupported(): boolean;
}

/**
 * Browser/WebView2 Text-to-Speech controller using `window.speechSynthesis`.
 */
export class VoiceSpeaker implements SpeechSynthesisBackend {
  private readonly synth: SpeechSynthesis | null;

  constructor(customSynth?: SpeechSynthesis | null) {
    if (customSynth !== undefined) {
      this.synth = customSynth;
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      this.synth = window.speechSynthesis;
    } else {
      this.synth = null;
    }
  }

  isSupported(): boolean {
    return this.synth !== null && typeof SpeechSynthesisUtterance !== "undefined";
  }

  stop(): void {
    this.synth?.cancel();
  }

  speak(text: string): Promise<void> {
    const clean = text.trim();
    if (!clean || !this.isSupported() || !this.synth) {
      return Promise.resolve();
    }

    this.synth.cancel();

    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.03;
      utterance.pitch = 1.0;

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      setTimeout(finish, Math.max(3000, Math.min(12000, clean.length * 80)));

      this.synth!.speak(utterance);
    });
  }
}

export type AudioTranscriberFn = (
  audioBase64: string,
  mimeType: string,
) => Promise<{ text: string; providerId: string }>;

/**
 * Click-to-talk / Voice Mode speech input controller.
 * On Windows Tauri WebView2, prefers MediaRecorder -> WAV -> Rust transcriber (Groq/Gemini/Windows offline)
 * because WebView2's built-in SpeechRecognition throws `network` errors without Edge cloud keys.
 */
export class VoiceController {
  private readonly ctor: SpeechRecognitionConstructor | null;
  private readonly transcriber: AudioTranscriberFn | null;
  private readonly preferMediaRecorder: boolean;
  private speechRecognitionBlocked = false;
  private recognition: SpeechRecognitionLike | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private monitorTimer: ReturnType<typeof setInterval> | null = null;
  private audioCtx: AudioContext | null = null;
  private listening = false;
  private aborted = false;

  constructor(options?: {
    speechCtor?: SpeechRecognitionConstructor | null;
    transcriber?: AudioTranscriberFn | null;
    preferMediaRecorder?: boolean;
  }) {
    if (options && "speechCtor" in options) {
      this.ctor = options.speechCtor ?? null;
    } else {
      this.ctor = resolveBrowserSpeechCtor();
    }

    if (options && "transcriber" in options) {
      this.transcriber = options.transcriber ?? null;
    } else {
      this.transcriber = defaultTauriTranscriber;
    }

    this.preferMediaRecorder =
      options?.preferMediaRecorder ?? (isTauriRuntime() && isMediaRecorderSupported());
  }

  getBackend(): VoiceInputBackend {
    const canMedia = isMediaRecorderSupported() && Boolean(this.transcriber);
    // In Windows Tauri WebView2, browser SpeechRecognition always throws `network`; never select it.
    if (isTauriRuntime()) {
      return canMedia ? "media-recorder" : "unavailable";
    }
    if ((this.preferMediaRecorder || this.speechRecognitionBlocked) && canMedia) {
      return "media-recorder";
    }
    if (this.ctor && !this.speechRecognitionBlocked) return "speech-recognition";
    if (canMedia) return "media-recorder";
    return "unavailable";
  }

  isSupported(): boolean {
    return this.getBackend() !== "unavailable";
  }

  isListening(): boolean {
    return this.listening;
  }

  startClickToTalk(callbacks: VoiceCallbacks): boolean {
    const backend = this.getBackend();
    if (backend === "unavailable") {
      callbacks.onError("Voice input is unavailable in this runtime. Use text input instead.");
      return false;
    }

    if (this.listening) {
      this.stop();
      return false;
    }

    this.aborted = false;

    if (backend === "speech-recognition" && this.ctor) {
      return this.startWebSpeech(this.ctor, callbacks);
    }

    void this.startMediaRecorderCapture(callbacks);
    return true;
  }

  private startWebSpeech(
    Ctor: SpeechRecognitionConstructor,
    callbacks: VoiceCallbacks,
  ): boolean {
    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    let fellBackToMedia = false;

    recognition.onresult = (event) => {
      let interim = "";
      let finalText = "";
      for (let i = 0; i < event.results.length; i++) {
        const item = event.results[i];
        const phrase = item?.[0]?.transcript ?? "";
        if (item?.isFinal) {
          finalText += phrase;
        } else {
          interim += phrase;
        }
      }
      if (interim.trim()) {
        callbacks.onInterim(interim.trim());
      }
      if (finalText.trim()) {
        callbacks.onFinal(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      this.listening = false;
      this.recognition = null;
      if (
        !this.aborted &&
        (event.error === "network" || event.error === "service-not-allowed") &&
        isMediaRecorderSupported() &&
        this.transcriber
      ) {
        fellBackToMedia = true;
        this.speechRecognitionBlocked = true;
        void this.startMediaRecorderCapture(callbacks);
        return;
      }
      callbacks.onListeningChange(false);
      if (!this.aborted) {
        callbacks.onError(mapSpeechError(event.error));
      }
    };

    recognition.onend = () => {
      if (fellBackToMedia) return;
      this.listening = false;
      this.recognition = null;
      callbacks.onListeningChange(false);
    };

    this.recognition = recognition;
    this.listening = true;
    callbacks.onListeningChange(true);

    try {
      recognition.start();
      return true;
    } catch (err) {
      this.listening = false;
      this.recognition = null;
      callbacks.onListeningChange(false);
      callbacks.onError(err instanceof Error ? err.message : "Failed to start microphone capture.");
      return false;
    }
  }

  private async startMediaRecorderCapture(callbacks: VoiceCallbacks): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      this.mediaStream = stream;
      this.mediaRecorder = recorder;
      this.listening = true;
      callbacks.onListeningChange(true);
      callbacks.onInterim("Listening... speak clearly (auto-stops on pause or click Stop Mic).");

      this.startSilenceDetector(stream, () => {
        if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
          this.mediaRecorder.stop();
        }
      });

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = async () => {
        this.cleanupMedia();
        this.listening = false;
        callbacks.onListeningChange(false);

        if (this.aborted || chunks.length === 0 || !this.transcriber) {
          return;
        }

        callbacks.onTranscribingChange?.(true);
        try {
          const blob = new Blob(chunks, { type: mimeType });
          const payload = await convertBlobToWavOrRawBase64(blob, mimeType);
          const result = await this.transcriber(payload.base64, payload.mimeType);
          if (result.text.trim()) {
            callbacks.onFinal(result.text.trim());
          } else {
            callbacks.onError("No speech detected in recording.");
          }
        } catch (err) {
          callbacks.onError(parseErrorMessage(err));
        } finally {
          callbacks.onTranscribingChange?.(false);
        }
      };

      recorder.start();
    } catch (err) {
      this.cleanupMedia();
      this.listening = false;
      callbacks.onListeningChange(false);
      callbacks.onError(parseErrorMessage(err));
    }
  }

  private startSilenceDetector(stream: MediaStream, onDone: () => void): void {
    try {
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const data = new Uint8Array(analyser.fftSize);
      const startedAt = Date.now();
      let heardSpeechAt = 0;
      let lastVoiceAt = 0;

      this.monitorTimer = setInterval(() => {
        const now = Date.now();
        if (now - startedAt > 12_000) {
          onDone();
          return;
        }

        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const v = ((data[i] ?? 128) - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);

        if (rms > 0.025) {
          if (heardSpeechAt === 0) heardSpeechAt = now;
          lastVoiceAt = now;
        } else if (heardSpeechAt > 0 && now - lastVoiceAt > 1400) {
          onDone();
        } else if (heardSpeechAt === 0 && now - startedAt > 6500) {
          onDone();
        }
      }, 120);
    } catch {
      // If Web Audio analyser fails, manual Stop Mic remains active.
    }
  }

  stop(): void {
    if (this.recognition && this.listening) {
      this.recognition.stop();
    }
    if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
      this.mediaRecorder.stop();
    }
  }

  abort(): void {
    this.aborted = true;
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state === "recording") {
      this.mediaRecorder.stop();
    }
    this.cleanupMedia();
    this.listening = false;
  }

  private cleanupMedia(): void {
    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
  }
}

async function convertBlobToWavOrRawBase64(
  blob: Blob,
  fallbackMime: string,
): Promise<{ base64: string; mimeType: string }> {
  try {
    const AudioCtx = window.AudioContext;
    if (AudioCtx) {
      const arrayBuf = await blob.arrayBuffer();
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        const targetRate = 16_000;
        const offline = new OfflineAudioContext(
          1,
          Math.max(1, Math.ceil(decoded.duration * targetRate)),
          targetRate,
        );
        const src = offline.createBufferSource();
        src.buffer = decoded;
        src.connect(offline.destination);
        src.start(0);
        const rendered = await offline.startRendering();
        const wavBytes = encodePcm16Wav(rendered.getChannelData(0), targetRate);
        return { base64: uint8ToBase64(wavBytes), mimeType: "audio/wav" };
      } finally {
        await ctx.close().catch(() => {});
      }
    }
  } catch {
    // Fall back to original recorded blob format.
  }

  return { base64: await blobToBase64(blob), mimeType: fallbackMime };
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function defaultTauriTranscriber(
  audioBase64: string,
  mimeType: string,
): Promise<{ text: string; providerId: string }> {
  if (!isTauriRuntime()) {
    throw new Error("Desktop runtime required for audio transcription.");
  }
  return invoke<{ text: string; providerId: string }>("transcribe_voice_audio", {
    audioBase64,
    mimeType,
    preferredProvider: null,
  });
}

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined"
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio bytes."));
    reader.readAsDataURL(blob);
  });
}

function resolveBrowserSpeechCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function parseErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : String(err);
  try {
    const parsed = JSON.parse(raw) as { message?: string };
    if (parsed.message) return parsed.message;
  } catch {
    // plain string
  }
  return raw || "Voice capture failed. Use text input to continue.";
}

function mapSpeechError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. You can continue using text input.";
    case "no-speech":
      return "No speech detected. Try again or type your request.";
    case "audio-capture":
      return "No microphone was detected on this device.";
    case "network":
      return "Browser speech service hit a network error. Configure a Groq/Gemini key or use desktop offline audio fallback.";
    default:
      return `Voice capture stopped (${code}). Use text input to continue.`;
  }
}
