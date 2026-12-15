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
      // Guard against engines that omit onend
      setTimeout(finish, Math.max(4000, Math.min(20000, clean.length * 90)));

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
 * Uses Web Speech API when available, or falls back to MediaRecorder + Rust cloud transcription.
 * Never activates background or wake-word listening (FR-022, FR-023).
 */
export class VoiceController {
  private readonly ctor: SpeechRecognitionConstructor | null;
  private readonly transcriber: AudioTranscriberFn | null;
  private recognition: SpeechRecognitionLike | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private listening = false;
  private aborted = false;

  constructor(options?: {
    speechCtor?: SpeechRecognitionConstructor | null;
    transcriber?: AudioTranscriberFn | null;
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
  }

  getBackend(): VoiceInputBackend {
    if (this.ctor) return "speech-recognition";
    if (isMediaRecorderSupported() && this.transcriber) return "media-recorder";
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
      callbacks.onListeningChange(false);
      if (!this.aborted) {
        callbacks.onError(mapSpeechError(event.error));
      }
    };

    recognition.onend = () => {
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
      callbacks.onInterim("Recording audio... click Stop Mic when done.");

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
          const base64 = await blobToBase64(blob);
          const result = await this.transcriber(base64, mimeType);
          if (result.text.trim()) {
            callbacks.onFinal(result.text.trim());
          } else {
            callbacks.onError("No speech detected in recording.");
          }
        } catch (err) {
          callbacks.onError(
            err instanceof Error ? err.message : "Audio transcription failed. Check your Groq/Gemini key.",
          );
        } finally {
          callbacks.onTranscribingChange?.(false);
        }
      };

      recorder.start();
    } catch (err) {
      this.cleanupMedia();
      this.listening = false;
      callbacks.onListeningChange(false);
      callbacks.onError(
        err instanceof Error
          ? err.message
          : "Microphone access denied. You can continue using text input.",
      );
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
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
  }
}

async function defaultTauriTranscriber(
  audioBase64: string,
  mimeType: string,
): Promise<{ text: string; providerId: string }> {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) {
    throw new Error("Desktop runtime required for cloud audio transcription.");
  }
  return invoke<{ text: string; providerId: string }>("transcribe_voice_audio", {
    audioBase64,
    mimeType,
    preferredProvider: null,
  });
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

function mapSpeechError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. You can continue using text input.";
    case "no-speech":
      return "No speech detected. Try again or type your request.";
    case "audio-capture":
      return "No microphone was detected on this device.";
    default:
      return `Voice capture stopped (${code}). Use text input to continue.`;
  }
}
