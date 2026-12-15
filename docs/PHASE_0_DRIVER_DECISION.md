# ORBI — Phase 0 Chrome Driver Decision (CDP vs. Playwright)

**Date:** 2026-12-15  
**Status:** Decision Recorded (Phase 0 Spike Complete)  
**Selected Driver:** **Direct Chrome DevTools Protocol (CDP) over localhost (`127.0.0.1`) managed from Rust**

---

## 1. Comparison Summary

| Dimension | Direct CDP (Rust-managed) | Playwright (`playwright-core` Node sidecar) |
|---|---|---|
| **Runtime footprint** | Zero extra runtime; runs directly inside ORBI's Rust/Tauri 2 host. | Requires bundling or spawning a Node.js child process + Playwright IPC bridge. |
| **Privilege surface** | Minimal: V1 uses only `Target.createTarget`, `Target.getTargets`, `Target.closeTarget` (or `/json/new`, `/json/list`, `/json/close`). No `Runtime.evaluate` or DOM injection exposed. | Broad page-automation API (`page.evaluate`, selectors, clicks, form submission) beyond V1's 3-tool allowlist. |
| **Profile & auth isolation** | Launches Chrome with an ORBI-dedicated `--user-data-dir` (e.g. `%LOCALAPPDATA%\ORBI\chrome-profile`), keeping the user's personal Chrome profile, cookies, and sessions untouched. | Persistent context also uses a dedicated user-data directory, plus Playwright automation flags. |
| **Verification** | Directly inspects `/json/list` / `Target.getTargets` to verify tab existence and URL after every action. | Verifies via `Page` object handles. |
| **V1 Fit** | **Best fit** — narrowest surface, lowest packaging weight, native Rust lifecycle control. | Overkill for V1 (`open_tab`, `search_web`, `close_ORBI_tab`); better reconsidered only in V2 if DOM interaction is added. |

---

## 2. Empirical Spike Verification (2026-12-15)

Tested against local Windows Chrome (`Chrome/160.0.8195.19` at `C:\Program Files\Google\Chrome\Application\chrome.exe`) using an isolated temporary `--user-data-dir`, `--remote-debugging-address=127.0.0.1`, and an ephemeral port:
- `/json/version` returned `Browser: Chrome/160.0.8195.19` and `ws://127.0.0.1:<port>/devtools/browser/...`.
- `PUT /json/new?https://example.com` created a verifiable target ID.
- `/json/list` confirmed the active page target count (`2`, including the initial blank tab).
- `/json/close/<id>` returned `"Target is closing"`.

**Key implementation findings from the spike:**
1. Loopback requests to `127.0.0.1:<port>` must explicitly bypass `HTTP_PROXY` / `HTTPS_PROXY` (`no_proxy`).
2. Modern Chrome requires `PUT` (not `GET`) for `/json/new?<url>`, or WebSocket `Target.createTarget` over CDP.

---

## 3. Documented Driver Lifecycle, Profile, Auth, and Cleanup Behavior

- **Launch & lifecycle:** ORBI checks whether an ORBI-managed Chrome CDP endpoint is already alive on its recorded ephemeral port. If not, Rust spawns Chrome with `--remote-debugging-address=127.0.0.1`, `--remote-debugging-port=<ephemeral_port>`, `--no-first-run`, and `--user-data-dir=<app_local_data_dir>/chrome-profile`.
- **Profile behavior:** ORBI uses an isolated ORBI-specific Chrome profile directory rather than attaching to the user's default personal Chrome profile (modern Chrome blocks remote debugging on the default profile directory anyway, and isolation protects personal browsing sessions).
- **Authentication implications:** Because the ORBI Chrome profile is isolated, sites opened by ORBI start unauthenticated unless the user signs in manually inside that ORBI Chrome window. ORBI never reads, extracts, or stores website passwords, cookies, or tokens.
- **Tab ownership:** ORBI stores the `Set<String>` of CDP target IDs created by `open_tab` / `search_web` in the current session. `close_ORBI_tab` accepts only IDs in that session-owned set and verifies closure via `/json/list` / `Target.getTargets`.
- **Cleanup behavior:** On clean ORBI exit, ORBI clears its in-memory session tab registry and releases the CDP connection; user-facing Chrome windows opened during the session may remain open (or be closed cleanly if launched solely as a managed child, configurable in Phase 3) without leaving orphaned background processes or temp lock files.
