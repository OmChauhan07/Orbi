# ORBI — Human Setup Manual

This guide covers the **human-only prerequisites and local configuration steps** for running and developing ORBI on Windows. Coding agents do not access your personal accounts or private API keys.

---

## 1. Local Software Prerequisites (Windows)

Ensure the following are installed on your Windows machine:
1. **Google Chrome** (standard Windows desktop installation).
2. **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11; required by Tauri 2).
3. **Node.js (v20+ LTS recommended) & npm**.
4. **Rust toolchain (`rustup`, `rustc`, `cargo`)** and **Visual Studio C++ Build Tools** (Desktop development with C++ workload).
5. **Git** (optional for local development, required for version control).

---

## 2. Adding Your LLM API Keys (`.env` or Windows Credential Manager)

ORBI is **Bring-Your-Own-Model (BYOM)**. Offline planning and UI flows work immediately with **Mock Provider**, and live cloud planning uses **Google Gemini** or **Groq**.

### Option A — Local `.env` File (Manual Setup)
1. Copy `.env.example` to `.env` in `D:\OP\Orbi\.env` (already listed in `.gitignore`):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Open `.env` and paste your personal key(s):
   ```dotenv
   GEMINI_API_KEY=your_gemini_api_key_here
   GROQ_API_KEY=your_groq_api_key_here
   ```
3. Save the file. ORBI's Rust backend reads `.env` at runtime—keys are never bundled into frontend JavaScript or written to logs.

### Option B — Settings Panel (Windows Credential Manager)
1. Open ORBI (`npm run tauri dev` or `src-tauri/target/release/orbi.exe`).
2. Click the floating orb -> **Settings**.
3. Choose **Google Gemini** or **Groq**, paste your API key, and click **Save Key** (stored in Windows Credential Manager under `com.orbi.desktop`).
4. Click **Test Connection** to verify your key and selected model.

> **Where to get keys:**
> - **Gemini:** [Google AI Studio](https://aistudio.google.com/)
> - **Groq:** [Groq Console](https://console.groq.com/)
>
> **Security rule:** Never paste API keys into chat, commit `.env` to Git, or place secrets in `docs/AGENT_PROMPT_LOG.md`.

---

## 3. Running & Building ORBI Locally

```powershell
# Install Node dependencies
npm install

# Run typecheck, ESLint, and Vitest unit/integration/security tests
npm run check

# Run Rust unit + headless Chrome CDP tests
cargo test --manifest-path src-tauri/Cargo.toml

# Launch ORBI desktop app in development mode
npm run tauri dev

# Build release executable (src-tauri/target/release/orbi.exe)
npm run tauri -- build --no-bundle

# Optional: build full Windows MSI/NSIS installer (requires WiX/NSIS or direct GitHub access)
npm run tauri build
```

---

## 4. Chrome Profile & Driver Notes (Phase 0 Decision)

ORBI V1 uses **direct Chrome DevTools Protocol (CDP) over `127.0.0.1`** with an **isolated ORBI Chrome profile directory** (separate from your personal Chrome profile). See [PHASE_0_DRIVER_DECISION.md](./PHASE_0_DRIVER_DECISION.md) for full lifecycle, authentication, and cleanup details.

- Your personal Chrome tabs, cookies, and passwords are not touched by ORBI.
- If you want to stay signed into a site inside ORBI-opened tabs, sign in directly inside the ORBI-launched Chrome window (ORBI never reads or stores website credentials).
