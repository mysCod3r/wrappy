import * as vscode from 'vscode';
import { RawWrapperConfig } from '../config/schema';
import { buildTemplate } from '../config/templateBuilder';
import { deleteWrapperEntry, scopedWrappers, writeScopedWrappers } from './wrapperWizard';

export const WRAPPERS_VIEW_ID = 'wrappy.wrappersView';

type ScopeKey = 'workspace' | 'user';

function targetOf(scope: ScopeKey): vscode.ConfigurationTarget {
  return scope === 'workspace'
    ? vscode.ConfigurationTarget.Workspace
    : vscode.ConfigurationTarget.Global;
}

/** State sent to the webview. */
interface ViewState {
  hasWorkspace: boolean;
  workspace: RawWrapperConfig[];
  user: RawWrapperConfig[];
}

/** Messages coming from the webview. */
type InboundMessage =
  | { type: 'ready' }
  | { type: 'save'; scope: ScopeKey; index: number | null; raw: RawWrapperConfig }
  | { type: 'delete'; scope: ScopeKey; index: number }
  | { type: 'openJson'; scope: ScopeKey };

/**
 * Webview provider that renders the "Wrappers" panel in the Activity Bar as a form
 * plus a list. Add/edit/delete wrappers directly here; changes are written to
 * `settings.json`.
 */
export class WrappersWebviewProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;

  constructor(private readonly extensionUri: vscode.Uri) {}

  public resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, localResourceRoots: [this.extensionUri] };
    view.webview.html = this.html(view.webview);

    view.webview.onDidReceiveMessage((msg: InboundMessage) => this.onMessage(msg));
  }

  /** Refresh the panel with the current state when the config changes. */
  public refresh(): void {
    if (this.view) {
      void this.view.webview.postMessage({ type: 'state', state: this.state() });
    }
  }

  private state(): ViewState {
    return {
      hasWorkspace: !!vscode.workspace.workspaceFolders?.length,
      workspace: scopedWrappers(vscode.ConfigurationTarget.Workspace),
      user: scopedWrappers(vscode.ConfigurationTarget.Global),
    };
  }

  private async onMessage(msg: InboundMessage): Promise<void> {
    switch (msg.type) {
      case 'ready':
        this.refresh();
        return;
      case 'openJson': {
        const hasWorkspace = !!vscode.workspace.workspaceFolders?.length;
        const command =
          msg.scope === 'workspace' && hasWorkspace
            ? 'workbench.action.openWorkspaceSettingsFile'
            : 'workbench.action.openSettingsJson';
        await vscode.commands.executeCommand(command);
        return;
      }
      case 'delete':
        await deleteWrapperEntry(targetOf(msg.scope), msg.index);
        return;
      case 'save': {
        const target = targetOf(msg.scope);
        const list = scopedWrappers(target);
        const clean = sanitize(msg.raw);
        if (!buildTemplate(clean)) {
          void vscode.window.showErrorMessage(
            "Wrappy: Invalid wrapper — a 'widget' or a 'template' containing '$WIDGET$' is required.",
          );
          return;
        }
        if (msg.index === null || msg.index < 0 || msg.index >= list.length) {
          list.push(clean);
        } else {
          list[msg.index] = clean;
        }
        await writeScopedWrappers(target, list);
        return;
      }
    }
  }

  private html(webview: vscode.Webview): string {
    const nonce = makeNonce();
    const csp = [
      "default-src 'none'",
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}'`,
    ].join('; ');
    // The %PH_TEMPLATE% example contains `${...}`, so it is injected via a function
    // (to avoid template-literal interpolation and `$` special-pattern issues in replace).
    return WEBVIEW_HTML.replace(/%CSP%/g, () => csp)
      .replace(/%NONCE%/g, () => nonce)
      .replace(/%PH_TEMPLATE%/g, () => 'Padding(\\n  padding: const EdgeInsets.all(${1:8}),\\n  child: $WIDGET$,\\n)');
  }
}

/** Drops empty fields and keeps only the meaningful ones. */
function sanitize(raw: RawWrapperConfig): RawWrapperConfig {
  const out: RawWrapperConfig = {};
  const widget = raw.widget?.trim();
  const template = raw.template?.trim();
  const field = raw.field?.trim();
  const builderSignature = raw.builderSignature?.trim();
  const snippetSuffix = raw.snippetSuffix?.trim();
  const label = raw.label?.trim();

  if (template) {
    out.template = template;
  }
  if (widget) {
    out.widget = widget;
  }
  if (field) {
    out.field = field;
  }
  if (raw.fieldType === 'builder') {
    out.fieldType = 'builder';
    if (builderSignature) {
      out.builderSignature = builderSignature;
    }
  }
  if (snippetSuffix) {
    out.snippetSuffix = snippetSuffix;
  }
  if (label) {
    out.label = label;
  }
  return out;
}

function makeNonce(): string {
  let text = '';
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return text;
}

const WEBVIEW_HTML = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="%CSP%" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 8px; font-size: var(--vscode-font-size); }
  h2 { font-size: 12px; text-transform: uppercase; opacity: .8; margin: 14px 0 6px; }
  .row { margin-bottom: 8px; }
  label { display: block; font-weight: 600; margin-bottom: 2px; }
  .req { color: var(--vscode-charts-red, #e51400); }
  .hint { font-weight: 400; opacity: .7; font-size: .9em; }
  input, select, textarea {
    width: 100%; box-sizing: border-box; background: var(--vscode-input-background);
    color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent);
    padding: 4px 6px; border-radius: 2px; font-family: inherit; font-size: inherit;
  }
  textarea { resize: vertical; min-height: 38px; }
  .btns { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
  button {
    background: var(--vscode-button-background); color: var(--vscode-button-foreground);
    border: none; padding: 5px 10px; border-radius: 2px; cursor: pointer; font-family: inherit;
  }
  button:hover { background: var(--vscode-button-hoverBackground); }
  button.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
  button.secondary:hover { background: var(--vscode-button-secondaryHoverBackground); }
  pre.preview { background: var(--vscode-textCodeBlock-background); padding: 6px; border-radius: 2px; white-space: pre-wrap; overflow-x: auto; margin: 4px 0 0; }
  ul.list { list-style: none; padding: 0; margin: 0; }
  li.item { border: 1px solid var(--vscode-panel-border, transparent); border-radius: 3px; padding: 6px 8px; margin-bottom: 6px; }
  li.item .top { display: flex; justify-content: space-between; gap: 6px; align-items: baseline; }
  li.item .name { font-weight: 600; }
  li.item .scope { font-size: .85em; opacity: .6; }
  li.item code { font-size: .85em; opacity: .85; display: block; margin-top: 2px; white-space: pre-wrap; }
  .item-btns { margin-top: 6px; display: flex; gap: 6px; }
  .empty { opacity: .7; font-style: italic; }
  .group[hidden] { display: none; }
</style>
</head>
<body>
  <h2 id="form-title">New Wrapper</h2>

  <div class="row">
    <label>Widget name <span class="req">*</span> <span class="hint">— required unless a raw template is given; named ctor: Text.rich</span></label>
    <input id="widget" placeholder="e.g. Center" />
  </div>

  <div class="row">
    <label>Field name <span class="hint">— optional · default: child</span></label>
    <input id="field" placeholder="child" />
  </div>

  <div class="row">
    <label>Field type <span class="hint">— widget / builder</span></label>
    <select id="fieldType">
      <option value="widget">widget — child: &lt;widget&gt;</option>
      <option value="builder">builder — (context) =&gt; &lt;widget&gt;</option>
    </select>
  </div>

  <div class="row group" id="builderRow">
    <label>Builder signature <span class="hint">— optional · default: (context) · e.g. (context, constraints), (context, index)</span></label>
    <input id="builderSignature" placeholder="(context)" />
  </div>

  <div class="row">
    <label>Extra arguments <span class="hint">— optional · may contain a tabstop, e.g. onTap: $1</span></label>
    <input id="snippetSuffix" placeholder="onTap: $1" />
  </div>

  <div class="row">
    <label>Raw template <span class="hint">— optional · must contain $WIDGET$ · overrides the other fields</span></label>
    <textarea id="template" placeholder="%PH_TEMPLATE%"></textarea>
  </div>

  <div class="row">
    <label>Label <span class="hint">— optional · name shown in the menu</span></label>
    <input id="label" placeholder="(derived from the widget name)" />
  </div>

  <div class="row">
    <label>Scope <span class="hint">— where to save</span></label>
    <select id="scope">
      <option value="workspace">Workspace (.vscode/settings.json)</option>
      <option value="user">User (global settings.json)</option>
    </select>
  </div>

  <div class="row">
    <label>Preview</label>
    <pre class="preview" id="preview"></pre>
  </div>

  <div class="btns">
    <button id="save">Save</button>
    <button id="reset" class="secondary">Clear</button>
    <button id="openJson" class="secondary">Open JSON</button>
  </div>

  <h2>Defined Wrappers</h2>
  <ul class="list" id="list"></ul>

<script nonce="%NONCE%">
  var vscode = acquireVsCodeApi();
  var editing = null; // { scope, index } | null
  var state = { hasWorkspace: true, workspace: [], user: [] };

  var els = {};
  ['widget','field','fieldType','builderSignature','snippetSuffix','template','label','scope','preview','list','builderRow','formTitle']
    .forEach(function(id){ els[id === 'formTitle' ? 'formTitle' : id] = document.getElementById(id === 'formTitle' ? 'form-title' : id); });

  function gather() {
    return {
      widget: els.widget.value,
      field: els.field.value,
      fieldType: els.fieldType.value,
      builderSignature: els.builderSignature.value,
      snippetSuffix: els.snippetSuffix.value,
      template: els.template.value,
      label: els.label.value
    };
  }

  function previewOf(raw) {
    var tpl = (raw.template || '').trim();
    if (tpl) { return tpl.indexOf('$WIDGET$') >= 0 ? tpl : '⚠️ template must contain $WIDGET$'; }
    var widget = (raw.widget || '').trim();
    if (!widget) { return '⚠️ widget or template required'; }
    var field = (raw.field || '').trim() || 'child';
    var ft = raw.fieldType === 'builder' ? 'builder' : 'widget';
    var suffix = (raw.snippetSuffix || '').trim();
    var fieldValue = ft === 'builder'
      ? (((raw.builderSignature || '').trim() || '(context)') + ' => $WIDGET$')
      : '$WIDGET$';
    var args = [field + ': ' + fieldValue];
    if (suffix) { args.push(suffix); }
    var body = args.map(function(a){ return '  ' + a + ','; }).join('\n');
    return widget + '(\n' + body + '\n)';
  }

  function updatePreview() {
    var raw = gather();
    els.builderRow.hidden = raw.fieldType !== 'builder';
    els.preview.textContent = previewOf(raw);
  }

  function labelOf(raw) {
    if (raw.label && raw.label.trim()) { return raw.label.trim(); }
    if (raw.widget && raw.widget.trim()) { return raw.widget.trim(); }
    if (raw.template) { var m = raw.template.match(/^\s*([A-Za-z_$][\w$.]*)/); if (m) { return m[1]; } }
    return '(invalid)';
  }

  function loadIntoForm(raw, scope, index) {
    editing = { scope: scope, index: index };
    els.widget.value = raw.widget || '';
    els.field.value = raw.field || '';
    els.fieldType.value = raw.fieldType === 'builder' ? 'builder' : 'widget';
    els.builderSignature.value = raw.builderSignature || '';
    els.snippetSuffix.value = raw.snippetSuffix || '';
    els.template.value = raw.template || '';
    els.label.value = raw.label || '';
    els.scope.value = scope;
    els.formTitle.textContent = 'Edit: ' + labelOf(raw);
    updatePreview();
    window.scrollTo(0, 0);
  }

  function resetForm() {
    editing = null;
    els.widget.value = ''; els.field.value = ''; els.fieldType.value = 'widget';
    els.builderSignature.value = ''; els.snippetSuffix.value = ''; els.template.value = ''; els.label.value = '';
    els.formTitle.textContent = 'New Wrapper';
    updatePreview();
  }

  function renderList() {
    var ul = els.list;
    ul.innerHTML = '';
    var groups = [['workspace', state.workspace, 'Workspace'], ['user', state.user, 'User']];
    var total = 0;
    groups.forEach(function(g){
      var scope = g[0], arr = g[1], scopeLabel = g[2];
      arr.forEach(function(raw, index){
        total++;
        var li = document.createElement('li'); li.className = 'item';
        var top = document.createElement('div'); top.className = 'top';
        var name = document.createElement('span'); name.className = 'name'; name.textContent = labelOf(raw);
        var sc = document.createElement('span'); sc.className = 'scope'; sc.textContent = scopeLabel;
        top.appendChild(name); top.appendChild(sc);
        var code = document.createElement('code'); code.textContent = previewOf(raw);
        var btns = document.createElement('div'); btns.className = 'item-btns';
        var edit = document.createElement('button'); edit.className = 'secondary'; edit.textContent = 'Edit';
        edit.addEventListener('click', function(){ loadIntoForm(raw, scope, index); });
        var del = document.createElement('button'); del.className = 'secondary'; del.textContent = 'Delete';
        del.addEventListener('click', function(){ vscode.postMessage({ type: 'delete', scope: scope, index: index }); });
        btns.appendChild(edit); btns.appendChild(del);
        li.appendChild(top); li.appendChild(code); li.appendChild(btns);
        ul.appendChild(li);
      });
    });
    if (total === 0) {
      var empty = document.createElement('li'); empty.className = 'empty';
      empty.textContent = 'No wrappers defined yet.';
      ul.appendChild(empty);
    }
  }

  function applyState(s) {
    state = s;
    var wsOpt = els.scope.querySelector('option[value="workspace"]');
    if (wsOpt) { wsOpt.disabled = !s.hasWorkspace; }
    if (!s.hasWorkspace && els.scope.value === 'workspace') { els.scope.value = 'user'; }
    // Reset the form if the entry being edited no longer exists.
    if (editing) {
      var arr = editing.scope === 'workspace' ? s.workspace : s.user;
      if (editing.index >= arr.length) { resetForm(); }
    }
    renderList();
  }

  document.getElementById('save').addEventListener('click', function(){
    var raw = gather();
    vscode.postMessage({
      type: 'save',
      scope: els.scope.value,
      index: editing ? editing.index : null,
      raw: raw
    });
    resetForm();
  });
  document.getElementById('reset').addEventListener('click', resetForm);
  document.getElementById('openJson').addEventListener('click', function(){ vscode.postMessage({ type: 'openJson', scope: els.scope.value }); });

  ['widget','field','fieldType','builderSignature','snippetSuffix','template'].forEach(function(id){
    document.getElementById(id).addEventListener('input', updatePreview);
    document.getElementById(id).addEventListener('change', updatePreview);
  });

  window.addEventListener('message', function(e){
    var msg = e.data;
    if (msg && msg.type === 'state') { applyState(msg.state); }
  });

  updatePreview();
  vscode.postMessage({ type: 'ready' });
</script>
</body>
</html>`;
