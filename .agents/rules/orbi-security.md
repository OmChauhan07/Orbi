---
description: Enforces ORBI V1 security boundaries, tool allowlist, and human-approval constraints when modifying application or Rust host code.
trigger: model_decision
---

# ORBI V1 Security & Allowlist Guardrails

Apply these rules whenever editing `src/`, `src-tauri/`, or `tests/`:

1. **V1 Tool Allowlist Only:** Only `open_tab`, `search_web`, and `close_ORBI_tab` may exist in the action schema and executor (max 5 actions, unique IDs, strict schemas).
2. **URL Protocol Enforcement:** Validate every URL strictly with `URL` in TypeScript (`src/actions/schema.ts`) and `is_allowed_http_url` in Rust (`src-tauri/src/lib.rs`) to accept only `http:` and `https:`.
3. **No Code/Shell Execution:** Never introduce `eval`, `new Function`, or arbitrary Rust shell/process execution commands.
4. **Minimal Capabilities:** Do not broaden `src-tauri/capabilities/` beyond explicit, reviewed commands.
5. **Plan Approval Before Action:** Never execute browser actions before full schema validation and explicit user approval.
6. **Secrets Hygiene:** Never place API keys, cookies, or auth tokens in source files, logs, or frontend bundles.
