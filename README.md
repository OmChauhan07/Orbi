# ORBI

> Open-source, model-agnostic, desktop-first AI browser agent for Windows + Google Chrome.

ORBI is a standalone Windows desktop application built with **Tauri 2 (Rust)** and **TypeScript + Zod**. It places a compact, draggable, always-on-top floating orb on your desktop that expands into an assistant panel where you can request Chrome tasks, inspect and approve the exact validated action plan, and watch verified execution step by step.

## Implemented Capabilities (V1)
- **Floating Orb & Desktop Shell:** Transparent, frameless, always-on-top orb with persisted screen position, keyboard navigation (`Enter`/`Space` to toggle, `Escape` to collapse, arrow keys on the `Move` handle), system tray menu (`Show / Hide ORBI`, `Open Assistant Panel`, `Quit ORBI`), and clean exit.
- **Bring-Your-Own-Model (BYOM):** Provider-neutral `LLMProvider` contract supporting:
  - **Mock Provider** (offline deterministic planning & testing)
  - **Google Gemini** (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`) via Rust trusted layer
  - **Groq** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `meta-llama/llama-4-scout-17b-16e-instruct`) via Rust trusted layer
  - **Local OpenAI-Compatible adapter** (`OpenAICompatibleLocalProvider`) ready for Ollama / local endpoints
- **Strict V1 Safety & Approval Gate:**
  - Runtime Zod + Rust validation allowing ONLY `open_tab`, `search_web`, and `close_ORBI_tab` (max 5 actions, unique IDs, `http:`/`https:` URLs only).
  - Mandatory plan review and explicit **Approve & Execute** confirmation before any browser action runs, plus mid-run **Cancel Execution**.
  - `close_ORBI_tab` only closes tab IDs created and tracked by ORBI in the current session.
- **Local Chrome CDP Driver:** Launches and controls Google Chrome on Windows via direct localhost Chrome DevTools Protocol (`127.0.0.1`) with an isolated ORBI profile directory, verifying tab state after every action.
- **Credentials & Privacy:** API keys are resolved in Rust from Windows Credential Manager (`keyring`) or a gitignored local `.env` file (`GEMINI_API_KEY`, `GROQ_API_KEY`)—never bundled into the frontend or logged.
- **Interactive Voice Mode & Audio:** User-initiated **Voice Mode** and **Mic** input (Web Speech API with automatic `MediaRecorder` -> Rust Groq Whisper / Gemini audio transcription fallback in WebView2), spoken plan/result feedback via Text-to-Speech, voice confirmation (`"Approve"` / `"Cancel"`), first-use privacy consent, active mic indicator, and full text fallback.

## Quick Start

1. Copy `.env.example` to `.env` (optional—or enter keys inside ORBI's **Settings** tab to store them in Windows Credential Manager):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Install dependencies and run verification checks:
   ```powershell
   npm install
   npm run check
   cargo test --manifest-path src-tauri/Cargo.toml
   ```
3. Launch the desktop app in development mode or build the Windows release executable:
   ```powershell
   npm run tauri dev
   npm run tauri -- build --no-bundle
   ```
   Release binary output: `src-tauri/target/release/orbi.exe`

## Documentation
- [Project Specification](./docs/ORBI_PROJECT_SPEC.md)
- [Human Setup Manual](./docs/ORBI_SETUP_MANUAL.md)
- [Phase 0 Chrome Driver Decision](./docs/PHASE_0_DRIVER_DECISION.md)
- [Project Progress](./docs/PROJECT_PROGRESS.md)
- [Agent Prompt Log](./docs/AGENT_PROMPT_LOG.md)
- [Installed Skills Reference](./docs/skills.md)
- [Agent Rules](./AGENTS.md)
