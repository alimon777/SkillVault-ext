/** Core types — no VS Code imports allowed in this file */

export interface SkillFrontmatter {
  name: string;
  tech: string[];
  ai: string[];
  tags: string[];
  version: string;
  updated: string;
}

export interface Skill {
  path: string;
  frontmatter: SkillFrontmatter;
  content: string;
}

export interface ManifestEntry {
  path: string;
  name: string;
  tech: string[];
  ai: string[];
  tags: string[];
  version: string;
  sha: string;
}

export interface Manifest {
  repo: string;
  generatedAt: string;
  skills: ManifestEntry[];
}

/** Tracks a skill applied to the local workspace */
export interface AppliedSkill {
  path: string;
  name: string;
  sha: string;
  appliedAt: string;
  localFile: string;
}

export interface SourceSkillRef {
  path: string;
  importedSha: string;
  latestKnownSha: string;
  importedAt: string;
  localPath: string;
}

export interface Source {
  repo: string;
  skills: SourceSkillRef[];
}

export interface SourcesLock {
  sources: Source[];
}

export interface IdeAdapter {
  name: string;
  detect(workspacePath: string): Promise<boolean>;
  getTargetPath(workspacePath: string): string;
  formatContent(skills: Skill[]): string;
}
