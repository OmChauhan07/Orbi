import { describe, expect, it } from "vitest";
import {
  MAX_V1_ACTIONS,
  buildGoogleSearchUrl,
  parseSafeHttpUrl,
  validateActionPlan,
} from "../../src/actions/schema";

describe("parseSafeHttpUrl", () => {
  it("accepts valid http and https URLs", () => {
    expect(parseSafeHttpUrl("https://claude.ai")?.href).toBe("https://claude.ai/");
    expect(parseSafeHttpUrl("http://localhost:8080/test")?.href).toBe(
      "http://localhost:8080/test",
    );
  });

  it("rejects unsafe or malformed URLs", () => {
    expect(parseSafeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(parseSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(parseSafeHttpUrl("file:///C:/Windows/System32")).toBeNull();
    expect(parseSafeHttpUrl("chrome://settings")).toBeNull();
    expect(parseSafeHttpUrl("not a url")).toBeNull();
    expect(parseSafeHttpUrl("")).toBeNull();
  });
});

describe("validateActionPlan", () => {
  it("accepts a valid V1 multi-action plan", () => {
    const result = validateActionPlan({
      summary: "Open Claude and search FastAPI DI",
      needsClarification: false,
      actions: [
        {
          id: "act-1",
          tool: "open_tab",
          args: { url: "https://claude.ai", active: true },
          reason: "Open Claude in Chrome",
        },
        {
          id: "act-2",
          tool: "search_web",
          args: { query: "FastAPI dependency injection" },
          reason: "Search Google for documentation",
        },
        {
          id: "act-3",
          tool: "close_ORBI_tab",
          args: { tabId: 42 },
          reason: "Close tab created by ORBI",
        },
        {
          id: "act-4",
          tool: "open_desktop_app",
          args: { appId: "chrome" },
          reason: "Ensure Google Chrome is open",
        },
      ],
    });

    expect(result.ok).toBe(true);
  });

  it("rejects non-allowlisted desktop app identifiers", () => {
    const invalidDesktopApp = validateActionPlan({
      summary: "Attempt disallowed app",
      needsClarification: false,
      actions: [
        {
          id: "act-1",
          tool: "open_desktop_app",
          args: { appId: "powershell" },
          reason: "Not allowlisted",
        },
      ],
    });
    expect(invalidDesktopApp.ok).toBe(false);
  });

  it("rejects unknown tools, extra fields, duplicate IDs, and over-limit plans", () => {
    const unknownTool = validateActionPlan({
      summary: "Invalid tool",
      needsClarification: false,
      actions: [
        {
          id: "act-1",
          tool: "run_shell",
          args: { cmd: "dir" },
          reason: "Forbidden",
        },
      ],
    });
    expect(unknownTool.ok).toBe(false);

    const extraField = validateActionPlan({
      summary: "Extra field",
      needsClarification: false,
      extraSecretField: true,
      actions: [],
    });
    expect(extraField.ok).toBe(false);

    const duplicateIds = validateActionPlan({
      summary: "Duplicate IDs",
      needsClarification: false,
      actions: [
        {
          id: "dup",
          tool: "search_web",
          args: { query: "first" },
          reason: "First",
        },
        {
          id: "dup",
          tool: "search_web",
          args: { query: "second" },
          reason: "Second",
        },
      ],
    });
    expect(duplicateIds.ok).toBe(false);

    const tooMany = validateActionPlan({
      summary: "Too many actions",
      needsClarification: false,
      actions: Array.from({ length: MAX_V1_ACTIONS + 1 }, (_, i) => ({
        id: `a-${i}`,
        tool: "search_web" as const,
        args: { query: `q-${i}` },
        reason: "Overflow",
      })),
    });
    expect(tooMany.ok).toBe(false);
  });

  it("validates controlled V2 page actions and rejects malformed page args", () => {
    const valid = validateActionPlan({
      summary: "Inspect, type, click, and scroll on an ORBI tab",
      needsClarification: false,
      actions: [
        {
          id: "p-1",
          tool: "inspect_page",
          args: { tabId: 1 },
          reason: "Discover interactive DOM controls",
        },
        {
          id: "p-2",
          tool: "type_text",
          args: { tabId: 1, targetField: "Search", text: "tauri cdp", submit: true },
          reason: "Enter query into search box",
        },
        {
          id: "p-3",
          tool: "click_element",
          args: { tabId: 1, targetText: "Pricing" },
          reason: "Navigate to pricing section",
        },
        {
          id: "p-4",
          tool: "scroll_page",
          args: { tabId: 1, direction: "down" },
          reason: "Scroll down for more results",
        },
      ],
    });
    expect(valid.ok).toBe(true);

    const invalidDirection = validateActionPlan({
      summary: "Bad scroll direction",
      needsClarification: false,
      actions: [
        {
          id: "p-bad",
          tool: "scroll_page",
          args: { tabId: 1, direction: "sideways" },
          reason: "Invalid",
        },
      ],
    });
    expect(invalidDirection.ok).toBe(false);
  });
});

describe("buildGoogleSearchUrl", () => {
  it("URL-encodes search queries safely", () => {
    expect(buildGoogleSearchUrl("FastAPI dependency injection & auth")).toBe(
      "https://www.google.com/search?q=FastAPI+dependency+injection+%26+auth",
    );
  });

  it("rejects empty queries", () => {
    expect(() => buildGoogleSearchUrl("   ")).toThrow();
  });
});
