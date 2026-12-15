# ORBI — Project Progress

- **Overall status:** Ready for live user API key & desktop acceptance testing
- **Last updated:** 2026-12-15
- **Overall completion:** 22 / 24 leaf tasks = 91.7%
- **Current phase:** Phase 5 complete (engineering/build/automated tests done; awaiting user `.env` API keys & manual Windows desktop sign-off)
- **Next task:** Add `GEMINI_API_KEY` / `GROQ_API_KEY` to `.env` (or Settings) and run `npm run tauri dev` / `src-tauri/target/release/orbi.exe` for live end-to-end verification

## Phase summary
| Phase | Status | Completed tasks | Total tasks | Notes |
|---|---|---:|---:|---|
| Pre-Phase 0 — Governance & tracking setup | Completed | 3 | 3 | `docs/skills.md`, `.gitignore`, `AGENTS.md`, `.agents/rules/orbi-security.md`, `README.md`, tracking docs |
| Phase 0 — Desktop and browser-driver foundation | In progress | 4 | 5 | Build, tests, CDP spike complete; `T-005` desktop window drag visually verified pending live `tauri dev` user run |
| Phase 1 — Floating orb and local UI | Completed | 5 | 5 | Orb states, panel tabs, tray icon/menu, `MockProvider`, `MockBrowserDriver`, history, browser E2E verified |
| Phase 2 — First live provider (Gemini) | Completed | 3 | 3 | Rust Gemini adapter, Windows Credential Manager + `.env` loader, masked status, bounded error mapping |
| Phase 3 — Chrome launch and tab actions | Completed | 3 | 3 | Rust CDP manager, `open_tab`/`search_web`/`close_ORBI_tab`, live headless Chrome CDP test passed |
| Phase 4 — Second provider (Groq) & robustness | Completed | 2 | 2 | Rust Groq adapter, `OpenAICompatibleLocalProvider`, cross-provider schema/error tests |
| Phase 5 — Voice & release hardening | In progress | 2 | 3 | `VoiceController`, security audit tests, `orbi.exe` release build complete; `T-024` awaiting user live-key/installer check |

## Detailed task checklist
| ID | Task | Related requirements | Status | Evidence / verification |
|---|---|---|---|---|
| T-001 | Inspect repository, local toolchain, and create `docs/skills.md` + `.gitignore` | Section 13, 15 | Completed | `docs/skills.md` (159 skills), `.gitignore`, toolchain verified |
| T-002 | Create `AGENTS.md`, `docs/ORBI_SETUP_MANUAL.md`, `docs/AGENT_PROMPT_LOG.md`, `docs/PROJECT_PROGRESS.md` | Section 5.3, 9.1, 13 | Completed | Files created and cross-checked against `ORBI_PROJECT_SPEC.md` |
| T-003 | Create `.agents/rules/` focused rules and baseline `README.md` | Section 5.3, 9.1 | Completed | `.agents/rules/orbi-security.md`, `README.md` |
| T-004 | Scaffold Tauri 2 + TypeScript + Vite project (`src/`, `src-tauri/`) and verify Windows build | FR-001, NFR-001 | Completed | `npm run tauri -- build --no-bundle` built `src-tauri/target/release/orbi.exe` |
| T-005 | Prototype transparent, frameless, always-on-top draggable floating orb with persisted position | FR-002, FR-003 | In progress | Code in `src/main.ts`, `src/orb/orb-controller.ts`, `src-tauri/src/lib.rs`; unit & browser UI expand tests pass, awaiting interactive Windows desktop drag check via `npm run tauri dev` |
| T-006 | Run Phase 0 Chrome-driver spike (compare direct CDP vs. Playwright) and document decision | Section 5.2, Phase 0 | Completed | Tested `Chrome/160.0.8195.19` CDP; documented in `docs/PHASE_0_DRIVER_DECISION.md` |
| T-007 | Add `lint`, `typecheck`, `test`, and Rust `cargo test` scripts + baseline unit tests | NFR-009, Phase 0 | Completed | `tsc --noEmit`, `eslint src tests`, `vitest run`, `cargo test` |
| T-008 | Document Phase 0 architecture & spike notes in `docs/ORBI_SETUP_MANUAL.md` | Phase 0 | Completed | Updated `docs/ORBI_SETUP_MANUAL.md` |
| T-009 | Implement orb states (`idle`, `listening`, `planning`, `executing`, `error`) and expand/collapse panel | FR-004, NFR-011 | Completed | Implemented in `index.html`, `src/styles.css`, `src/main.ts`; verified in browser E2E (`127.0.0.1:1420`) |
| T-010 | Add system tray menu, hide/show toggle, clean exit, and keyboard-accessible controls | FR-001, NFR-011 | Completed | Tray icon/menu + `hide_to_tray`/`quit_orbi` in `src-tauri/src/lib.rs`; keyboard nudge + `Escape` in `src/main.ts` |
| T-011 | Implement `LLMProvider` interface, `MockProvider`, and Zod action-plan validator | FR-006–FR-008, NFR-002–004 | Completed | `src/providers/types.ts`, `src/providers/mock-provider.ts`, `src/actions/schema.ts`, `tests/unit/schema.test.ts` |
| T-012 | Implement `MockBrowserDriver`, plan review UI, Approve/Cancel controls, and per-action status | FR-009, FR-010, FR-015, FR-017 | Completed | `src/actions/mock-driver.ts`, `src/agent/orchestrator.ts`, `tests/integration/orchestrator.test.ts`, browser E2E verified |
| T-013 | Add local non-secret preferences, bounded history with clear control, and Phase 1 mock tests | FR-021, NFR-009 | Completed | `src/storage/local-store.ts`, `tests/unit/providers-and-storage.test.ts`, browser E2E verified |
| T-014 | Implement Gemini provider adapter in trusted app layer with model selection & connection test | FR-006, FR-007, NFR-006 | Completed | `src-tauri/src/providers/gemini.rs`, `src/providers/tauri-provider.ts`; Rust & TS tests pass |
| T-015 | Implement OS-backed credential storage (`keyring`) + `.env` fallback without secret leaks | FR-019, NFR-007 | Completed | `src-tauri/src/credentials.rs`, `.env.example`, masked UI status in `src/main.ts` |
| T-016 | Add bounded error/quota handling and 1-attempt malformed-output repair + mocked tests | FR-020, Story E, Story F | Completed | `src-tauri/src/providers/mod.rs`, `src/agent/orchestrator.ts`, `tests/integration/orchestrator.test.ts` |
| T-017 | Implement Chrome detection and launch via narrow Rust command | FR-011, NFR-005 | Completed | `src-tauri/src/browser/cdp.rs` (`ensure_ready`, `detect_chrome_installation`) |
| T-018 | Implement `open_tab`, `search_web`, and session-tracked `close_ORBI_tab` via CDP | FR-012–FR-014, NFR-004 | Completed | `src-tauri/src/browser/cdp.rs`, `src/actions/tauri-driver.ts`; live headless Chrome CDP test passed |
| T-019 | Add sequential execution, timeouts, cancellation checks, and post-action browser verification | FR-016–FR-018 | Completed | `src/agent/orchestrator.ts`, `tests/integration/orchestrator.test.ts` |
| T-020 | Implement Groq provider adapter conforming to `LLMProvider` | Section 2.1, Phase 4 | Completed | `src-tauri/src/providers/groq.rs`, `src/providers/tauri-provider.ts`; Rust unit tests pass |
| T-021 | Add cross-provider parity tests, quota UX, and local-provider extension hook | FR-020, Phase 4 | Completed | `OpenAICompatibleLocalProvider`, `tests/unit/providers-and-storage.test.ts` |
| T-022 | Implement optional push-to-talk / click-to-talk with visible indicator and text fallback | FR-022, FR-023 | Completed | `src/voice/voice-controller.ts`, `voice-consent-dialog` in `index.html`, unit tests |
| T-023 | Audit Tauri capabilities, CSP, memory leaks, and logs to verify zero out-of-scope actions | Section 8, Phase 5 | Completed | `tests/unit/security-audit.test.ts` (capabilities, no `eval`/`innerHTML`, no `manifest.json`), CSP in `index.html` & `tauri.conf.json` |
| T-024 | Test clean Windows installation, live API keys, and final release sign-off | Phase 5 | In progress | `src-tauri/target/release/orbi.exe` built (`--no-bundle`); WiX `.msi` auto-download blocked by sandbox proxy TLS cert, and live Gemini/Groq tests await user `.env` keys |

## Blockers and owner decisions
- **Human action required for live cloud testing:** Add `GEMINI_API_KEY` and/or `GROQ_API_KEY` to `D:\OP\Orbi\.env` (copy `.env.example` -> `.env`) or enter them in ORBI's **Settings** tab.
- **Installer bundling note:** `tauri build` compiled `src-tauri/target/release/orbi.exe`, while WiX `.msi` download failed inside the sandboxed TLS proxy (`UnknownIssuer`). Run `npm run tauri build` directly on a standard network or install WiX/NSIS locally if an `.msi` installer is needed.

## Recent changes
- 2026-12-15: Added dynamic website resolution (`resolver.rs`), V2 controlled ORBI-tab page actions (`inspect_page`, `click_element`, `type_text`, `scroll_page` via Rust WebSocket CDP), strict Tauri `MediaRecorder` Voice Mode bypass, and executed the Skydive multi-agent QA swarm (`docs/SKYDIVE_TEST_REPORT.md`, 33 Vitest + 18 Rust tests passing).
- 2026-12-15: Fixed Voice Mode WebView2 `network` error (MediaRecorder + WAV + Windows offline `System.Speech` fallback), multi-target typo stripping (`"in diffrent tabs"`), and second-prompt stuck `"Planning"` state.
- 2026-12-15: Added full interactive Voice Mode (`Voice Mode: On/Off`, Web Speech + `MediaRecorder` -> Groq/Gemini Rust transcription fallback, `VoiceSpeaker` TTS responses, and `"Approve"`/`"Cancel"` voice confirmation).
- 2026-12-15: Added V1.1 multi-target tab splitting (`"open supabase, firebase in a different tab."`), Win32 visible desktop app scanning (`scan_desktop_apps`), and allowlisted `open_desktop_app` launcher.
- 2026-12-15: Implemented Phases 1–5 (`src/`, `src-tauri/`, `tests/`, `.env.example`), verified `npm run check`, `cargo test`, `tauri build --no-bundle`, and browser UI E2E verification.
