# SkillVault

**VS Code Extension — Project Plan**
*v2.0 · March 2026*

---

## Vision

SkillVault is a VS Code extension that turns a personal GitHub repository into a structured, queryable library of AI instruction skills — letting developers browse, apply, share, and update skills directly from their IDE without ever leaving their editor.

---

## Problem Statement

AI coding tools like GitHub Copilot, Cursor, and Claude Code accept instruction files that shape how they respond. Today, developers:

- Write instructions once and forget them
- Copy-paste from notes when switching projects
- Have no way to share or discover instructions from others
- Have no version history for what changed and why

SkillVault solves all of this with a Git-backed, manifest-driven skill library that lives in your GitHub account and plugs directly into VS Code.

---

## Design Philosophy: Keep It Simple Till You Make It

> **Core principle:** Obsidian is powerful but the plugin ecosystem is complex and hard to pick up. Notion is feature-rich but overwhelming for a single-purpose tool. VS Code extensions can fall into the same trap.
>
> SkillVault must be **dead simple on day one**. No config wizards. No 10-step onboarding. No abstraction layers the user never asked for.

### Rules

1. **One action per click.** Browse → click skill → it's applied. Done.
2. **Zero config to start.** Connect GitHub, point to a repo, go. No manifest to hand-write, no folder structure to memorize.
3. **Progressive complexity.** Power features (sources, merge modes, profiles) are hidden until the user reaches for them.
4. **Familiar patterns only.** If it looks like a file explorer, it should behave like one. No invented UX metaphors.
5. **Fail visibly, recover silently.** If the GitHub API is down, show a clear message. When it's back, resume without the user doing anything.

### What this means for implementation

| Decision | Simple path (v1) | Power path (later) |
|---|---|---|
| Skill storage | Flat folder of `.md` files | Nested `by-tech/` / `by-ai/` taxonomy |
| Browsing | Single list with search/filter | TreeView with categories |
| Applying a skill | Overwrite target file | Merge / append / profile-based |
| Sharing | "Here's my repo URL" | Registry, stars, discovery |
| Editing | Edit in VS Code, push via Git | Inline editor in sidebar |

---

## Core Concepts

### Skill
A markdown file containing AI instructions, with YAML frontmatter for metadata. Each skill targets a specific tech stack and AI tool.

### Manifest
A `manifest.json` at the root of every skills repo. The single file the extension fetches to browse a repo without cloning it.

### Source
Any GitHub repo (yours or someone else's) registered in the extension. Your library can pull from multiple sources.

### sources.json
A lockfile in your own repo recording which skills you imported from which sources, at which commit SHA. Like `package-lock.json` for skills.

---

## Skill Storage

Skills are stored as markdown files in the user's GitHub repo. The extension auto-generates and maintains `manifest.json` — the user never touches it.

```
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
```

---

## Skill File Format

```yaml
---
name: "React component patterns"
tech: [react, typescript]
ai: [copilot, cursor, claude-code]
tags: [components, hooks]
version: "1.2"
updated: "2026-03-29"
---
```

```markdown
# React Component Patterns
When writing React components:
- Always use functional components with TypeScript
- Define prop interfaces above the component
```

---

## IDE Adapter Map

| IDE / AI Tool | Target File | Detection Method |
|---|---|---|
| GitHub Copilot | `.github/copilot-instructions.md` | settings.json has copilot config |
| Cursor | `.cursorrules` | `.cursor` folder exists |
| Claude Code | `CLAUDE.md` | claude CLI in PATH |
| Windsurf | `.windsurfrules` | `.windsurf` folder exists |
| Cline | `.clinerules` | `.cline` folder exists |
| Custom | configurable path | user-defined in settings |

---

## Phase Plan

### Phase 1 — Foundation (MVP)

**Goal:** Own repo working end to end. Keep it stupid simple.

- Extension scaffold with TypeScript + esbuild
- GitHub OAuth via `vscode.authentication.getSession`
- Own repo: fetch `manifest.json` on startup
- Sidebar: flat skill list with search/filter (no nested trees yet)
- Apply skill: one click → fetch content → write to workspace
- IDE auto-detection and correct target path
- Edit & push: detect edits to applied skill files, push back + update manifest

**Deliverable:** Use your own skill library from VS Code. A new user can go from install → applied skill in under 60 seconds.

### Phase 2 — Sources & Sharing

**Goal:** Browse and pull from other people's repos.

- Add/remove sources in settings
- Browse source repos via their manifests (no cloning)
- Cherry-pick specific skills from a source into your repo
- `sources.json` written and maintained automatically
- Update check: notify when a source skill's SHA has changed
- Diff view: show what changed before accepting an update

**Deliverable:** Discover and import skills from any public GitHub repo.

### Phase 3 — Smart Injection

**Goal:** Make applying skills context-aware.

- Auto-suggest skills based on current workspace tech stack
- Merge mode: append to existing instruction file
- Multi-skill apply: combine multiple skills into one file
- Per-workspace skill profiles: save which skills are active for a project

**Deliverable:** Skills apply intelligently based on context.

### Phase 4 — Discovery (Future)

**Goal:** Make the ecosystem findable.

- Opt-in public registry: list your repo for others to discover
- Search across registered repos by tech/tag
- Star / popularity signals

**Deliverable:** Find good skills from the community without knowing repo names.

---

## Cross-IDE / Extension Portability

> **Since we're building a VS Code extension, which AI tool / similar extension / exportable IDE scenarios should we worry about first?**

### Priority order for compatibility

| Priority | Platform | Why |
|---|---|---|
| **P0** | **VS Code + GitHub Copilot** | Primary target. Largest user base. Native auth. |
| **P1** | **Cursor** | VS Code fork — 95% API compatible. Same extension format. Minimal adaptation. |
| **P1** | **Windsurf** | Also VS Code fork. Same reasoning. |
| **P2** | **Claude Code (CLI)** | Not an IDE — it reads `CLAUDE.md` from disk. Extension just writes the file. No special integration needed. |
| **P2** | **Cline (VS Code extension)** | Reads `.clinerules` from workspace. Same write-file approach. |
| **P3** | **JetBrains IDEs** | Completely different extension API. Would need a separate plugin. Defer. |
| **P3** | **Neovim / Zed** | Niche. Build if community asks. |

### Portability architecture

```
┌─────────────────────────────────┐
│       SkillVault Core           │
│  (manifest, sources, skills)    │
│  Pure TypeScript — no IDE deps  │
├─────────────────────────────────┤
│      IDE Adapter Layer          │
│  ┌────────┐ ┌────────┐ ┌─────┐ │
│  │VS Code │ │Cursor  │ │ CLI │ │
│  │adapter │ │adapter │ │tool │ │
│  └────────┘ └────────┘ └─────┘ │
└─────────────────────────────────┘
```

**Key decision:** Keep core logic (fetching manifest, resolving skills, writing files) in a pure TypeScript package with zero VS Code API imports. The VS Code extension is a thin shell that calls into core. This makes porting to Cursor/Windsurf trivial and a future CLI tool possible.

---

## UI Generation Prompt

> Use this prompt with GitHub Copilot (or any AI tool) to generate a prototype of the SkillVault sidebar UI in VS Code.

```
You are building a VS Code extension sidebar (WebviewView) for "SkillVault" — a skill library manager.

Generate a single HTML file with inline CSS and JS that renders the following UI:

HEADER:
- Title "SkillVault" with a small vault icon
- A search input with placeholder "Search skills..."
- A connection status badge: "Connected to user/my-skills" in green

SKILL LIST:
- A flat scrollable list of skill cards
- Each card shows:
  - Skill name (bold, left-aligned)
  - Tags as small colored pills (e.g., "react", "typescript", "copilot")
  - A one-line description
  - An "Apply" button (primary blue) and a "Preview" button (ghost/outline)
- Cards have subtle borders, slight hover elevation
- Currently applied skills show a green checkmark badge

BOTTOM BAR:
- Text: "12 skills · 2 sources · Last synced 3m ago"
- A sync/refresh icon button

STYLE:
- Use VS Code's CSS variables for theming (--vscode-editor-background, --vscode-foreground, etc.)
- Dark theme by default
- Compact spacing — this lives in a narrow sidebar
- No external dependencies — everything inline
- Font: var(--vscode-font-family)

Make it feel native to VS Code. No flashy colors. Functional and dense.
```

---

## Handling Skill Updates — Technical Data Flow

> **Scenario:** A user has applied a skill to their workspace. The source repo updates that skill. The user wants to pull the update.

### Data flow

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   Source Repo     │     │   User's Repo    │     │   Local Workspace│
│  (someone else)   │     │  (GitHub)        │     │   (VS Code)      │
│                   │     │                  │     │                  │
│  skill.md @ v2    │     │  skill.md @ v1   │     │  .copilot-       │
│  (updated)        │     │  (imported)      │     │   instructions.md│
└────────┬──────────┘     └────────┬─────────┘     └────────┬─────────┘
         │                         │                         │
         │  1. Extension polls     │                         │
         │     source manifest     │                         │
         │◄────────────────────────│                         │
         │                         │                         │
         │  2. Compare SHA in      │                         │
         │     sources.json        │                         │
         │     vs source manifest  │                         │
         │────────────────────────►│                         │
         │                         │                         │
         │  3. SHA mismatch →      │                         │
         │     show notification   │                         │
         │                         │────────────────────────►│
         │                         │  "Update available      │
         │                         │   for React Patterns"   │
         │                         │                         │
         │  4. User clicks         │                         │
         │     "View Changes"      │                         │
         │◄────────────────────────│◄────────────────────────│
         │                         │                         │
         │  5. Fetch old + new     │                         │
         │     content, show diff  │                         │
         │────────────────────────►│────────────────────────►│
         │                         │                         │
         │  6. User clicks         │                         │
         │     "Accept Update"     │                         │
         │                         │                         │
         │  7. Write new content   │                         │
         │     to user repo        │                         │
         │────────────────────────►│                         │
         │                         │                         │
         │  8. Update sources.json │                         │
         │     with new SHA        │                         │
         │────────────────────────►│                         │
         │                         │                         │
         │  9. Re-apply skill to   │                         │
         │     workspace           │                         │
         │                         │────────────────────────►│
         │                         │                         │
```

### Save points (where state is persisted)

| Step | What's saved | Where | Format |
|---|---|---|---|
| Import | Skill content copied | User's GitHub repo | `by-tech/react/skill.md` |
| Import | Source reference | User's GitHub repo | `sources.json` entry with SHA |
| Apply | Skill written to workspace | Local filesystem | IDE-specific file (e.g., `.github/copilot-instructions.md`) |
| Apply | Active skill record | VS Code workspace state | `workspaceState.get('activeSkills')` |
| Update | New content written | User's GitHub repo | Updated `.md` file |
| Update | SHA bumped | User's GitHub repo | Updated `sources.json` |
| Update | Workspace file refreshed | Local filesystem | Re-written target file |

### Technical implementation — fastest stack

| Concern | Solution | Why fastest |
|---|---|---|
| **Fetch manifest** | `octokit.repos.getContent()` | Single API call, returns JSON |
| **Compare SHAs** | In-memory diff of `sources.json` vs fetched manifest | Zero network — already have both |
| **Show diff** | `vscode.commands.executeCommand('vscode.diff', uri1, uri2)` | Native VS Code diff editor — free |
| **Write to user repo** | `octokit.repos.createOrUpdateFileContents()` | Single API call, no git clone needed |
| **Update sources.json** | Same Octokit call — read, modify, write | Atomic with SHA check (prevents conflicts) |
| **Re-apply to workspace** | `fs.writeFile()` | Direct filesystem write |
| **Polling for updates** | `setInterval` on extension activate, every 15 min | Lightweight, respects rate limits |
| **Notification** | `vscode.window.showInformationMessage()` with action buttons | Native VS Code UX |

### sources.json structure

```json
{
  "sources": [
    {
      "repo": "someone/their-skills",
      "skills": [
        {
          "path": "by-tech/react/component-patterns.md",
          "importedSha": "abc123",
          "latestKnownSha": "def456",
          "importedAt": "2026-03-20T10:00:00Z",
          "localPath": "by-tech/react/component-patterns.md"
        }
      ]
    }
  ]
}
```

### Update states

```
   importedSha == latestKnownSha  →  ✅ Up to date
   importedSha != latestKnownSha  →  ⚠️ Update available
   skill not in sources.json      →  📦 Local only (user-authored)
```

---

## Technical Stack

| Layer | Choice | Reason |
|---|---|---|
| Language | TypeScript | VS Code extension standard |
| Bundler | esbuild | Fast, small output |
| GitHub API | Octokit.js | Official, handles auth + rate limits |
| Git operations | simple-git | Push/pull within extension (own repo only) |
| Testing | Vitest | Fast unit tests |
| CI | GitHub Actions | Test + publish on tag |
| Core package | Pure TS (no VS Code imports) | Portability to Cursor/Windsurf/CLI |

---

## Key Technical Decisions

### No local clone
The extension never clones repos. It uses the GitHub Contents API to fetch individual files on demand. This keeps the extension lightweight and avoids managing local git state for source repos.

### Manifest as remote index
The manifest is fetched once on startup (1 API call). All sidebar browsing queries the in-memory parsed manifest. Individual skill content is fetched only on apply.

### Own repo uses simple-git
For your own repo only, the extension uses simple-git to push edits back. This requires Git installed and authenticated — same as any Git operation in VS Code.

### IDE adapter pattern
Each IDE is a small adapter object. New IDEs are added without touching core logic:

```typescript
interface IdeAdapter {
  name: string;
  detect(workspacePath: string): Promise<boolean>;
  getTargetPath(workspacePath: string): string;
  formatContent(skills: Skill[]): string;
}
```

### Core/Shell separation
All business logic lives in a `core/` package with zero VS Code imports. The extension is a thin adapter. This means:
- Unit tests run without VS Code test harness
- Porting to another IDE = writing a new shell, not rewriting logic
- A CLI tool can reuse the same core

---

## Security Considerations

- GitHub token stored in VS Code's `SecretStorage` (OS keychain) — never in `settings.json`
- Private repos require token with `repo` scope
- Public repos work unauthenticated (60 req/hr limit — fine for personal use)
- `sources.json` is committed to your repo — do not add private repo names if your skills repo is public
- Skill content is markdown only — never executed as code

---

## Open Questions

- Should the extension support GitLab or self-hosted Git? **Start GitHub-only, design adapter for later.**
- Merge vs overwrite for instruction files? **Default overwrite in v1, configurable later.**
- Should skills support `{{variable}}` placeholders? **Consider for Phase 3.**
- Rate limits: is 60 req/hr unauthenticated enough for large source repos? **Probably yes for personal use.**
- Should the update polling interval be user-configurable? **Yes — default 15 min.**

---

## Changelog

| Version | Date | Changes |
|---|---|---|
| v1.0 | 2026-03-29 | Initial plan |
| v2.0 | 2026-03-29 | Added: simplicity-first philosophy, cross-IDE portability strategy, UI prototype prompt, update data flow & technical implementation details |
