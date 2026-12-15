# ORBI — Agent Prompt Log

Durable ledger of substantive instructions, scope decisions, and corrections given to coding agents for ORBI work. Secrets must never be recorded here.

---

## P-001 — Create `docs/skills.md`, `.gitignore`, analyze repo files, and propose execution plan
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Pre-Phase 0; Section 5.3, Section 13
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> now create a skills.md file in the docs folder which consist of the descriptions of all the installed skills and with the reasons of what for to use it. also create a .gitignore for this and also analyze the other currently availble files in this folder and once done with it provide me with the plan to execute.

### Outcome
- Created `docs/skills.md` cataloging all 159 installed skills (15 built-in + 12 skill-bearing plugins) with descriptions and usage guidance.
- Created `.gitignore` tailored to ORBI's Tauri 2 / Rust / Node / Chrome automation stack.
- Analyzed `docs/ORBI_PROJECT_SPEC.md`, verified local Windows toolchain (`node`, `npm`, `rustc`, `cargo`, VS C++ Build Tools, WebView2, Chrome, Git), and presented a phased execution plan.

### Files / evidence
- `docs/skills.md`
- `.gitignore`

---

## P-002 — Identify required missing info, tools, or file modifications
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Pre-Phase 0; Phase 0–5 readiness
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> if you are required with any information or any files modifications like add api or this tool is not found then provide me with their names to set it up for you.

### Outcome
- Verified local prerequisites (`node v24.11.1`, `npm 11.19.1`, `rustc 1.100.1`, `cargo 1.100.1`, Visual Studio 18 Community C++ tools, WebView2 `158.0.4370.61`, Chrome, Git).
- Reported missing global tools (`cargo-tauri` / `@tauri-apps/cli`, `pnpm`), future phase API keys (Gemini in Phase 2, Groq in Phase 4), missing governance/tracking files, and initial configuration decisions.

### Files / evidence
- Verified via local shell check.

---

## P-003 — Begin early phases
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Pre-Phase 0, Phase 0; NFR-001, NFR-002, FR-001–FR-003, FR-011–FR-016
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> start with the early  phases.

### Outcome
- Completed Pre-Phase 0 (`AGENTS.md`, `.agents/rules/orbi-security.md`, `docs/ORBI_SETUP_MANUAL.md`, `docs/AGENT_PROMPT_LOG.md`, `docs/PROJECT_PROGRESS.md`, `README.md`) and Phase 0 scaffold (`package.json`, `src/`, `src-tauri/`, `tests/`, `docs/PHASE_0_DRIVER_DECISION.md`).
- Ran Phase 0 Chrome-driver spike against local `Chrome/160.0.8195.19` and selected direct Rust-managed localhost CDP.

### Files / evidence
- `AGENTS.md`, `.agents/rules/orbi-security.md`, `README.md`, `docs/PHASE_0_DRIVER_DECISION.md`
- `src-tauri/*`, `src/*`, `tests/*`

---

## P-004 — Complete Phases 1–5 until working app is ready and prompt for `.env` API keys
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Phases 1–5; FR-001–FR-023, NFR-001–NFR-011
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> /goal let's go for the next phases and keep working till the working apps is ready, you can add any skills and any multi-agent for this you want you have all the permission just ask when to add the llm api in the .env so that i can add it manually.

### Outcome
- Implemented Phases 1–5:
  - Phase 1: Orb visual states, expanded 3-tab assistant panel (`Assistant`, `History`, `Settings`), system tray icon/menu (`hide_to_tray`, `quit_orbi`), keyboard controls, `MockProvider`, `MockBrowserDriver`, `OrbiOrchestrator` (approval gate, cancellation, timeouts, 1-step repair), `OrbiLocalStore` (bounded history + clear).
  - Phase 2: Rust `gemini.rs` adapter (`x-goog-api-key`, structured JSON schema), `credentials.rs` (`keyring` Windows Credential Manager + `.env` fallback via `dotenvy`, `.env.example`), masked status reporting.
  - Phase 3: Rust `browser/cdp.rs` manager (isolated ORBI Chrome profile, loopback `.no_proxy()`, `open_tab`, `search_web`, session-owned `close_ORBI_tab`, `/json/list` verification) + live headless Chrome CDP test.
  - Phase 4: Rust `groq.rs` adapter + `OpenAICompatibleLocalProvider` extensibility + cross-provider error/normalization tests.
  - Phase 5: Click-to-talk `VoiceController` with consent dialog and active mic banner, `security-audit.test.ts`, CSS `[hidden]` fix caught by browser E2E subagent, and release binary build (`src-tauri/target/release/orbi.exe`).
- Verified all checks post-final-edit (`tsc`, `eslint`, 23 Vitest tests, 11 Rust tests, `tauri build --no-bundle`, and browser E2E UI verification). Ready for user to populate `.env` with `GEMINI_API_KEY` / `GROQ_API_KEY` for live cloud testing.

### Files / evidence
- `.env.example`, `README.md`, `index.html`, `src/styles.css`, `src/main.ts`
- `src/actions/driver.ts`, `src/actions/mock-driver.ts`, `src/actions/tauri-driver.ts`, `src/agent/orchestrator.ts`
- `src/providers/types.ts`, `src/providers/mock-provider.ts`, `src/providers/tauri-provider.ts`
- `src/orb/orb-controller.ts`, `src/storage/local-store.ts`, `src/voice/voice-controller.ts`
- `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/credentials.rs`, `src-tauri/src/providers/*`, `src-tauri/src/browser/*`
- `tests/integration/orchestrator.test.ts`, `tests/unit/providers-and-storage.test.ts`, `tests/unit/security-audit.test.ts`

---

## P-005 — Multi-target tab splitting and safe desktop app scanning/launch (V1.1)
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Section 16 (V1.1 Scope Addendum); `open_tab`, `search_web`, `open_desktop_app`
- **Status:** Completed
- **Prompt type:** Summarized user instruction + owner clarifications

### Prompt
> Fix multi-target web commands such as "open supabase, firebase in a different tab." so ORBI counts targets and opens separate tabs/searches instead of searching the entire prompt sentence, and add safe desktop app scanning (visible Windows apps/windows without screenshots or arbitrary input injection) plus allowlisted desktop app launching (`open_desktop_app`), updating MockProvider as well as Gemini/Groq instructions.

### Outcome
- Updated `AGENTS.md`, `.agents/rules/orbi-security.md`, and `docs/ORBI_PROJECT_SPEC.md` (Section 16) with the approved V1.1 desktop app scan & static allowlist rules.
- Added `src-tauri/src/desktop/mod.rs` using Win32 `EnumWindows` / `QueryFullProcessImageNameW` to scan visible desktop apps without screenshots and launch/focus strictly allowlisted apps (`chrome`, `vscode`, `notepad`, `calculator`, `terminal`, `explorer`, `edge`).
- Added `open_desktop_app` to `src/actions/schema.ts`, `BrowserDriver`, `TauriBrowserDriver`, `MockBrowserDriver`, `OrbiOrchestrator`, and Gemini's `responseSchema`.
- Upgraded `MockProvider` (`extractMultiTargets`, expanded official service URLs including `supabase` and `firebase`, per-target search fallback) and `V1_SYSTEM_INSTRUCTION` so multi-target commands count targets and emit separate actions.
- Added live Screen Apps scan readout in `index.html` / `src/main.ts` and new unit/integration tests.

### Files / evidence
- `AGENTS.md`, `.agents/rules/orbi-security.md`, `docs/ORBI_PROJECT_SPEC.md`
- `src-tauri/Cargo.toml`, `src-tauri/src/desktop/mod.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/providers/mod.rs`, `src-tauri/src/providers/gemini.rs`
- `index.html`, `src/main.ts`, `src/actions/schema.ts`, `src/actions/driver.ts`, `src/actions/mock-driver.ts`, `src/actions/tauri-driver.ts`, `src/agent/orchestrator.ts`, `src/providers/types.ts`, `src/providers/mock-provider.ts`, `src/providers/tauri-provider.ts`
- `tests/unit/schema.test.ts`, `tests/integration/orchestrator.test.ts`

---

## P-006 — Persist Git push-per-phase/change workflow rule
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Section 9.1, Section 13; `AGENTS.md`
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> also git push after each given change or phases.

### Outcome
- Added the Git commit-and-push cadence rule to `AGENTS.md` Section 3 so verified changes are committed and pushed to `origin/main` after each completed phase or user-requested change.

### Files / evidence
- `AGENTS.md`, `docs/AGENT_PROMPT_LOG.md`

---

## P-007 — Add full interactive Voice Mode (STT fallback, TTS, and voice confirmation)
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Phase 5; FR-010, FR-022, FR-023
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> also add voice mode in this as well for interactions and all.

### Outcome
- Upgraded `src/voice/voice-controller.ts` with dual STT backends (browser `SpeechRecognition` + `MediaRecorder` fallback to Rust `transcribe_voice_audio`), `VoiceSpeaker` (`window.speechSynthesis` TTS), `parseVoiceDecision` (`"Approve"` / `"Cancel"`), and speech summaries for plans and execution outcomes.
- Added Rust `transcribe_voice_audio` in `src-tauri/src/lib.rs`, `providers/groq.rs` (`whisper-large-v3-turbo` multipart upload), and `providers/gemini.rs` (`gemini-2.5-flash` `inlineData`).
- Wired **Voice Mode: Off / On**, **Mic**, **Exit Voice Mode**, and **Voice Mode & Audio** settings (`Speak plans and results aloud`, `Auto-listen for Approve/Cancel`, `Test Voice Output`) in `index.html`, `src/styles.css`, `src/storage/local-store.ts`, and `src/main.ts`.
- Added unit tests for voice decision parsing, speech summaries, and TTS fallback, then verified `npm run check`, `cargo test`, `tauri build --no-bundle`, and pushed to `origin/main`.

### Files / evidence
- `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/providers/mod.rs`, `src-tauri/src/providers/gemini.rs`, `src-tauri/src/providers/groq.rs`
- `index.html`, `src/styles.css`, `src/main.ts`, `src/storage/local-store.ts`, `src/voice/voice-controller.ts`, `README.md`
- `tests/unit/providers-and-storage.test.ts`

---

## P-008 — Fix Voice Mode network error, multi-target typo parsing, and stuck planning state
- **Date:** 2026-12-15
- **Agent:** Antigravity
- **Related:** Phase 1, Phase 3, Phase 5; FR-008, FR-015, FR-020, FR-022, FR-023
- **Status:** Completed
- **Prompt type:** Summarized user bug report

### Prompt
> Fix three reported bugs: (1) Voice Mode throwing a `network` error on WebView2 startup, (2) `"open supabase and node DB in diffrent tabs"` leaving `"in diffrent tabs"` inside the second `search_web` query, and (3) submitting a second prompt staying stuck on `"Planning"`.

### Outcome
- Updated `src/voice/voice-controller.ts` to prefer `MediaRecorder` + Web Audio silence detection + 16kHz PCM WAV encoding on Tauri WebView2 (and auto-fallback on `SpeechRecognition` `"network"` errors), paired with `src-tauri/src/voice_offline.rs` (`System.Speech` offline WAV fallback when no Groq/Gemini key is configured).
- Updated `src/providers/mock-provider.ts` (`extractMultiTargets` & exact `resolveKnownServiceUrl`) to strip common spelling variants (`diffrent`, `seperate`, etc.) and avoid false partial matches.
- Hardened `src/agent/orchestrator.ts` (2.5s bounded non-fatal context probing), `src-tauri/src/browser/cdp.rs` (2s loopback timeout + stale CDP reset if Chrome was closed), `src-tauri/src/lib.rs` (async `spawn_blocking` desktop scan), and `src/main.ts` (`planningInFlight` lock, full `try/catch/finally`, clearing `pendingPlan` before execution).
- Added regression tests, ran `npm run check`, `cargo test`, `tauri build --no-bundle`, and pushed to `origin/main`.

### Files / evidence
- `src-tauri/src/voice_offline.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/browser/cdp.rs`
- `src/voice/voice-controller.ts`, `src/providers/mock-provider.ts`, `src/agent/orchestrator.ts`, `src/main.ts`
- `tests/unit/providers-and-storage.test.ts`, `tests/integration/orchestrator.test.ts`

---

## P-009 — Arbitrary website resolution, ORBI-tab DOM interactions, Voice Mode desktop fix validation, and Skydive multi-agent QA swarm
- **Date:** 2026-12-15
- **Agent:** Antigravity (+ 3 parallel Skydive QA workflow agents + live UI browser subagent)
- **Related:** Section 16 (V2 Scope Addendum), Phase 3, Phase 5; FR-008, FR-012–FR-018, FR-022, FR-023
- **Status:** Completed
- **Prompt type:** Verbatim user instruction

### Prompt
> new errors found:
> - apart from few specific website like chatgpt, gemini, etc if i provide it with diffrent website names it just searches those on the chrome and stops, instead it should open that website and should be able to make changes according to the voice commands.
> - also the voice mode still doesn't work it still provides me with the error that it is unable to use due to network error.
> use swarm of agains and diffrent scenario of test to test it, you can search web for finding how the skydive tutorials to find test cases and test those on our applications.
> after each change push the changes to the git.

### Outcome
- **Change 1 — Direct Website Resolver + Strict Tauri Voice Bypass (pushed as `ec533a3`):**
  - Added `src-tauri/src/browser/resolver.rs` (`resolve_website_url`: curated domains, DuckDuckGo Instant Answer lookup, concurrent `.com/.ai/.io/.dev/.org` probe, `google.com/search` fallback, all URL-checked via `validate_http_url`) and wired it through `BrowserDriver` / `MockProvider` / `OrbiOrchestrator`.
  - Updated `src/voice/voice-controller.ts` so `getBackend()` never initializes WebView2 `SpeechRecognition` inside Tauri (`isTauriRuntime()`), preventing Chromium `"network"` errors in desktop builds, and identified two stale running `orbi.exe` release processes locking `src-tauri/target/release/orbi.exe`.
- **Change 2 — Controlled ORBI-Tab DOM Interactions (pushed as `946cd7b`):**
  - Updated `AGENTS.md`, `.agents/rules/orbi-security.md`, and `docs/ORBI_PROJECT_SPEC.md` (Section 16 V2 addendum) for `inspect_page`, `click_element`, `type_text`, and `scroll_page` restricted exclusively to ORBI-created Chrome tabs via fixed parameterized Rust WebSocket CDP helpers (`tokio-tungstenite`).
  - Wired Tauri commands in `src-tauri/src/lib.rs`, Gemini `responseSchema` in `src-tauri/src/providers/gemini.rs`, `activePageContext` in `src-tauri/src/providers/mod.rs`, `src/actions/schema.ts`, `driver.ts`, `mock-driver.ts`, `tauri-driver.ts`, `orchestrator.ts`, `mock-provider.ts`, `main.ts`, and unit/integration tests.
- **Change 3 — Skydive Multi-Agent QA Swarm & Final Hardening:**
  - Ran a 3-worker `run_workflow` QA swarm (`skydive-nav-qa`, `skydive-dom-qa`, `skydive-voice-safety-qa`) plus the live UI `browser` subagent on `http://127.0.0.1:1420`.
  - Updated footer allowlist text in `index.html`, added explicit `chrome://` and `data:` scheme test assertions in `src-tauri/src/browser/resolver.rs`, documented all findings in `docs/SKYDIVE_TEST_REPORT.md`, re-verified `npm run check` (33/33 Vitest), `cargo test` (18/18 Rust), and `npm run tauri -- build --debug --no-bundle`.

### Files / evidence
- `docs/SKYDIVE_TEST_REPORT.md`, `docs/ORBI_PROJECT_SPEC.md`, `docs/PROJECT_PROGRESS.md`, `AGENTS.md`, `.agents/rules/orbi-security.md`
- `index.html`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/browser/*`, `src-tauri/src/providers/*`
- `src/actions/*`, `src/agent/orchestrator.ts`, `src/providers/*`, `src/voice/voice-controller.ts`, `src/main.ts`
- `tests/unit/schema.test.ts`, `tests/integration/orchestrator.test.ts`
