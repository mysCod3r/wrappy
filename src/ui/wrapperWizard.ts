import * as vscode from 'vscode';
import { CONFIG_KEYS, CONFIG_SECTION, FieldType, RawWrapperConfig } from '../config/schema';
import { buildLabel, buildTemplate } from '../config/templateBuilder';

export const ADD_WRAPPER_COMMAND_ID = 'wrappy.addWrapper';
export const MANAGE_WRAPPERS_COMMAND_ID = 'wrappy.manageWrappers';

/** Widget name: a single identifier or a named constructor (e.g. `Center`, `Text.rich`). */
const WIDGET_NAME_RE = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?$/;

/** Which settings scope a wrapper lives in. */
interface ScopedEntry {
  readonly raw: RawWrapperConfig;
  readonly target: vscode.ConfigurationTarget;
  readonly scopeLabel: string;
  readonly index: number;
}

/** Returns the raw wrappers array for a given scope (not merged). */
export function scopedWrappers(target: vscode.ConfigurationTarget): RawWrapperConfig[] {
  const inspect = vscode.workspace
    .getConfiguration(CONFIG_SECTION)
    .inspect<RawWrapperConfig[]>(CONFIG_KEYS.wrappers);
  const value =
    target === vscode.ConfigurationTarget.Workspace
      ? inspect?.workspaceValue
      : inspect?.globalValue;
  return Array.isArray(value) ? [...value] : [];
}

/** Asks for the target scope. Returns User (Global) directly when there is no workspace. */
async function pickScope(): Promise<vscode.ConfigurationTarget | undefined> {
  if (!vscode.workspace.workspaceFolders?.length) {
    return vscode.ConfigurationTarget.Global;
  }
  const pick = await vscode.window.showQuickPick(
    [
      {
        label: 'Workspace',
        description: '.vscode/settings.json — this project only',
        target: vscode.ConfigurationTarget.Workspace,
      },
      {
        label: 'User',
        description: 'global settings.json — all projects',
        target: vscode.ConfigurationTarget.Global,
      },
    ],
    { title: 'Wrappy: Where to save?', placeHolder: 'Pick a scope', ignoreFocusOut: true },
  );
  return pick?.target;
}

/**
 * "Wrappy: Add Wrapper" — defines a new wrapper through a step-by-step wizard and
 * appends it to the `wrappy.wrappers` array in the chosen scope.
 */
export async function addWrapperCommand(): Promise<void> {
  const widget = await vscode.window.showInputBox({
    title: 'Wrappy: New wrapper — Widget name',
    prompt: 'Wrapper widget name (a named constructor is allowed)',
    placeHolder: 'e.g. AppButton or AppButton.icon',
    ignoreFocusOut: true,
    validateInput: (v) =>
      WIDGET_NAME_RE.test(v.trim())
        ? undefined
        : 'Enter a valid widget name (e.g. AppButton or AppButton.icon)',
  });
  if (!widget) {
    return;
  }

  const typePick = await vscode.window.showQuickPick(
    [
      { label: 'widget', description: 'child: <widget>', detail: 'The field takes a widget directly' },
      {
        label: 'builder',
        description: 'builder: (context) => <widget>',
        detail: 'The field takes a builder function',
      },
    ],
    {
      title: 'Wrappy: Field type',
      placeHolder: 'What does the target field expect?',
      ignoreFocusOut: true,
    },
  );
  if (!typePick) {
    return;
  }
  const fieldType = typePick.label as FieldType;

  const field = await vscode.window.showInputBox({
    title: 'Wrappy: Target field name',
    prompt: 'The existing widget will be placed in this field',
    value: fieldType === 'builder' ? 'builder' : 'child',
    ignoreFocusOut: true,
    validateInput: (v) => (v.trim() ? undefined : 'Field name cannot be empty'),
  });
  if (!field) {
    return;
  }

  let builderSignature: string | undefined;
  if (fieldType === 'builder') {
    builderSignature = await vscode.window.showInputBox({
      title: 'Wrappy: Builder signature',
      prompt: 'Parameters of the builder function',
      value: '(context)',
      placeHolder: 'e.g. (context) or (context, constraints) or (context, index)',
      ignoreFocusOut: true,
      validateInput: (v) => (v.trim() ? undefined : 'Signature cannot be empty'),
    });
    if (builderSignature === undefined) {
      return;
    }
  }

  const snippetSuffix = await vscode.window.showInputBox({
    title: 'Wrappy: Extra arguments (optional)',
    prompt: 'Arguments appended after the target field; may contain a tabstop ($1)',
    placeHolder: 'e.g. onTap: $1 — can be left empty',
    ignoreFocusOut: true,
  });
  if (snippetSuffix === undefined) {
    return; // cancelled (an empty string means "no suffix", which is accepted)
  }

  const target = await pickScope();
  if (!target) {
    return;
  }

  const raw: RawWrapperConfig = { widget: widget.trim(), field: field.trim() };
  if (fieldType === 'builder') {
    raw.fieldType = 'builder';
    if (builderSignature?.trim()) {
      raw.builderSignature = builderSignature.trim();
    }
  }
  if (snippetSuffix.trim()) {
    raw.snippetSuffix = snippetSuffix.trim();
  }

  const existing = scopedWrappers(target);
  await vscode.workspace
    .getConfiguration(CONFIG_SECTION)
    .update(CONFIG_KEYS.wrappers, [...existing, raw], target);

  void vscode.window.showInformationMessage(
    `Wrappy: added wrapper "${raw.widget}" → ${buildTemplate(raw)}`,
  );
}

/**
 * "Wrappy: Manage Wrappers" — lists the defined wrappers (from both scopes) and
 * deletes the selected one. Redirects to the add flow when there are none.
 */
export async function manageWrappersCommand(): Promise<void> {
  const entries: ScopedEntry[] = [
    ...scopedWrappers(vscode.ConfigurationTarget.Workspace).map<ScopedEntry>((raw, index) => ({
      raw,
      target: vscode.ConfigurationTarget.Workspace,
      scopeLabel: 'Workspace',
      index,
    })),
    ...scopedWrappers(vscode.ConfigurationTarget.Global).map<ScopedEntry>((raw, index) => ({
      raw,
      target: vscode.ConfigurationTarget.Global,
      scopeLabel: 'User',
      index,
    })),
  ];

  if (entries.length === 0) {
    const choice = await vscode.window.showInformationMessage(
      'Wrappy: No wrappers defined yet.',
      'Add',
    );
    if (choice === 'Add') {
      await addWrapperCommand();
    }
    return;
  }

  const items = entries.map((entry) => ({
    label: buildLabel(entry.raw) ?? '(invalid)',
    description: entry.scopeLabel,
    detail: buildTemplate(entry.raw) ?? '⚠️ invalid entry',
    entry,
  }));

  const picked = await vscode.window.showQuickPick(items, {
    title: 'Wrappy: Manage Wrappers',
    placeHolder: 'Pick a wrapper to delete (Esc: cancel)',
    ignoreFocusOut: true,
  });
  if (!picked) {
    return;
  }

  const confirm = await vscode.window.showWarningMessage(
    `Delete "${picked.label}" (${picked.entry.scopeLabel})?`,
    { modal: true },
    'Delete',
  );
  if (confirm !== 'Delete') {
    return;
  }

  await deleteWrapperEntry(picked.entry.target, picked.entry.index);
  void vscode.window.showInformationMessage(`Wrappy: deleted "${picked.label}".`);
}

/** Writes the wrappers array for a given scope (removes the setting when empty). */
export async function writeScopedWrappers(
  target: vscode.ConfigurationTarget,
  wrappers: RawWrapperConfig[],
): Promise<void> {
  await vscode.workspace
    .getConfiguration(CONFIG_SECTION)
    .update(CONFIG_KEYS.wrappers, wrappers.length ? wrappers : undefined, target);
}

/** Deletes the wrapper at index in the given scope (without confirmation). */
export async function deleteWrapperEntry(
  target: vscode.ConfigurationTarget,
  index: number,
): Promise<void> {
  const next = scopedWrappers(target);
  if (index < 0 || index >= next.length) {
    return;
  }
  next.splice(index, 1);
  await writeScopedWrappers(target, next);
}
