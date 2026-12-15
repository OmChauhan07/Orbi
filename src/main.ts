import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, LogicalSize, PhysicalPosition } from "@tauri-apps/api/window";
import type { BrowserDriver, BrowserDriverStatus, OrbiTabInfo } from "./actions/driver";
import { MockBrowserDriver } from "./actions/mock-driver";
import { buildGoogleSearchUrl, type ActionPlanEnvelope, type BrowserAction } from "./actions/schema";
import { TauriBrowserDriver } from "./actions/tauri-driver";
import {
  OrbiOrchestrator,
  type ActionStepReport,
  type ExecutionRunReport,
} from "./agent/orchestrator";
import {
  COLLAPSED_WINDOW_SIZE,
  EXPANDED_WINDOW_SIZE,
  exceededDragThreshold,
  nudgeOrbPosition,
  type OrbPosition,
  type OrbVisualState,
  type OrbWindowBridge,
} from "./orb/orb-controller";
import { MockProvider } from "./providers/mock-provider";
import {
  PROVIDER_MODELS,
  TauriLLMProvider,
  deleteProviderApiKey,
  getProviderCredentialStatus,
  saveProviderApiKey,
} from "./providers/tauri-provider";
import type { LLMProvider, ProviderId } from "./providers/types";
import { OrbiLocalStore } from "./storage/local-store";
import {
  VoiceController,
  VoiceSpeaker,
  parseVoiceDecision,
  summarizeExecutionForSpeech,
  summarizePlanForSpeech,
} from "./voice/voice-controller";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function createWindowBridge(): OrbWindowBridge {
  const desktop = isTauriRuntime();

  return {
    isDesktop: () => desktop,
    async loadPosition() {
      if (!desktop) return null;
      return invoke<OrbPosition | null>("load_orb_position");
    },
    async savePosition(pos: OrbPosition) {
      if (!desktop) return;
      await invoke("save_orb_position", { position: pos });
    },
    async setExpandedWindow(expanded: boolean) {
      if (!desktop) return;
      const win = getCurrentWindow();
      const target = expanded ? EXPANDED_WINDOW_SIZE : COLLAPSED_WINDOW_SIZE;
      await win.setSize(new LogicalSize(target.width, target.height));
    },
    async startDragging() {
      if (!desktop) return;
      await getCurrentWindow().startDragging();
    },
    async getCurrentPosition() {
      if (!desktop) return null;
      const pos = await getCurrentWindow().outerPosition();
      return { x: pos.x, y: pos.y };
    },
    async setPosition(pos: OrbPosition) {
      if (!desktop) return;
      await getCurrentWindow().setPosition(new PhysicalPosition(pos.x, pos.y));
    },
    async hideToTray() {
      if (!desktop) return;
      await invoke("hide_to_tray");
    },
    async quitApp() {
      if (!desktop) return;
      await invoke("quit_orbi");
    },
  };
}

function describeActionTarget(action: BrowserAction): string {
  switch (action.tool) {
    case "open_tab":
      return action.args.url;
    case "search_web":
      return `${action.args.query} -> ${buildGoogleSearchUrl(action.args.query)}`;
    case "close_ORBI_tab":
      return `ORBI session tab #${action.args.tabId}`;
    case "open_desktop_app":
      return `Desktop app: ${action.args.appId}`;
    case "inspect_page":
      return `Inspect ORBI tab #${action.args.tabId}`;
    case "click_element":
      return `Tab #${action.args.tabId}: click "${action.args.targetText}"`;
    case "type_text":
      return `Tab #${action.args.tabId}: type into "${action.args.targetField}"${action.args.submit ? " + Enter" : ""}`;
    case "scroll_page":
      return `Tab #${action.args.tabId}: scroll ${action.args.direction}`;
  }
}

function formatStateLabel(state: OrbVisualState): string {
  switch (state) {
    case "idle":
      return "Idle";
    case "listening":
      return "Listening";
    case "planning":
      return "Planning";
    case "awaiting_approval":
      return "Review Plan";
    case "executing":
      return "Executing";
    case "error":
      return "Error";
  }
}

async function bootstrap(): Promise<void> {
  const bridge = createWindowBridge();
  const desktop = bridge.isDesktop();
  const driver: BrowserDriver = desktop ? new TauriBrowserDriver() : new MockBrowserDriver();
  const orchestrator = new OrbiOrchestrator(driver);
  const store = new OrbiLocalStore();
  const voice = new VoiceController();
  const speaker = new VoiceSpeaker();

  let prefs = store.loadPreferences();
  let pendingPlan: {
    plan: ActionPlanEnvelope;
    userRequest: string;
    repaired: boolean;
  } | null = null;
  let expanded = false;
  let planningInFlight = false;
  let voiceModeActive = false;
  let voicePhase: "idle" | "listening_task" | "listening_confirm" = "idle";
  let pendingConsentAction: "mic" | "voice_mode" = "mic";

  const el = {
    shell: document.getElementById("orbi-shell"),
    orbButton: document.getElementById("orb-button") as HTMLButtonElement | null,
    dragHandleBtn: document.getElementById("drag-handle-btn") as HTMLButtonElement | null,
    hideTrayBtn: document.getElementById("hide-tray-btn") as HTMLButtonElement | null,
    collapseBtn: document.getElementById("collapse-btn") as HTMLButtonElement | null,
    quitBtn: document.getElementById("quit-btn") as HTMLButtonElement | null,
    panel: document.getElementById("assistant-panel"),
    statusBadge: document.getElementById("status-badge"),
    liveAnnouncer: document.getElementById("live-announcer"),
    tabBtns: Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]')),
    tabPanels: Array.from(document.querySelectorAll<HTMLElement>('[role="tabpanel"]')),
    activeProviderPill: document.getElementById("active-provider-pill"),
    chromePill: document.getElementById("chrome-pill"),
    desktopScanPill: document.getElementById("desktop-scan-pill"),
    desktopWindowsSummary: document.getElementById("desktop-windows-summary"),
    taskForm: document.getElementById("task-form") as HTMLFormElement | null,
    taskInput: document.getElementById("task-input") as HTMLTextAreaElement | null,
    planBtn: document.getElementById("plan-btn") as HTMLButtonElement | null,
    voiceModeBtn: document.getElementById("voice-mode-btn") as HTMLButtonElement | null,
    voiceBtn: document.getElementById("voice-btn") as HTMLButtonElement | null,
    voiceBanner: document.getElementById("voice-banner"),
    voiceBannerText: document.getElementById("voice-banner-text"),
    voiceStopBtn: document.getElementById("voice-stop-btn") as HTMLButtonElement | null,
    voiceModeExitBtn: document.getElementById("voice-mode-exit-btn") as HTMLButtonElement | null,
    errorBanner: document.getElementById("error-banner"),
    clarificationCard: document.getElementById("clarification-card"),
    clarificationText: document.getElementById("clarification-text"),
    planReviewCard: document.getElementById("plan-review-card"),
    planRepairedNote: document.getElementById("plan-repaired-note"),
    planSummary: document.getElementById("plan-summary"),
    planActionsList: document.getElementById("plan-actions-list"),
    discardPlanBtn: document.getElementById("discard-plan-btn") as HTMLButtonElement | null,
    approvePlanBtn: document.getElementById("approve-plan-btn") as HTMLButtonElement | null,
    cancelExecBtn: document.getElementById("cancel-exec-btn") as HTMLButtonElement | null,
    refreshTabsBtn: document.getElementById("refresh-tabs-btn") as HTMLButtonElement | null,
    noTabsNote: document.getElementById("no-tabs-note"),
    sessionTabsList: document.getElementById("session-tabs-list"),
    clearHistoryBtn: document.getElementById("clear-history-btn") as HTMLButtonElement | null,
    noHistoryNote: document.getElementById("no-history-note"),
    historyList: document.getElementById("history-list"),
    providerSelect: document.getElementById("provider-select") as HTMLSelectElement | null,
    modelSelect: document.getElementById("model-select") as HTMLSelectElement | null,
    credentialSection: document.getElementById("credential-section"),
    credStatusText: document.getElementById("cred-status-text"),
    credentialForm: document.getElementById("credential-form") as HTMLFormElement | null,
    apiKeyInput: document.getElementById("api-key-input") as HTMLInputElement | null,
    toggleKeyVisBtn: document.getElementById("toggle-key-visibility-btn") as HTMLButtonElement | null,
    removeKeyBtn: document.getElementById("remove-key-btn") as HTMLButtonElement | null,
    testConnectionBtn: document.getElementById("test-connection-btn") as HTMLButtonElement | null,
    connectionResult: document.getElementById("connection-result"),
    runtimeMode: document.getElementById("runtime-mode"),
    chromeStatus: document.getElementById("chrome-status"),
    orbCoords: document.getElementById("orb-coords"),
    launchChromeBtn: document.getElementById("launch-chrome-btn") as HTMLButtonElement | null,
    voiceBackendStatus: document.getElementById("voice-backend-status"),
    speakResponsesToggle: document.getElementById("speak-responses-toggle") as HTMLInputElement | null,
    voiceAutoConfirmToggle: document.getElementById("voice-autoconfirm-toggle") as HTMLInputElement | null,
    testVoiceBtn: document.getElementById("test-voice-btn") as HTMLButtonElement | null,
    voiceConsentDialog: document.getElementById("voice-consent-dialog") as HTMLDialogElement | null,
  };

  if (!el.shell || !el.orbButton || !el.panel || !el.taskForm || !el.taskInput) {
    return;
  }

  const announce = (msg: string) => {
    if (el.liveAnnouncer) {
      el.liveAnnouncer.textContent = msg;
    }
  };

  const setOrbState = (next: OrbVisualState) => {
    el.shell?.setAttribute("data-state", next);
    if (el.statusBadge) {
      el.statusBadge.textContent = formatStateLabel(next);
    }
  };

  const showError = (msg: string | null) => {
    if (!el.errorBanner) return;
    if (!msg) {
      el.errorBanner.hidden = true;
      el.errorBanner.textContent = "";
      return;
    }
    el.errorBanner.textContent = msg;
    el.errorBanner.hidden = false;
  };

  const updateVoiceModeUI = () => {
    if (el.voiceModeBtn) {
      el.voiceModeBtn.setAttribute("aria-pressed", String(voiceModeActive));
      el.voiceModeBtn.textContent = voiceModeActive ? "Voice Mode: On" : "Voice Mode: Off";
    }
    if (el.voiceModeExitBtn) {
      el.voiceModeExitBtn.hidden = !voiceModeActive;
    }
  };

  const speakIfEnabled = async (text: string) => {
    if ((voiceModeActive || prefs.speakResponses) && speaker.isSupported()) {
      await speaker.speak(text);
    }
  };

  const exitVoiceMode = (silent = false) => {
    voiceModeActive = false;
    voicePhase = "idle";
    voice.abort();
    speaker.stop();
    updateVoiceModeUI();
    if (el.voiceBanner) el.voiceBanner.hidden = true;
    if (el.voiceBtn) el.voiceBtn.setAttribute("aria-pressed", "false");
    if (!silent) {
      setOrbState(pendingPlan ? "awaiting_approval" : "idle");
      announce("Voice Mode turned off.");
    }
  };

  const createActiveProvider = (): LLMProvider => {
    const model = prefs.selectedModels[prefs.selectedProvider];
    if (prefs.selectedProvider === "mock" || !desktop) {
      return new MockProvider({ model: prefs.selectedModels.mock });
    }
    return new TauriLLMProvider(prefs.selectedProvider, model);
  };

  const renderProviderPills = () => {
    if (el.activeProviderPill) {
      const model = prefs.selectedModels[prefs.selectedProvider];
      const suffix = !desktop && prefs.selectedProvider !== "mock" ? " (Web Preview -> Mock)" : "";
      el.activeProviderPill.textContent = `Provider: ${prefs.selectedProvider} (${model})${suffix}`;
    }
  };

  const populateModelSelect = (providerId: ProviderId) => {
    if (!el.modelSelect) return;
    el.modelSelect.replaceChildren();
    const models = PROVIDER_MODELS[providerId];
    const current = prefs.selectedModels[providerId];
    for (const m of models) {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      opt.selected = m === current;
      el.modelSelect.appendChild(opt);
    }
  };

  const refreshCredentialStatus = async () => {
    if (!el.credentialSection || !el.credStatusText) return;
    if (prefs.selectedProvider === "mock") {
      el.credentialSection.hidden = true;
      return;
    }
    el.credentialSection.hidden = false;
    if (!desktop) {
      el.credStatusText.textContent = "Desktop runtime required";
      return;
    }
    try {
      const status = await getProviderCredentialStatus(prefs.selectedProvider);
      if (status.configured) {
        const srcLabel = status.source === "keyring" ? "Windows Credential Manager" : ".env";
        el.credStatusText.textContent = `Configured via ${srcLabel} (${status.maskedHint ?? "••••"})`;
      } else {
        el.credStatusText.textContent = "Not configured";
      }
    } catch (err) {
      el.credStatusText.textContent = err instanceof Error ? err.message : "Status unavailable";
    }
  };

  const refreshChromeStatus = async () => {
    let status: BrowserDriverStatus;
    try {
      status = await driver.getStatus();
    } catch {
      status = { installed: false, running: false, driverName: driver.name, executablePath: null };
    }

    if (el.chromeStatus) {
      el.chromeStatus.textContent = status.installed
        ? `${status.running ? "Running" : "Installed"} (${status.executablePath ?? status.driverName})`
        : "Not installed";
    }
    if (el.chromePill) {
      el.chromePill.textContent = status.installed
        ? `Chrome: ${status.running ? "Connected" : "Ready"}`
        : "Chrome: Missing";
    }
  };

  const refreshDesktopScan = async () => {
    try {
      const scan = await driver.scanDesktopApps();
      if (el.desktopScanPill) {
        el.desktopScanPill.textContent =
          scan.runningAppIds.length > 0
            ? `Screen Apps: ${scan.runningAppIds.join(", ")}`
            : "Screen Apps: None detected";
      }
      if (el.desktopWindowsSummary) {
        const preview = scan.visibleWindows
          .slice(0, 4)
          .map((w) => `${w.processName}: ${w.title}`)
          .join(" · ");
        el.desktopWindowsSummary.textContent = preview
          ? `Visible on screen (${scan.visibleWindows.length}): ${preview}`
          : "Visible on screen: no external windows detected.";
      }
    } catch {
      if (el.desktopScanPill) el.desktopScanPill.textContent = "Screen Apps: Unavailable";
    }
  };

  const renderSessionTabs = async () => {
    if (!el.sessionTabsList || !el.noTabsNote) return;
    let tabs: OrbiTabInfo[];
    try {
      tabs = await driver.listOrbiTabs();
    } catch {
      tabs = [];
    }

    el.sessionTabsList.replaceChildren();
    el.noTabsNote.hidden = tabs.length > 0;

    for (const tab of tabs) {
      const li = document.createElement("li");
      li.className = "session-tab-item";

      const meta = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `#${tab.tabId} ${tab.title}`;
      const urlSpan = document.createElement("div");
      urlSpan.className = "mono-code";
      urlSpan.textContent = tab.url;
      meta.append(title, urlSpan);

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "icon-button";
      closeBtn.textContent = "Close";
      closeBtn.setAttribute("aria-label", `Close ORBI tab ${tab.tabId}`);
      closeBtn.addEventListener("click", async () => {
        try {
          await driver.closeOrbiTab(tab.tabId);
          await renderSessionTabs();
          announce(`Closed ORBI tab ${tab.tabId}.`);
        } catch (err) {
          showError(err instanceof Error ? err.message : "Failed to close ORBI tab.");
        }
      });

      li.append(meta, closeBtn);
      el.sessionTabsList.appendChild(li);
    }
  };

  const renderHistory = () => {
    if (!el.historyList || !el.noHistoryNote) return;
    const runs = store.loadHistory();
    el.historyList.replaceChildren();
    el.noHistoryNote.hidden = runs.length > 0;

    for (const run of runs) {
      const li = document.createElement("li");
      li.className = "history-item";

      const top = document.createElement("div");
      top.className = "action-item-header";
      const reqEl = document.createElement("strong");
      reqEl.textContent = run.userRequest;
      const badge = document.createElement("span");
      badge.className = "step-pill";
      badge.dataset.status =
        run.outcome === "completed"
          ? "completed"
          : run.outcome === "cancelled"
            ? "cancelled"
            : "failed";
      badge.textContent = run.outcome;
      top.append(reqEl, badge);

      const meta = document.createElement("span");
      meta.className = "muted-text";
      meta.textContent = `${new Date(run.timestampIso).toLocaleTimeString()} · ${run.providerId} (${run.model}) · ${run.steps.length} action(s)`;

      li.append(top, meta);
      el.historyList.appendChild(li);
    }
  };

  const renderPlanSteps = (
    actionsOrSteps: BrowserAction[] | ActionStepReport[],
    isExecution: boolean,
  ) => {
    if (!el.planActionsList) return;
    el.planActionsList.replaceChildren();

    actionsOrSteps.forEach((entry, idx) => {
      const action = isExecution ? (entry as ActionStepReport).action : (entry as BrowserAction);
      const status = isExecution ? (entry as ActionStepReport).status : "pending";
      const detail = isExecution ? (entry as ActionStepReport).detail : action.reason;

      const li = document.createElement("li");
      li.className = "action-item";

      const header = document.createElement("div");
      header.className = "action-item-header";
      const label = document.createElement("strong");
      label.textContent = `${idx + 1}. ${action.tool}`;
      const pill = document.createElement("span");
      pill.className = "step-pill";
      pill.dataset.status = status;
      pill.textContent = status;
      header.append(label, pill);

      const target = document.createElement("div");
      target.className = "mono-code";
      target.textContent = describeActionTarget(action);

      const desc = document.createElement("div");
      desc.className = "muted-text";
      desc.textContent = detail;

      li.append(header, target, desc);
      el.planActionsList?.appendChild(li);
    });
  };

  const clearPlanCards = () => {
    pendingPlan = null;
    if (el.planReviewCard) el.planReviewCard.hidden = true;
    if (el.clarificationCard) el.clarificationCard.hidden = true;
    if (el.planRepairedNote) el.planRepairedNote.hidden = true;
  };

  const updateCoordsReadout = async () => {
    if (!el.orbCoords) return;
    const current = await bridge.getCurrentPosition();
    el.orbCoords.textContent = current ? `${current.x}, ${current.y}` : "Web preview";
  };

  const setExpanded = async (nextExpanded: boolean) => {
    expanded = nextExpanded;
    el.shell?.setAttribute("data-expanded", String(expanded));
    el.orbButton?.setAttribute("aria-expanded", String(expanded));
    if (el.panel) el.panel.hidden = !expanded;
    if (!expanded && voiceModeActive) {
      exitVoiceMode(true);
    }
    await bridge.setExpandedWindow(expanded);
    if (expanded) {
      el.taskInput?.focus();
      announce("ORBI assistant panel expanded.");
    } else {
      el.orbButton?.focus();
      announce("ORBI collapsed to floating orb.");
    }
    await updateCoordsReadout();
  };

  const selectTab = (tabId: string) => {
    for (const btn of el.tabBtns) {
      btn.setAttribute("aria-selected", String(btn.id === tabId));
    }
    for (const panel of el.tabPanels) {
      panel.hidden = panel.getAttribute("aria-labelledby") !== tabId;
    }
  };

  const startVoiceListening = (phase: "listening_task" | "listening_confirm") => {
    voicePhase = phase;
    showError(null);
    speaker.stop();

    const promptText =
      phase === "listening_confirm"
        ? 'Listening for "Approve" or "Cancel"...'
        : "Microphone active — speak your command...";
    if (el.voiceBannerText) el.voiceBannerText.textContent = promptText;

    voice.startClickToTalk({
      onInterim: (text) => {
        if (el.voiceBannerText) {
          el.voiceBannerText.textContent =
            phase === "listening_confirm" ? `Confirming: "${text}"` : `Listening: "${text}"`;
        }
      },
      onTranscribingChange: (transcribing) => {
        if (transcribing && el.voiceBanner) {
          el.voiceBanner.hidden = false;
          if (el.voiceBannerText) el.voiceBannerText.textContent = "Transcribing audio...";
        }
      },
      onFinal: async (text) => {
        if (phase === "listening_confirm") {
          const decision = parseVoiceDecision(text);
          if (decision === "approve") {
            await runExecution();
          } else if (decision === "cancel") {
            clearPlanCards();
            setOrbState("idle");
            announce("Plan discarded.");
            await speakIfEnabled("Plan discarded.");
            exitVoiceMode(true);
          } else {
            await speakIfEnabled(
              "I did not hear Approve or Cancel. Click Approve to run, or Cancel to discard.",
            );
          }
          return;
        }

        if (el.taskInput) {
          el.taskInput.value = text;
        }
        announce(`Captured voice command: ${text}`);
        if (voiceModeActive) {
          await runPlanning(text, true);
        } else {
          el.taskInput?.focus();
        }
      },
      onError: (message) => {
        showError(message);
        setOrbState("idle");
        if (voiceModeActive) {
          void speakIfEnabled(message);
        }
      },
      onListeningChange: (listening) => {
        if (el.voiceBanner) el.voiceBanner.hidden = !listening;
        if (el.voiceBtn) el.voiceBtn.setAttribute("aria-pressed", String(listening));
        if (listening) {
          setOrbState("listening");
        } else if (voicePhase === phase) {
          voicePhase = "idle";
          setOrbState(pendingPlan ? "awaiting_approval" : "idle");
        }
      },
    });
  };

  const runPlanning = async (userRequest: string, fromVoiceMode = false): Promise<void> => {
    if (orchestrator.isExecuting() || planningInFlight) return;
    const trimmed = userRequest.trim();
    if (!trimmed) return;

    planningInFlight = true;
    showError(null);
    clearPlanCards();
    setOrbState("planning");
    if (el.planBtn) el.planBtn.disabled = true;

    try {
      const provider = createActiveProvider();
      const result = await Promise.race([
        orchestrator.createPlan(provider, trimmed),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Planning timed out. Please try again.")), 35_000),
        ),
      ]);

      if (result.kind === "error") {
        setOrbState("error");
        showError(result.message);
        announce(result.message);
        if (fromVoiceMode || prefs.speakResponses) {
          void speakIfEnabled(result.message);
        }
        return;
      }

      if (result.kind === "clarification") {
        setOrbState("idle");
        const q = result.plan.clarificationQuestion ?? result.plan.summary;
        if (el.clarificationCard && el.clarificationText) {
          el.clarificationText.textContent = q;
          el.clarificationCard.hidden = false;
        }
        announce("Clarification needed before planning.");
        if (fromVoiceMode || prefs.speakResponses) {
          await speakIfEnabled(q);
          if (voiceModeActive) {
            startVoiceListening("listening_task");
          }
        }
        return;
      }

      pendingPlan = {
        plan: result.plan,
        userRequest: trimmed,
        repaired: result.repaired,
      };
      setOrbState("awaiting_approval");
      if (el.planSummary) el.planSummary.textContent = result.plan.summary;
      if (el.planRepairedNote) el.planRepairedNote.hidden = !result.repaired;
      renderPlanSteps(result.plan.actions, false);
      if (el.planReviewCard) el.planReviewCard.hidden = false;
      if (el.approvePlanBtn) el.approvePlanBtn.hidden = false;
      if (el.discardPlanBtn) {
        el.discardPlanBtn.hidden = false;
        el.discardPlanBtn.textContent = "Discard";
      }
      if (el.cancelExecBtn) el.cancelExecBtn.hidden = true;
      announce("Action plan ready for review. Approve to execute.");

      if (fromVoiceMode || prefs.speakResponses) {
        if (voiceModeActive && prefs.voiceAutoConfirm) {
          await speakIfEnabled(summarizePlanForSpeech(result.plan));
          if (voiceModeActive) {
            startVoiceListening("listening_confirm");
          }
        } else {
          void speakIfEnabled(summarizePlanForSpeech(result.plan));
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate action plan.";
      setOrbState("error");
      showError(msg);
      announce(msg);
    } finally {
      planningInFlight = false;
      if (el.planBtn) el.planBtn.disabled = false;
    }
  };

  const runExecution = async (): Promise<void> => {
    if (!pendingPlan || orchestrator.isExecuting()) return;
    const { plan, userRequest } = pendingPlan;
    const provider = createActiveProvider();
    pendingPlan = null;

    showError(null);
    setOrbState("executing");
    if (el.approvePlanBtn) el.approvePlanBtn.hidden = true;
    if (el.discardPlanBtn) el.discardPlanBtn.hidden = true;
    if (el.cancelExecBtn) el.cancelExecBtn.hidden = false;

    try {
      const report: ExecutionRunReport = await orchestrator.executeApprovedPlan(
        plan,
        { userRequest, providerId: provider.id, model: provider.model },
        {
          onStepUpdate: (steps) => {
            renderPlanSteps(steps, true);
          },
        },
      );

      renderPlanSteps(report.steps, true);
      store.appendHistory(report);
      renderHistory();

      if (report.outcome === "completed") {
        setOrbState("idle");
        announce("All approved actions completed and verified.");
      } else if (report.outcome === "cancelled") {
        setOrbState("idle");
        showError("Execution cancelled by user.");
      } else {
        setOrbState("error");
        showError("One or more actions failed. Check step details above.");
      }

      void Promise.all([renderSessionTabs(), refreshChromeStatus(), refreshDesktopScan()]);

      if (voiceModeActive || prefs.speakResponses) {
        void speakIfEnabled(summarizeExecutionForSpeech(report));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Execution failed.";
      setOrbState("error");
      showError(msg);
      if (voiceModeActive || prefs.speakResponses) {
        void speakIfEnabled(msg);
      }
    } finally {
      if (el.cancelExecBtn) el.cancelExecBtn.hidden = true;
      if (el.discardPlanBtn) {
        el.discardPlanBtn.hidden = false;
        el.discardPlanBtn.textContent = "Close Result";
      }
      if (voiceModeActive) {
        exitVoiceMode(true);
      }
    }
  };

  // Initialize UI state
  if (el.runtimeMode) {
    el.runtimeMode.textContent = desktop ? "Tauri 2 Desktop" : "Browser Preview";
  }
  if (el.providerSelect) {
    el.providerSelect.value = prefs.selectedProvider;
  }
  if (el.speakResponsesToggle) {
    el.speakResponsesToggle.checked = prefs.speakResponses;
  }
  if (el.voiceAutoConfirmToggle) {
    el.voiceAutoConfirmToggle.checked = prefs.voiceAutoConfirm;
  }
  if (el.voiceBackendStatus) {
    const backend = voice.getBackend();
    el.voiceBackendStatus.textContent =
      backend === "speech-recognition"
        ? "Web Speech API + TTS"
        : backend === "media-recorder"
          ? "Mic Capture -> Groq/Gemini or Windows Offline + TTS"
          : "Unavailable (Text fallback active)";
  }
  populateModelSelect(prefs.selectedProvider);
  renderProviderPills();
  renderHistory();
  updateVoiceModeUI();

  if (!voice.isSupported()) {
    if (el.voiceBtn) {
      el.voiceBtn.disabled = true;
      el.voiceBtn.textContent = "Mic Unavailable";
    }
    if (el.voiceModeBtn) {
      el.voiceModeBtn.disabled = true;
      el.voiceModeBtn.textContent = "Voice Unavailable";
    }
  }

  try {
    const savedPos = await bridge.loadPosition();
    if (savedPos && desktop) {
      await bridge.setPosition(savedPos);
    }
  } catch (err) {
    console.warn("Failed to restore orb position:", err);
  }

  await Promise.all([
    updateCoordsReadout(),
    refreshChromeStatus(),
    refreshDesktopScan(),
    renderSessionTabs(),
    refreshCredentialStatus(),
  ]);

  if (desktop) {
    await listen("orbi:expand-panel", async () => {
      await setExpanded(true);
    });
  }

  for (const btn of el.tabBtns) {
    btn.addEventListener("click", () => {
      selectTab(btn.id);
      if (btn.id === "tab-btn-history") renderHistory();
      if (btn.id === "tab-btn-settings") void refreshCredentialStatus();
    });
  }

  // Orb drag-vs-click handling
  let pointerStart: { id: number; x: number; y: number; dragged: boolean } | null = null;

  el.orbButton.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    pointerStart = { id: event.pointerId, x: event.screenX, y: event.screenY, dragged: false };
  });

  el.orbButton.addEventListener("pointermove", async (event) => {
    if (!pointerStart || pointerStart.id !== event.pointerId || pointerStart.dragged) return;
    if (exceededDragThreshold(pointerStart.x, pointerStart.y, event.screenX, event.screenY)) {
      pointerStart.dragged = true;
      el.orbButton?.classList.add("dragging");
      try {
        await bridge.startDragging();
        const pos = await bridge.getCurrentPosition();
        if (pos) {
          await bridge.savePosition(pos);
          await updateCoordsReadout();
        }
      } finally {
        el.orbButton?.classList.remove("dragging");
      }
    }
  });

  el.orbButton.addEventListener("pointerup", async (event) => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const wasDragged = pointerStart.dragged;
    pointerStart = null;
    if (!wasDragged) {
      await setExpanded(!expanded);
    }
  });

  el.orbButton.addEventListener("pointercancel", () => {
    pointerStart = null;
    el.orbButton?.classList.remove("dragging");
  });

  el.orbButton.addEventListener("keydown", async (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      await setExpanded(!expanded);
    }
  });

  el.dragHandleBtn?.addEventListener("pointerdown", async (event) => {
    if (event.button !== 0) return;
    await bridge.startDragging();
    const pos = await bridge.getCurrentPosition();
    if (pos) {
      await bridge.savePosition(pos);
      await updateCoordsReadout();
    }
  });

  el.dragHandleBtn?.addEventListener("keydown", async (event) => {
    const current = await bridge.getCurrentPosition();
    if (!current) return;
    const next = nudgeOrbPosition(current, event.key);
    if (!next) return;
    event.preventDefault();
    await bridge.setPosition(next);
    await bridge.savePosition(next);
    await updateCoordsReadout();
    announce("ORBI window moved.");
  });

  el.collapseBtn?.addEventListener("click", () => void setExpanded(false));
  el.hideTrayBtn?.addEventListener("click", () => {
    exitVoiceMode(true);
    void bridge.hideToTray();
  });
  el.quitBtn?.addEventListener("click", () => {
    exitVoiceMode(true);
    void bridge.quitApp();
  });
  el.refreshTabsBtn?.addEventListener("click", () => {
    void Promise.all([renderSessionTabs(), refreshDesktopScan()]);
  });

  document.addEventListener("keydown", async (event) => {
    if (event.key === "Escape" && expanded && !el.voiceConsentDialog?.open) {
      if (voiceModeActive || voice.isListening()) {
        exitVoiceMode(false);
        return;
      }
      await setExpanded(false);
    }
  });

  el.taskInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      el.taskForm?.requestSubmit();
    }
  });

  el.taskForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await runPlanning(el.taskInput?.value ?? "", false);
  });

  el.discardPlanBtn?.addEventListener("click", () => {
    clearPlanCards();
    setOrbState("idle");
    announce("Plan discarded.");
  });

  el.approvePlanBtn?.addEventListener("click", () => void runExecution());

  el.cancelExecBtn?.addEventListener("click", () => {
    orchestrator.cancelExecution();
    announce("Cancelling execution...");
  });

  const beginVoiceModeSession = async () => {
    voiceModeActive = true;
    updateVoiceModeUI();
    await speakIfEnabled("ORBI Voice Mode ready. What would you like me to do?");
    if (voiceModeActive) {
      startVoiceListening("listening_task");
    }
  };

  el.voiceModeBtn?.addEventListener("click", () => {
    if (voiceModeActive) {
      exitVoiceMode(false);
      return;
    }
    if (!prefs.voiceConsentAccepted && el.voiceConsentDialog) {
      pendingConsentAction = "voice_mode";
      el.voiceConsentDialog.showModal();
      return;
    }
    void beginVoiceModeSession();
  });

  el.voiceBtn?.addEventListener("click", () => {
    if (voice.isListening()) {
      voice.stop();
      return;
    }
    if (!prefs.voiceConsentAccepted && el.voiceConsentDialog) {
      pendingConsentAction = "mic";
      el.voiceConsentDialog.showModal();
      return;
    }
    startVoiceListening("listening_task");
  });

  el.voiceConsentDialog?.addEventListener("close", () => {
    const choice = el.voiceConsentDialog?.returnValue ?? "";
    if (el.voiceConsentDialog) el.voiceConsentDialog.returnValue = "";
    if (choice === "accept") {
      prefs = { ...prefs, voiceEnabled: true, voiceConsentAccepted: true };
      store.savePreferences(prefs);
      if (pendingConsentAction === "voice_mode") {
        void beginVoiceModeSession();
      } else {
        startVoiceListening("listening_task");
      }
    }
  });

  el.voiceStopBtn?.addEventListener("click", () => voice.stop());
  el.voiceModeExitBtn?.addEventListener("click", () => exitVoiceMode(false));

  el.clearHistoryBtn?.addEventListener("click", () => {
    store.clearHistory();
    renderHistory();
    announce("Execution history cleared.");
  });

  el.providerSelect?.addEventListener("change", () => {
    const nextProvider = (el.providerSelect?.value ?? "mock") as ProviderId;
    prefs = { ...prefs, selectedProvider: nextProvider };
    store.savePreferences(prefs);
    populateModelSelect(nextProvider);
    renderProviderPills();
    void refreshCredentialStatus();
  });

  el.modelSelect?.addEventListener("change", () => {
    const nextModel = el.modelSelect?.value ?? "";
    prefs = {
      ...prefs,
      selectedModels: { ...prefs.selectedModels, [prefs.selectedProvider]: nextModel },
    };
    store.savePreferences(prefs);
    renderProviderPills();
  });

  el.toggleKeyVisBtn?.addEventListener("click", () => {
    if (!el.apiKeyInput || !el.toggleKeyVisBtn) return;
    const isPassword = el.apiKeyInput.type === "password";
    el.apiKeyInput.type = isPassword ? "text" : "password";
    el.toggleKeyVisBtn.setAttribute("aria-pressed", String(isPassword));
    el.toggleKeyVisBtn.textContent = isPassword ? "Hide" : "Show";
  });

  el.credentialForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!desktop || prefs.selectedProvider === "mock" || !el.apiKeyInput) return;
    const key = el.apiKeyInput.value.trim();
    if (!key) return;
    try {
      await saveProviderApiKey(prefs.selectedProvider, key);
      el.apiKeyInput.value = "";
      if (el.connectionResult) {
        el.connectionResult.textContent = "API key saved securely to Windows Credential Manager.";
      }
      await refreshCredentialStatus();
    } catch (err) {
      if (el.connectionResult) {
        el.connectionResult.textContent = err instanceof Error ? err.message : "Failed to save key.";
      }
    }
  });

  el.removeKeyBtn?.addEventListener("click", async () => {
    if (!desktop || prefs.selectedProvider === "mock") return;
    try {
      await deleteProviderApiKey(prefs.selectedProvider);
      if (el.connectionResult) {
        el.connectionResult.textContent = "Removed key from Windows Credential Manager.";
      }
      await refreshCredentialStatus();
    } catch (err) {
      if (el.connectionResult) {
        el.connectionResult.textContent = err instanceof Error ? err.message : "Failed to remove key.";
      }
    }
  });

  el.testConnectionBtn?.addEventListener("click", async () => {
    if (el.connectionResult) el.connectionResult.textContent = "Testing connection...";
    try {
      const result = await createActiveProvider().testConnection();
      if (el.connectionResult) el.connectionResult.textContent = result.message;
    } catch (err) {
      if (el.connectionResult) {
        el.connectionResult.textContent = err instanceof Error ? err.message : "Connection test failed.";
      }
    }
  });

  el.launchChromeBtn?.addEventListener("click", async () => {
    try {
      await driver.ensureChromeReady();
      await refreshChromeStatus();
      announce("Google Chrome CDP connection verified.");
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to launch Google Chrome.");
    }
  });

  el.speakResponsesToggle?.addEventListener("change", () => {
    prefs = { ...prefs, speakResponses: Boolean(el.speakResponsesToggle?.checked) };
    store.savePreferences(prefs);
  });

  el.voiceAutoConfirmToggle?.addEventListener("change", () => {
    prefs = { ...prefs, voiceAutoConfirm: Boolean(el.voiceAutoConfirmToggle?.checked) };
    store.savePreferences(prefs);
  });

  el.testVoiceBtn?.addEventListener("click", () => {
    if (!speaker.isSupported()) {
      announce("Text-to-Speech is unavailable in this runtime.");
      return;
    }
    void speaker.speak("ORBI voice output is ready.");
  });
}

void bootstrap();
