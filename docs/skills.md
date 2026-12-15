# Installed Skills Reference (`docs/skills.md`)

> **Generated:** 2026-12-15  
> **Scope:** Complete inventory of all **159 installed skills** across **15 built-in Antigravity skills** and **12 skill-bearing plugins** (note: `firebase` is also installed as a plugin without local `SKILL.md` files).  
> **Project context:** See [ORBI_PROJECT_SPEC.md](./ORBI_PROJECT_SPEC.md) for ORBI V1 requirements.

## 1. Quick Guide: Skills Most Relevant to ORBI

| Skill | Source | Why / When to Use for ORBI |
|---|---|---|
| `modern-web-guidance` | `modern-web-guidance-plugin` | Run **before** coding ORBI's floating orb, assistant panel, popovers, dark mode, CSS animations, and accessible form controls. |
| `chrome-devtools` | `chrome-devtools-plugin` | Debug the desktop webview UI, inspect network/console output, and verify Chrome DevTools Protocol (CDP) target behavior. |
| `a11y-debugging` | `chrome-devtools-plugin` | Verify keyboard accessibility, focus management (NFR-011), ARIA attributes, and color contrast in the orb/panel UI. |
| `inspect-in-devtools` | `chrome-devtools-plugin` | Interactive DOM/network inspection and UI review inside Chrome DevTools. |
| `troubleshooting` | `chrome-devtools-plugin` | Diagnose Chrome connection/target discovery errors when testing CDP or DevTools MCP. |
| `memory-leak-debugging` | `chrome-devtools-plugin` | Profile long-running orb/panel sessions for JS heap growth. |
| `retrieving-developer-knowledge` | `google-developer-knowledge` | Look up up-to-date official Gemini API (function calling / structured output) and Chrome remote-debugging docs. |
| `ai-sdk` | `vercel-plugin` | Reference patterns for provider-neutral structured outputs, tool schemas, and streaming error handling. |
| `client-side-security` | `vercel-plugin` | Reference for strict CSP and untrusted content isolation patterns. |
| `verification` | `vercel-plugin` | End-to-end verification discipline (UI -> orchestrator -> driver -> browser state -> report). |
| `agy-customizations` | `builtin` | Author and organize ORBI's repository-root `AGENTS.md`, `.agents/rules/*.md`, and `.agents/skills/*/SKILL.md`. |
| `permissioned-github` | `builtin` | Safely run GitHub CLI/git remote operations when sandbox permissions require approval. |
| `chrome-extensions` | `modern-web-guidance-plugin` | **Do NOT use for ORBI V1** — `ORBI_PROJECT_SPEC.md` explicitly mandates a desktop-first Tauri 2 app, not a Chrome Extension. |

## 2. Plugin Summary

| Source / Plugin | Skill Count | Primary Purpose |
|---|---:|---|
| Built-in Antigravity Skills | 15 | Antigravity core customizations, workflows, swarms, UI sidecars, and GitHub permissions. |
| Chrome DevTools Plugin (`chrome-devtools-plugin`) | 7 | Live Chrome debugging, accessibility auditing, cookies, LCP, memory leaks, and CDP troubleshooting. |
| Modern Web Guidance Plugin (`modern-web-guidance-plugin`) | 2 | Modern HTML/CSS/JS UI standards and Manifest V3 Chrome extensions (extension skill out of scope for ORBI V1). |
| Google Developer Knowledge (`google-developer-knowledge`) | 1 | Official Google Cloud, Gemini, Android, Chrome, Web, and Firebase documentation search. |
| Google Antigravity SDK (`google-antigravity-sdk`) | 1 | Building and orchestrating agents using the Google Antigravity SDK. |
| Vercel Plugin (`vercel-plugin`) | 40 | Vercel platform, Next.js/React, AI SDK/Gateway, Sandboxes, Workflows, Security, and CLI. |
| Netlify Plugin (`netlify`) | 16 | Netlify hosting, serverless/edge functions, blobs, Postgres, forms, identity, and MCP servers. |
| Notion Plugin (`notion`) | 7 | Notion databases, specs-to-implementation, knowledge capture, meeting briefs, and digests. |
| Science Overview (`science-overview`) | 1 | Overview and highlights of Antigravity's scientific domain plugins. |
| Chemistry Plugin (`chemistry`) | 14 | Cheminformatics, RDKit, ChEMBL/PubChem, reactions, docking/MD, and chemical literature. |
| Genomics Plugin (`genomics`) | 18 | AlphaGenome, ClinVar, dbSNP, Ensembl, gnomAD, GTEx, ENCODE, JASPAR, and ontologies. |
| Scientific Literature Plugin (`scientific-literature`) | 19 | arXiv/bioRxiv/PubMed/OpenAlex/EuropePMC search, citation auditing, paper parsing, and FDA/trials data. |
| Structural Biology Plugin (`structural-biology`) | 18 | AlphaFold, PDB, UniProt, PyMOL, Mol* 3D viewer, sequence alignment, and pathways. |
| **Total** | **159** | **All installed skills across built-in and active plugins** |

> **Note on shared skills across science plugins:** Some foundational helper skills (`credentials`, `uv`, `workflow-skill-creator`, `literature-search-openalex`, and `pubmed-database`) are packaged inside multiple scientific domain plugins (`chemistry`, `genomics`, `scientific-literature`, `structural-biology`). Each installed instance is listed under its respective plugin below so this catalog matches the exact installed inventory.

---

## 3. Complete Installed Skills Catalog

### Built-in Antigravity Skills (15)

#### `agy-customizations`
- **Description:** Comprehensive guide and reference for the Antigravity Customization System. Use to explain how customizations work, their loading priority, discovery mechanisms, and to guide the creation of skills, rules, plugins, hooks, and MCP servers.
- **What to use it for:** Use when creating or organizing project-specific `AGENTS.md`, `.agents/rules/`, or `.agents/skills/` for ORBI, or debugging why custom rules/skills are or aren't loading.

#### `antigravity-guide`
- **Description:** Provides a comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI (agy), Antigravity 2.0, Antigravity IDE, Python SDK, slash commands, keybindings, and customizations (skills, rules, MCP, sidecars). Activate this skill when the user asks questions about how to use, configure, or customize Antigravity, AGY, the agy CLI, the Antigravity IDE, or Antigravity 2.0.
- **What to use it for:** Use when looking up Antigravity IDE/CLI (`agy`) features, slash commands (`/plan`, `/browser`, `/grill-me`, `/learn`), keybindings, or Python SDK capabilities.

#### `automation`
- **Description:** Interactive guide to design and create a scheduled background automation. Use this skill when the user wants to create an automated or recurring scheduled task (e.g. "summarize my emails every morning", "every Monday send me a to-do list"). Also triggered by the /automation slash command.
- **What to use it for:** Use when setting up recurring scheduled background prompts or time-based automations (e.g., periodic repo checks or digests).

#### `generative_ui`
- **Description:** How to render rich interactive HTML widgets inline in the chat or as standalone artifacts. Use this skill when you want to show the user diagrams, data visualizations, interactive controls, educational walkthroughs, or any rich visual content beyond plain text and markdown.
- **What to use it for:** Use when presenting interactive diagrams, architecture previews, charts, or rich HTML widgets inline during design or debugging.

#### `mcp-app-development`
- **Description:** Build, package, and debug MCP Apps for Antigravity: MCP server tools whose results render as interactive UI in the conversation, in the side pane, or full-page from the sidebar. Use when adding a UI to an MCP tool, building or theming the app itself, packaging it as a plugin, or debugging an app that doesn't render or behave as expected.
- **What to use it for:** Use when building, theming, or packaging custom MCP servers with interactive sidecar or conversation UIs.

#### `migrate-agent-settings`
- **Description:** Migrates the user's MCP servers, skills, slash commands, subagents, and instruction files from other coding agents (Claude Code, Codex, Cursor, Gemini CLI) into one new Antigravity plugin. Use when the user wants to bring over, import, or migrate their setup or config from another agent or tool. Don't use for installing Marketplace plugins or authoring a new plugin from scratch (use the plugin skill).
- **What to use it for:** Use when importing existing rules, skills, or MCP configs from Claude Code, Cursor, Codex, or Gemini CLI into an Antigravity plugin.

#### `migrate-workflows`
- **Description:** Automatically migrate legacy workflows to modern skills across global and workspace configurations. Scans for existing workflows, creates target SKILL.md files, and safely archives old workflow files.
- **What to use it for:** Use when converting older legacy workflow files into modern `SKILL.md` definitions.

#### `permissioned-github`
- **Description:** Guidelines for interacting with GitHub and request permissions from the user when commands fail due to restrictions in the agent environment.
- **What to use it for:** Use when running GitHub operations (`gh`, git push, PRs/issues) that may hit sandbox permission boundaries and require user approval.

#### `plugin`
- **Description:** How to manage and create plugins — namespaced bundles of skills, agents, rules, MCP servers and hooks that install, enable and disable as a single unit. Use this skill when the user wants to enable, disable, install or uninstall a plugin, when they want to create a new plugin, or when a new customization should be packaged into a plugin rather than left loose. Also triggered by the /plugin slash command. Don't use for the underlying customization system itself — discovery roots, loading priority, or authoring a standalone skill, agent, rule, hook or MCP server outside a plugin; see the customizations guide skill for those.
- **What to use it for:** Use when installing, enabling, disabling, or packaging a reusable bundle of skills, rules, agents, and MCP servers.

#### `run-workflow`
- **Description:** How to write and run a dynamic workflow script with the `run_workflow` tool: a Python script that orchestrates many agents with `agent`, `parallel`, `pipeline`, and `phase`. Use when a task splits into many independent or staged pieces of agent work (fan out over files, modules, bugs, or review angles, then aggregate), or when the user asks for a workflow. Don't use for a single delegated task (use a subagent) or for legacy workflow files (see migrate-workflows).
- **What to use it for:** Use when orchestrating multi-stage or fan-out agent pipelines via a Python workflow script rather than a single subagent.

#### `swarm`
- **Description:** (Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work.
- **What to use it for:** Use for large parallelizable tasks where multiple independent agents collaborate via a shared message board (high quota usage; avoid for small edits).

#### `swarm_monitor`
- **Description:** ONLY for the native-swarm worker whose brief says it is the monitor. On a timer, it checks whether the whole swarm has stalled and calls on the one member who can unstick it. Coordinators and other workers: do not load this.
- **What to use it for:** Internal helper skill loaded only by a designated swarm monitor worker to detect stalls; do not invoke directly in normal work.

#### `swarm_narrator`
- **Description:** ONLY for the native-swarm worker whose brief says it is the narrator. It watches the board and keeps the facts behind the user's Overview (view.json) current. Coordinators and other workers: do not load this.
- **What to use it for:** Internal helper skill loaded only by a designated swarm narrator worker to update the Swarm UI overview; do not invoke directly.

#### `swarm_pane`
- **Description:** What the coordinator writes so the Swarm UI's Overview can show the swarm's goal, its groups of work and a screenshot timeline. Load it before you brief and add the first workers to a swarm.
- **What to use it for:** Use as coordinator before launching a native swarm so the Swarm UI displays the goal, workstreams, and timeline cleanly.

#### `ui-plugin-navigation`
- **Description:** Discover UI plugin panels relevant to the current task and surface a one-click pill in chat to open (toggle) them in the side pane. Use when a running UI plugin's panel would help with what the user is doing, or right after the user enables a new UI plugin pane and a shortcut to open it is handy.
- **What to use it for:** Use when an active UI plugin sidecar panel helps the user inspect results and you want to surface a one-click toggle pill.

### Chrome DevTools Plugin (`chrome-devtools-plugin`) (7)

#### `a11y-debugging`
- **Description:** Uses Chrome DevTools MCP for accessibility (a11y) debugging and auditing based on web.dev guidelines. Use when testing semantic HTML, ARIA labels, focus states, keyboard navigation, tap targets, and color contrast.
- **What to use it for:** Use to audit ORBI's floating orb and assistant panel for keyboard navigation, focus management (NFR-011), ARIA labels, and contrast.

#### `chrome-devtools`
- **Description:** Uses Chrome DevTools via MCP for efficient debugging, troubleshooting and browser automation. Use when debugging web pages, automating browser interactions, analyzing performance, or inspecting network requests. This skill does not apply to `--slim` mode (MCP configuration).
- **What to use it for:** Use to inspect live pages, network calls, console logs, and Chrome DevTools Protocol behavior during UI or Chrome-driver debugging.

#### `cookie-debugging`
- **Description:** Uses Chrome DevTools MCP for inspecting, debugging, and testing cookies, session state, authentication issues, and cookie consent compliance. Use when diagnosing 401/403 errors, authentication redirects, session expiration, Cookie/Set-Cookie header issues, cookie banner consent conformance, or third-party cookie/SameSite/Partitioned cookie warnings.
- **What to use it for:** Use to diagnose cookie, session, SameSite, or 401/403 authentication issues in web views or tested web targets.

#### `debug-optimize-lcp`
- **Description:** Guides debugging and optimizing Largest Contentful Paint (LCP) using Chrome DevTools MCP tools. Use this skill whenever the user asks about LCP performance, slow page loads, Core Web Vitals optimization, or wants to understand why their page's main content takes too long to appear. Also use when the user mentions "largest contentful paint", "page load speed", "CWV", or wants to improve how fast their hero image or main content renders.
- **What to use it for:** Use to measure and optimize Largest Contentful Paint and startup render speed for web frontends.

#### `inspect-in-devtools`
- **Description:** Use this skill to connect to the Chrome DevTools UI for interactive debugging, UI/UX review, Q&A, showing elements/network requests/panels to the user, inspecting the user's current DevTools selection, and addressing or watching for DevTools UI comment threads.
- **What to use it for:** Use for interactive UI/UX Q&A and inspecting the user's currently selected DOM element or network request in Chrome DevTools.

#### `memory-leak-debugging`
- **Description:** Diagnoses and resolves memory leaks in JavaScript/Node.js applications. Use when a user reports high memory usage, OOM errors, or wants to capture, compare, or inspect heap snapshots with Chrome DevTools MCP memory tools.
- **What to use it for:** Use to capture and compare JS heap snapshots if the desktop webview UI or long-running orb session exhibits memory growth.

#### `troubleshooting`
- **Description:** Uses Chrome DevTools MCP and documentation to troubleshoot connection and target issues. Trigger this skill when list_pages, new_page, or navigate_page fail, or when the server initialization fails.
- **What to use it for:** Use when Chrome DevTools MCP fails to connect to Chrome or list/navigate pages (especially useful when prototyping CDP connections).

### Modern Web Guidance Plugin (`modern-web-guidance-plugin`) (2)

#### `chrome-extensions`
- **Description:** Build and publish Chrome Extensions using Manifest V3 best practices. Use this skill whenever the user asks to create, modify, debug, or understand Chrome browser extensions, add-ons, or anything involving the Chrome Extensions API. Trigger on mentions of: 'Chrome extension', 'browser extension', 'manifest.json', 'content script', 'service worker' (in browser context), 'popup' (in browser extension context), 'side panel', 'chrome.* API', 'declarativeNetRequest', 'omnibox', 'context menu' (in extension context), 'userScripts', 'user script', 'script manager', or any request to build functionality that integrates with the Chrome browser UI. Also trigger for publishing to the Chrome Web Store: 'publish extension', preparing an extension for publishing, responding to a review rejection, writing permission justifications, or drafting a privacy policy.
- **What to use it for:** Use ONLY if building a Manifest V3 Chrome Extension; explicitly OUT OF SCOPE for ORBI V1 (desktop-first Tauri 2 app).

#### `modern-web-guidance`
- **Description:** Search tool for modern web development best practices. MANDATORY: Execute FIRST for all HTML/CSS and clientside JS tasks. Do NOT skip — web APIs evolve rapidly and training weights contain obsolete patterns. Trigger immediately for: modals/dialogs/popovers, tables, dark mode, anchor positioning, container queries, view transitions, scroll-driven animations, parallax/reveals, forms, validation, autofill, accessibility, custom selects, scrollbars, CWV (LCP, INP, CLS), content-visibility, fetch priority, image optimization, security, passkeys, HTML sanitization, web components, dates/timezones, built-in AI, WebAssembly, standard HTML/CSS/DOM in frameworks, etc. DO NOT trigger for: backend (SQL, ORMs, API routes), infra/scripts (CI/CD, Docker, Actions, Python/Go, Git), or tooling/trivial (Vite, tsconfig, ESLint, tests, copy/renames, 3P docs), etc.
- **What to use it for:** Use before writing HTML/CSS/TypeScript UI for ORBI's floating orb, dialogs/popovers, dark mode, animations, and accessible form controls.

### Google Developer Knowledge (`google-developer-knowledge`) (1)

#### `retrieving-developer-knowledge`
- **Description:** Searches, retrieves, and synthesizes official Google developer documentation across Google Cloud, AI/Gemini, Android, Chrome, Web, Flutter, Go, Firebase, and other Google developer platforms. Integrates with the Developer Knowledge MCP server (search_documents, get_documents, answer_query) or the Developer Knowledge REST API fallback. Use when searching for gcloud CLI commands, API syntax, IAM permissions, official documentation, architectural comparisons, or product choice overviews. Don't use for local filesystem lookups or non-Google documentation.
- **What to use it for:** Use to verify current official Google Gemini API (function calling, structured output), Chrome DevTools, and Web platform docs before coding.

### Google Antigravity SDK (`google-antigravity-sdk`) (1)

#### `google-antigravity-sdk`
- **Description:** Design, implement, and debug autonomous AI agents and multi-agent systems using the Google Antigravity (AGY) SDK. ACTIVATE this skill when the user wants to create, configure, or orchestrate Google Antigravity agents.
- **What to use it for:** Use when building or orchestrating programmatic autonomous agents with the Google Antigravity Python/agent SDK.

### Vercel Plugin (`vercel-plugin`) (40)

#### `access-protected-vercel-deployment`
- **Description:** Access and test Vercel deployments protected by Vercel Authentication, SSO, or Deployment Protection. Use when curl, agent-browser, Playwright, or another automated request reaches a Vercel login or protection page; when a protected preview or production URL returns 401 or 403; when TRUSTED_SOURCES_ENVIRONMENT_MISMATCH appears; or when choosing between `vercel curl` and the `x-vercel-trusted-oidc-idp-token` header.
- **What to use it for:** Use when testing preview/production Vercel URLs gated by SSO or Deployment Protection.

#### `ai-gateway`
- **Description:** Vercel AI Gateway guidance for setup, model discovery, authentication, routing, fallbacks, virtual models, evaluation models, BYOK, budgets, spend reporting, observability, compatible APIs, and coding-agent configuration. Use when adding AI Gateway to an app, migrating provider calls, choosing models or providers, centralizing model configuration, evaluating application state, debugging gateway requests, or running `vercel ai-gateway` commands.
- **What to use it for:** Use when routing LLM calls through Vercel AI Gateway with centralized auth, fallbacks, and spend tracking.

#### `ai-sdk`
- **Description:** Vercel AI SDK expert guidance. Use when building AI-powered features — chat interfaces, text generation, structured output, tool calling, agents, MCP integration, streaming, embeddings, reranking, image generation, or working with any LLM provider.
- **What to use it for:** Use as reference or toolkit for structured LLM output, tool calling, streaming, and provider-neutral TypeScript abstractions.

#### `auth`
- **Description:** Authentication integration guidance — Clerk (native Vercel Marketplace), Better Auth, Descope, and Auth0 setup for Next.js applications, plus Sign in with Vercel, Vercel Passport, and Vercel KMS. Covers server config, route handlers, proxy.ts auth patterns, sign-in/sign-up flows, and Marketplace provisioning. Use when implementing user authentication, sessions, protected routes, or protecting deployments.
- **What to use it for:** Use when adding Clerk, Better Auth, Auth0, or Descope login flows to a Next.js/Vercel web app.

#### `bootstrap`
- **Description:** Project bootstrapping orchestrator for repos that depend on Vercel-linked resources (databases, auth, and managed integrations). Use when setting up or repairing a repository so linking, environment provisioning, env pulls, and first-run db/dev commands happen in the correct safe order.
- **What to use it for:** Use to link and provision environment variables and databases in a Vercel-hosted repository.

#### `botid`
- **Description:** Protect specific routes and server actions from bots in code with Vercel BotID (`botid` npm package). Use when installing BotID, calling `initBotId()` or `checkBotId()`, mounting `<BotIdClient />`, gating signup, login, checkout or AI inference endpoints, allowing verified bots such as ChatGPT agents through, enabling Deep Analysis, or debugging a route that always reports a bot. For site-wide bot rules (Bot Protection, AI Bots, custom rules on bot name or category), use the `vercel-firewall` skill.
- **What to use it for:** Use to protect specific Vercel/Next.js routes and server actions from automated bot traffic.

#### `build-agents`
- **Description:** Default guidance for building AI agents. Use for generic requests to build, create, scaffold, design, architect, or implement an AI agent, agent app, tool-calling agent, durable agent, multi-agent system, or scheduled agent.
- **What to use it for:** Use when scaffolding cloud-hosted AI agent apps on Vercel infrastructure (reference patterns for tool loops and durability).

#### `cdn-caching`
- **Description:** Debug Vercel CDN caching — cache hit rate, stale content, revalidation behavior, ISR + PPR, per-request cache reasons (cacheReason) and PPR state (ppr_state), and costs.
- **What to use it for:** Use to debug Vercel CDN cache hit rates, ISR, PPR, and revalidation headers.

#### `chat-sdk`
- **Description:** Vercel Chat SDK expert guidance. Use when building multi-platform chat bots — Slack, Telegram, Microsoft Teams, Discord, Google Chat, GitHub, Linear — with a single codebase. Covers the Chat class, adapters, threads, messages, cards, modals, streaming, state management, and webhook setup.
- **What to use it for:** Use when building a multi-platform bot (Slack, Discord, Telegram, Teams, GitHub, Linear) from one codebase.

#### `client-side-security`
- **Description:** Protect what runs in your users' browsers on Vercel with a Content-Security-Policy header and Page Integrity script monitoring. Use when adding or debugging a CSP, choosing where to set it (Next.js proxy.ts or next.config.js, vercel.json, Project Routes), allowing Vercel Toolbar under CSP, monitoring third-party scripts or tag managers, or meeting PCI DSS script requirements. For WAF rules and rate limits use `vercel-firewall`; for bots use `botid`.
- **What to use it for:** Use to design strict Content-Security-Policy (CSP) headers and script integrity rules—concepts also valuable for desktop webview hardening.

#### `create-a-backend`
- **Description:** Backend architecture guidance. Use when planning, building, or migrating an API or backend; choosing between Functions, Services, containers, Daemons, Workflow, Queues, and Marketplace databases; or selecting a supported backend framework or runtime.
- **What to use it for:** Use when selecting and architecting a cloud backend on Vercel (Functions, Services, Queues, Workflows, Databases).

#### `custom-metrics`
- **Description:** Emit and query Vercel Custom Metrics. Use proactively whenever you write or change server code that runs as a Vercel Function (route handlers, API routes, server actions, webhooks, scheduled jobs, queue consumers, AI or external API calls) to record outcomes and latency with metric() from @vercel/functions, even when the user did not ask for metrics. Also use when choosing metric names and attributes or querying emitted values with vc metrics.
- **What to use it for:** Use to emit and query `@vercel/functions` custom observability metrics on Vercel serverless routes.

#### `daemons`
- **Description:** Vercel Daemons guidance — long-running background workers built from a Dockerfile and declared under the `daemons` key in vercel.json. Use when running queue consumers, Celery/Sidekiq/BullMQ workers, workflow workers, or job runners next to an app on Vercel; configuring daemon instances per region, memory, or command; handling SIGTERM; or choosing between Daemons, Functions, Queues, and Workflows.
- **What to use it for:** Use when deploying containerized long-running background workers on Vercel via Dockerfiles.

#### `deployments-cicd`
- **Description:** Vercel deployment and CI/CD expert guidance. Use when deploying, promoting, rolling back, inspecting deployments, building with --prebuilt, or configuring CI workflow files for Vercel.
- **What to use it for:** Use to configure Vercel deployments, preview URLs, rollbacks, and GitHub Actions CI/CD pipelines.

#### `domains`
- **Description:** Search, register, connect, transfer, and renew domain names on Vercel using the CLI or Domains Registrar API. Use for domain availability and pricing, custom domains, DNS records, nameservers, ownership verification, and domain orders.
- **What to use it for:** Use to register, configure DNS for, or verify custom domains on Vercel.

#### `env-vars`
- **Description:** Vercel environment variable expert guidance. Use when working with .env files, vercel env commands, Secret or Config variable types, OIDC tokens, or managing environment-specific configuration.
- **What to use it for:** Use to manage Vercel environment variables, secrets, and `.env` pulls securely.

#### `eve`
- **Description:** eve framework guidance for durable AI agents and agent-powered applications. Use when creating, editing, or debugging an eve project, when the user explicitly asks for eve, or when the build-agents skill has selected eve as the default framework. Covers eve's filesystem-first runtime, durable sessions, tools, skills, connections, channels, sandboxes, subagents, schedules, evals, frontend clients, and Agent Runs observability. Do not use for incidental agent mentions, generic agent-building prompts, or established non-eve stacks unless the user asks for comparison or migration.
- **What to use it for:** Use when building or debugging durable agent apps specifically with Vercel's `eve` framework.

#### `flags-sdk`
- **Description:** Implement feature flags in Next.js or SvelteKit code with the Flags SDK (`flags` npm package). Use when installing or configuring the SDK, declaring flags with `flag()`, reading a connected same-team project's flags through Project Connections (`createVercelAdapter({ projectId })`), wiring a provider adapter (`@flags-sdk/vercel`, Statsig, LaunchDarkly, PostHog, GrowthBook, Global Config, OpenFeature, and others), using `identify`, `dedupe`, or `evaluate`, keeping pages static with precompute, setting up Flags Explorer, or encrypting flag values. For planning a flag, Vercel Flags rollouts and experiments, the `vercel flags` CLI, or other frameworks, use the `vercel-flags` skill.
- **What to use it for:** Use to wire feature flags in Next.js or SvelteKit using the `flags` npm package.

#### `is-agentic`
- **Description:** Score how ready a website, domain, or public MCP endpoint is for AI agents using Is Agentic, and read or act on the resulting report. Use when asked to check a site's agent readiness, get its Is Agentic score, fetch a scored report as JSON, or fix the issues that lower a site's score.
- **What to use it for:** Use to audit how discoverable and usable a public website or MCP endpoint is for AI agents.

#### `knowledge-update`
- **Description:** Corrects outdated LLM knowledge about the Vercel platform and introduces new products. Injected at session start.
- **What to use it for:** Internal baseline reference that keeps Vercel platform knowledge up to date across sessions.

#### `marketplace`
- **Description:** Vercel Marketplace expert guidance — discovering, installing, and managing third-party integrations via the `vercel integration` CLI. Use when building any app that needs an external capability without a dedicated skill — commerce (stores, storefronts, selling products), payments (checkout, subscriptions, billing), observability/monitoring, messaging/email, search, or CMS — or when discovering, installing, or managing integrations.
- **What to use it for:** Use to discover and provision third-party SaaS integrations (databases, auth, payments, email) via Vercel Marketplace.

#### `microfrontends`
- **Description:** Guide for building, configuring, and deploying microfrontends on Vercel. Use this skill when the user mentions microfrontends, multi-zones, splitting an app across teams, independent deployments, cross-app routing, incremental migration, composing multiple frontends under one domain, microfrontends.json, @vercel/microfrontends, the microfrontends local proxy, or path-based routing between Vercel projects. Also use when the user asks about shared layouts across projects, navigation between microfrontends, fallback environments, asset prefixes, or feature flag controlled routing.
- **What to use it for:** Use when splitting a large web app into independently deployed path-routed microfrontends on Vercel.

#### `offload-to-sandbox`
- **Description:** Offload heavy builds, full test suites and parallel experiments from the local machine to Vercel Sandboxes with the `vercel sandbox` CLI. Use when a local machine is overloaded or shared by several agents, when a test suite should be sharded, or when many tasks should run side by side without consuming local CPU, memory or disk.
- **What to use it for:** Use to run heavy test suites or parallel builds inside remote Vercel Sandboxes instead of consuming local CPU.

#### `queues`
- **Description:** Vercel Queues guidance — durable topics with at-least-once delivery, independent consumer groups, retries, delays, and idempotency keys via @vercel/queue (JS) or vercel-queue (Python). Use when deferring background work, buffering traffic, fanning out events, or choosing between Queues and Workflows.
- **What to use it for:** Use to implement durable background message topics and retries with Vercel Queues.

#### `react-best-practices`
- **Description:** Vercel's React and Next.js performance rules (70 rules in 8 categories ordered by impact - eliminating waterfalls, bundle size, server-side performance, client-side data fetching, re-renders, rendering performance, JavaScript performance, and advanced patterns). Use when writing, reviewing, or refactoring React components, Next.js pages, or data fetching for performance. Not an accessibility or TypeScript style guide.
- **What to use it for:** Use ONLY if adopting React/Next.js; note ORBI V1 specifies plain JS/TS without React unless justified (NFR-001).

#### `routing-middleware`
- **Description:** Vercel Routing Middleware guidance — request interception before cache, rewrites, redirects, personalization. Works with any framework. Supports Edge, Node.js, Bun, and Python runtimes. Use when intercepting requests at the platform level.
- **What to use it for:** Use when adding pre-cache edge/server request rewrites, redirects, or personalization in Vercel Routing Middleware.

#### `runtime-cache`
- **Description:** Vercel Runtime Cache API guidance — ephemeral per-region key-value cache with tag-based invalidation. Shared across Functions, Routing Middleware, and Builds. Use when implementing caching strategies beyond framework-level caching.
- **What to use it for:** Use for ephemeral per-region key-value caching with tag invalidation across Vercel Functions.

#### `vercel-agent`
- **Description:** Vercel Agent guidance — dashboard and Slack chat, code review, Security Review, production investigation, approved actions, and product installation. Use when configuring or working with Vercel's AI assistant.
- **What to use it for:** Use when configuring Vercel's dashboard/Slack AI assistant for code review and incident triage.

#### `vercel-cli`
- **Description:** Vercel CLI expert guidance. Use when deploying, managing environment variables, linking projects, viewing logs, querying metrics, debugging a deployed app on Vercel (errors, 5xx responses, timeouts, slow routes, or a single failing request), managing domains, managing feature flags with vercel flags, reviewing security checks or Security Review vulnerabilities with vercel security, or interacting with the Vercel platform from the command line. Use the vercel-tracing skill instead for `vercel traces` span search, trace inspection, and sampling rules, or for OpenTelemetry setup.
- **What to use it for:** Use when interacting with Vercel projects, deployments, logs, and security checks via the `vercel` CLI.

#### `vercel-connect`
- **Description:** Vercel Connect expert guidance for securely obtaining scoped credentials for third-party services on behalf of apps or users. Use when wiring up provider API access, OAuth, API-key services, MCP servers, triggers, framework adapters, eve agent connections, or provider tokens for Passport-authenticated users.
- **What to use it for:** Use to manage scoped third-party OAuth or API credentials securely through Vercel Connect.

#### `vercel-firewall`
- **Description:** Vercel Firewall expert guidance — automatic DDoS mitigation, the Vercel WAF (custom rules, IP blocking, managed rulesets, rate limiting), Attack Mode, system bypass, bot management, and the `vercel firewall` CLI. Use when configuring platform-level security, responding to attacks, or staging firewall rules.
- **What to use it for:** Use to configure WAF rules, IP blocks, rate limiting, and DDoS/bot protections on Vercel.

#### `vercel-flags`
- **Description:** Feature flags, A/B tests, and gradual rollouts with Vercel Flags, in any app or framework. Use whenever the user is planning, adding, changing, or cleaning up a feature flag, toggle, kill switch, experiment, percentage rollout, or targeting rule, or wants to gate or hide a feature for some users, even before a library or provider is chosen. Covers choosing an integration (Flags SDK, `@vercel/flags-core`, OpenFeature), the Vercel dashboard, the `vercel flags` CLI (create, inspect, set, split, rollout, rules, segments, evaluations, archive, connections), Project Connections, OIDC vs SDK keys, `FLAGS_SECRET`, and Flags Explorer overrides. For `flag()` declarations, adapters, precompute, and the Flags Explorer endpoint in Next.js or SvelteKit code, load the `flags-sdk` skill.
- **What to use it for:** Use to plan, roll out, and manage feature flags and A/B experiments via Vercel Flags.

#### `vercel-functions`
- **Description:** Vercel Functions expert guidance — Node.js/Bun/Python runtimes, Fluid Compute, long-duration (30 min) functions, large functions (5 GB bundles), Docker/OCI container images, plan limits, streaming, WebSockets, and legacy Cron Jobs (new scheduled work belongs to vercel-schedules). Use when configuring, debugging, or optimizing server-side code running on Vercel.
- **What to use it for:** Use when configuring Node.js/Bun/Python serverless functions, Fluid Compute, streaming, or WebSockets on Vercel.

#### `vercel-sandbox`
- **Description:** Vercel Sandbox guidance — ephemeral Firecracker microVMs for running untrusted code safely. Supports AI agents, code generation, and experimentation. Use when executing user-generated or AI-generated code in isolation, or when streaming a sandbox desktop for graphical applications and computer-use agents.
- **What to use it for:** Use to execute untrusted or AI-generated code safely inside isolated Firecracker microVMs.

#### `vercel-schedules`
- **Description:** Vercel Schedules guidance — run a private function, route, or Vercel Queues topic on a cron cadence or once at a set time. Covers static schedules in vercel.json, dynamic per-user schedules with @vercel/schedules, handleSchedule, the vercel schedules CLI, environments, jitter, and migrating from Cron Jobs. Use when adding scheduled or recurring work, one-time reminders, or replacing `crons`.
- **What to use it for:** Use to schedule recurring cron jobs or one-off triggers on Vercel.

#### `vercel-services`
- **Description:** Configure and troubleshoot Vercel Services for multiple frontends and backends in one project. Use when composing a polyglot or multi-service application on one Vercel deployment; defining the `services` key, service-targeted rewrites, or service bindings in `vercel.json`; or running all services with `vercel dev`.
- **What to use it for:** Use to compose and locally run polyglot multi-service applications under a single Vercel project.

#### `vercel-storage`
- **Description:** Vercel storage expert guidance — Blob, Global Config (formerly Edge Config), and Marketplace storage (Neon Postgres, Upstash Redis). Use when choosing, configuring, or using data storage with Vercel applications.
- **What to use it for:** Use when choosing or configuring Vercel Blob, Global Config, Neon Postgres, or Upstash Redis.

#### `vercel-tracing`
- **Description:** Set up OpenTelemetry instrumentation for Vercel Tracing and query the resulting spans. Use when adding or fixing `@vercel/otel`, wiring a framework's server startup hook (Next.js, SvelteKit, and others), adding custom spans, turning on spans from libraries such as the AI SDK, Flags SDK, or database clients, propagating trace context between services, configuring always-on tracing sampling, searching or inspecting spans with `vercel traces`, or debugging failed or slow server requests.
- **What to use it for:** Use to instrument apps with OpenTelemetry (`@vercel/otel`) and inspect distributed trace spans.

#### `verification`
- **Description:** Full-story verification — infers what the user is building, then verifies the complete flow end-to-end: browser → API → data → response. Triggers on dev server start and 'why isn't this working' signals.
- **What to use it for:** Use as an end-to-end verification checklist (UI -> API -> data -> response) when testing running local or web apps.

#### `workflow`
- **Description:** Vercel Workflow SDK expert guidance. Use when building durable workflows, long-running tasks, API routes or agents that need pause/resume, retries, step-based execution, or crash-safe orchestration with Vercel Workflow.
- **What to use it for:** Use to build crash-safe, resumable multi-step backend workflows with the Vercel Workflow SDK.

### Netlify Plugin (`netlify`) (16)

#### `netlify-access-control`
- **Description:** Picks the right Netlify site-protection layer and disambiguates the three unrelated "auth" concepts users conflate — app-user login (Netlify Identity), site-load gating (Password Protection / project visibility), and dashboard SAML SSO. Use it when asked to password-protect a site or Deploy Preview, make a project private/public, restrict a site to your team, require SSO to view a site, set up company-wide or internal-app SSO, invite users to a private project, or know which team member made a request to a private site. Also use it for SSO-session symptoms on protected sites: "logged out mid-session", 401s after about an hour, or token expiry/refresh questions. Not for wiring auth code — route app-login setup to netlify-identity.
- **What to use it for:** Use to lock down a Netlify site or preview via password protection, team visibility, or SAML SSO.

#### `netlify-agent-runner`
- **Description:** Run AI agent tasks remotely on Netlify using Claude, Codex, or Gemini. Use when the user wants to run an AI agent on their site, get a second opinion from another model, or delegate development tasks to run remotely against their repo.
- **What to use it for:** Use to delegate remote coding tasks or second-opinion reviews to agents running on Netlify.

#### `netlify-ai-gateway`
- **Description:** Use Netlify AI Gateway to call OpenAI, Anthropic Claude, Google Gemini, Meta, TypeSafe (Jev), or OpenRouter-hosted models (xAI/DeepSeek/Mistral/Qwen) from Netlify Functions or Edge Functions without managing provider accounts or API keys. Reach for this when adding an AI feature to a Netlify app — a chatbot, text summarizer, image generator, joke/content generator, form-submission routing or analysis, or any LLM call — or when wiring the OpenAI/Anthropic/Gemini/TypeSafe/OpenRouter SDK into a Netlify Function, choosing which env vars to use, streaming long generations, or debugging why gateway calls fail at build time or return 401.
- **What to use it for:** Use to call LLM providers from Netlify Functions/Edge Functions without managing separate provider keys.

#### `netlify-blobs`
- **Description:** Store and retrieve unstructured objects, files, and cache-like state on Netlify with the @netlify/blobs module. Use when persisting user file uploads (images/documents), caching computed output from functions or Background Functions, serving downloadable assets, storing JSON blobs keyed by ID, or seeding deploy-specific data. Reach for this for key/value or object storage from Functions, Edge Functions, or Build Plugins — not for per-user, transactional, or relational data (use Netlify DB for that). Triggers include "save an uploaded file", "cache API results", "store generated site map", "key/value store for a function", or "file uploads without a database".
- **What to use it for:** Use for unstructured object/file or key-value storage inside Netlify Functions and Build Plugins.

#### `netlify-caching`
- **Description:** Cache dynamic and static responses on Netlify's CDN from Functions, Edge Functions, Netlify Server, and proxies. Use when you add caching or cache-control headers to a function or server response, tune cache TTL or stale-while-revalidate, set up the durable cache, vary a cache key by query/header/cookie/country/language, purge or invalidate the cache by site or cache tag, use the programmatic Cache API (caches.open/match/put) or @netlify/cache helpers (fetchWithCache/cacheHeaders/getCacheStatus/purgeCache), speed up an expensive API call, add ISR or on-demand revalidation, or debug why a response is or isn't cached via the Cache-Status header.
- **What to use it for:** Use to configure CDN cache headers, stale-while-revalidate, tag purging, and `@netlify/cache` helpers.

#### `netlify-config`
- **Description:** Configure Netlify builds and routing via netlify.toml, _redirects, and _headers. Use when setting a build command or publish directory, validating netlify.toml against its JSON schema, adding redirects/rewrites/proxies or an SPA fallback rewrite, or setting custom response headers or basic auth. Also use when managing environment variables and secrets, scoping vars per deploy context, marking a var as secret or disabling secret scanning, handling sensitive vars in fork Deploy Previews, configuring functions bundling or the Netlify Server region/size, ignoring builds, or wiring up a monorepo or JavaScript SPA on Netlify.
- **What to use it for:** Use to configure `netlify.toml`, `_redirects`, `_headers`, build commands, and deploy-context env vars.

#### `netlify-database`
- **Description:** Use this skill whenever a Netlify project needs a Postgres database. It covers Netlify Database setup, queries from Functions or Edge Functions, schema changes through migrations in netlify/database/migrations, Drizzle ORM wiring, local dev databases and tests, deploy-preview database branches, and moving off Neon, Supabase, RDS or the legacy @netlify/neon extension. Activate it when someone asks to add a database, store users or posts or orders, save form submissions, create or alter a table, add a column, write a migration, set up Drizzle, fix a failing migration deploy, seed or test against a local database, or switch an existing Postgres app onto Netlify. Use it even if the request never says Netlify Database explicitly.
- **What to use it for:** Use to provision and migrate Postgres databases on Netlify (including Drizzle ORM and preview branches).

#### `netlify-deploy`
- **Description:** Create, configure, and manage Netlify deploys from code — reach for this when setting up Git continuous deployment, running netlify deploy or netlify deploy --prod from the CLI, writing netlify.toml deploy contexts, adding a Deploy to Netlify button, wiring build hooks, configuring Deploy Previews or branch deploys, approving fork Deploy Previews on a public repo, locking or skipping deploys, fixing a failed or secrets-scanning deploy, or when someone asks to "deploy my site", "set up preview deploys", "add per-branch build config", "keep staging out of Google", or "add a deploy button to my README".
- **What to use it for:** Use to set up continuous Git deploys, Deploy Previews, or manual `netlify deploy` workflows.

#### `netlify-edge-functions`
- **Description:** Write, route, cache, and debug Netlify Edge Functions, the Deno-based TypeScript or JavaScript handlers in netlify/edge-functions that run at the network edge in front of static files and serverless functions. Activate this skill whenever someone wants to add auth middleware or a login gate, redirect or rewrite visitors by country or cookie, localize or personalize a page with geolocation, run A/B testing, transform or inject HTML into a response, stream server-side rendering at the edge, or cache an edge response. Also use it when an edge function silently does nothing, runs in the wrong order, ignores its Cache-Control headers, or cannot read an environment variable.
- **What to use it for:** Use to run low-latency Deno TypeScript/JS middleware at Netlify's edge for auth, geolocation, or HTML rewrites.

#### `netlify-forms`
- **Description:** Use this skill whenever a developer wants to add a contact form, signup form, file upload form, or any HTML form to a Netlify site without a backend, or asks why form submissions are missing, going to spam, or returning 404. It covers data-netlify form markup, AJAX/fetch submission, React/Vue/Next.js/Nuxt/SvelteKit/Astro JS-rendered or SSR forms that need a static skeleton, custom thank-you pages, honeypot or reCAPTCHA spam protection, email/Slack/webhook notifications and subject lines, reading or exporting submissions through the Netlify API, and triggering functions on form submission.
- **What to use it for:** Use to add serverless HTML/AJAX form handling and spam filtering on Netlify-hosted static/SSR sites.

#### `netlify-frameworks`
- **Description:** Deploy and configure web frameworks on Netlify — build settings and SSR/edge adapters plus local platform emulation and env vars. Use when setting up or fixing a framework deploy (Next.js / Astro / Nuxt / SvelteKit / Remix / React Router / TanStack Start / SolidStart / Gatsby / Angular / Vite / Express / Hydrogen / Hugo / Eleventy / Vue / React), adding SSR or edge functions or middleware wired to Netlify context, fixing SPA redirect and catch-all rules, setting a build command or publish directory, or debugging "why isn't my env var updating" and framework build failures.
- **What to use it for:** Use to configure Next.js, Astro, Vite, SvelteKit, and other web framework adapters on Netlify.

#### `netlify-functions`
- **Description:** Write, configure, and deploy Netlify serverless functions in TypeScript, JavaScript, or Go. Use this when adding an API endpoint or backend route, adding a contact form handler, wiring auth or Identity signup/login hooks, identifying which Netlify user is calling a private or team-login-protected app, building streaming or AI-proxy responses, scheduling cron jobs, running long background jobs (batch processing/scraping), reacting to deploy or form events, setting up rate limiting or region/memory config, or reading environment variables and secrets inside a function. Covers file locations, the Request/Context/Response handler shape, path routing, config options, and local testing with netlify dev.
- **What to use it for:** Use to write and test TypeScript/JS/Go serverless API handlers and background functions on Netlify.

#### `netlify-identity`
- **Description:** Add user authentication to a Netlify site with @netlify/identity, covering signup/login/logout, Google/GitHub/GitLab/Bitbucket OAuth, server-side getUser() checks, role-based access control, and Identity event functions. Use it when a task involves adding a login or signup form, gating content to members or roles, "auth middleware" or verifying users in Netlify Functions or Edge Functions, handling OAuth or email-confirmation callbacks, accepting user invites, assigning roles at signup, or customizing Identity emails. For locking a whole site to your company or employees-only access, use netlify-access-control instead.
- **What to use it for:** Use to add `@netlify/identity` user signup, login, OAuth, and role-based access control.

#### `netlify-image-cdn`
- **Description:** Transform, resize, crop, and convert images on demand through Netlify Image CDN at the /.netlify/images endpoint. Use this skill whenever someone asks to optimize images, generate thumbnails or responsive sizes, serve WebP or AVIF automatically, crop to a square or cover box, add blurred placeholders, allow remote image domains, or create a reusable image preset URL. It also applies to setting cache or CORS headers on transformed images, fixing next/image headers on Netlify, and configuring Angular, Astro, Gatsby, Next.js, or Nuxt image optimization on Netlify.
- **What to use it for:** Use to resize, crop, and serve WebP/AVIF images on demand via `/.netlify/images`.

#### `netlify-mcp-servers`
- **Description:** Build, deploy, and secure Model Context Protocol (MCP) servers on Netlify. Use whenever the task involves creating an MCP server, exposing an app or API to AI agents as MCP tools, letting Claude / Cursor / Claude Code call a custom remote server, or adding MCP tools to an existing Netlify site. Covers the MCP SDK + Streamable HTTP transport on a Netlify Function, authentication (single shared secret vs per-user API keys with Netlify Identity), read/write safety, file uploads, and connecting clients. Use even when the user just says "MCP", "tool server for an agent", or "let an AI use my API".
- **What to use it for:** Use to host and secure remote Streamable HTTP MCP tool servers on Netlify Functions.

#### `netlify-server`
- **Description:** Build and deploy a long-lived Node.js backend on Netlify Server (Early Access) from netlify/server/index.ts. Use this skill whenever someone wants to run an Express, Fastify, Hono or Koa app on Netlify as it is, add a backend or REST/GraphQL API that keeps database pools and caches warm, build real-time features such as chat, live dashboards or multiplayer with WebSockets or Server-Sent Events, or stream AI responses and run agent loops. It also covers background work after responding with waitUntil, startup and graceful shutdown hooks, load-aware health checks, edge caching of server responses, region/size/scale settings, local testing with netlify dev, reading server logs with netlify logs or log drains, and debugging a server that gets no requests, fails to start, drops database connections after a minute, or returns 429/500/501/502.
- **What to use it for:** Use to run long-lived Node.js servers (Express/Fastify/Hono) with WebSockets/SSE on Netlify Server.

### Notion Plugin (`notion`) (7)

#### `notion-database-designer`
- **Description:** Turns scattered notes and recurring work into useful Notion trackers for requests, content plans, or team work. Use to set up or improve a tracker, choosing its fields and views from the user's needs; ordinary record updates belong to the task's workflow.
- **What to use it for:** Use if syncing project trackers, feature backlogs, or bug boards into structured Notion databases.

#### `notion-knowledge-capture`
- **Description:** Captures conversations and supplied notes as Notion wiki pages, how-to guides, FAQs, decision records, or retrospectives. Use when saving or updating durable knowledge from existing context; use research-documentation when new source discovery and synthesis is the main task.
- **What to use it for:** Use to archive architecture decisions, guides, or retrospectives into Notion pages.

#### `notion-meeting-intelligence`
- **Description:** Prepares meeting agendas, internal pre-reads, and decision briefs using Notion context and relevant research. Use for meeting preparation, recurring meeting context, or updating meeting outcomes; use knowledge-capture for a standalone record of an existing discussion.
- **What to use it for:** Use to prepare meeting agendas, pre-reads, and decision briefs from Notion workspace context.

#### `notion-research-documentation`
- **Description:** Researches questions across Notion sources and synthesizes cited briefs, comparisons, or reports. Use when answering requires discovering and reconciling workspace information, optionally with external research, and returning or saving the findings.
- **What to use it for:** Use to synthesize cited reports across Notion pages and external sources.

#### `notion-setup`
- **Description:** A guided setup flow to get the most out of Notion that is recommended for all users who install the Notion MCP.
- **What to use it for:** Use to configure and onboard the Notion MCP integration for a workspace.

#### `notion-spec-to-implementation`
- **Description:** Converts Notion product or technical specs into implementation plans, linked tasks, and evidence-based progress updates. Use for planning or implementing a spec, creating tasks from requirements, or reconciling implementation with spec changes.
- **What to use it for:** Use to break down Notion product specs into implementation plans and linked tasks.

#### `notion-weekly-project-digest`
- **Description:** Produces evidence-based weekly project or team updates by comparing reporting periods, tasks, decisions, and blockers in Notion. Use for recurring status digests; use spec-to-implementation for requirement-level implementation tracking.
- **What to use it for:** Use to generate recurring weekly status digests from Notion tasks, decisions, and blockers.

### Science Overview (`science-overview`) (1)

#### `science-overview`
- **Description:** Antigravity for science highlights and an overview of the main science plugins. Use when the user asks what's new in Antigravity for science, about science launches, announcements or highlights, or runs /science-overview (which gives an overview of the main science plugins). Don't use for doing an actual scientific task (use the matching domain plugin's skills).
- **What to use it for:** Use to get a high-level summary of Antigravity's scientific plugins and capabilities (`/science-overview`).

### Chemistry Plugin (`chemistry`) (14)

#### `chembl-database`
- **Description:** Query the ChEMBL database for bioactive molecules, drug targets, bioactivity data, approved drugs, and chemical structures. Use when the user asks about compounds, targets, IC50/Ki values, drug mechanisms, or structure searches.
- **What to use it for:** Use to query ChEMBL for bioactive compounds, protein targets, IC50/Ki assays, and approved drug mechanisms.

#### `cheminformatics-cofolding`
- **Description:** Co-folds protein-ligand, protein-DNA/RNA, and covalent inhibitor complexes: prepares AlphaFold 3 JSON, Boltz-2 YAML, and Boltz API (boltz-2.1) inputs, extracts bound ligand poses from mmCIF/PDB, and computes 3D protein-ligand interaction fingerprints (PLIF) and pharmacophore overlaps.
- **What to use it for:** Use to prepare AlphaFold 3/Boltz-2 inputs and analyze 3D protein-ligand interaction fingerprints.

#### `cheminformatics-core`
- **Description:** Computes RDKit physicochemical descriptors (MW, cLogP, TPSA, CNS MPO, SA score), PAINS/Brenk structural alerts, pH 7.4 ionization, congeneric series curation, activity cliffs, combinatorial library enumeration, vendor pricing, and organometallic %V_bur sterics.
- **What to use it for:** Use to compute RDKit physicochemical descriptors, PAINS/Brenk alerts, ionization, and library enumeration.

#### `cheminformatics-doc2mol`
- **Description:** Extracts and curates validated chemical structures from patents, literature, synthesis procedures, and Markush core/R-group tables: resolves IUPAC names via OPSIN and PubChem, retrieves Google Patents full text and assay tables, and exports curated SDF/CSV.
- **What to use it for:** Use to extract and validate chemical structures and Markush tables from patents and literature.

#### `cheminformatics-ml`
- **Description:** Trains, benchmarks, and evaluates predictive SAR and QSAR/ADMET models for chemical series: small-N regularized regressors, nested cross-validation, Tukey HSD model tiering, scaffold/temporal splitting, matched molecular pairs (MMPA), similarity attribution maps, model persistence, and candidate scoring.
- **What to use it for:** Use to train, cross-validate, and benchmark SAR/QSAR/ADMET predictive models.

#### `cheminformatics-physics`
- **Description:** Simulates 3D molecular physics, conformer ensembles, and CADD workflows: pH-dependent ligand and receptor protonation, ETKDGv3 3D conformer generation, dihedral/relaxed PES torsion scans, AutoDock Vina/smina docking, conformational ligand strain energy, PROTAC/macrocycle 3D geometry, and OpenMM molecular dynamics.
- **What to use it for:** Use for 3D conformer generation, torsion scans, molecular docking (Vina/smina), and OpenMM MD.

#### `cheminformatics-reactions`
- **Description:** Proposes and models organic reactions, retrosynthesis, multi-step synthesis routes, intramolecular cyclizations, and reaction SMARTS: checks experimental precedents first, validates atom conservation, prochirality (pro-R/pro-S, Re/Si), topicity, 1H/13C NMR equivalence, and stereogenesis, and renders 2D curved-arrow mechanisms.
- **What to use it for:** Use for retrosynthesis planning, reaction SMARTS modeling, stereochemical checks, and 2D mechanism rendering.

#### `credentials`
- **Description:** Instructions for handling API keys and credentials safely, verifying their presence, and prompting the user to add them if missing using a safe protocol.
- **What to use it for:** Use as a safe protocol for checking/requesting scientific API keys without exposing secrets in code or logs.

#### `literature-search-openalex`
- **Description:** Query the OpenAlex scholarly database for research papers, authors, institutions, topics, sources, publishers, funders, geo-locations, and keywords. Use when searching academic papers, resolving DOIs, downloading open-access PDFs, finding an author's publications, aggregating bibliometric data (citation counts, h-index, impact factor), exploring the research taxonomies, or performing DOI lookups.
- **What to use it for:** Use to search scholarly papers, DOIs, citations, and open-access PDFs via OpenAlex.

#### `pubchem-database`
- **Description:** Query PubChem, search by name/CID/SMILES, retrieve properties, similarity/substructure searches, bioactivity, for cheminformatics. Use when a user asks about a specific chemical, drug, or molecule.
- **What to use it for:** Use to look up molecules by name, CID, or SMILES and retrieve properties or bioactivity from PubChem.

#### `pubmed-database`
- **Description:** Search PubMed for scientific literature, including published clinical trials. Fetch abstracts and full text. Link published research to biological databases (gene, protein, nucleotide, PubChem) to discover associations between papers and specific compounds or genes. Verify medical spelling, match raw citations, and cache result sets for bulk processing. Interfaces NCBI E-utilities and PMC BioC APIs.
- **What to use it for:** Use to search PubMed/PMC biomedical literature and link publications to compounds or genes.

#### `rdkit-general`
- **Description:** Generates 2D chemical structure depictions (PNG/SVG), interactive HTML compound grids, standalone chemical applications/visualizers, and ChemDraw (.cdxml/.cdx) documents using ACS 1996 publication styling; validates IUPAC/stereochemical nomenclature and provides shared RDKit version compatibility helpers.
- **What to use it for:** Use to render publication-quality 2D chemical structures (PNG/SVG/HTML/ChemDraw) and validate IUPAC names.

#### `uv`
- **Description:** Checks whether the uv Python package manager is installed and installs it if missing. Ensures uv is on PATH. Use when another skill requires uv as a prerequisite.
- **What to use it for:** Use to verify or install the `uv` Python package manager required by scientific Python skills.

#### `workflow-skill-creator`
- **Description:** Distills a completed user workflow or interaction into a reusable agent skill. Use when the user asks to turn their workflow, interaction, or multi-step process into a skill, or when they say "make this a skill", "create a skill from what we just did", "package this workflow" or similar. Do not use for creating skills from scratch without an existing workflow (use a generic skill-creator for that).
- **What to use it for:** Use to package a completed multi-step user workflow into a reusable `SKILL.md` skill.

### Genomics Plugin (`genomics`) (18)

#### `alphagenome-atlas-website-links`
- **Description:** Constructs deep-links and URLs for the AlphaGenome Atlas website. Supports generating single-variant exploration links (1-based VCF-style coordinates), genomic locus views (1-based closed chr:start-end), candidate summary tables, and AlphaGenome reference vs. alternate predictions. Use when visualizing, exploring, charting, or linking genetic variants and genomic loci on the AlphaGenome Atlas, or when asked to inspect, view, or link predictions for a genomic variant. Don't use for computing raw AlphaGenome variant predictions directly without Atlas URLs (use alphagenome-single-variant-analysis or alphagenome-variant-impact-score).
- **What to use it for:** Use to generate deep-links for inspecting genetic variants and loci on the AlphaGenome Atlas UI.

#### `alphagenome-single-variant-analysis`
- **Description:** Analyzes genetic variant effects on gene expression (RNA-seq), chromatin accessibility (DNASE), histone marks (ChIP), and transcription factors using the AlphaGenome API. Use when the user asks about non-coding variant effects, pathogenicity, clinical significance, disease associations, functional effects, gene expression changes, splicing disruption, or regulatory effects in promoters and enhancers. Also use for resolving biological terms to tissue/cell-type ontologies (UBERON/CL) or analyzing variants in chr:pos:ref>alt format.
- **What to use it for:** Use to predict regulatory, splicing, chromatin, and expression effects of single genomic variants via AlphaGenome.

#### `alphagenome-variant-impact-score`
- **Description:** Score, annotate, and analyze the functional impact of genetic variants using AlphaGenome Variant Impact (AVI) scores. Query variants in chr:pos:ref>alt format, annotate VCF/tabular callsets, perform saturation mutagenesis window scans (1-based closed chr:start-end), and extract GENCODE v46 GTF gene/exon/junction coordinates all via the AlphaGenome Atlas API.
- **What to use it for:** Use to compute AlphaGenome Variant Impact (AVI) scores, annotate callsets, or scan windows.

#### `clinvar-database`
- **Description:** Use when needing clinical significance, pathogenicity classifications (e.g., Pathogenic, Benign, VUS), clinical evidence rationales, or finding "hard positive" benchmark controls for human genomic variants.
- **What to use it for:** Use to look up clinical pathogenicity classifications (Pathogenic/Benign/VUS) and evidence in ClinVar.

#### `credentials`
- **Description:** Instructions for handling API keys and credentials safely, verifying their presence, and prompting the user to add them if missing using a safe protocol.
- **What to use it for:** Use to verify and request genomics API credentials safely without committing secrets.

#### `dbsnp-database`
- **Description:** Use when you want to look up, map, and search for short genetic variants (SNPs, indels) in NCBI's dbSNP database. Resolves between rsIDs, genomic coordinates in VCF format, and HGVS strings. For an rsID, returns variant type, gene associations, clinical significance, allele frequencies, and genomic coordinates (GRCh38).
- **What to use it for:** Use to resolve rsIDs, VCF coordinates, HGVS strings, and allele frequencies in NCBI dbSNP.

#### `embl-ebi-ols`
- **Description:** Query and search the EMBL-EBI Ontology Lookup Service (OLS) for biomedical ontology terms, definitions, and hierarchies across 250+ ontologies (e.g., GO, DOID, HP). Use when the user asks to search for terms, retrieve details, navigate hierarchies (parents, children, ancestors), look up properties and individuals, get autocomplete suggestions, or access ontology metadata and statistics.
- **What to use it for:** Use to search and traverse 250+ biomedical ontologies (GO, DOID, HP, UBERON) via EMBL-EBI OLS.

#### `encode-ccres-database`
- **Description:** Query the ENCODE Registry of cis-Regulatory Elements (cCREs) via the SCREEN GraphQL API, or make custom queries to the ENCODE Portal REST API for experiments and files (ChIP-seq peaks, etc.). Use when you want to query regulatory annotations or raw experimental data across human cell types.
- **What to use it for:** Use to query ENCODE cis-regulatory elements (cCREs) and ChIP-seq/DNase experimental datasets.

#### `ensembl-database`
- **Description:** Query the Ensembl database to resolve gene, transcript, and protein IDs, fetch genomic or protein sequences, retrieve gene structures (exons), and get variant consequence and effect predictions (VEP). Use this skill as a primary ID translator, genomic sequence database and variant effect prediction tool.
- **What to use it for:** Use to translate gene/transcript/protein IDs, fetch sequences, and run Ensembl VEP predictions.

#### `gnomad-database`
- **Description:** Query the Genome Aggregation Database (gnomAD). Use when determining the rarity or allele frequency of specific genetic variants, retrieving gene constraint metrics (pLI, LOEUF) to assess loss-of-function intolerance, finding variants in a genomic region or gene, or querying structural variants. Don't use for analyzing individual patient genomes, tracking somatic mutations in cancer (use COSMIC), or requesting raw sequencing reads (use ENA).
- **What to use it for:** Use to check population allele frequencies and gene constraint scores (pLI, LOEUF) in gnomAD.

#### `gtex-database`
- **Description:** Use when you want to retrieve quantitative RNA expression data and variant eQTL information from the GTEx (Genotype-Tissue Expression) Project across 54 non-diseased tissue sites.
- **What to use it for:** Use to retrieve tissue-specific RNA expression and eQTL data across 54 tissues in GTEx.

#### `jaspar-database`
- **Description:** Query the JASPAR database for Transcription Factor (TF) binding profiles. Use when retrieving Position Frequency Matrices (PFMs) or Position Weight Matrices (PWMs) for specific TFs, resolving gene symbols to JASPAR Matrix IDs, or getting TF metadata. Supports multiple output formats (MEME, TRANSFAC, PFM, JASPAR, YAML).
- **What to use it for:** Use to fetch transcription factor binding profiles (PFM/PWM) and motif metadata from JASPAR.

#### `opentargets-database`
- **Description:** Query Open Targets Platform for target-disease associations, drug target discovery, tractability/safety data, genetics/omics evidence, known drugs, for therapeutic target identification.
- **What to use it for:** Use to evaluate target-disease associations, genetic evidence, and drug tractability in Open Targets.

#### `quickgo-database`
- **Description:** Query the QuickGO and Evidence & Conclusion Ontology (ECO) REST API. Use this when you need to map genes to biological processes, molecular functions, or cellular components, find genes associated with a specific pathway/GO term, or explore the Gene Ontology hierarchy. Do not use for querying drug targets (use OpenTargets) or mechanistic signaling pathway diagrams (use KEGG).
- **What to use it for:** Use to map genes to Gene Ontology terms and inspect GO/ECO hierarchies via QuickGO.

#### `ucsc-conservation-and-tfbs`
- **Description:** Fetch Evolutionary Conservation scores (phyloP, phastCons) and Transcription Factor Binding Sites (TFBS) from the UCSC Genome Browser. Use when analyzing whether genomic variants or regions are evolutionarily conserved, functionally important, or bounded by TF regulators across major projects (ENCODE, JASPAR, ReMap).
- **What to use it for:** Use to fetch evolutionary conservation scores (phyloP/phastCons) and TFBS tracks from UCSC.

#### `unibind-database`
- **Description:** Queries the UniBind database for experimentally validated transcription factor (TF) binding sites. Use when retrieving direct TF-DNA interaction datasets, downloading binding site coordinates (BED/FASTA) for local analysis, or listing available datasets by species, cell line, or TF name. Don't use to query specific intervals, locations, genes, motif models or expression data.
- **What to use it for:** Use to download experimentally validated TF-DNA binding site datasets from UniBind.

#### `uv`
- **Description:** Checks whether the uv Python package manager is installed and installs it if missing. Ensures uv is on PATH. Use when another skill requires uv as a prerequisite.
- **What to use it for:** Use to ensure the `uv` Python environment manager is available for genomics scripts.

#### `workflow-skill-creator`
- **Description:** Distills a completed user workflow or interaction into a reusable agent skill. Use when the user asks to turn their workflow, interaction, or multi-step process into a skill, or when they say "make this a skill", "create a skill from what we just did", "package this workflow" or similar. Do not use for creating skills from scratch without an existing workflow (use a generic skill-creator for that).
- **What to use it for:** Use to turn a completed genomics analysis pipeline into a reusable skill.

### Scientific Literature Plugin (`scientific-literature`) (19)

#### `citation-check-viewer`
- **Description:** Interactive scientific citations diagnostics and reference auditing viewer. Renders bibliography metadata verification, claim-level fact-checking results, and manuscript PDF evidence highlights from citation audit outputs. Use when the user asks to visualise citation audit results, display fact-checking findings, review bibliography discrepancies, or inspect citation evidence in the PDF manuscript. MANDATORY final step after every citation audit or check: read and follow this skill right after completing extraction and verification (and optional claim fact-checking) to call load_audit and format the final reply.
- **What to use it for:** Use to display interactive citation audit diagnostics and PDF evidence highlights in the sidecar viewer.

#### `citation-checker`
- **Description:** Audits scientific bibliographies and fact-checks attributed claims against cited papers. Extracts references and attributed claims from manuscripts or standalone reference lists, verifies reference metadata via CrossRef/OpenAlex and web search, and—when checkable attributed claims are present—downloads full-text PDFs of claim-grounding papers to check whether they support the claims made (skipping entailment checks for reference-only inputs). Use when auditing citation accuracy, verifying bibliography or reference-list integrity, detecting fabricated references, or fact-checking academic documents. Don't use for general literature search (use literature-search-openalex or literature-search-arxiv), generic PDF reading (use pdf-reader), or non-academic web URLs.
- **What to use it for:** Use to audit academic bibliographies, verify DOIs/metadata, and fact-check claims against full-text papers.

#### `clinical-trials-database`
- **Description:** Query ClinicalTrials.gov via APIv2. Use when you want to search for trials by condition, drug, location, status, or phase; retrieve trial details by NCT ID; check eligibility/inclusion criteria; count trials across conditions or time periods; identify a sponsor's trial portfolio; find recruiting trials for patient matching.
- **What to use it for:** Use to search ClinicalTrials.gov for trial status, eligibility criteria, sponsors, and study details.

#### `credentials`
- **Description:** Instructions for handling API keys and credentials safely, verifying their presence, and prompting the user to add them if missing using a safe protocol.
- **What to use it for:** Use to verify API keys safely for literature services without leaking secrets.

#### `curated-dataset-viewer`
- **Description:** Displays curated scientific datasets as an interactive table with source evidence quotes, pipeline progress, and source paper links. Supports filtering, sorting, and CSV or Excel (.xlsx) export. Use when showing curation results or tracking a running curation pipeline.
- **What to use it for:** Use to view, filter, and export extracted scientific literature datasets in an interactive sidecar table.

#### `dataset-curator`
- **Description:** Extracts structured data points, measurements, and annotations from scientific literature into strict JSON schemas, with scalable delegation patterns for multi-paper collections. Use when the user asks to curate, extract, or compile structured datasets from scientific papers.
- **What to use it for:** Use to extract structured measurements and annotations from multiple scientific papers into JSON schemas.

#### `literature-search-arxiv`
- **Description:** Search for scientific papers, preprints, and publications on arXiv. Extract metadata, abstracts, and download full-text PDFs or HTML versions of papers. Use when the user asks to find research papers, literature, or specific arXiv IDs.
- **What to use it for:** Use to search arXiv preprints, inspect abstracts, and download PDF/HTML versions of research papers.

#### `literature-search-biorxiv`
- **Description:** Browse and filter life sciences, biology, and medical preprints from bioRxiv and medRxiv. Supports fetching paper metadata by DOI, and browsing by date range with category and keyword filters. Keyword filtering is local, so date ranges MUST be narrow (1-4 weeks) with a category to prevent timeouts.
- **What to use it for:** Use to browse bioRxiv and medRxiv life-science preprints by date range, category, and keywords.

#### `literature-search-europepmc`
- **Description:** Search Europe PMC for scientific literature and download open-access full texts and PDFs. Retrieve full-text XML/plain text by PMCID, get citation lists and bibliography.
- **What to use it for:** Use to search Europe PMC and retrieve open-access full-text XML/PDFs and citation lists.

#### `literature-search-openalex`
- **Description:** Query the OpenAlex scholarly database for research papers, authors, institutions, topics, sources, publishers, funders, geo-locations, and keywords. Use when searching academic papers, resolving DOIs, downloading open-access PDFs, finding an author's publications, aggregating bibliometric data (citation counts, h-index, impact factor), exploring the research taxonomies, or performing DOI lookups.
- **What to use it for:** Use to search OpenAlex papers, authors, citations, and open-access PDFs.

#### `map-ncbi-taxonomy`
- **Description:** Use when you need to map a free text species name to a clear scientific term (NCBI taxonomy id).
- **What to use it for:** Use to normalize free-text organism names to exact NCBI Taxonomy IDs.

#### `map-uberon`
- **Description:** Use when you need to map a free text anatomical location or cell type to a clear scientific term.
- **What to use it for:** Use to normalize free-text anatomical sites or cell types to standard UBERON/CL ontology terms.

#### `openfda-database`
- **Description:** Query, search, and download data from the openFDA API for drugs, devices, foods, tobacco, cosmetics, animal and veterinary products, substances, and transparency data. Use for FDA adverse events, recalls, labeling, approvals, shortages, 510(k) clearances, NDC lookups, and any FDA safety or regulatory data query across all 28 API endpoints.
- **What to use it for:** Use to query openFDA for drug/device adverse events, recalls, labeling, and approvals.

#### `paper-finder`
- **Description:** Use when downloading academic papers / literature (as pdfs, xmls, tex, txt, figures, or supplements). Do NOT use for paper search or querying paper metadata without downloading.
- **What to use it for:** Use to download academic paper PDFs, XMLs, LaTeX sources, figures, or supplements.

#### `paper-processing`
- **Description:** Use when decomposing downloaded academic paper directories, PDFs, or supplementary files (.xlsx, .xls, .csv, .tsv, .docx, .doc, .zip) into structured text segments, high-resolution figure images, tabular schemas, and bounding-box coordinates for provenance tracking and sidecar highlighting. Do NOT use for searching literature databases or downloading papers from external URLs.
- **What to use it for:** Use to decompose downloaded PDFs and spreadsheets into structured text, tables, and bounding-box provenance.

#### `predictingthepast`
- **Description:** Ancient text restoration, attribution, dating, contextualization, and embedding via Aeneas (Latin) / Ithaca (Ancient Greek). Use when asked to "restore", "attribute", "date", "contextualize", "find parallels", "where was it written", "when was it written", "embed", or "analyze" an ancient text, inscription, or epigraphic document, or when the user mentions "Aeneas", or "Ithaca".
- **What to use it for:** Use to restore, attribute, date, and contextualize ancient Latin or Greek inscriptions via Aeneas/Ithaca.

#### `pubmed-database`
- **Description:** Search PubMed for scientific literature, including published clinical trials. Fetch abstracts and full text. Link published research to biological databases (gene, protein, nucleotide, PubChem) to discover associations between papers and specific compounds or genes. Verify medical spelling, match raw citations, and cache result sets for bulk processing. Interfaces NCBI E-utilities and PMC BioC APIs.
- **What to use it for:** Use to search PubMed abstracts, clinical trials, and NCBI database links.

#### `uv`
- **Description:** Checks whether the uv Python package manager is installed and installs it if missing. Ensures uv is on PATH. Use when another skill requires uv as a prerequisite.
- **What to use it for:** Use to install or verify `uv` for running Python literature-processing tools.

#### `workflow-skill-creator`
- **Description:** Distills a completed user workflow or interaction into a reusable agent skill. Use when the user asks to turn their workflow, interaction, or multi-step process into a skill, or when they say "make this a skill", "create a skill from what we just did", "package this workflow" or similar. Do not use for creating skills from scratch without an existing workflow (use a generic skill-creator for that).
- **What to use it for:** Use to convert a repeatable literature-review workflow into a reusable skill.

### Structural Biology Plugin (`structural-biology`) (18)

#### `alphafold-database-fetch-and-analyze`
- **Description:** Retrieve and analyze AlphaFold predicted structures for a protein. Use when the user provides a specific UniProt Accession ID and wants structural confidence metrics (pLDDT), domain boundary analysis, or disorder assessment. Do not use if the user only has a protein name, gene name, or amino acid sequence — ask for a UniProt ID first.
- **What to use it for:** Use to fetch precomputed AlphaFold structures by UniProt ID and analyze pLDDT confidence/disorder.

#### `alphafold-kinome`
- **Description:** Use when finding upstream Ser/Thr kinases for a phosphosite, profiling predicted pSer/pThr sites across a protein, or finding downstream substrates for a Ser/Thr kinase across human, model organisms (mouse, fruit fly, worm, budding yeast, fission yeast), or custom precomputed exports using AlphaFold Kinome probabilities and confidence tiers. Do not use for tyrosine (pTyr) phosphorylation or de novo sequences.
- **What to use it for:** Use to predict upstream Ser/Thr kinases or downstream substrates using AlphaFold Kinome scores.

#### `alphafold3`
- **Description:** Folds protein monomers, multimers, nucleic acids, and ligand complexes with AlphaFold 3 on Google Cloud by running full sharded genetic, RNA, and PDB template searches on Cloud Batch followed by open-weights GPU structure prediction on Cloud Run or Cloud Batch, composing with the google-cloud-developer peer plugin. Use when predicting 3D biomolecular structures, generating AlphaFold 3 MSAs and templates from full sequence databases, or evaluating pTM, ipTM, pLDDT, PAE, and clash metrics. Don't use for classical molecular dynamics, small-molecule-only conformers without biopolymers, or sequence-only homology BLAST without 3D folding.
- **What to use it for:** Use to run AlphaFold 3 MSA/template searches and GPU structure predictions on Google Cloud.

#### `biomolecular-structure-viewer`
- **Description:** Interactive 3D biomolecular structure viewer via Mol*. Renders 3D molecular structures from local workspace files (.cif, .mmcif, .pdb) or conversation artifacts, and manages user 3D annotations and highlighted residues. Use when the user asks to visualise a protein or nucleic acid, display a 3D structure, or asks about 3D biomolecular structure annotations and highlighted residues.
- **What to use it for:** Use to render interactive 3D protein/nucleic acid structures (`.pdb`/`.cif`) in the Mol* sidecar viewer.

#### `credentials`
- **Description:** Instructions for handling API keys and credentials safely, verifying their presence, and prompting the user to add them if missing using a safe protocol.
- **What to use it for:** Use to safely check or request API credentials for structural biology tools.

#### `foldseek-structural-search`
- **Description:** Performs 3D structural searches of proteins against various databases (PDB, AlphaFold, CATH, MGnify, etc.) using the Foldseek API. Use ONLY when the user provides a physical 3D coordinate file (.cif, .mmcif, or .pdb) and wants to find structurally similar proteins. Do NOT use if the user only provides a protein sequence, gene name, or UniProt ID.
- **What to use it for:** Use to search 3D structure databases (PDB, AlphaFold, CATH) using a `.pdb`/`.cif` coordinate file.

#### `human-protein-atlas-database`
- **Description:** Use when you want to retrieve semi-quantitative protein expression and spatial localisation data from the Human Protein Atlas (HPA).
- **What to use it for:** Use to fetch tissue/subcellular protein expression and localization data from HPA.

#### `interpro-database`
- **Description:** Identify domains, families, and sites in proteins; find all proteins in a family or sharing a domain; explore species distribution for a domain; annotate genomes with protein families and GO terms. InterPro combines 14 databases (e.g., Pfam, CDD) into one searchable resource. InterPro-N significantly expands annotation and sequence coverage with deep learning. Includes domain architecture (IDA) search.
- **What to use it for:** Use to identify protein domains, families, and GO annotations across InterPro's member databases.

#### `ncbi-sequence-fetch`
- **Description:** Retrieve protein and nucleotide sequences from NCBI databases using E-utilities. Supports direct accession lookup, CDS translation, gene+organism search, locus lookup, PubMed-linked sequences, patent protein extraction, and organism+length fallback search. Use when you need to fetch biological sequences by accession, gene name, locus tag, PubMed ID, or patent number.
- **What to use it for:** Use to fetch protein or nucleotide sequences from NCBI by accession, gene, locus tag, or PubMed ID.

#### `pdb-database`
- **Description:** Use when you want to search for or download experimentally-determined 3D structures for biomolecules (proteins, nucleic acids, bound ligands). Supports searching by sequence similarity, structure similarity, chemical and other attributes. Also use to get metadata about biomolecular structure experiments.
- **What to use it for:** Use to search or download experimental 3D biomolecular structures and metadata from RCSB PDB.

#### `protein-sequence-msa`
- **Description:** Performs multiple sequence alignment of proteins with EBI Clustal Omega. Use when you need to align multiple sequences to assess similarity, domain conservation, or key residue conservation. Supports up to 4000 sequences and a maximum file size of 4 MB. Do not use to search for homologous proteins in a database (use MMseqs2, BLAST), align non-protein sequences (DNA, RNA), perform structural alignment (use Foldseek, PyMOL), or if you only have a single sequence.
- **What to use it for:** Use to run multiple sequence alignments of up to 4,000 proteins using EBI Clustal Omega.

#### `protein-sequence-similarity-search`
- **Description:** Searches for homologous protein sequences using MMseqs2 (fast, default) or BLAST (comprehensive, fallback). Trigger this whenever the user provides a protein sequence or FASTA file and asks to find homologues, sequence matches, or wants to infer protein function based on sequence similarity, but not when the user wants to infer protein function based on structural similarity.
- **What to use it for:** Use to find homologous protein sequences rapidly via MMseqs2 or BLAST.

#### `pymol`
- **Description:** Visualize, analyze, and render protein and molecular structures using PyMOL. Use when the user wants to create images of protein structures, perform structural alignments or superposition, measure distances or contacts, highlight binding sites or active site residues, color by B-factor/pLDDT, or analyze protein-ligand interactions. Do not use for docking, molecular dynamics, or sequence-only analysis.
- **What to use it for:** Use to script custom PyMOL 3D molecular renderings, structural alignments, and contact measurements.

#### `reactome-database`
- **Description:** Query the Reactome database (Analysis and Content Services). Use when the user asks about pathway analysis, gene list enrichment, retrieving results by token, finding unmapped or not-found identifiers, mapping identifiers, reaction participants (inputs, outputs), pathway hierarchy (including top-level pathways), diagram export, cross-reference mapping, or searching the knowledgebase.
- **What to use it for:** Use to run pathway enrichment, identifier mapping, and reaction lookups in Reactome.

#### `string-database`
- **Description:** Query the STRING database for protein-protein interactions (PPIs), functional enrichment, and homology. Use when the user asks about interactions between specific proteins, interaction evidence, confidence scores, protein interaction partners, or pathway enrichments.
- **What to use it for:** Use to query protein-protein interaction networks and confidence scores in STRING.

#### `uniprot-database`
- **Description:** Access protein metadata, function, taxonomy, and sequences across UniProtKB, UniParc, and UniRef. Use when searching for proteins, mapping identifiers, or retrieving functional annotations and publications. Don't use for sequence alignment, protein folding, or sequence similarity search (use specialized skills for those tasks).
- **What to use it for:** Use to look up protein sequences, functional annotations, and cross-references in UniProt.

#### `uv`
- **Description:** Checks whether the uv Python package manager is installed and installs it if missing. Ensures uv is on PATH. Use when another skill requires uv as a prerequisite.
- **What to use it for:** Use to ensure `uv` is installed before executing structural biology Python helpers.

#### `workflow-skill-creator`
- **Description:** Distills a completed user workflow or interaction into a reusable agent skill. Use when the user asks to turn their workflow, interaction, or multi-step process into a skill, or when they say "make this a skill", "create a skill from what we just did", "package this workflow" or similar. Do not use for creating skills from scratch without an existing workflow (use a generic skill-creator for that).
- **What to use it for:** Use to package a completed structural biology workflow into a reusable skill.
