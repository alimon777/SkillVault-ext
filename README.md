# SkillVault

A VS Code extension that turns your GitHub repository into a structured, queryable library of AI instruction skills.

Browse, apply, share, and update AI coding instructions — without leaving your editor.

## Features

- **One-click apply** — browse your skill library in the sidebar, click "Apply" to inject into your workspace
- **Auto-detect IDE** — writes to the correct instruction file for Copilot, Cursor, Claude Code, Windsurf, or Cline
- **Git-backed** — skills live in your GitHub repo with version history
- **No cloning** — fetches files on demand via GitHub API, stays lightweight
- **Source imports** — pull skills from other people's repos with update tracking

## Quick Start

1. Install the extension
2. Run `SkillVault: Set GitHub Repository` from the command palette
3. Authenticate with GitHub when prompted
4. Browse your skills in the sidebar → click **Apply**

## Run Locally (Development)

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Git](https://git-scm.com/)
- [VS Code](https://code.visualstudio.com/) v1.85+

### Setup

```bash
# Clone the repo
git clone https://github.com/alimon777/skillvault.git
cd skillvault

# Install dependencies
npm install

# Build
npm run build

# Run tests
npm test
```

### Debug in VS Code

1. Open the `skillvault/` folder in VS Code
2. Press **F5** (or Run → Start Debugging)
3. A new VS Code window opens with the extension loaded
4. Open the SkillVault sidebar from the activity bar

### Watch mode (auto-rebuild on save)

```bash
npm run watch
```

Then press **F5** in VS Code. The extension rebuilds automatically when you edit source files. Use **Ctrl+Shift+F5** to reload the extension host.

## Build & Package

```bash
# Create a .vsix file for manual installation
npm run package
```

This produces `skillvault-0.1.0.vsix` in the project root.

### Install the .vsix

```bash
code --install-extension skillvault-0.1.0.vsix
```

Or in VS Code: **Extensions → ⋯ → Install from VSIX...**

## Deploy to VS Code Marketplace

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

Or use CI — the repo includes a GitHub Actions workflow that publishes on git tag:

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Project Structure

```
skillvault/
├── src/
│   ├── core/           ← Pure TypeScript (no VS Code imports)
│   │   ├── types.ts    ← Shared types
│   │   ├── parser.ts   ← Frontmatter parser
│   │   ├── github.ts   ← GitHub API wrapper
│   │   └── index.ts    ← Core exports
│   ├── adapters/
│   │   └── ide-adapters.ts  ← Copilot/Cursor/Claude/Windsurf/Cline
│   ├── views/
│   │   └── sidebar.ts  ← Webview HTML generator
│   ├── test/
│   │   └── parser.test.ts
│   └── extension.ts    ← VS Code extension entry point
├── media/
│   └── vault.svg       ← Activity bar icon
├── package.json
├── tsconfig.json
└── README.md
```

### Architecture

The `core/` package has **zero VS Code imports**. This means:

- Unit tests run without the VS Code test harness
- Porting to another IDE (Cursor, Windsurf, CLI) = writing a new thin shell
- The extension is a thin adapter that calls into core

## License

This project is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**.

### What this means

| You can... | You must... |
|---|---|
| ✅ Use it personally | 📋 Keep it open source |
| ✅ Modify and distribute | 📋 Disclose your source code |
| ✅ Use it commercially | 📋 License derivatives under AGPL-3.0 |
| ✅ Patent use | 📋 State changes you made |

### Why AGPL-3.0

- **Open source**: Anyone can view, fork, and contribute
- **Copyleft protection**: If someone copies the extension and offers it as a service (e.g., a hosted version), they must also open-source their modified version
- **Stronger than MIT/Apache**: Prevents proprietary forks while keeping the ecosystem open
- **Used by**: MongoDB, Grafana, Nextcloud — companies that want open source with protection against closed-source exploitation

If you want to use SkillVault in a proprietary product, reach out for a dual-license arrangement.

## Contributing

Contributions welcome. Please open an issue first for non-trivial changes.

```bash
# Run tests before submitting
npm test
```
