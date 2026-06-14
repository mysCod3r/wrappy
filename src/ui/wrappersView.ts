import * as vscode from 'vscode';
import { CONFIG_KEYS, CONFIG_SECTION, RawWrapperConfig } from '../config/schema';
import { buildLabel, buildTemplate } from '../config/templateBuilder';
import { deleteWrapperEntry } from './wrapperWizard';

export const WRAPPERS_VIEW_ID = 'wrappy.wrappersView';
export const REFRESH_WRAPPERS_COMMAND_ID = 'wrappy.refreshWrappers';
export const DELETE_WRAPPER_COMMAND_ID = 'wrappy.deleteWrapper';

/** Activity Bar listesindeki bir satırın temsil ettiği sarmalayıcı. */
export interface WrapperNode {
  readonly raw: RawWrapperConfig;
  readonly target: vscode.ConfigurationTarget;
  readonly scopeLabel: string;
  readonly index: number;
}

/**
 * `wrappy.wrappers` config'ini Activity Bar'da bir ağaç olarak gösteren provider.
 * Her iki scope'taki (Workspace/User) sarmalayıcıları listeler; config değişince
 * `refresh()` ile yenilenir.
 */
export class WrappersTreeProvider implements vscode.TreeDataProvider<WrapperNode> {
  private readonly emitter = new vscode.EventEmitter<void>();
  public readonly onDidChangeTreeData = this.emitter.event;

  public refresh(): void {
    this.emitter.fire();
  }

  public getTreeItem(node: WrapperNode): vscode.TreeItem {
    const item = new vscode.TreeItem(buildLabel(node.raw) ?? '(geçersiz)');
    item.description = node.scopeLabel;
    item.tooltip = buildTemplate(node.raw) ?? '⚠️ geçersiz entry';
    item.contextValue = 'wrappyWrapper';
    item.iconPath = new vscode.ThemeIcon('symbol-property');
    return item;
  }

  public getChildren(): WrapperNode[] {
    const inspect = vscode.workspace
      .getConfiguration(CONFIG_SECTION)
      .inspect<RawWrapperConfig[]>(CONFIG_KEYS.wrappers);

    const nodes: WrapperNode[] = [];
    (inspect?.workspaceValue ?? []).forEach((raw, index) =>
      nodes.push({ raw, target: vscode.ConfigurationTarget.Workspace, scopeLabel: 'Workspace', index }),
    );
    (inspect?.globalValue ?? []).forEach((raw, index) =>
      nodes.push({ raw, target: vscode.ConfigurationTarget.Global, scopeLabel: 'User', index }),
    );
    return nodes;
  }
}

/**
 * Ağaçtaki bir sarmalayıcıyı (inline çöp kutusu) onay alarak siler.
 * `wrappy.deleteWrapper` komutuna node argümanıyla bağlanır.
 */
export async function deleteWrapperNode(node: WrapperNode | undefined): Promise<void> {
  if (!node) {
    return;
  }
  const label = buildLabel(node.raw) ?? 'sarmalayıcı';
  const confirm = await vscode.window.showWarningMessage(
    `"${label}" (${node.scopeLabel}) silinsin mi?`,
    { modal: true },
    'Sil',
  );
  if (confirm !== 'Sil') {
    return;
  }
  await deleteWrapperEntry(node.target, node.index);
}
