import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(__dirname, "../..");

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase 5 security and scope audit (T-023)", () => {
  it("keeps Tauri capabilities minimal without shell or broad fs permissions", () => {
    const capPath = path.join(REPO_ROOT, "src-tauri/capabilities/default.json");
    const raw = fs.readFileSync(capPath, "utf8");
    const parsed = JSON.parse(raw) as { permissions: string[] };

    for (const perm of parsed.permissions) {
      expect(perm).not.toMatch(/^shell:/);
      expect(perm).not.toMatch(/^fs:/);
      expect(perm).not.toMatch(/\*/);
    }
  });

  it("contains no eval, new Function, or unsafe innerHTML sinks in src/", () => {
    const files = collectTsFiles(path.join(REPO_ROOT, "src"));
    for (const file of files) {
      const code = fs.readFileSync(file, "utf8");
      expect(code).not.toMatch(/\beval\s*\(/);
      expect(code).not.toMatch(/\bnew\s+Function\s*\(/);
      expect(code).not.toMatch(/\.innerHTML\s*=/);
    }
  });

  it("does not ship a Chrome Extension manifest.json", () => {
    expect(fs.existsSync(path.join(REPO_ROOT, "manifest.json"))).toBe(false);
    expect(fs.existsSync(path.join(REPO_ROOT, "src/manifest.json"))).toBe(false);
  });
});
