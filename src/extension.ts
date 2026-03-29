import * as vscode from "vscode";
import { GitHubClient } from "./core/github";
import { parseSkillFile } from "./core/parser";
import type { Manifest, ManifestEntry } from "./core/types";
import { detectIde } from "./adapters/ide-adapters";
import { getSidebarHtml } from "./views/sidebar";
import * as fs from "fs";
import * as path from "path";

let manifest: Manifest | null = null;
let githubClient: GitHubClient | null = null;

export function activate(context: vscode.ExtensionContext) {
  // Sidebar webview provider
  const provider = new SkillVaultSidebarProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("skillvault.sidebar", provider)
  );

  // Commands
  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.refresh", () =>
      refreshManifest(provider)
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.applySkill", (skillPath: string) =>
      applySkillToWorkspace(skillPath)
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("skillvault.setRepo", async () => {
      const repo = await vscode.window.showInputBox({
        prompt: "Enter your GitHub skills repo (e.g., username/my-skills)",
        placeHolder: "username/my-skills",
      });
      if (repo) {
        await vscode.workspace
          .getConfiguration("skillvault")
          .update("repo", repo, vscode.ConfigurationTarget.Global);
        await refreshManifest(provider);
      }
    })
  );

  // Initial load
  initClient().then(() => refreshManifest(provider));

  // Poll for updates
  const pollMinutes =
    vscode.workspace.getConfiguration("skillvault").get<number>("pollInterval") ?? 15;
  const pollId = setInterval(
    () => refreshManifest(provider),
    pollMinutes * 60 * 1000
  );
  context.subscriptions.push({ dispose: () => clearInterval(pollId) });
}

export function deactivate() {
  manifest = null;
  githubClient = null;
}

/** Initialize GitHub client from auth session */
async function initClient(): Promise<void> {
  const repo = vscode.workspace
    .getConfiguration("skillvault")
    .get<string>("repo");
  if (!repo) return;

  try {
    const session = await vscode.authentication.getSession("github", ["repo"], {
      createIfNone: false,
    });
    const token = session?.accessToken ?? "";
    githubClient = new GitHubClient(token, repo);
  } catch {
    // No auth — use unauthenticated (60 req/hr)
    githubClient = new GitHubClient("", repo);
  }
}

/** Fetch manifest and update sidebar */
async function refreshManifest(provider: SkillVaultSidebarProvider): Promise<void> {
  if (!githubClient) {
    await initClient();
  }
  if (!githubClient) return;

  try {
    manifest = await githubClient.fetchManifest();
    provider.refresh(manifest);
  } catch (err) {
    // Manifest doesn't exist yet — offer to generate it
    const action = await vscode.window.showWarningMessage(
      "SkillVault: No manifest.json found. Generate one from your repo?",
      "Generate",
      "Cancel"
    );
    if (action === "Generate") {
      try {
        manifest = await githubClient.generateManifest();
        const content = JSON.stringify(manifest, null, 2);
        await githubClient.writeFile(
          "manifest.json",
          content,
          "chore: generate SkillVault manifest"
        );
        provider.refresh(manifest);
        vscode.window.showInformationMessage(
          `SkillVault: Generated manifest with ${manifest.skills.length} skills.`
        );
      } catch (genErr) {
        vscode.window.showErrorMessage(
          `SkillVault: Failed to generate manifest — ${genErr}`
        );
      }
    }
  }
}

/** Fetch a skill and write it to the workspace's IDE instruction file */
async function applySkillToWorkspace(skillPath: string): Promise<void> {
  if (!githubClient) return;

  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders?.length) {
    vscode.window.showErrorMessage("Open a workspace folder to apply skills.");
    return;
  }

  const workspacePath = workspaceFolders[0].uri.fsPath;

  try {
    const { content } = await githubClient.fetchFile(skillPath);
    const skill = parseSkillFile(skillPath, content);
    const adapter = await detectIde(workspacePath);

    const targetPath = adapter.getTargetPath(workspacePath);
    const targetDir = path.dirname(targetPath);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    fs.writeFileSync(targetPath, adapter.formatContent([skill]), "utf8");

    vscode.window.showInformationMessage(
      `Applied "${skill.frontmatter.name}" → ${path.basename(targetPath)} (${adapter.name})`
    );
  } catch (err) {
    vscode.window.showErrorMessage(`SkillVault: Failed to apply skill — ${err}`);
  }
}

/** Sidebar webview provider */
class SkillVaultSidebarProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private skills: ManifestEntry[] = [];
  private repoName = "";

  constructor(private readonly context: vscode.ExtensionContext) {}

  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    view.webview.options = { enableScripts: true };

    this.repoName =
      vscode.workspace.getConfiguration("skillvault").get<string>("repo") ?? "";
    this.updateHtml();

    // Handle messages from webview
    view.webview.onDidReceiveMessage((msg: { command: string; path?: string }) => {
      switch (msg.command) {
        case "apply":
          vscode.commands.executeCommand("skillvault.applySkill", msg.path);
          break;
        case "preview":
          if (msg.path) this.previewSkill(msg.path);
          break;
        case "refresh":
          vscode.commands.executeCommand("skillvault.refresh");
          break;
      }
    });
  }

  refresh(m: Manifest) {
    this.skills = m.skills;
    this.repoName = m.repo;
    this.updateHtml();
  }

  private updateHtml() {
    if (!this.view) return;
    this.view.webview.html = getSidebarHtml(
      this.skills,
      this.repoName,
      this.skills.length > 0
    );
  }

  private async previewSkill(skillPath: string) {
    if (!githubClient) return;
    try {
      const { content } = await githubClient.fetchFile(skillPath);
      const doc = await vscode.workspace.openTextDocument({
        content,
        language: "markdown",
      });
      await vscode.window.showTextDocument(doc, { preview: true });
    } catch (err) {
      vscode.window.showErrorMessage(`SkillVault: Failed to preview — ${err}`);
    }
  }
}
