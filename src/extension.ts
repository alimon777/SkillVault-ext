import * as vscode from "vscode";
import { Octokit } from "@octokit/rest";
import { GitHubClient } from "./core/github";
import { parseSkillFile, parseFrontmatter, extractContent } from "./core/parser";
import type { Manifest, ManifestEntry, AppliedSkill } from "./core/types";
import { detectIde } from "./adapters/ide-adapters";
import { getSidebarHtml, type SidebarState } from "./views/sidebar";
import { getSkillFormHtml, type SkillFormData } from "./views/skill-form";
import { registerMcpTools } from "./mcp/tools";
import * as fs from "fs";
import * as path from "path";

let manifest: Manifest | null = null;
let githubClient: GitHubClient | null = null;
let isConnected = false;

// ── Persistent state keys ──
const KEY_FAVORITES = "skillvault.favorites";
const KEY_APPLIED = "skillvault.applied";

export function activate(context: vscode.ExtensionContext) {
  const provider = new SkillVaultSidebarProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("skillvault.sidebar", provider)
  );

  // Status bar item — quick access from anywhere
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    50
  );
  statusBarItem.text = "$(archive) SkillVault";
  statusBarItem.tooltip = "Open SkillVault";
  statusBarItem.command = "skillvault.sidebar.focus";
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // ── MCP Tools — accessible from Copilot Chat, Cursor, etc. ──
  registerMcpTools(
    context,
    () => githubClient,
    () => manifest
  );

  // ── Commands ──
  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.refresh", async () => {
      await refreshManifest(provider, context);
      vscode.window.showInformationMessage("SkillVault: Skills refreshed.");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.applySkill", (skillPath: string) =>
      applySkillToWorkspace(skillPath, provider, context)
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.removeApplied", (skillPath: string) =>
      removeAppliedSkill(skillPath, provider, context)
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.setRepo", async () => {
      const current =
        vscode.workspace.getConfiguration("skillvault").get<string>("repo") ?? "";
      const repo = await vscode.window.showInputBox({
        prompt: "Enter your GitHub skills repo (e.g., username/my-skills)",
        placeHolder: "username/my-skills",
        value: current,
      });
      if (repo) {
        await vscode.workspace
          .getConfiguration("skillvault")
          .update("repo", repo, vscode.ConfigurationTarget.Global);
        await initClient(true);
        provider.updateState(context, { repoConfigured: true, connected: isConnected });
        await refreshManifest(provider, context);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.connect", async () => {
      await initClient(true);
      provider.updateState(context, { connected: isConnected });
      if (isConnected) {
        await refreshManifest(provider, context);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.openSettings", () => {
      vscode.commands.executeCommand(
        "workbench.action.openSettings",
        "@ext:alimon.skillvault"
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.createRepo", async () => {
      const session = await vscode.authentication.getSession(
        "github",
        ["repo"],
        { createIfNone: true }
      );
      if (!session) return;

      const name = await vscode.window.showInputBox({
        prompt: "Name for your new skills repository",
        value: "my-skills",
        placeHolder: "my-skills",
      });
      if (!name) return;

      try {
        const octokit = new Octokit({ auth: session.accessToken });
        const { data } = await octokit.repos.createForAuthenticatedUser({
          name,
          description: "My AI instruction skills — managed by SkillVault",
          auto_init: true,
        });
        await vscode.workspace
          .getConfiguration("skillvault")
          .update("repo", data.full_name, vscode.ConfigurationTarget.Global);
        isConnected = true;
        githubClient = new GitHubClient(session.accessToken, data.full_name);
        provider.updateState(context, {
          repoConfigured: true,
          connected: true,
          hasManifest: false,
        });
        vscode.window.showInformationMessage(
          `SkillVault: Created repository ${data.full_name}`
        );
      } catch (err) {
        vscode.window.showErrorMessage(
          `SkillVault: Failed to create repository — ${err}`
        );
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.generateManifest", async () => {
      if (!githubClient) await initClient(true);
      if (!githubClient) return;
      try {
        manifest = await githubClient.generateManifest();
        const content = JSON.stringify(manifest, null, 2);
        await githubClient.writeFile(
          "manifest.json",
          content,
          "chore: generate SkillVault manifest"
        );
        provider.refresh(manifest, context);
        vscode.window.showInformationMessage(
          `SkillVault: Generated manifest with ${manifest.skills.length} skills.`
        );
      } catch (err) {
        vscode.window.showErrorMessage(
          `SkillVault: Failed to generate manifest — ${err}`
        );
      }
    })
  );

  // ── Add / Edit / Delete via form panel ──
  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.addSkill", () => {
      openSkillForm(context, provider, "add", {
        name: "",
        version: "1.0",
        tags: "",
        tech: "",
        ai: "",
        content: "",
      });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "skillvault.editSkill",
      (skillPath: string) => openSkillFormForPath(context, provider, skillPath)
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "skillvault.deleteSkill",
      (skillPath: string) => deleteSkill(skillPath, provider, context)
    )
  );

  // ── Favorites ──
  context.subscriptions.push(
    vscode.commands.registerCommand(
      "skillvault.toggleFavorite",
      (skillPath: string) => {
        const favs: string[] =
          context.globalState.get(KEY_FAVORITES) ?? [];
        const idx = favs.indexOf(skillPath);
        if (idx >= 0) {
          favs.splice(idx, 1);
        } else {
          if (favs.length >= 5) {
            vscode.window.showWarningMessage(
              "SkillVault: Maximum 5 favorites. Remove one first."
            );
            return;
          }
          favs.push(skillPath);
        }
        context.globalState.update(KEY_FAVORITES, favs);
        provider.updateState(context);
      }
    )
  );

  // ── Sync a single outdated skill ──
  context.subscriptions.push(
    vscode.commands.registerCommand(
      "skillvault.syncSkill",
      (skillPath: string) => syncAppliedSkill(skillPath, provider, context)
    )
  );

  // ── Open the local instructions file ──
  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.openLocalFile", async () => {
      const ws = vscode.workspace.workspaceFolders;
      if (!ws?.length) return;
      const adapter = await detectIde(ws[0].uri.fsPath);
      const target = adapter.getTargetPath(ws[0].uri.fsPath);
      if (fs.existsSync(target)) {
        const doc = await vscode.workspace.openTextDocument(target);
        await vscode.window.showTextDocument(doc);
      } else {
        vscode.window.showWarningMessage("SkillVault: No instructions file found.");
      }
    })
  );

  // Initial load
  initClient().then(() => {
    provider.updateState(context, {
      connected: isConnected,
      repoConfigured: !!vscode.workspace
        .getConfiguration("skillvault")
        .get<string>("repo"),
    });
    refreshManifest(provider, context);
  });

  // Poll for updates
  const pollMinutes =
    vscode.workspace.getConfiguration("skillvault").get<number>("pollInterval") ?? 15;
  const pollId = setInterval(
    () => refreshManifest(provider, context),
    pollMinutes * 60 * 1000
  );
  context.subscriptions.push({ dispose: () => clearInterval(pollId) });
}

export function deactivate() {
  manifest = null;
  githubClient = null;
}

// ═══════════════════════════════════════════
// GitHub Auth
// ═══════════════════════════════════════════

async function initClient(promptLogin = false): Promise<void> {
  const repo = vscode.workspace
    .getConfiguration("skillvault")
    .get<string>("repo");
  if (!repo) {
    isConnected = false;
    return;
  }
  try {
    const session = await vscode.authentication.getSession("github", ["repo"], {
      createIfNone: promptLogin,
    });
    if (session) {
      githubClient = new GitHubClient(session.accessToken, repo);
      isConnected = true;
    } else {
      isConnected = false;
    }
  } catch {
    isConnected = false;
  }
}

// ═══════════════════════════════════════════
// Manifest
// ═══════════════════════════════════════════

async function refreshManifest(
  provider: SkillVaultSidebarProvider,
  context: vscode.ExtensionContext
): Promise<void> {
  if (!githubClient) {
    await initClient();
    provider.updateState(context, { connected: isConnected });
  }
  if (!githubClient || !isConnected) return;

  try {
    manifest = await githubClient.fetchManifest();
    provider.refresh(manifest, context);
  } catch {
    provider.updateState(context, { hasManifest: false, connected: true });
  }
}

// ═══════════════════════════════════════════
// Apply / Remove / Sync Skills
// ═══════════════════════════════════════════

/** Apply a skill — supports multiple applied skills by combining them */
async function applySkillToWorkspace(
  skillPath: string,
  provider: SkillVaultSidebarProvider,
  context: vscode.ExtensionContext
): Promise<void> {
  if (!githubClient) return;
  const ws = vscode.workspace.workspaceFolders;
  if (!ws?.length) {
    vscode.window.showErrorMessage("Open a workspace folder to apply skills.");
    return;
  }
  const workspacePath = ws[0].uri.fsPath;

  try {
    const { content, sha } = await githubClient.fetchFile(skillPath);
    const skill = parseSkillFile(skillPath, content);
    const adapter = await detectIde(workspacePath);
    const targetPath = adapter.getTargetPath(workspacePath);

    // Track in applied list
    const applied: AppliedSkill[] =
      context.workspaceState.get(KEY_APPLIED) ?? [];
    if (!applied.some((a) => a.path === skillPath)) {
      applied.push({
        path: skillPath,
        name: skill.frontmatter.name,
        sha,
        appliedAt: new Date().toISOString(),
        localFile: targetPath,
      });
      await context.workspaceState.update(KEY_APPLIED, applied);
    }

    // Rebuild combined file from all applied skills
    await rebuildLocalFile(context, workspacePath);

    provider.updateState(context);
    vscode.window.showInformationMessage(
      `SkillVault: Applied "${skill.frontmatter.name}" → ${path.basename(targetPath)}`
    );
  } catch (err) {
    vscode.window.showErrorMessage(`SkillVault: Failed to apply — ${err}`);
  }
}

/** Remove an applied skill and rebuild the local file */
async function removeAppliedSkill(
  skillPath: string,
  provider: SkillVaultSidebarProvider,
  context: vscode.ExtensionContext
): Promise<void> {
  const applied: AppliedSkill[] =
    context.workspaceState.get(KEY_APPLIED) ?? [];
  const idx = applied.findIndex((a) => a.path === skillPath);
  if (idx < 0) return;

  const removed = applied[idx];
  applied.splice(idx, 1);
  await context.workspaceState.update(KEY_APPLIED, applied);

  const ws = vscode.workspace.workspaceFolders;
  if (ws?.length) {
    await rebuildLocalFile(context, ws[0].uri.fsPath);
  }

  provider.updateState(context);
  vscode.window.showInformationMessage(
    `SkillVault: Removed "${removed.name}".`
  );
}

/** Sync an outdated applied skill to its latest remote version */
async function syncAppliedSkill(
  skillPath: string,
  provider: SkillVaultSidebarProvider,
  context: vscode.ExtensionContext
): Promise<void> {
  if (!githubClient) return;
  const ws = vscode.workspace.workspaceFolders;
  if (!ws?.length) return;

  try {
    const { sha } = await githubClient.fetchFile(skillPath);
    const applied: AppliedSkill[] =
      context.workspaceState.get(KEY_APPLIED) ?? [];
    const entry = applied.find((a) => a.path === skillPath);
    if (entry) {
      entry.sha = sha;
      entry.appliedAt = new Date().toISOString();
      await context.workspaceState.update(KEY_APPLIED, applied);
    }

    await rebuildLocalFile(context, ws[0].uri.fsPath);
    provider.updateState(context);
    vscode.window.showInformationMessage(`SkillVault: Synced "${entry?.name ?? skillPath}".`);
  } catch (err) {
    vscode.window.showErrorMessage(`SkillVault: Sync failed — ${err}`);
  }
}

/**
 * Rebuild the local instructions file from all currently applied skills.
 * Each skill is separated by a comment marker for easy diffing.
 */
async function rebuildLocalFile(
  context: vscode.ExtensionContext,
  workspacePath: string
): Promise<void> {
  if (!githubClient) return;
  const applied: AppliedSkill[] =
    context.workspaceState.get(KEY_APPLIED) ?? [];
  const adapter = await detectIde(workspacePath);
  const targetPath = adapter.getTargetPath(workspacePath);
  const targetDir = path.dirname(targetPath);

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  if (applied.length === 0) {
    // Remove file when no skills applied
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return;
  }

  const sections: string[] = [];
  for (const entry of applied) {
    try {
      const { content } = await githubClient.fetchFile(entry.path);
      const skill = parseSkillFile(entry.path, content);
      sections.push(
        `<!-- SkillVault: ${entry.path} -->\n${skill.content}\n<!-- /SkillVault: ${entry.path} -->`
      );
    } catch {
      sections.push(
        `<!-- SkillVault: ${entry.path} (fetch failed — using cached) -->`
      );
    }
  }

  fs.writeFileSync(targetPath, sections.join("\n\n"), "utf8");
}

/** Compute which applied skills have a newer SHA in the manifest */
function getOutdatedPaths(context: vscode.ExtensionContext): string[] {
  if (!manifest) return [];
  const applied: AppliedSkill[] =
    context.workspaceState.get(KEY_APPLIED) ?? [];
  const shaMap = new Map(manifest.skills.map((s) => [s.path, s.sha]));
  return applied
    .filter((a) => {
      const remote = shaMap.get(a.path);
      return remote && remote !== a.sha;
    })
    .map((a) => a.path);
}

// ═══════════════════════════════════════════
// Skill Form (Add / Edit / Preview)
// ═══════════════════════════════════════════

function openSkillForm(
  context: vscode.ExtensionContext,
  provider: SkillVaultSidebarProvider,
  mode: "add" | "edit",
  data: SkillFormData
) {
  const panel = vscode.window.createWebviewPanel(
    "skillvault.skillForm",
    mode === "add" ? "Add Skill" : `Edit: ${data.name}`,
    vscode.ViewColumn.One,
    { enableScripts: true }
  );
  panel.webview.html = getSkillFormHtml(data, mode);

  panel.webview.onDidReceiveMessage(async (msg) => {
    if (msg.command === "cancel") {
      panel.dispose();
      return;
    }

    if (msg.command === "delete" && msg.path) {
      panel.dispose();
      await vscode.commands.executeCommand("skillvault.deleteSkill", msg.path);
      return;
    }

    if (msg.command === "save") {
      const d = msg.data as SkillFormData;
      if (!d.name.trim()) {
        vscode.window.showWarningMessage("Skill name is required.");
        return;
      }
      if (!githubClient) {
        await initClient(true);
      }
      if (!githubClient) return;

      const tags = d.tags
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean);
      const tech = d.tech
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean);
      const ai = d.ai
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean);
      const body = d.content.trim() || `# ${d.name}\n\nDescribe the skill instructions here.`;

      const fileContent =
        `---\nname: "${d.name}"\nversion: "${d.version || "1.0"}"\ntags: ${JSON.stringify(tags)}\ntech: ${JSON.stringify(tech)}\nai: ${JSON.stringify(ai)}\n---\n\n${body}\n`;

      const slug =
        d.path ||
        `skills/${d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}.md`;

      try {
        const action = mode === "add" ? "add" : "update";
        await githubClient.writeFile(
          slug,
          fileContent,
          `feat: ${action} skill "${d.name}" via SkillVault`
        );
        panel.dispose();
        vscode.window.showInformationMessage(
          `SkillVault: ${mode === "add" ? "Created" : "Updated"} skill "${d.name}".`
        );
        // Regenerate manifest
        await vscode.commands.executeCommand("skillvault.generateManifest");
      } catch (err) {
        vscode.window.showErrorMessage(
          `SkillVault: Failed to save skill — ${err}`
        );
      }
    }
  });
}

async function openSkillFormForPath(
  context: vscode.ExtensionContext,
  provider: SkillVaultSidebarProvider,
  skillPath: string
) {
  if (!githubClient) return;
  try {
    const { content } = await githubClient.fetchFile(skillPath);
    const fm = parseFrontmatter(content);
    const body = extractContent(content);
    openSkillForm(context, provider, "edit", {
      name: fm.name,
      version: fm.version,
      tags: fm.tags.join(", "),
      tech: fm.tech.join(", "),
      ai: fm.ai.join(", "),
      content: body,
      path: skillPath,
    });
  } catch (err) {
    vscode.window.showErrorMessage(`SkillVault: Failed to load skill — ${err}`);
  }
}

async function deleteSkill(
  skillPath: string,
  provider: SkillVaultSidebarProvider,
  context: vscode.ExtensionContext
) {
  if (!githubClient) return;
  const confirm = await vscode.window.showWarningMessage(
    `Delete skill "${skillPath}" from your repository?`,
    { modal: true },
    "Delete"
  );
  if (confirm !== "Delete") return;

  try {
    await githubClient.deleteFile(
      skillPath,
      `chore: delete skill "${skillPath}" via SkillVault`
    );
    // Also remove from applied if applied
    const applied: AppliedSkill[] =
      context.workspaceState.get(KEY_APPLIED) ?? [];
    const idx = applied.findIndex((a) => a.path === skillPath);
    if (idx >= 0) {
      applied.splice(idx, 1);
      await context.workspaceState.update(KEY_APPLIED, applied);
      const ws = vscode.workspace.workspaceFolders;
      if (ws?.length) await rebuildLocalFile(context, ws[0].uri.fsPath);
    }
    // Remove from favorites
    const favs: string[] = context.globalState.get(KEY_FAVORITES) ?? [];
    const fi = favs.indexOf(skillPath);
    if (fi >= 0) {
      favs.splice(fi, 1);
      await context.globalState.update(KEY_FAVORITES, favs);
    }

    vscode.window.showInformationMessage(`SkillVault: Deleted "${skillPath}".`);
    await vscode.commands.executeCommand("skillvault.generateManifest");
  } catch (err) {
    vscode.window.showErrorMessage(`SkillVault: Failed to delete — ${err}`);
  }
}

// ═══════════════════════════════════════════
// Sidebar Provider
// ═══════════════════════════════════════════

class SkillVaultSidebarProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private skills: ManifestEntry[] = [];
  private repoName = "";
  private connected = false;
  private repoConfigured = false;
  private hasManifest = false;

  constructor(private readonly context: vscode.ExtensionContext) {}

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    view.webview.options = { enableScripts: true };

    this.repoName =
      vscode.workspace.getConfiguration("skillvault").get<string>("repo") ?? "";
    this.repoConfigured = !!this.repoName;
    this.updateHtml();

    view.webview.onDidReceiveMessage(
      (msg: { command: string; path?: string }) => {
        switch (msg.command) {
          case "apply":
            if (msg.path)
              vscode.commands.executeCommand("skillvault.applySkill", msg.path);
            break;
          case "preview":
            if (msg.path)
              vscode.commands.executeCommand("skillvault.editSkill", msg.path);
            break;
          case "refresh":
            vscode.commands.executeCommand("skillvault.refresh");
            break;
          case "connect":
            vscode.commands.executeCommand("skillvault.connect");
            break;
          case "settings":
            vscode.commands.executeCommand("skillvault.openSettings");
            break;
          case "configureRepo":
            vscode.commands.executeCommand("skillvault.setRepo");
            break;
          case "createRepo":
            vscode.commands.executeCommand("skillvault.createRepo");
            break;
          case "generateManifest":
            vscode.commands.executeCommand("skillvault.generateManifest");
            break;
          case "addSkill":
            vscode.commands.executeCommand("skillvault.addSkill");
            break;
          case "toggleFavorite":
            if (msg.path)
              vscode.commands.executeCommand(
                "skillvault.toggleFavorite",
                msg.path
              );
            break;
          case "removeApplied":
            if (msg.path)
              vscode.commands.executeCommand(
                "skillvault.removeApplied",
                msg.path
              );
            break;
          case "syncSkill":
            if (msg.path)
              vscode.commands.executeCommand("skillvault.syncSkill", msg.path);
            break;
          case "openLocalFile":
            vscode.commands.executeCommand("skillvault.openLocalFile");
            break;
        }
      }
    );
  }

  updateState(
    context: vscode.ExtensionContext,
    partial?: {
      connected?: boolean;
      repoConfigured?: boolean;
      hasManifest?: boolean;
    }
  ) {
    if (partial?.connected !== undefined) this.connected = partial.connected;
    if (partial?.repoConfigured !== undefined)
      this.repoConfigured = partial.repoConfigured;
    if (partial?.hasManifest !== undefined)
      this.hasManifest = partial.hasManifest;
    this.updateHtml();
  }

  refresh(m: Manifest, context: vscode.ExtensionContext) {
    this.skills = m.skills;
    this.repoName = m.repo;
    this.connected = true;
    this.hasManifest = true;
    this.updateHtml();
  }

  private updateHtml() {
    if (!this.view) return;
    const favs: string[] = this.context.globalState.get(KEY_FAVORITES) ?? [];
    const applied: AppliedSkill[] =
      this.context.workspaceState.get(KEY_APPLIED) ?? [];
    const outdated = getOutdatedPaths(this.context);

    const state: SidebarState = {
      skills: this.skills,
      repoName: this.repoName,
      connected: this.connected,
      repoConfigured: this.repoConfigured,
      hasManifest: this.hasManifest,
      favorites: favs,
      appliedSkills: applied,
      outdatedPaths: outdated,
    };
    this.view.webview.html = getSidebarHtml(state);
  }
}
