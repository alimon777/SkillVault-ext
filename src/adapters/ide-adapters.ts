/** IDE adapters — detect which AI tools are present and write to correct paths */

import * as fs from "fs";
import * as path from "path";
import type { IdeAdapter, Skill } from "../core/types";

function formatSkillsContent(skills: Skill[]): string {
  return skills.map((s) => s.content).join("\n\n---\n\n");
}

export const copilotAdapter: IdeAdapter = {
  name: "GitHub Copilot",
  async detect(workspacePath: string) {
    // Check if .github folder exists or settings mention copilot
    return fs.existsSync(path.join(workspacePath, ".github"));
  },
  getTargetPath(workspacePath: string) {
    return path.join(workspacePath, ".github", "copilot-instructions.md");
  },
  formatContent: formatSkillsContent,
};

export const cursorAdapter: IdeAdapter = {
  name: "Cursor",
  async detect(workspacePath: string) {
    return fs.existsSync(path.join(workspacePath, ".cursor"));
  },
  getTargetPath(workspacePath: string) {
    return path.join(workspacePath, ".cursorrules");
  },
  formatContent: formatSkillsContent,
};

export const claudeAdapter: IdeAdapter = {
  name: "Claude Code",
  async detect(_workspacePath: string) {
    // Check if CLAUDE.md already exists as a signal
    return fs.existsSync(path.join(_workspacePath, "CLAUDE.md"));
  },
  getTargetPath(workspacePath: string) {
    return path.join(workspacePath, "CLAUDE.md");
  },
  formatContent: formatSkillsContent,
};

export const windsurfAdapter: IdeAdapter = {
  name: "Windsurf",
  async detect(workspacePath: string) {
    return fs.existsSync(path.join(workspacePath, ".windsurf"));
  },
  getTargetPath(workspacePath: string) {
    return path.join(workspacePath, ".windsurfrules");
  },
  formatContent: formatSkillsContent,
};

export const clineAdapter: IdeAdapter = {
  name: "Cline",
  async detect(workspacePath: string) {
    return fs.existsSync(path.join(workspacePath, ".cline"));
  },
  getTargetPath(workspacePath: string) {
    return path.join(workspacePath, ".clinerules");
  },
  formatContent: formatSkillsContent,
};

/** All built-in adapters, ordered by detection priority */
export const ALL_ADAPTERS: IdeAdapter[] = [
  copilotAdapter,
  cursorAdapter,
  claudeAdapter,
  windsurfAdapter,
  clineAdapter,
];

/** Auto-detect the first matching IDE adapter for a workspace */
export async function detectIde(workspacePath: string): Promise<IdeAdapter> {
  for (const adapter of ALL_ADAPTERS) {
    if (await adapter.detect(workspacePath)) {
      return adapter;
    }
  }
  // Default to Copilot
  return copilotAdapter;
}
