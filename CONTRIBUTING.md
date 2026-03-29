# Contributing to SkillVault

Contributions welcome! Please open an issue first for non-trivial changes.

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Git](https://git-scm.com/)
- [VS Code](https://code.visualstudio.com/) v1.99+

## Setup

```bash
git clone https://github.com/alimon777/skillvault.git
cd skillvault

npm install
npm run build
npm test
```

## Debug in VS Code

1. Open the `skillvault/` folder in VS Code
2. Press **F5** (or Run → Start Debugging)
3. A new VS Code window (Extension Development Host) opens with the extension loaded
4. Open the SkillVault sidebar from the activity bar

### Watch mode

```bash
npm run watch
```

Then press **F5**. The extension rebuilds automatically on save. Use **Ctrl+Shift+F5** to reload the extension host.

## Build & Package

```bash
# Create a .vsix for manual installation
npm run package
```

### Install the .vsix

```bash
code --install-extension skillvault-0.1.0.vsix
```

Or: **Extensions → ⋯ → Install from VSIX...**

## Publish to VS Code Marketplace

### One-time setup

1. Create a [Visual Studio Marketplace publisher](https://marketplace.visualstudio.com/manage)
2. Generate a Personal Access Token (PAT) at https://dev.azure.com with **Marketplace → Manage** scope
3. Login:

```bash
npx @vscode/vsce login <publisher-name>
```

### Publish

```bash
npm run publish
```

Or tag a release for CI:

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Project Structure

```
skillvault/
├── src/
│   ├── core/               ← Pure TypeScript (no VS Code imports)
│   │   ├── types.ts        ← Shared types
│   │   ├── parser.ts       ← Frontmatter parser
│   │   ├── github.ts       ← GitHub API wrapper
│   │   └── index.ts        ← Core exports
│   ├── adapters/
│   │   └── ide-adapters.ts ← Copilot/Cursor/Claude/Windsurf/Cline
│   ├── mcp/
│   │   └── tools.ts        ← Language Model tools for Copilot Chat
│   ├── views/
│   │   ├── sidebar.ts      ← Sidebar webview HTML
│   │   └── skill-form.ts   ← Skill add/edit form webview
│   ├── test/
│   │   └── parser.test.ts
│   └── extension.ts        ← VS Code extension entry point
├── media/
│   └── vault.svg           ← Activity bar icon
├── package.json
├── tsconfig.json
└── README.md
```

### Architecture

The `core/` package has **zero VS Code imports**:

- Unit tests run without the VS Code test harness
- Porting to another IDE = writing a new thin shell
- The extension is a thin adapter that calls into core

The `mcp/tools.ts` module registers Language Model tools via `vscode.lm.registerTool`. Read operations run directly; write operations (create, update, delete) require user confirmation via modal dialogs.

## Running Tests

```bash
npm test
```

Tests use [Vitest](https://vitest.dev/) and run without VS Code — they test the pure `core/` logic only.
