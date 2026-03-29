import type { ManifestEntry, AppliedSkill } from "../core/types";

export interface SidebarState {
  skills: ManifestEntry[];
  repoName: string;
  connected: boolean;
  repoConfigured: boolean;
  hasManifest: boolean;
  favorites: string[];
  appliedSkills: AppliedSkill[];
  outdatedPaths: string[];
}

/**
 * Generate the sidebar webview HTML.
 * Uses VS Code CSS variables for native theming.
 */
export function getSidebarHtml(state: SidebarState): string {
  const {
    skills,
    repoName,
    connected,
    repoConfigured,
    hasManifest,
    favorites,
    appliedSkills,
    outdatedPaths,
  } = state;

  const appliedPaths = new Set(appliedSkills.map((a) => a.path));
  const favSet = new Set(favorites);
  const outdatedSet = new Set(outdatedPaths);
  const favSkills = skills.filter((s) => favSet.has(s.path));

  function skillCard(s: ManifestEntry): string {
    const isApplied = appliedPaths.has(s.path);
    const isFav = favSet.has(s.path);
    const isOutdated = outdatedSet.has(s.path);
    const appliedClass = isApplied ? " skill-card--applied" : "";
    const outdatedClass = isOutdated ? " skill-card--outdated" : "";

    return `
      <div class="skill-card${appliedClass}${outdatedClass}" data-path="${escapeHtml(s.path)}" id="skill-${escapeHtml(s.path)}">
        <div class="skill-header">
          <span class="skill-name">${escapeHtml(s.name)}</span>
          <div class="skill-header-actions">
            ${isOutdated ? `<button class="icon-btn icon-sync" data-path="${escapeHtml(s.path)}" title="Remote has changed — click to sync">&#8645;</button>` : ""}
            <button class="icon-btn icon-fav ${isFav ? "fav-active" : ""}" data-path="${escapeHtml(s.path)}" title="${isFav ? "Remove from favorites" : "Add to favorites"}">&#9733;</button>
            <button class="icon-btn icon-preview" data-path="${escapeHtml(s.path)}" title="Preview / Edit">&#9998;</button>
            <button class="icon-btn icon-apply ${isApplied ? "applied-active" : ""}" data-path="${escapeHtml(s.path)}" title="${isApplied ? "Remove from workspace" : "Apply to workspace"}">&#10003;</button>
          </div>
        </div>
        <div class="skill-tags">
          ${s.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}
          ${s.ai.map((a) => `<span class="tag tag-ai">${escapeHtml(a)}</span>`).join("")}
        </div>
        <div class="skill-tech">
          ${s.tech.map((t) => `<span class="tech">${escapeHtml(t)}</span>`).join("")}
        </div>
      </div>`;
  }

  const allCards = skills.map(skillCard).join("\n");
  const favCards = favSkills.map(skillCard).join("\n");

  // Status dot
  let statusDotClass = "dot-gray";
  let statusTitle = "No repository configured";
  if (repoConfigured && connected) {
    statusDotClass = "dot-green";
    statusTitle = `Connected to ${repoName}`;
  } else if (repoConfigured) {
    statusDotClass = "dot-red";
    statusTitle = "Not connected";
  }

  const showSetup = !repoConfigured;
  const showConnect = repoConfigured && !connected;
  const showGenerate = repoConfigured && connected && !hasManifest;
  const showSkills = repoConfigured && connected && hasManifest;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size);
    color: var(--vscode-foreground);
    background: var(--vscode-sideBar-background);
    padding: 0;
    overflow-x: hidden;
  }

  .container { padding: 10px 12px; }

  /* ── Header ── */
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--vscode-panel-border);
  }
  .header-title {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--vscode-sideBarSectionHeader-foreground, var(--vscode-foreground));
  }
  .header-actions {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  /* ── Status dot ── */
  .status-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
  .dot-green { background: var(--vscode-testing-iconPassed, #73c991); }
  .dot-red { background: var(--vscode-errorForeground, #f44747); }
  .dot-gray { background: var(--vscode-descriptionForeground); }

  /* ── Icon buttons ── */
  .icon-btn {
    background: none;
    border: none;
    color: var(--vscode-icon-foreground, var(--vscode-foreground));
    cursor: pointer;
    font-size: 14px;
    padding: 2px 4px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    opacity: 0.6;
    line-height: 1;
  }
  .icon-btn:hover { background: var(--vscode-toolbar-hoverBackground); opacity: 1; }
  .icon-btn[disabled] { opacity: 0.3; cursor: default; }
  .icon-btn[disabled]:hover { background: none; }

  .icon-fav { font-size: 13px; }
  .icon-fav.fav-active { color: var(--vscode-charts-yellow, #e2c541); opacity: 1; }
  .icon-apply { font-size: 13px; }
  .icon-apply.applied-active { color: var(--vscode-testing-iconPassed, #73c991); opacity: 1; }
  .icon-sync { color: var(--vscode-charts-orange, #d18616); opacity: 1; font-size: 13px; }
  .icon-preview { font-size: 12px; }

  /* ── Setup panels ── */
  .setup-panel { text-align: center; padding: 20px 8px; color: var(--vscode-descriptionForeground); }
  .setup-panel p { font-size: 12px; margin-bottom: 12px; line-height: 1.5; }

  .btn-primary, .btn-secondary {
    width: 100%;
    padding: 7px 12px;
    margin-bottom: 6px;
    font-size: 12px;
    font-family: inherit;
    border-radius: 4px;
    cursor: pointer;
    border: none;
  }
  .btn-primary {
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
  }
  .btn-primary:hover { background: var(--vscode-button-hoverBackground); }
  .btn-secondary {
    background: transparent;
    border: 1px solid var(--vscode-button-secondaryBackground);
    color: var(--vscode-button-secondaryForeground, var(--vscode-foreground));
  }
  .btn-secondary:hover { background: var(--vscode-button-secondaryHoverBackground); }

  /* ── Tabs ── */
  .tabs {
    display: flex;
    gap: 0;
    margin-bottom: 8px;
    border-bottom: 1px solid var(--vscode-panel-border);
  }
  .tab {
    flex: 1;
    padding: 6px 0;
    font-size: 11px;
    font-family: inherit;
    text-align: center;
    cursor: pointer;
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    color: var(--vscode-descriptionForeground);
    transition: color 0.15s, border-color 0.15s;
  }
  .tab:hover { color: var(--vscode-foreground); }
  .tab.active {
    color: var(--vscode-foreground);
    border-bottom-color: var(--vscode-focusBorder);
  }

  /* ── Search row ── */
  .search-row {
    display: flex;
    gap: 6px;
    margin-bottom: 10px;
    align-items: center;
  }
  .search-input {
    flex: 1;
    padding: 5px 10px;
    border: 1px solid var(--vscode-input-border);
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    border-radius: 4px;
    font-size: 12px;
    font-family: inherit;
    outline: none;
  }
  .search-input:focus { border-color: var(--vscode-focusBorder); }
  .add-btn {
    flex-shrink: 0;
    font-size: 16px;
    padding: 3px 6px;
  }

  /* ── Skill cards ── */
  .skill-card {
    background: var(--vscode-editor-background);
    border: 1px solid var(--vscode-panel-border);
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 6px;
    transition: border-color 0.15s;
    cursor: default;
  }
  .skill-card:hover { border-color: var(--vscode-focusBorder); }

  .skill-card--applied {
    border-left: 3px solid var(--vscode-testing-iconPassed, #73c991);
  }
  .skill-card--outdated {
    border-left: 3px solid var(--vscode-charts-orange, #d18616);
  }

  .skill-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4px;
  }
  .skill-header-actions {
    display: flex;
    gap: 2px;
    align-items: center;
  }
  .skill-name { font-weight: 600; font-size: 13px; color: var(--vscode-foreground); }

  .skill-tags, .skill-tech {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-bottom: 3px;
  }

  .tag {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 8px;
    background: var(--vscode-badge-background);
    color: var(--vscode-badge-foreground);
    text-transform: lowercase;
  }
  .tag-ai {
    background: color-mix(in srgb, var(--vscode-textLink-foreground) 20%, transparent);
    color: var(--vscode-textLink-foreground);
  }

  .tech {
    font-size: 10px;
    font-family: var(--vscode-editor-font-family, monospace);
    color: var(--vscode-descriptionForeground);
  }
  .tech::before { content: "#"; }

  /* ── Tab content panels ── */
  .tab-content { display: none; }
  .tab-content.visible { display: block; }

  /* ── Empty state ── */
  .empty-state {
    text-align: center;
    padding: 20px 12px;
    color: var(--vscode-descriptionForeground);
  }
  .empty-state p { margin-bottom: 10px; font-size: 12px; line-height: 1.5; }

  /* ── Bottom bar ── */
  .bottom-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 0;
    margin-top: 6px;
    border-top: 1px solid var(--vscode-panel-border);
    font-size: 11px;
    color: var(--vscode-descriptionForeground);
  }
  .bottom-left { display: flex; align-items: center; gap: 6px; }
  .bottom-right { display: flex; align-items: center; gap: 4px; }

  /* ── Applied dropdown ── */
  .applied-toggle {
    cursor: pointer;
    color: var(--vscode-textLink-foreground);
    font-size: 11px;
    background: none;
    border: none;
    font-family: inherit;
    padding: 0;
  }
  .applied-toggle:hover { text-decoration: underline; }
  .applied-dropdown {
    display: none;
    position: absolute;
    bottom: 36px;
    right: 12px;
    background: var(--vscode-editorWidget-background, var(--vscode-editor-background));
    border: 1px solid var(--vscode-panel-border);
    border-radius: 6px;
    padding: 6px 0;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    min-width: 200px;
    max-height: 180px;
    overflow-y: auto;
    z-index: 100;
  }
  .applied-dropdown.open { display: block; }
  .applied-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 10px;
    font-size: 11px;
    cursor: pointer;
  }
  .applied-item:hover { background: var(--vscode-list-hoverBackground); }
  .applied-item-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .applied-remove {
    background: none;
    border: none;
    color: var(--vscode-errorForeground);
    cursor: pointer;
    font-size: 12px;
    padding: 0 2px;
    opacity: 0.7;
  }
  .applied-remove:hover { opacity: 1; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <span class="header-title">SkillVault</span>
    <div class="header-actions">
      <span class="status-dot ${statusDotClass}" title="${escapeHtml(statusTitle)}"></span>
      <button class="icon-btn" id="settings-btn" title="Settings">&#9881;</button>
    </div>
  </div>

  ${showSetup ? `
  <div class="setup-panel">
    <p>Get started by connecting your GitHub skills repository.</p>
    <button class="btn-primary" id="configure-repo-btn">Configure Repository</button>
    <button class="btn-secondary" id="create-repo-btn">Create New Repository</button>
  </div>
  ` : ""}

  ${showConnect ? `
  <div class="setup-panel">
    <p>Sign in to GitHub to access your skills in <strong>${escapeHtml(repoName)}</strong>.</p>
    <button class="btn-primary" id="connect-btn">Sign in with GitHub</button>
  </div>
  ` : ""}

  ${showGenerate ? `
  <div class="setup-panel">
    <p>No manifest found in <strong>${escapeHtml(repoName)}</strong>.</p>
    <button class="btn-primary" id="generate-btn">Generate Manifest</button>
  </div>
  ` : ""}

  ${showSkills ? `
  <div class="tabs">
    <button class="tab active" data-tab="all">All (${skills.length})</button>
    <button class="tab" data-tab="favorites">Favorites (${favSkills.length})</button>
  </div>

  <div class="search-row">
    <input type="text" class="search-input" placeholder="Search skills..." id="search" />
    <button class="icon-btn add-btn" id="add-skill-btn" title="Add a Skill">&#43;</button>
  </div>

  <div class="tab-content visible" id="tab-all">
    <div id="skill-list-all">
      ${skills.length > 0 ? allCards : `
        <div class="empty-state">
          <p>No skills in your repository yet.</p>
          <button class="btn-primary" id="add-skill-empty-btn">Add a Skill</button>
        </div>
      `}
    </div>
  </div>

  <div class="tab-content" id="tab-favorites">
    <div id="skill-list-fav">
      ${favSkills.length > 0 ? favCards : `
        <div class="empty-state">
          <p>No favorites yet. Star a skill to add it here.</p>
        </div>
      `}
    </div>
  </div>
  ` : ""}

  <div class="bottom-bar" style="position: relative;">
    <div class="bottom-left">
      <span>Total: ${skills.length} skill${skills.length !== 1 ? "s" : ""}</span>
    </div>
    <div class="bottom-right">
      ${appliedSkills.length > 0 ? `
        <button class="applied-toggle" id="applied-toggle">Applied (${appliedSkills.length})</button>
        <button class="icon-btn" id="open-local-btn" title="Open applied instructions file">&#128194;</button>
      ` : ""}
      <button class="icon-btn" id="refresh-btn" title="Refresh">&#8635;</button>
    </div>
    <div class="applied-dropdown" id="applied-dropdown">
      ${appliedSkills.map((a) => `
        <div class="applied-item" data-path="${escapeHtml(a.path)}">
          <span class="applied-item-name">${escapeHtml(a.name)}</span>
          <button class="applied-remove" data-path="${escapeHtml(a.path)}" title="Remove">&times;</button>
        </div>
      `).join("")}
    </div>
  </div>
</div>

<script>
  const vscode = acquireVsCodeApi();

  /* ── Tabs ── */
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('visible'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      const panel = document.getElementById('tab-' + target);
      if (panel) panel.classList.add('visible');
    });
  });

  /* ── Search ── */
  const searchEl = document.getElementById('search');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase();
      let visibleAll = 0, visibleFav = 0;
      document.querySelectorAll('#skill-list-all .skill-card').forEach(card => {
        const show = card.textContent.toLowerCase().includes(q);
        card.style.display = show ? '' : 'none';
        if (show) visibleAll++;
      });
      document.querySelectorAll('#skill-list-fav .skill-card').forEach(card => {
        const show = card.textContent.toLowerCase().includes(q);
        card.style.display = show ? '' : 'none';
        if (show) visibleFav++;
      });
      // Update tab counts
      const tabs = document.querySelectorAll('.tab');
      if (tabs[0]) tabs[0].textContent = 'All (' + visibleAll + ')';
      if (tabs[1]) tabs[1].textContent = 'Favorites (' + visibleFav + ')';
    });
  }

  /* ── Card actions ── */
  document.querySelectorAll('.icon-apply').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isApplied = btn.classList.contains('applied-active');
      if (isApplied) {
        vscode.postMessage({ command: 'removeApplied', path: btn.dataset.path });
      } else {
        vscode.postMessage({ command: 'apply', path: btn.dataset.path });
      }
    });
  });

  document.querySelectorAll('.icon-preview').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      vscode.postMessage({ command: 'preview', path: btn.dataset.path });
    });
  });

  document.querySelectorAll('.icon-fav').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      vscode.postMessage({ command: 'toggleFavorite', path: btn.dataset.path });
    });
  });

  document.querySelectorAll('.icon-sync').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      vscode.postMessage({ command: 'syncSkill', path: btn.dataset.path });
    });
  });

  /* ── Applied dropdown ── */
  const appliedToggle = document.getElementById('applied-toggle');
  const appliedDropdown = document.getElementById('applied-dropdown');
  if (appliedToggle && appliedDropdown) {
    appliedToggle.addEventListener('click', () => {
      appliedDropdown.classList.toggle('open');
    });
    document.addEventListener('click', (e) => {
      if (!appliedToggle.contains(e.target) && !appliedDropdown.contains(e.target)) {
        appliedDropdown.classList.remove('open');
      }
    });
  }

  document.querySelectorAll('.applied-item-name').forEach(item => {
    item.addEventListener('click', () => {
      const path = item.parentElement.dataset.path;
      if (path) {
        const card = document.getElementById('skill-' + path);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (appliedDropdown) appliedDropdown.classList.remove('open');
      }
    });
  });

  document.querySelectorAll('.applied-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      vscode.postMessage({ command: 'removeApplied', path: btn.dataset.path });
    });
  });

  /* ── Global actions ── */
  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'refresh' });
  });
  document.getElementById('connect-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'connect' });
  });
  document.getElementById('settings-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'settings' });
  });
  document.getElementById('configure-repo-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'configureRepo' });
  });
  document.getElementById('create-repo-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'createRepo' });
  });
  document.getElementById('generate-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'generateManifest' });
  });
  document.getElementById('add-skill-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'addSkill' });
  });
  document.getElementById('add-skill-empty-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'addSkill' });
  });
  document.getElementById('open-local-btn')?.addEventListener('click', () => {
    vscode.postMessage({ command: 'openLocalFile' });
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
