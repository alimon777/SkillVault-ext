/** Parse YAML frontmatter from a skill markdown file — no VS Code imports */

import type { SkillFrontmatter, Skill } from "./types";

/**
 * Minimal YAML frontmatter parser.
 * Expects `---\n...\n---` at the top of the file.
 * Only handles the flat key/value and array syntax we use in skill files.
 */
export function parseSkillFile(path: string, raw: string): Skill {
  const frontmatter = parseFrontmatter(raw);
  const content = extractContent(raw);
  return { path, frontmatter, content };
}

export function parseFrontmatter(raw: string): SkillFrontmatter {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return { name: "", tech: [], ai: [], tags: [], version: "1.0", updated: "" };
  }

  const block = match[1];
  const lines = block.split(/\r?\n/);
  const data: Record<string, string | string[]> = {};

  for (const line of lines) {
    const kv = line.match(/^(\w+):\s*(.+)$/);
    if (!kv) continue;
    const [, key, value] = kv;
    // Array: [item1, item2]
    if (value.startsWith("[") && value.endsWith("]")) {
      data[key] = value
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""));
    } else {
      data[key] = value.replace(/^["']|["']$/g, "");
    }
  }

  return {
    name: (data.name as string) || "",
    tech: (data.tech as string[]) || [],
    ai: (data.ai as string[]) || [],
    tags: (data.tags as string[]) || [],
    version: (data.version as string) || "1.0",
    updated: (data.updated as string) || "",
  };
}

export function extractContent(raw: string): string {
  const match = raw.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n([\s\S]*)$/);
  return match ? match[1].trim() : raw.trim();
}
