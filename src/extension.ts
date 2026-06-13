import * as vscode from 'vscode';

const OUTPUT_CHANNEL_NAME = 'Wrappy';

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

export function activate(context: vscode.ExtensionContext): void {
  const channel = getOutputChannel();
  channel.appendLine('[wrappy] activated');

  context.subscriptions.push(
    vscode.commands.registerCommand('wrappy.hello', () => {
      channel.appendLine('[wrappy] hello command invoked');
      void vscode.window.showInformationMessage('Hello from Wrappy 👋');
    }),
  );
}

export function deactivate(): void {
  outputChannel?.dispose();
  outputChannel = undefined;
}
