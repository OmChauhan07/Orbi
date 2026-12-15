# ORBI — Repository Rules & Agent Instructions

This file distills durable, always-on rules from `docs/ORBI_PROJECT_SPEC.md` for coding agents working in this repository.

## 1. Product Scope & Architecture Boundaries (V1)
- **Desktop-first:** ORBI V1 is a standalone Windows desktop application built with **Tauri 2 (Rust)** and a lightweight **TypeScript + Zod** web UI (no React unless explicitly justified; see NFR-001).
- **No Chrome extension:** Do NOT create a Manifest V3 Chrome extension (`manifest.json`) as the primary application.
- **Bring-Your-Own-Model (BYOM):** Isolate LLM providers behind a common `LLMProvider` interface. Initial cloud adapters: Gemini and Groq (with MockProvider for offline testing). Never hardcode a single vendor.
- **Browser target:** Google Chrome on Windows only for V1.
- **Browser Support (WebView2):** ORBI's UI runs in Windows Edge WebView2 (`158+` verified locally). Use Baseline Widely Available web features cleanly; allow Newly Available features only when feature-detected with lightweight, dependency-free fallbacks.

## 2. Security, Safety & Tool Allowlist (Non-Negotiable)
- **Model output is untrusted input:** Validate every model-generated plan envelope and action at runtime with **Zod** in TypeScript and typed validation in Rust.
- **Strict tool allowlist:** Only `open_tab`, `search_web`, `close_ORBI_tab`, and `open_desktop_app` (strict static `appId` allowlist only—no raw executable paths or CLI args from model output; maximum 5 actions per plan, unique IDs, no extra/unknown fields).
- **Safe desktop awareness:** Screen/app awareness reads only visible window titles & process names via native Win32 APIs (no screenshots, no arbitrary mouse/keyboard injection across apps).
- **Tab ownership:** `close_ORBI_tab` may ONLY close tab IDs created and tracked by ORBI in the current session.
- **URL allowlist:** Parse all URLs strictly and accept ONLY `https:` and `http:`. Reject `javascript:`, `data:`, `file:`, `chrome:`, and custom schemes.
- **No dynamic code or arbitrary shell execution:** Never use `eval`, `new Function`, or model-generated shell/JS execution. Do not expose generic shell/process commands through Tauri capabilities.
- **Minimal Tauri capabilities:** Keep `src-tauri/capabilities/` narrowly scoped to explicit, reviewed commands.
- **Human-in-the-loop approval:** Never execute browser actions during streaming or without explicit user approval of the complete validated plan.
- **No false completion:** Verify resulting Chrome/driver state after each action before reporting success.
- **Secrets hygiene:** Never commit, log, or embed API keys, cookies, tokens, or auth headers in source files, frontend bundles, CLI args, crash reports, or prompt text.

## 3. Required Session & Tracking Protocol
- **Session start:** Read `AGENTS.md`, `docs/ORBI_PROJECT_SPEC.md`, `docs/PROJECT_PROGRESS.md`, and recent entries in `docs/AGENT_PROMPT_LOG.md`, and inspect actual files/tests before editing.
- **Session end:** Update `docs/AGENT_PROMPT_LOG.md` and `docs/PROJECT_PROGRESS.md` with actual verified file changes, command outputs, and test/build results. Never mark a task `Completed` without running verification.
- **Git push cadence:** After each completed phase or user-requested change passes verification, stage, commit cleanly (never committing `.env`, keys, or build artifacts), and push to `origin/main`.
- **Human-only steps:** Do not attempt to create user accounts, retrieve personal API keys, or complete personal authentication flows. Document human steps in `docs/ORBI_SETUP_MANUAL.md`.
