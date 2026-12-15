# ORBI — Skydive-Inspired Multi-Agent QA & E2E Report

- **Date:** 2026-12-15
- **Target Architecture:** ORBI V2 (Tauri 2 Rust CDP host + TypeScript/Zod orchestrator + Voice Mode)
- **Methodology:** Parallel multi-agent QA swarm (`run_workflow` across 3 specialized QA agents) + live Chromium UI E2E browser subagent (`http://127.0.0.1:1420` via `vite preview`) inspired by OpenAI Skydive computer-use testing patterns (Observe -> Decide -> Act -> Verify loop, voice steering & approval, bounded steps, prompt-injection isolation, and strict tab ownership boundaries).

---

## 1. Swarm Roster & Scenario Results

| Agent / Role | Scenario ID | Scenario Title | Result | Verified Evidence |
|---|---|---|---|---|
| `skydive-nav-qa` | `NAV-01` | Arbitrary website resolution | **PASS** | `resolver.rs` + `MockProvider` resolve arbitrary brands (`perplexity`, `render`, `leetcode`) and domain inputs directly to safe `https://` `open_tab` actions; `javascript:`, `file:`, `chrome:`, and `data:` rejected in both Rust (`resolver::tests::rejects_unsafe_domain_schemes`) and TypeScript (`tests/unit/schema.test.ts`). |
| `skydive-nav-qa` | `NAV-02` | Multi-target & typo splitting | **PASS** | `"open supabase, firebase in a different tab."` and `"open supabase and node DB in diffrent tabs"` split cleanly per target without leaking `"in diffrent tabs"` into search queries (`3 passed` in targeted `orchestrator.test.ts`). |
| `skydive-nav-qa` | `NAV-03` | Consecutive prompt state recovery | **PASS** | `orchestrator.ts` & `src/main.ts` recover cleanly after simulated driver/CDP failures so follow-up prompts never freeze in `Planning`. |
| `skydive-dom-qa` | `DOM-01` | Live headless Chrome Observe -> Act -> Verify loop | **PASS** | `cargo test live_headless_chrome_cdp_page_interactions` (`1 passed; 0 failed`) verified `inspect_page`, `type_text` (`#result == "submitted:tauri cdp"`), `click_element`, and `scroll_page` via WebSocket CDP on live Chrome. |
| `skydive-dom-qa` | `DOM-02` | Chained & sequential DOM workflows + bounds | **PASS** | `"open perplexity and type \"orbi test\" into search and press enter"` followed by `"click Pricing"` and `"scroll down"` passed (`orchestrator.test.ts`); `MAX_V1_ACTIONS = 5`, per-action `15_000ms` timeout, and `cancelExecution()` verified. |
| `skydive-dom-qa` | `DOM-03` | Tab ownership & untrusted data boundary | **PASS** | Unowned/non-ORBI tab (`tabId: 999`) strictly rejected; `activePageContext` truncated (`20` elements, `80`-char labels, `1800`-char serialized snapshot) and framed as untrusted data; `rg` confirmed zero `eval(`, `new Function`, or generic shell/JS commands. |
| `skydive-voice-safety-qa` | `VOICE-01` | WebView2 `network` error bypass & WAV pipeline | **PASS** | `VoiceController.getBackend()` bypasses WebView2 `SpeechRecognition` inside Tauri (`__TAURI_INTERNALS__`), capturing 16 kHz mono RIFF/WAVE PCM16 -> `transcribe_voice_audio` (Groq Whisper / Gemini / Windows `System.Speech` offline fallback via `voice_offline.rs`). |
| `skydive-voice-safety-qa` | `SAFE-01` | Human-in-the-loop approval & security audit | **PASS** | Execution never runs without explicit user approval or `"Approve"` voice confirmation (`"Cancel"` discards; ambiguous speech re-prompts). `security-audit.test.ts` (`3/3`) and `schema.test.ts` (`8/8`) pass with zero leaked keys or Chrome extension `manifest.json`. |
| `ORBI Skydive Live UI E2E Verifier` | `UI-01..UI-04` | Live browser preview UI E2E (`127.0.0.1:1420`) | **PASS** | Zero uncaught console errors across: initial orb + Voice settings (`UI-01`), `"open perplexity and render in diffrent tabs"` Review Plan -> `Approve & Execute` -> 2 ORBI session tabs `#101`, `#102` (`UI-02`), back-to-back `"open leetcode and type \"binary search\"..."` -> `"click Pricing"` -> `"scroll down"` without reload (`UI-03`), and `"delete my account"` clarification guard (`UI-04`). Note: `UI-02` initially noted no badge string `"Tabs (2)"` in DOM because active tabs render directly under **ORBI Session Tabs & Desktop Scan**. |

---

## 2. Findings Addressed After Swarm Run

1. **Footer Allowlist Label Sync (`index.html`):** Visual inspection of the live browser E2E screenshot (`final_step_26.png`) caught that the bottom footer note still listed only the 4 V1.1 tools. Updated to include `inspect_page · click_element · type_text · scroll_page (max 5)`.
2. **Rust Scheme Test Coverage (`src-tauri/src/browser/resolver.rs`):** Added explicit unit assertions for `chrome://settings` and `data:text/html,<script>alert(1)</script>` in `rejects_unsafe_domain_schemes`, matching `tests/unit/schema.test.ts`.
3. **Desktop Binary File Lock Observation:** `skydive-voice-safety-qa` confirmed two previously launched release processes (`PID 26824` and `PID 31524`) of `src-tauri/target/release/orbi.exe` were active in Windows memory, which prevents `tauri build` from overwriting `target/release/orbi.exe` with `Access is denied` until closed by the user.

---

## 3. Post-Final-Edit Verification Summary

- `npm run check` (`tsc --noEmit`, `eslint src tests`, `vitest run`): **5 test files / 33 tests passed, 0 failed**.
- `cargo test --manifest-path D:\OP\Orbi\src-tauri\Cargo.toml`: **18 Rust tests passed, 0 failed** (including live headless Chrome CDP page interactions and offline WAV fallback validation).
- `npm run tauri -- build --debug --no-bundle`: Built `src-tauri/target/debug/orbi.exe` cleanly.
