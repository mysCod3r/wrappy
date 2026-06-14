import * as vscode from 'vscode';
import { CONFIG_KEYS, CONFIG_SECTION, FieldType, RawWrapperConfig } from '../config/schema';
import { buildLabel, buildTemplate } from '../config/templateBuilder';

export const ADD_WRAPPER_COMMAND_ID = 'wrappy.addWrapper';
export const MANAGE_WRAPPERS_COMMAND_ID = 'wrappy.manageWrappers';

/** Widget adı: tek tanımlayıcı ya da named constructor (örn. `MxButton`, `MxButton.icon`). */
const WIDGET_NAME_RE = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?$/;

/** Bir sarmalayıcının hangi settings kapsamında (scope) yaşadığı. */
interface ScopedEntry {
  readonly raw: RawWrapperConfig;
  readonly target: vscode.ConfigurationTarget;
  readonly scopeLabel: string;
  readonly index: number;
}

/** Belirli bir scope'taki ham wrappers dizisini döner (merge edilmemiş). */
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

/** Hedef scope'u sorar. Workspace yoksa doğrudan User (Global) döner. */
async function pickScope(): Promise<vscode.ConfigurationTarget | undefined> {
  if (!vscode.workspace.workspaceFolders?.length) {
    return vscode.ConfigurationTarget.Global;
  }
  const pick = await vscode.window.showQuickPick(
    [
      {
        label: 'Workspace',
        description: '.vscode/settings.json — yalnızca bu proje',
        target: vscode.ConfigurationTarget.Workspace,
      },
      {
        label: 'User',
        description: 'global settings.json — tüm projeler',
        target: vscode.ConfigurationTarget.Global,
      },
    ],
    { title: 'Wrappy: Nereye kaydedilsin?', placeHolder: 'Kapsam seçin', ignoreFocusOut: true },
  );
  return pick?.target;
}

/**
 * "Wrappy: Add Wrapper" — adım adım sihirbazla yeni bir sarmalayıcı tanımlar ve
 * seçilen kapsamdaki `wrappy.wrappers` dizisine ekler.
 */
export async function addWrapperCommand(): Promise<void> {
  const widget = await vscode.window.showInputBox({
    title: 'Wrappy: Yeni sarmalayıcı — Widget adı',
    prompt: 'Sarmalayıcı widget adı (named constructor olabilir)',
    placeHolder: 'örn. MxButton veya MxButton.icon',
    ignoreFocusOut: true,
    validateInput: (v) =>
      WIDGET_NAME_RE.test(v.trim())
        ? undefined
        : 'Geçerli bir widget adı girin (örn. MxButton veya MxButton.icon)',
  });
  if (!widget) {
    return;
  }

  const typePick = await vscode.window.showQuickPick(
    [
      { label: 'widget', description: 'child: <widget>', detail: 'Alan doğrudan bir widget alır' },
      {
        label: 'builder',
        description: 'builder: (context) => <widget>',
        detail: 'Alan bir builder fonksiyonu alır',
      },
    ],
    {
      title: 'Wrappy: Alan tipi',
      placeHolder: 'Hedef alan ne bekliyor?',
      ignoreFocusOut: true,
    },
  );
  if (!typePick) {
    return;
  }
  const fieldType = typePick.label as FieldType;

  const field = await vscode.window.showInputBox({
    title: 'Wrappy: Hedef alan adı',
    prompt: 'Mevcut widget bu alana yerleşecek',
    value: fieldType === 'builder' ? 'builder' : 'child',
    ignoreFocusOut: true,
    validateInput: (v) => (v.trim() ? undefined : 'Alan adı boş olamaz'),
  });
  if (!field) {
    return;
  }

  let builderSignature: string | undefined;
  if (fieldType === 'builder') {
    builderSignature = await vscode.window.showInputBox({
      title: 'Wrappy: Builder imzası',
      prompt: 'Builder fonksiyonunun parametreleri',
      value: '(context)',
      placeHolder: 'örn. (context) veya (context, constraints)',
      ignoreFocusOut: true,
      validateInput: (v) => (v.trim() ? undefined : 'İmza boş olamaz'),
    });
    if (builderSignature === undefined) {
      return;
    }
  }

  const snippetSuffix = await vscode.window.showInputBox({
    title: 'Wrappy: Ek argümanlar (opsiyonel)',
    prompt: 'Hedef alandan sonra eklenecek argümanlar; tabstop ($1) içerebilir',
    placeHolder: 'örn. onTap: $1 — boş bırakabilirsiniz',
    ignoreFocusOut: true,
  });
  if (snippetSuffix === undefined) {
    return; // iptal (boş string ise "suffix yok" demektir, kabul edilir)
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
    `Wrappy: "${raw.widget}" sarmalayıcısı eklendi → ${buildTemplate(raw)}`,
  );
}

/**
 * "Wrappy: Manage Wrappers" — tanımlı sarmalayıcıları (her iki scope'tan) listeler;
 * seçileni siler. Hiç yoksa ekleme akışına yönlendirir.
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
      'Wrappy: Henüz tanımlı sarmalayıcı yok.',
      'Ekle',
    );
    if (choice === 'Ekle') {
      await addWrapperCommand();
    }
    return;
  }

  const items = entries.map((entry) => ({
    label: buildLabel(entry.raw) ?? '(geçersiz)',
    description: entry.scopeLabel,
    detail: buildTemplate(entry.raw) ?? '⚠️ geçersiz entry',
    entry,
  }));

  const picked = await vscode.window.showQuickPick(items, {
    title: 'Wrappy: Sarmalayıcıları Yönet',
    placeHolder: 'Silmek için bir sarmalayıcı seçin (Esc: iptal)',
    ignoreFocusOut: true,
  });
  if (!picked) {
    return;
  }

  const confirm = await vscode.window.showWarningMessage(
    `"${picked.label}" (${picked.entry.scopeLabel}) silinsin mi?`,
    { modal: true },
    'Sil',
  );
  if (confirm !== 'Sil') {
    return;
  }

  await deleteWrapperEntry(picked.entry.target, picked.entry.index);
  void vscode.window.showInformationMessage(`Wrappy: "${picked.label}" silindi.`);
}

/** Verilen scope'taki wrappers dizisini yazar (boşsa ayarı siler). */
export async function writeScopedWrappers(
  target: vscode.ConfigurationTarget,
  wrappers: RawWrapperConfig[],
): Promise<void> {
  await vscode.workspace
    .getConfiguration(CONFIG_SECTION)
    .update(CONFIG_KEYS.wrappers, wrappers.length ? wrappers : undefined, target);
}

/** Verilen scope'taki indexteki sarmalayıcıyı siler (onay sormadan). */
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
