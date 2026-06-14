import * as vscode from 'vscode';
import { readConfig } from './config/configReader';
import { CONFIG_SECTION } from './config/schema';
import { HeuristicWidgetSpanFinder } from './detection/widgetSpanFinder';
import { WrapWithWidgetProvider, WRAPPY_CODE_ACTION_METADATA } from './wrap/wrapAction';
import { wrapCommand, WRAP_COMMAND_ID } from './wrap/wrapCommand';
import {
  addWrapperCommand,
  ADD_WRAPPER_COMMAND_ID,
  manageWrappersCommand,
  MANAGE_WRAPPERS_COMMAND_ID,
} from './ui/wrapperWizard';
import {
  deleteWrapperNode,
  DELETE_WRAPPER_COMMAND_ID,
  REFRESH_WRAPPERS_COMMAND_ID,
  WrappersTreeProvider,
  WRAPPERS_VIEW_ID,
} from './ui/wrappersView';

const OUTPUT_CHANNEL_NAME = 'Wrappy';

/** Code action provider'ın register edileceği diller. */
const SUPPORTED_LANGUAGES: vscode.DocumentSelector = [{ language: 'dart', scheme: 'file' }];

let outputChannel: vscode.OutputChannel | undefined;

/**
 * Returns the shared output channel, creating it on first use.
 */
export function getOutputChannel(): vscode.OutputChannel {
  if (!outputChannel) {
    outputChannel = vscode.window.createOutputChannel(OUTPUT_CHANNEL_NAME);
  }
  return outputChannel;
}

/** Config'i okur ve özetini output channel'a yazar (uyarılarla birlikte). */
function logConfig(channel: vscode.OutputChannel): void {
  const config = readConfig(undefined, (warning) => {
    const where = warning.index >= 0 ? `wrappers[${warning.index}]` : 'wrappers';
    channel.appendLine(`[wrappy] config uyarısı: ${where}: ${warning.message}`);
  });
  channel.appendLine(
    `[wrappy] config yüklendi: ${config.wrappers.length} sarmalayıcı, ` +
      `titlePrefix="${config.titlePrefix}", formatAfterWrap=${config.formatAfterWrap}`,
  );
  for (const wrapper of config.wrappers) {
    channel.appendLine(`  • ${wrapper.label} → ${wrapper.template}`);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const channel = getOutputChannel();
  channel.appendLine('[wrappy] activated');
  logConfig(channel);

  const wrappersTree = new WrappersTreeProvider();

  context.subscriptions.push(
    vscode.commands.registerCommand('wrappy.hello', () => {
      channel.appendLine('[wrappy] hello command invoked');
      void vscode.window.showInformationMessage('Hello from Wrappy 👋');
    }),
    vscode.commands.registerCommand(WRAP_COMMAND_ID, (request) => wrapCommand(request)),
    vscode.commands.registerCommand(ADD_WRAPPER_COMMAND_ID, () => addWrapperCommand()),
    vscode.commands.registerCommand(MANAGE_WRAPPERS_COMMAND_ID, () => manageWrappersCommand()),
    vscode.commands.registerCommand(REFRESH_WRAPPERS_COMMAND_ID, () => wrappersTree.refresh()),
    vscode.commands.registerCommand(DELETE_WRAPPER_COMMAND_ID, (node) => deleteWrapperNode(node)),
    vscode.window.registerTreeDataProvider(WRAPPERS_VIEW_ID, wrappersTree),
    vscode.languages.registerCodeActionsProvider(
      SUPPORTED_LANGUAGES,
      new WrapWithWidgetProvider(new HeuristicWidgetSpanFinder()),
      WRAPPY_CODE_ACTION_METADATA,
    ),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(CONFIG_SECTION)) {
        channel.appendLine('[wrappy] config değişti, yeniden yükleniyor');
        logConfig(channel);
        wrappersTree.refresh();
      }
    }),
  );
}

export function deactivate(): void {
  outputChannel?.dispose();
  outputChannel = undefined;
}
