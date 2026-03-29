import type { ManifestEntry } from "../core/types";

/**
 * Generate the sidebar webview HTML.
 * Uses VS Code CSS variables for native theming.
 */
export function getSidebarHtml(
  skills: ManifestEntry[],
  repoName: string,
  connected: boolean
): string {
  const skillCards = skills
    .map(
      (s) => `
      <div class="skill-card" data-path="${escapeHtml(s.path)}">
        <div class="skill-header">
          <span class="skill-name">${escapeHtml(s.name)}</span>
        </div>
        <div class="skill-tags">
          ${s.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}
          ${s.ai.map((a) => `<span class="tag tag-ai">${escapeHtml(a)}</span>`).join("")}
        </div>
        <div class="skill-tech">
          ${s.tech.map((t) => `<span class="tech">${escapeHtml(t)}</span>`).join("")}
        </div>
        <div class="skill-actions">
          <button class="btn-apply" data-path="${escapeHtml(s.path)}">Apply</button>
          <button class="btn-preview" data-path="${escapeHtml(s.path)}">Preview</button>
        </div>
      </div>`
    )
    .join("\n");

  const statusClass = connected ? "connected" : "disconnected";
  const statusText = connected
    ? `Connected to ${escapeHtml(repoName)}`
    : "Not connected";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: var(--vscode-font-family, system-ui, sans-serif);
    font-size: var(--vscode-font-size, 13px);
    color: var(--vscode-foreground);
    background: var(--vscode-sideBar-background);
    padding: 0;
  }

  .container { padding: 12px; }

  /* Header */
  .header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }
  .header-icon { font-size: 18px; opacity: 0.8; }
  .header-title {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  /* Status badge */
  .status {
    font-size: 11px;
    padding: 3px 8px;
    border-radius: 10px;
    margin-bottom: 10px;
    display: inline-block;
  }
  .status.connected {
    background: rgba(74, 225, 118, 0.15);
    color: #4ae176;
  }
  .status.disconnected {
    background: rgba(255, 100, 100, 0.15);
    color: #ff6464;
  }

  /* Search */
  .search-input {
    width: 100%;
    padding: 6px 10px;
    border: 1px solid var(--vscode-input-border, #3c3c3c);
    background: var(--vscode-input-background, #1e1e1e);
    color: var(--vscode-input-foreground, #ccc);
    border-radius: 4px;
    font-size: 12px;
    outline: none;
    margin-bottom: 12px;
  }
  .search-input:focus {
    border-color: var(--vscode-focusBorder, #007fd4);
  }

  /* Skill cards */
  .skill-card {
    background: var(--vscode-editor-background, #1e1e1e);
    border: 1px solid var(--vscode-panel-border, #2d2d2d);
    border-radius: 6px;
    padding: 10px;
    margin-bottom: 8px;
    transition: border-color 0.15s;
    cursor: default;
  }
  .skill-card:hover {
    border-color: var(--vscode-focusBorder, #007fd4);
  }

  .skill-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  .skill-name {
    font-weight: 600;
    font-size: 13px;
  }

  .skill-tags, .skill-tech {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 6px;
  }

  .tag {
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 8px;
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    text-transform: lowercase;
  }
  .tag-ai {
    background: rgba(192, 193, 255, 0.2);
    color: #c0c1ff;
  }

  .tech {
    font-size: 10px;
    font-family: var(--vscode-editor-font-family, monospace);
    color: var(--vscode-descriptionForeground, #888);
  }
  .tech::before { content: "#"; }

  .skill-actions {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }

  .btn-apply, .btn-preview {
    font-size: 11px;
    padding: 4px 10px;
    border-radius: 4px;
    border: none;
    cursor: pointer;
    font-family: inherit;
  }
  .btn-apply {
    background: var(--vscode-button-background, #0e639c);
    color: var(--vscode-button-foreground, #fff);
  }
  .btn-apply:hover {
    background: var(--vscode-button-hoverBackground, #1177bb);
  }
  .btn-preview {
    background: transparent;
    border: 1px solid var(--vscode-button-secondaryBackground, #3a3d41);
    color: var(--vscode-foreground, #ccc);
  }
  .btn-preview:hover {
    background: var(--vscode-button-secondaryHoverBackground, #45494e);
  }

  /* Bottom bar */
  .bottom-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 0;
    margin-top: 8px;
    border-top: 1px solid var(--vscode-panel-border, #2d2d2d);
    font-size: 11px;
    color: var(--vscode-descriptionForeground, #888);
  }
  .refresh-btn {
    background: none;
    border: none;
    color: var(--vscode-foreground);
    cursor: pointer;
    font-size: 14px;
    padding: 2px;
    border-radius: 4px;
  }
  .refresh-btn:hover {
    background: var(--vscode-toolbar-hoverBackground, #2a2d2e);
  }

  .empty-state {
    text-align: center;
    padding: 24px 12px;
    color: var(--vscode-descriptionForeground, #888);
  }
  .empty-state p { margin-bottom: 8px; font-size: 12px; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <span class="header-icon">🔐</span>
    <span class="header-title">SkillVault</span>
  </div>

  <div class="status ${statusClass}">${statusText}</div>

  <input
    type="text"
    class="search-input"
    placeholder="Search skills..."
    id="search"
  />

  <div id="skill-list">
    ${skills.length > 0 ? skillCards : `
      <div class="empty-state">
        <p>No skills found.</p>
        <p>Set your GitHub repo in settings to get started.</p>
      </div>
    `}
  </div>

  <div class="bottom-bar">
    <span>${skills.length} skill${skills.length !== 1 ? "s" : ""}</span>
    <button class="refresh-btn" id="refresh-btn" title="Refresh">⟳</button>
  </div>
</div>

<script>
  const vscode = acquireVsCodeApi();

  // Search filter
  document.getElementById('search').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('.skill-card').forEach(card => {
      const text = card.textContent.toLowerCase();
      card.style.display = text.includes(q) ? '' : 'none';
    });
  });

  // Apply / Preview buttons
  document.querySelectorAll('.btn-apply').forEach(btn => {
    btn.addEventListener('click', () => {
      vscode.postMessage({ command: 'apply', path: btn.dataset.path });
    });
  });

  document.querySelectorAll('.btn-preview').forEach(btn => {
    btn.addEventListener('click', () => {
      vscode.postMessage({ command: 'preview', path: btn.dataset.path });
    });
  });

  // Refresh
  document.getElementById('refresh-btn').addEventListener('click', () => {
    vscode.postMessage({ command: 'refresh' });
  });
</script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
