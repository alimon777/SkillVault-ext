SkillVault
VS Code Extension — Project Plan
v1.0 · March 2026

Vision
SkillVault is a VS Code extension that turns a personal GitHub repository into a structured, queryable library of AI instruction skills — letting developers browse, apply, share, and update skills directly from their IDE without ever leaving their editor.

Problem Statement
AI coding tools like GitHub Copilot, Cursor, and Claude Code accept instruction files that shape how they respond. Today, developers:
•	Write instructions once and forget them
•	Copy-paste from notes when switching projects
•	Have no way to share or discover instructions from others
•	Have no version history for what changed and why

SkillVault solves all of this with a Git-backed, manifest-driven skill library that lives in your GitHub account and plugs directly into VS Code.

Core Concepts
Skill
A markdown file containing AI instructions, with YAML frontmatter for metadata. Each skill targets a specific tech stack and AI tool.
Manifest
A manifest.json at the root of every skills repo. The single file the extension fetches to browse a repo without cloning it.
Source
Any GitHub repo (yours or someone else's) registered in the extension. Your library can pull from multiple sources.
sources.json
A lockfile in your own repo recording which skills you imported from which sources, at which commit SHA. Like package-lock.json for skills.

Repository Structure
my-skills/                      ← your GitHub repo
├── manifest.json               ← auto-maintained index
├── sources.json                ← lockfile (what you pulled)
├── by-tech/
│   ├── react/
│   │   └── component-patterns.md
│   └── python/
│       └── type-hints.md
├── by-ai/
│   ├── copilot/
│   └── claude-code/
└── shared/

Skill File Format
---
name: "React component patterns"
tech: [react, typescript]
ai: [copilot, cursor, claude-code]
tags: [components, hooks]
version: "1.2"
updated: "2026-03-29"
---

# React Component Patterns
When writing React components:
- Always use functional components with TypeScript
- Define prop interfaces above the component

IDE Adapter Map

IDE / AI Tool	Target File	Detection Method
GitHub Copilot	.github/copilot-instructions.md	settings.json has copilot config
Cursor	.cursorrules	.cursor folder exists
Claude Code	CLAUDE.md	claude CLI in PATH
Windsurf	.windsurfrules	.windsurf folder exists
Cline	.clinerules	.cline folder exists
Custom	configurable path	user-defined in settings

Phase Plan
Phase 1 — Foundation (MVP)
Goal: Own repo working end to end.
•	Extension scaffold with TypeScript + esbuild
•	GitHub OAuth via vscode.authentication.getSession
•	Own repo: fetch manifest.json on startup
•	Sidebar: TreeView showing skills by by-tech/ and by-ai/
•	Apply skill: fetch file content on demand, write to workspace
•	IDE auto-detection and correct target path
•	Edit & push: detect edits to applied skill files, push back + update manifest
Deliverable: Use your own skill library from VS Code.

Phase 2 — Sources & Sharing
Goal: Browse and pull from other people's repos.
•	Add/remove sources in settings
•	Browse source repos via their manifests (no cloning)
•	Cherry-pick specific skills from a source into your repo
•	sources.json written and maintained automatically
•	Update check: notify when a source skill's SHA has changed
•	Diff view: show what changed before accepting an update
Deliverable: Discover and import skills from any public GitHub repo.

Phase 3 — Smart Injection
Goal: Make applying skills context-aware.
•	Auto-suggest skills based on current workspace tech stack
•	Merge mode: append to existing instruction file
•	Multi-skill apply: combine multiple skills into one file
•	Per-workspace skill profiles: save which skills are active for a project
Deliverable: Skills apply intelligently based on context.

Phase 4 — Discovery (Future)
Goal: Make the ecosystem findable.
•	Opt-in public registry: list your repo for others to discover
•	Search across registered repos by tech/tag
•	Star / popularity signals
Deliverable: Find good skills from the community without knowing repo names.

Technical Stack

Layer	Choice	Reason
Language	TypeScript	VS Code extension standard
Bundler	esbuild	Fast, small output
GitHub API	Octokit.js	Official, handles auth + rate limits
Git operations	simple-git	Push/pull within extension
Testing	Vitest	Fast unit tests
CI	GitHub Actions	Test + publish on tag

Key Technical Decisions
No local clone
The extension never clones repos. It uses the GitHub Contents API to fetch individual files on demand. This keeps the extension lightweight and avoids managing local git state for source repos.
Manifest as remote index
The manifest is fetched once on startup (1 API call). All sidebar browsing queries the in-memory parsed manifest. Individual skill content is fetched only on apply.
Own repo uses simple-git
For your own repo only, the extension uses simple-git to push edits back. This requires Git installed and authenticated — same as any Git operation in VS Code.
IDE adapter pattern
Each IDE is a small adapter object. New IDEs are added without touching core logic:
interface IdeAdapter {
  name: string;
  detect(workspacePath: string): Promise<boolean>;
  getTargetPath(workspacePath: string): string;
  formatContent(skills: Skill[]): string;
}

Security Considerations
•	GitHub token stored in VS Code's SecretStorage (OS keychain) — never in settings.json
•	Private repos require token with repo scope
•	Public repos work unauthenticated (60 req/hr limit — fine for personal use)
•	sources.json is committed to your repo — do not add private repo names if your skills repo is public

Open Questions
•	Should the extension support GitLab or self-hosted Git? Start GitHub-only, design adapter for later.
•	Merge vs overwrite for instruction files? Default append, configurable.
•	Should skills support {{variable}} placeholders? Consider for Phase 3.
•	Rate limits: is 60 req/hr unauthenticated enough for large source repos? Probably yes for personal use.
