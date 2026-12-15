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

export interface VoiceCallbacks {
  onInterim(transcript: string): void;
  onFinal(transcript: string): void;
  onError(message: string): void;
  onListeningChange(listening: boolean): void;
}

/**
 * Click-to-talk / push-to-talk speech input helper.
 * Never activates background or wake-word listening (FR-022, FR-023).
 */
export class VoiceController {
  private readonly ctor: SpeechRecognitionConstructor | null;
  private recognition: SpeechRecognitionLike | null = null;
  private listening = false;

  constructor(customCtor?: SpeechRecognitionConstructor | null) {
    if (customCtor !== undefined) {
      this.ctor = customCtor;
    } else {
      this.ctor = resolveBrowserSpeechCtor();
    }
  }

  isSupported(): boolean {
    return this.ctor !== null;
  }

  isListening(): boolean {
    return this.listening;
  }

  startClickToTalk(callbacks: VoiceCallbacks): boolean {
    if (!this.ctor) {
      callbacks.onError("Voice input is unavailable in this WebView runtime. Use text input instead.");
      return false;
    }

    if (this.listening) {
      this.stop();
      return false;
    }

    const recognition = new this.ctor();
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
      callbacks.onError(mapSpeechError(event.error));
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

  stop(): void {
    if (this.recognition && this.listening) {
      this.recognition.stop();
    }
  }

  abort(): void {
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }
    this.listening = false;
  }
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
