/** Webview panel for add / edit / preview a skill — single-form UI */

export interface SkillFormData {
  name: string;
  version: string;
  tags: string;
  tech: string;
  ai: string;
  content: string;
  /** Set when editing an existing skill */
  path?: string;
}

export function getSkillFormHtml(
  data: SkillFormData,
  mode: "add" | "edit"
): string {
  const title = mode === "add" ? "Add Skill" : "Edit Skill";
  const submitLabel = mode === "add" ? "Create Skill" : "Save Changes";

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
    background: var(--vscode-editor-background);
    padding: 20px;
  }

  h2 {
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 16px;
    color: var(--vscode-foreground);
  }

  .form-group {
    margin-bottom: 14px;
  }

  label {
    display: block;
    font-size: 12px;
    font-weight: 500;
    margin-bottom: 4px;
    color: var(--vscode-foreground);
  }

  .hint {
    font-size: 11px;
    color: var(--vscode-descriptionForeground);
    margin-bottom: 4px;
  }

  input, textarea {
    width: 100%;
    padding: 6px 10px;
    border: 1px solid var(--vscode-input-border);
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    border-radius: 4px;
    font-size: 13px;
    font-family: inherit;
    outline: none;
  }

  input:focus, textarea:focus {
    border-color: var(--vscode-focusBorder);
  }

  textarea {
    min-height: 160px;
    resize: vertical;
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 12px;
    line-height: 1.5;
  }

  .actions {
    display: flex;
    gap: 8px;
    margin-top: 16px;
  }

  .btn {
    padding: 8px 16px;
    font-size: 12px;
    font-family: inherit;
    border-radius: 4px;
    border: none;
    cursor: pointer;
  }

  .btn-primary {
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
  }
  .btn-primary:hover {
    background: var(--vscode-button-hoverBackground);
  }

  .btn-secondary {
    background: transparent;
    border: 1px solid var(--vscode-button-secondaryBackground);
    color: var(--vscode-foreground);
  }
  .btn-secondary:hover {
    background: var(--vscode-button-secondaryHoverBackground);
  }

  .btn-danger {
    background: var(--vscode-errorForeground);
    color: #fff;
    margin-left: auto;
  }
  .btn-danger:hover {
    opacity: 0.85;
  }

  .row {
    display: flex;
    gap: 10px;
  }
  .row .form-group {
    flex: 1;
  }
</style>
</head>
<body>
  <h2>${title}</h2>

  <div class="form-group">
    <label for="name">Name</label>
    <input id="name" type="text" value="${escapeAttr(data.name)}" placeholder="e.g., React Best Practices" />
  </div>

  <div class="row">
    <div class="form-group">
      <label for="tags">Tags</label>
      <div class="hint">Comma-separated</div>
      <input id="tags" type="text" value="${escapeAttr(data.tags)}" placeholder="frontend, patterns" />
    </div>
    <div class="form-group">
      <label for="tech">Tech</label>
      <div class="hint">Comma-separated</div>
      <input id="tech" type="text" value="${escapeAttr(data.tech)}" placeholder="react, typescript" />
    </div>
  </div>

  <div class="row">
    <div class="form-group">
      <label for="ai">AI Targets</label>
      <div class="hint">Comma-separated</div>
      <input id="ai" type="text" value="${escapeAttr(data.ai)}" placeholder="copilot, cursor" />
    </div>
    <div class="form-group">
      <label for="version">Version</label>
      <input id="version" type="text" value="${escapeAttr(data.version)}" placeholder="1.0" />
    </div>
  </div>

  <div class="form-group">
    <label for="content">Instructions (Markdown)</label>
    <textarea id="content" placeholder="# My Skill\n\nDescribe instructions here…">${escapeHtml(data.content)}</textarea>
  </div>

  <div class="actions">
    <button class="btn btn-primary" id="submit-btn">${submitLabel}</button>
    <button class="btn btn-secondary" id="cancel-btn">Cancel</button>
    ${mode === "edit" ? `<button class="btn btn-danger" id="delete-btn">Delete Skill</button>` : ""}
  </div>

<script>
  const vscode = acquireVsCodeApi();

  function getFormData() {
    return {
      name: document.getElementById('name').value,
      tags: document.getElementById('tags').value,
      tech: document.getElementById('tech').value,
      ai: document.getElementById('ai').value,
      version: document.getElementById('version').value,
      content: document.getElementById('content').value,
      path: ${JSON.stringify(data.path ?? "")},
    };
  }

  document.getElementById('submit-btn').addEventListener('click', () => {
    vscode.postMessage({ command: 'save', data: getFormData() });
  });

  document.getElementById('cancel-btn').addEventListener('click', () => {
    vscode.postMessage({ command: 'cancel' });
  });

  const deleteBtn = document.getElementById('delete-btn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      vscode.postMessage({ command: 'delete', path: ${JSON.stringify(data.path ?? "")} });
    });
  }
</script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
