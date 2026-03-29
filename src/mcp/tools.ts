/**
 * MCP (Model Context Protocol) tool handlers for SkillVault.
 *
 * These are registered as VS Code Language Model tools via `vscode.lm.registerTool`.
 * They work with Copilot Chat, Cursor, and any MCP-compatible client.
 *
 * All business logic delegates to core/ — no GitHub/parsing logic here.
 *
 * READ operations run directly. WRITE operations (update, delete, create)
 * require user confirmation via VS Code modal dialogs (human-in-the-loop).
 */

import * as vscode from "vscode";
import { GitHubClient } from "../core/github";
import { parseFrontmatter, extractContent } from "../core/parser";
import type { Manifest, ManifestEntry } from "../core/types";

// ── Shared state (injected from extension.ts) ──

let getClient: () => GitHubClient | null;
let getManifest: () => Manifest | null;

export function initMcpTools(
  clientGetter: () => GitHubClient | null,
  manifestGetter: () => Manifest | null
) {
  getClient = clientGetter;
  getManifest = manifestGetter;
}

// ── Helpers ──

/** Prompt the user to approve a destructive / write operation. */
async function confirmAction(message: string, actionLabel = "Confirm"): Promise<boolean> {
  const choice = await vscode.window.showWarningMessage(
    message,
    { modal: true },
    actionLabel
  );
  return choice === actionLabel;
}

// ═══════════════════════════════════════════
// Tool: search_skills (READ)
// ═══════════════════════════════════════════

export class SearchSkillsTool implements vscode.LanguageModelTool<{ query: string }> {
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<{ query: string }>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const manifest = getManifest();
    if (!manifest) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("No manifest loaded. Run SkillVault: Refresh first."),
      ]);
    }

    const q = (options.input.query ?? "").toLowerCase();
    const matches = manifest.skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q)) ||
        s.tech.some((t) => t.toLowerCase().includes(q)) ||
        s.ai.some((a) => a.toLowerCase().includes(q))
    );

    if (matches.length === 0) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`No skills matching "${options.input.query}".`),
      ]);
    }

    const text = matches
      .map(
        (s) =>
          `- **${s.name}** (${s.path})\n  Tags: ${s.tags.join(", ") || "—"} | Tech: ${s.tech.join(", ") || "—"} | AI: ${s.ai.join(", ") || "—"}`
      )
      .join("\n");

    return new vscode.LanguageModelToolResult([
      new vscode.LanguageModelTextPart(`Found ${matches.length} skill(s):\n${text}`),
    ]);
  }
}

// ═══════════════════════════════════════════
// Tool: list_skills (READ)
// ═══════════════════════════════════════════

export class ListSkillsTool implements vscode.LanguageModelTool<Record<string, never>> {
  async invoke(
    _options: vscode.LanguageModelToolInvocationOptions<Record<string, never>>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const manifest = getManifest();
    if (!manifest || manifest.skills.length === 0) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("No skills available. Configure a repo and refresh."),
      ]);
    }

    const text = manifest.skills
      .map((s) => `- ${s.name} (${s.path}) [${s.tags.join(", ")}]`)
      .join("\n");

    return new vscode.LanguageModelToolResult([
      new vscode.LanguageModelTextPart(
        `${manifest.skills.length} skill(s) in ${manifest.repo}:\n${text}`
      ),
    ]);
  }
}

// ═══════════════════════════════════════════
// Tool: get_skill_content (READ)
// ═══════════════════════════════════════════

export class GetSkillContentTool
  implements vscode.LanguageModelTool<{ path: string }>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<{ path: string }>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const client = getClient();
    if (!client) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Not connected to GitHub."),
      ]);
    }

    try {
      const { content } = await client.fetchFile(options.input.path);
      const fm = parseFrontmatter(content);
      const body = extractContent(content);

      const header = [
        `# ${fm.name}`,
        `Version: ${fm.version}`,
        `Tags: ${fm.tags.join(", ") || "—"}`,
        `Tech: ${fm.tech.join(", ") || "—"}`,
        `AI: ${fm.ai.join(", ") || "—"}`,
        "",
      ].join("\n");

      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(header + body),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to fetch skill: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: apply_skill (LOCAL WRITE — human-in-loop)
// ═══════════════════════════════════════════

export class ApplySkillTool
  implements vscode.LanguageModelTool<{ path: string }>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<{ path: string }>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const ok = await confirmAction(
      `SkillVault: Apply skill "${options.input.path}" to this workspace?`,
      "Apply"
    );
    if (!ok) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("User cancelled the apply action."),
      ]);
    }
    try {
      await vscode.commands.executeCommand(
        "skillvault.applySkill",
        options.input.path
      );
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(
          `Applied skill "${options.input.path}" to the workspace.`
        ),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to apply: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: remove_applied (LOCAL WRITE — human-in-loop)
// ═══════════════════════════════════════════

export class RemoveAppliedTool
  implements vscode.LanguageModelTool<{ path: string }>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<{ path: string }>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const ok = await confirmAction(
      `SkillVault: Remove applied skill "${options.input.path}" from this workspace?`,
      "Remove"
    );
    if (!ok) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("User cancelled the remove action."),
      ]);
    }
    try {
      await vscode.commands.executeCommand(
        "skillvault.removeApplied",
        options.input.path
      );
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(
          `Removed skill "${options.input.path}" from the workspace.`
        ),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to remove: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: list_applied (READ)
// ═══════════════════════════════════════════

export class ListAppliedTool
  implements vscode.LanguageModelTool<Record<string, never>>
{
  private context: vscode.ExtensionContext;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
  }

  async invoke(
    _options: vscode.LanguageModelToolInvocationOptions<Record<string, never>>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const applied: { path: string; name: string; appliedAt: string }[] =
      this.context.workspaceState.get("skillvault.applied") ?? [];

    if (applied.length === 0) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("No skills currently applied to this workspace."),
      ]);
    }

    const text = applied
      .map((a) => `- ${a.name} (${a.path}) — applied ${a.appliedAt}`)
      .join("\n");

    return new vscode.LanguageModelToolResult([
      new vscode.LanguageModelTextPart(`${applied.length} applied skill(s):\n${text}`),
    ]);
  }
}

// ═══════════════════════════════════════════
// Tool: create_skill (GIT WRITE — human-in-loop)
// ═══════════════════════════════════════════

interface CreateSkillInput {
  name: string;
  content: string;
  tags?: string;
  tech?: string;
  ai?: string;
  version?: string;
}

export class CreateSkillTool
  implements vscode.LanguageModelTool<CreateSkillInput>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<CreateSkillInput>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const client = getClient();
    if (!client) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Not connected to GitHub."),
      ]);
    }

    const { name, content, tags, tech, ai, version } = options.input;
    if (!name?.trim()) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Skill name is required."),
      ]);
    }

    const ok = await confirmAction(
      `SkillVault: Create new skill "${name}" in your GitHub repo?`,
      "Create"
    );
    if (!ok) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("User cancelled the create action."),
      ]);
    }

    const tagList = (tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const techList = (tech ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const aiList = (ai ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const ver = version?.trim() || "1.0";
    const body = content?.trim() || `# ${name}\n\nDescribe the skill instructions here.`;

    const fileContent =
      `---\nname: "${name}"\nversion: "${ver}"\ntags: ${JSON.stringify(tagList)}\ntech: ${JSON.stringify(techList)}\nai: ${JSON.stringify(aiList)}\n---\n\n${body}\n`;

    const slug = `skills/${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}.md`;

    try {
      await client.writeFile(slug, fileContent, `feat: add skill "${name}" via SkillVault`);
      // Regenerate manifest
      await vscode.commands.executeCommand("skillvault.generateManifest");
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Created skill "${name}" at ${slug}. Manifest regenerated.`),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to create skill: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: update_skill (GIT WRITE — human-in-loop)
// ═══════════════════════════════════════════

interface UpdateSkillInput {
  path: string;
  content?: string;
  tags?: string;
  tech?: string;
  ai?: string;
  version?: string;
}

export class UpdateSkillTool
  implements vscode.LanguageModelTool<UpdateSkillInput>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<UpdateSkillInput>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const client = getClient();
    if (!client) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Not connected to GitHub."),
      ]);
    }

    const { path: skillPath, content: newContent, tags, tech, ai, version } = options.input;
    if (!skillPath?.trim()) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Skill path is required."),
      ]);
    }

    // Fetch existing to merge partial updates
    let existingContent: string;
    try {
      const resp = await client.fetchFile(skillPath);
      existingContent = resp.content;
    } catch {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Skill "${skillPath}" not found in repository.`),
      ]);
    }

    const fm = parseFrontmatter(existingContent);
    const existingBody = extractContent(existingContent);

    // Merge: only override fields that were provided
    const mergedTags = tags !== undefined ? tags.split(",").map((t) => t.trim()).filter(Boolean) : fm.tags;
    const mergedTech = tech !== undefined ? tech.split(",").map((t) => t.trim()).filter(Boolean) : fm.tech;
    const mergedAi = ai !== undefined ? ai.split(",").map((t) => t.trim()).filter(Boolean) : fm.ai;
    const mergedVersion = version?.trim() || fm.version;
    const mergedBody = newContent?.trim() || existingBody;

    const ok = await confirmAction(
      `SkillVault: Update skill "${fm.name}" (${skillPath}) in your GitHub repo?`,
      "Update"
    );
    if (!ok) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("User cancelled the update action."),
      ]);
    }

    const fileContent =
      `---\nname: "${fm.name}"\nversion: "${mergedVersion}"\ntags: ${JSON.stringify(mergedTags)}\ntech: ${JSON.stringify(mergedTech)}\nai: ${JSON.stringify(mergedAi)}\n---\n\n${mergedBody}\n`;

    try {
      await client.writeFile(skillPath, fileContent, `feat: update skill "${fm.name}" via SkillVault`);
      await vscode.commands.executeCommand("skillvault.generateManifest");
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Updated skill "${fm.name}" at ${skillPath}. Manifest regenerated.`),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to update skill: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: delete_skill (GIT WRITE — human-in-loop)
// ═══════════════════════════════════════════

export class DeleteSkillTool
  implements vscode.LanguageModelTool<{ path: string }>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<{ path: string }>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const client = getClient();
    if (!client) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Not connected to GitHub."),
      ]);
    }

    const skillPath = options.input.path;
    if (!skillPath?.trim()) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Skill path is required."),
      ]);
    }

    const ok = await confirmAction(
      `SkillVault: PERMANENTLY DELETE skill "${skillPath}" from your GitHub repo? This cannot be undone.`,
      "Delete"
    );
    if (!ok) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("User cancelled the delete action."),
      ]);
    }

    try {
      await vscode.commands.executeCommand("skillvault.deleteSkill", skillPath);
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Deleted skill "${skillPath}" from the repository.`),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to delete skill: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: toggle_favorite (LOCAL — no confirmation needed)
// ═══════════════════════════════════════════

export class ToggleFavoriteTool
  implements vscode.LanguageModelTool<{ path: string }>
{
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<{ path: string }>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    try {
      await vscode.commands.executeCommand(
        "skillvault.toggleFavorite",
        options.input.path
      );
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(
          `Toggled favorite for "${options.input.path}".`
        ),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to toggle favorite: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Tool: refresh_skills (READ)
// ═══════════════════════════════════════════

export class RefreshSkillsTool
  implements vscode.LanguageModelTool<Record<string, never>>
{
  async invoke(
    _options: vscode.LanguageModelToolInvocationOptions<Record<string, never>>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    try {
      await vscode.commands.executeCommand("skillvault.refresh");
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart("Skills refreshed from GitHub."),
      ]);
    } catch (err) {
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Failed to refresh: ${err}`),
      ]);
    }
  }
}

// ═══════════════════════════════════════════
// Registration
// ═══════════════════════════════════════════

export function registerMcpTools(
  context: vscode.ExtensionContext,
  clientGetter: () => GitHubClient | null,
  manifestGetter: () => Manifest | null
): void {
  initMcpTools(clientGetter, manifestGetter);

  context.subscriptions.push(
    vscode.lm.registerTool("skillvault_search_skills", new SearchSkillsTool()),
    vscode.lm.registerTool("skillvault_list_skills", new ListSkillsTool()),
    vscode.lm.registerTool("skillvault_get_skill", new GetSkillContentTool()),
    vscode.lm.registerTool("skillvault_apply_skill", new ApplySkillTool()),
    vscode.lm.registerTool("skillvault_remove_applied", new RemoveAppliedTool()),
    vscode.lm.registerTool("skillvault_list_applied", new ListAppliedTool(context)),
    vscode.lm.registerTool("skillvault_create_skill", new CreateSkillTool()),
    vscode.lm.registerTool("skillvault_update_skill", new UpdateSkillTool()),
    vscode.lm.registerTool("skillvault_delete_skill", new DeleteSkillTool()),
    vscode.lm.registerTool("skillvault_toggle_favorite", new ToggleFavoriteTool()),
    vscode.lm.registerTool("skillvault_refresh_skills", new RefreshSkillsTool()),
  );
}
