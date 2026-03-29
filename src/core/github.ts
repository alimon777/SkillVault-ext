/** GitHub API wrapper — no VS Code imports. Accepts a token string. */

import { Octokit } from "@octokit/rest";
import type { Manifest, ManifestEntry } from "./types";

export class GitHubClient {
  private octokit: Octokit;
  private owner: string;
  private repo: string;

  constructor(token: string, repoFullName: string) {
    this.octokit = new Octokit({ auth: token || undefined });
    const [owner, repo] = repoFullName.split("/");
    this.owner = owner;
    this.repo = repo;
  }

  /** Fetch and parse manifest.json from repo root */
  async fetchManifest(): Promise<Manifest> {
    const res = await this.octokit.repos.getContent({
      owner: this.owner,
      repo: this.repo,
      path: "manifest.json",
    });

    if ("content" in res.data) {
      const decoded = Buffer.from(res.data.content, "base64").toString("utf8");
      return JSON.parse(decoded) as Manifest;
    }
    throw new Error("manifest.json is not a file");
  }

  /** Fetch a single file's content by path */
  async fetchFile(path: string): Promise<{ content: string; sha: string }> {
    const res = await this.octokit.repos.getContent({
      owner: this.owner,
      repo: this.repo,
      path,
    });

    if ("content" in res.data && "sha" in res.data) {
      const content = Buffer.from(res.data.content, "base64").toString("utf8");
      return { content, sha: res.data.sha };
    }
    throw new Error(`${path} is not a file`);
  }

  /** Create or update a file in the repo. Auto-fetches existing SHA if needed. */
  async writeFile(
    path: string,
    content: string,
    message: string
  ): Promise<string> {
    const encoded = Buffer.from(content).toString("base64");
    const params: {
      owner: string;
      repo: string;
      path: string;
      message: string;
      content: string;
      sha?: string;
    } = {
      owner: this.owner,
      repo: this.repo,
      path,
      message,
      content: encoded,
    };

    // If file already exists, we need its SHA for the update
    try {
      const existing = await this.fetchFile(path);
      params.sha = existing.sha;
    } catch {
      // File doesn't exist yet — create (no sha needed)
    }

    const res = await this.octokit.repos.createOrUpdateFileContents(params);
    return res.data.content?.sha ?? "";
  }

  /** List all .md files in the repo (recursive) to auto-generate manifest */
  async listSkillFiles(): Promise<Array<{ path: string; sha: string }>> {
    try {
      const res = await this.octokit.git.getTree({
        owner: this.owner,
        repo: this.repo,
        tree_sha: "HEAD",
        recursive: "1",
      });

      return res.data.tree
        .filter(
          (item) =>
            item.type === "blob" &&
            item.path?.endsWith(".md") &&
            item.path !== "README.md" &&
            !item.path.startsWith(".")
        )
        .map((item) => ({ path: item.path!, sha: item.sha! }));
    } catch {
      return [];
    }
  }

  /** Generate manifest from repo contents */
  async generateManifest(): Promise<Manifest> {
    const files = await this.listSkillFiles();
    const skills: ManifestEntry[] = [];

    for (const file of files) {
      try {
        const { content } = await this.fetchFile(file.path);
        const { parseFrontmatter } = await import("./parser");
        const fm = parseFrontmatter(content);
        if (fm.name) {
          skills.push({
            path: file.path,
            name: fm.name,
            tech: fm.tech,
            ai: fm.ai,
            tags: fm.tags,
            version: fm.version,
            sha: file.sha,
          });
        }
      } catch {
        // Skip files that fail to parse
      }
    }

    return {
      repo: `${this.owner}/${this.repo}`,
      generatedAt: new Date().toISOString(),
      skills,
    };
  }

  /** Delete a file from the repo */
  async deleteFile(path: string, message: string): Promise<void> {
    const { sha } = await this.fetchFile(path);
    await this.octokit.repos.deleteFile({
      owner: this.owner,
      repo: this.repo,
      path,
      message,
      sha,
    });
  }
}
