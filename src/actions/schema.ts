import { z } from "zod";

export const MAX_V1_ACTIONS = 5;
export const MAX_SEARCH_QUERY_LENGTH = 300;
export const MAX_URL_LENGTH = 2048;

export const ALLOWLISTED_DESKTOP_APPS = [
  "chrome",
  "vscode",
  "notepad",
  "calculator",
  "terminal",
  "explorer",
  "edge",
] as const;

export type AllowlistedDesktopAppId = (typeof ALLOWLISTED_DESKTOP_APPS)[number];

/**
 * Parses a URL string strictly and allows only `http:` and `https:` protocols.
 */
export function parseSafeHttpUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  return parsed;
}

const safeHttpUrlSchema = z
  .string()
  .trim()
  .min(1, "URL must not be empty")
  .max(MAX_URL_LENGTH, `URL exceeds ${MAX_URL_LENGTH} characters`)
  .refine((val) => parseSafeHttpUrl(val) !== null, {
    message: "Only valid http:// or https:// URLs are permitted",
  });

export const openTabActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("open_tab"),
  args: z.strictObject({
    url: safeHttpUrlSchema,
    active: z.boolean().optional(),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const searchWebActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("search_web"),
  args: z.strictObject({
    query: z.string().trim().min(1).max(MAX_SEARCH_QUERY_LENGTH),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const closeOrbiTabActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("close_ORBI_tab"),
  args: z.strictObject({
    tabId: z.number().int().positive(),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const openDesktopAppActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("open_desktop_app"),
  args: z.strictObject({
    appId: z.enum(ALLOWLISTED_DESKTOP_APPS),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const inspectPageActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("inspect_page"),
  args: z.strictObject({
    tabId: z.number().int().positive(),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const clickElementActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("click_element"),
  args: z.strictObject({
    tabId: z.number().int().positive(),
    targetText: z.string().trim().min(1).max(200),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const typeTextActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("type_text"),
  args: z.strictObject({
    tabId: z.number().int().positive(),
    targetField: z.string().trim().min(1).max(120),
    text: z.string().min(1).max(1000),
    submit: z.boolean().optional(),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const scrollPageActionSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  tool: z.literal("scroll_page"),
  args: z.strictObject({
    tabId: z.number().int().positive(),
    direction: z.enum(["up", "down", "top", "bottom"]),
  }),
  reason: z.string().trim().min(1).max(240),
});

export const browserActionSchema = z.discriminatedUnion("tool", [
  openTabActionSchema,
  searchWebActionSchema,
  closeOrbiTabActionSchema,
  openDesktopAppActionSchema,
  inspectPageActionSchema,
  clickElementActionSchema,
  typeTextActionSchema,
  scrollPageActionSchema,
]);

export const actionPlanEnvelopeSchema = z
  .strictObject({
    summary: z.string().trim().min(1).max(400),
    actions: z.array(browserActionSchema).max(MAX_V1_ACTIONS),
    needsClarification: z.boolean(),
    clarificationQuestion: z.string().trim().min(1).max(300).optional(),
  })
  .superRefine((plan, ctx) => {
    const seenIds = new Set<string>();
    for (const [index, action] of plan.actions.entries()) {
      if (seenIds.has(action.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["actions", index, "id"],
          message: `Duplicate action id "${action.id}"`,
        });
      }
      seenIds.add(action.id);
    }

    if (plan.needsClarification && !plan.clarificationQuestion) {
      ctx.addIssue({
        code: "custom",
        path: ["clarificationQuestion"],
        message: "clarificationQuestion is required when needsClarification is true",
      });
    }
  });

export type BrowserAction = z.infer<typeof browserActionSchema>;
export type ActionPlanEnvelope = z.infer<typeof actionPlanEnvelopeSchema>;

/**
 * Validates raw untrusted model output against the ORBI action plan contract.
 */
export function validateActionPlan(
  rawPlan: unknown,
): { ok: true; data: ActionPlanEnvelope } | { ok: false; error: string } {
  const result = actionPlanEnvelopeSchema.safeParse(rawPlan);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "plan"}: ${issue.message}`)
      .join("; ");
    return { ok: false, error: details };
  }
  return { ok: true, data: result.data };
}

/**
 * Builds a properly URL-encoded Google search URL from a validated query string.
 */
export function buildGoogleSearchUrl(query: string): string {
  const normalized = query.trim();
  if (!normalized || normalized.length > MAX_SEARCH_QUERY_LENGTH) {
    throw new Error("Invalid search query");
  }
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", normalized);
  return url.toString();
}
