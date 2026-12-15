import { describe, expect, it } from "vitest";
import { MockBrowserDriver } from "../../src/actions/mock-driver";
import { OrbiOrchestrator } from "../../src/agent/orchestrator";
import { MockProvider, ProviderError } from "../../src/providers/mock-provider";

describe("OrbiOrchestrator integration (Stories A, C, D, E, F & safety)", () => {
  it("plans, executes, and verifies opening Claude (Story A)", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(provider, "Open Claude");
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    expect(planned.plan.actions).toHaveLength(1);
    expect(planned.plan.actions[0]?.tool).toBe("open_tab");

    // Nothing should have executed before explicit approval
    expect(await driver.listOrbiTabs()).toHaveLength(0);

    const run = await orchestrator.executeApprovedPlan(planned.plan, {
      userRequest: "Open Claude",
      providerId: provider.id,
      model: provider.model,
    });
    expect(run.outcome).toBe("completed");
    expect(run.steps[0]?.status).toBe("completed");

    const tabs = await driver.listOrbiTabs();
    expect(tabs).toHaveLength(1);
    expect(tabs[0]?.url).toBe("https://claude.ai/");
  });

  it("opens multiple tabs and reports partial failure truthfully (Story C)", async () => {
    const driver = new MockBrowserDriver({ failOnUrls: ["gemini.google.com"] });
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "Open ChatGPT, Claude and Gemini in separate tabs",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    expect(planned.plan.actions).toHaveLength(3);

    const run = await orchestrator.executeApprovedPlan(planned.plan, {
      userRequest: "Open ChatGPT, Claude and Gemini in separate tabs",
      providerId: provider.id,
      model: provider.model,
    });

    expect(run.outcome).toBe("partial_failure");
    expect(run.steps.filter((s) => s.status === "completed")).toHaveLength(2);
    expect(run.steps.filter((s) => s.status === "failed")).toHaveLength(1);
  });

  it("builds Google search URL safely for search_web (Story D)", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "Search Google for FastAPI dependency injection",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    const run = await orchestrator.executeApprovedPlan(planned.plan, {
      userRequest: "Search Google for FastAPI dependency injection",
      providerId: provider.id,
      model: provider.model,
    });

    expect(run.outcome).toBe("completed");
    expect(run.steps[0]?.resolvedUrl).toBe(
      "https://www.google.com/search?q=FastAPI+dependency+injection",
    );
  });

  it("closes only ORBI-owned tabs and rejects user-closed or unowned tabs", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const openPlan = await orchestrator.createPlan(provider, "Open Claude");
    expect(openPlan.kind).toBe("plan");
    if (openPlan.kind !== "plan") return;

    await orchestrator.executeApprovedPlan(openPlan.plan, {
      userRequest: "Open Claude",
      providerId: provider.id,
      model: provider.model,
    });

    const openTabs = await driver.listOrbiTabs();
    expect(openTabs).toHaveLength(1);
    const createdId = openTabs[0]!.tabId;

    const closePlan = await orchestrator.createPlan(
      provider,
      "Close the tab ORBI opened most recently",
    );
    expect(closePlan.kind).toBe("plan");
    if (closePlan.kind !== "plan") return;

    const closeRun = await orchestrator.executeApprovedPlan(closePlan.plan, {
      userRequest: "Close the tab ORBI opened most recently",
      providerId: provider.id,
      model: provider.model,
    });
    expect(closeRun.outcome).toBe("completed");
    expect(await driver.listOrbiTabs()).toHaveLength(0);

    // Attempting to close an unowned/non-existent tab fails safely
    const invalidClose = await orchestrator.executeApprovedPlan(
      {
        summary: "Close unowned tab",
        needsClarification: false,
        actions: [
          {
            id: "act-1",
            tool: "close_ORBI_tab",
            args: { tabId: createdId },
            reason: "Should fail because tab is no longer active",
          },
        ],
      },
      { userRequest: "close", providerId: "mock", model: "mock" },
    );
    expect(invalidClose.outcome).toBe("failed");
  });

  it("stops immediately on provider rate-limit or auth error (Story E)", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider({
      simulateError: new ProviderError("RATE_LIMITED", "Quota exceeded", false),
    });
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(provider, "Open Claude");
    expect(planned.kind).toBe("error");
    if (planned.kind === "error") {
      expect(planned.code).toBe("RATE_LIMITED");
    }
  });

  it("performs at most one repair attempt on malformed output (Story F)", async () => {
    const driver = new MockBrowserDriver();
    const orchestrator = new OrbiOrchestrator(driver);

    const repairable = new MockProvider({ simulateMalformedOnce: true });
    const repairedResult = await orchestrator.createPlan(repairable, "Open Claude");
    expect(repairedResult.kind).toBe("plan");
    if (repairedResult.kind === "plan") {
      expect(repairedResult.repaired).toBe(true);
    }

    const alwaysBroken = new MockProvider({ simulateAlwaysMalformed: true });
    const failedResult = await orchestrator.createPlan(alwaysBroken, "Open Claude");
    expect(failedResult.kind).toBe("error");
    if (failedResult.kind === "error") {
      expect(failedResult.code).toBe("MALFORMED_OUTPUT");
    }
  });

  it("cancels remaining actions mid-execution cleanly", async () => {
    const driver = new MockBrowserDriver({ delayMs: 40 });
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "Open ChatGPT, Claude and Gemini in separate tabs",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    const runPromise = orchestrator.executeApprovedPlan(
      planned.plan,
      { userRequest: "Open 3 sites", providerId: "mock", model: "mock" },
      {
        onStepUpdate: (_steps, idx) => {
          if (idx === 0) {
            orchestrator.cancelExecution();
          }
        },
      },
    );

    const report = await runPromise;
    expect(report.outcome).toBe("cancelled");
    expect(report.steps.some((s) => s.status === "cancelled")).toBe(true);
  });

  it("enforces per-action timeout", async () => {
    const driver = new MockBrowserDriver({ delayMs: 200 });
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(provider, "Open Claude");
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    const report = await orchestrator.executeApprovedPlan(
      planned.plan,
      { userRequest: "Open Claude", providerId: "mock", model: "mock" },
      { actionTimeoutMs: 20 },
    );
    expect(report.outcome).toBe("failed");
    expect(report.steps[0]?.detail).toContain("timed out");
  });

  it("counts and splits multi-target 'open supabase, firebase in a different tab.' into separate tabs", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "open supabase, firebase in a different tab.",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    expect(planned.plan.summary).toContain("Detected 2 target(s)");
    expect(planned.plan.actions).toHaveLength(2);
    expect(planned.plan.actions[0]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://supabase.com" },
    });
    expect(planned.plan.actions[1]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://firebase.google.com" },
    });

    const run = await orchestrator.executeApprovedPlan(planned.plan, {
      userRequest: "open supabase, firebase in a different tab.",
      providerId: provider.id,
      model: provider.model,
    });
    expect(run.outcome).toBe("completed");
    const tabs = await driver.listOrbiTabs();
    expect(tabs).toHaveLength(2);
    expect(tabs.map((t) => t.url)).toEqual([
      "https://supabase.com/",
      "https://firebase.google.com/",
    ]);
  });

  it("splits unknown multi-targets into separate per-item searches rather than searching the literal prompt", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "open supabase, mycustomsite in different tabs",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    expect(planned.plan.actions).toHaveLength(2);
    expect(planned.plan.actions[0]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://supabase.com" },
    });
    expect(planned.plan.actions[1]).toMatchObject({
      tool: "search_web",
      args: { query: "mycustomsite" },
    });
  });

  it("scans running desktop apps and launches/focuses allowlisted desktop apps + Chrome tabs", async () => {
    const driver = new MockBrowserDriver({ runningDesktopApps: ["vscode"] });
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "open chrome and open supabase, firebase in separate tabs",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    expect(planned.desktopScan.runningAppIds).toContain("vscode");
    expect(planned.plan.actions).toHaveLength(3);
    expect(planned.plan.actions[0]).toMatchObject({
      tool: "open_desktop_app",
      args: { appId: "chrome" },
    });
    expect(planned.plan.actions[1]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://supabase.com" },
    });
    expect(planned.plan.actions[2]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://firebase.google.com" },
    });

    const run = await orchestrator.executeApprovedPlan(planned.plan, {
      userRequest: "open chrome and open supabase, firebase in separate tabs",
      providerId: provider.id,
      model: provider.model,
    });
    expect(run.outcome).toBe("completed");
    expect(await driver.listOrbiTabs()).toHaveLength(2);
  });

  it("handles typos like 'open supabase and node DB in diffrent tabs' cleanly and supports consecutive prompts even if driver probing fails", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const firstPlan = await orchestrator.createPlan(
      provider,
      "open supabase and node DB in diffrent tabs",
    );
    expect(firstPlan.kind).toBe("plan");
    if (firstPlan.kind !== "plan") return;

    expect(firstPlan.plan.actions).toHaveLength(2);
    expect(firstPlan.plan.actions[0]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://supabase.com" },
    });
    expect(firstPlan.plan.actions[1]).toMatchObject({
      tool: "search_web",
      args: { query: "node DB" },
    });

    await orchestrator.executeApprovedPlan(firstPlan.plan, {
      userRequest: "open supabase and node DB in diffrent tabs",
      providerId: provider.id,
      model: provider.model,
    });

    // Simulate Chrome/desktop context probe failing before second prompt
    driver.listOrbiTabs = async () => {
      throw new Error("Simulated closed Chrome port");
    };
    driver.scanDesktopApps = async () => {
      throw new Error("Simulated desktop scan failure");
    };

    const secondPlan = await orchestrator.createPlan(provider, "Open Claude");
    expect(secondPlan.kind).toBe("plan");
    if (secondPlan.kind === "plan") {
      expect(secondPlan.plan.actions[0]).toMatchObject({
        tool: "open_tab",
        args: { url: "https://claude.ai" },
      });
    }
  });

  it("resolves arbitrary website names via driver resolver instead of stopping on Google search", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    const planned = await orchestrator.createPlan(
      provider,
      "open perplexity and render in diffrent tabs",
    );
    expect(planned.kind).toBe("plan");
    if (planned.kind !== "plan") return;

    expect(planned.plan.actions).toHaveLength(2);
    expect(planned.plan.actions[0]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://www.perplexity.ai" },
    });
    expect(planned.plan.actions[1]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://render.com" },
    });
  });

  it("executes chained open + DOM interaction workflows on ORBI-owned tabs", async () => {
    const driver = new MockBrowserDriver();
    const provider = new MockProvider();
    const orchestrator = new OrbiOrchestrator(driver);

    // 1. Chained single prompt: open arbitrary site + type_text + submit
    const chained = await orchestrator.createPlan(
      provider,
      'open perplexity and type "orbi test" into search and press enter',
    );
    expect(chained.kind).toBe("plan");
    if (chained.kind !== "plan") return;

    expect(chained.plan.actions).toHaveLength(2);
    expect(chained.plan.actions[0]).toMatchObject({
      tool: "open_tab",
      args: { url: "https://www.perplexity.ai" },
    });
    expect(chained.plan.actions[1]).toMatchObject({
      tool: "type_text",
      args: { targetField: "search", text: "orbi test", submit: true },
    });

    const run1 = await orchestrator.executeApprovedPlan(chained.plan, {
      userRequest: "open perplexity and type orbi test into search and press enter",
      providerId: provider.id,
      model: provider.model,
    });
    expect(run1.outcome).toBe("completed");
    expect(run1.steps[1]?.detail).toContain("submitted");

    // 2. Follow-up voice/text commands on the open ORBI tab: click + scroll
    const clickPlan = await orchestrator.createPlan(provider, "click Pricing");
    expect(clickPlan.kind).toBe("plan");
    if (clickPlan.kind !== "plan") return;
    const run2 = await orchestrator.executeApprovedPlan(clickPlan.plan, {
      userRequest: "click Pricing",
      providerId: provider.id,
      model: provider.model,
    });
    expect(run2.outcome).toBe("completed");
    expect(run2.steps[0]?.detail).toContain('Clicked <a> "Pricing"');

    const scrollPlan = await orchestrator.createPlan(provider, "scroll down");
    expect(scrollPlan.kind).toBe("plan");
    if (scrollPlan.kind !== "plan") return;
    const run3 = await orchestrator.executeApprovedPlan(scrollPlan.plan, {
      userRequest: "scroll down",
      providerId: provider.id,
      model: provider.model,
    });
    expect(run3.outcome).toBe("completed");
    expect(run3.steps[0]?.detail).toContain("Scrolled down");
  });

  it("rejects page interactions targeting non-ORBI or invalid tab IDs", async () => {
    const driver = new MockBrowserDriver();
    const orchestrator = new OrbiOrchestrator(driver);

    const run = await orchestrator.executeApprovedPlan(
      {
        summary: "Try clicking on an unowned tab",
        needsClarification: false,
        actions: [
          {
            id: "act-1",
            tool: "click_element",
            args: { tabId: 999, targetText: "Pricing" },
            reason: "Must fail ownership check",
          },
        ],
      },
      { userRequest: "click Pricing", providerId: "mock", model: "mock" },
    );

    expect(run.outcome).toBe("failed");
    expect(run.steps[0]?.detail).toContain("not an active ORBI-owned session tab");
  });
});
