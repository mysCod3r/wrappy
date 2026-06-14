import * as vscode from 'vscode';
import { readConfig } from '../config/configReader';
import { WidgetSpanFinder } from '../detection/widgetSpanFinder';
import { WrapRequest, WRAP_COMMAND_ID } from './wrapCommand';

/**
 * The code action kind Wrappy actions belong to. A QuickFix sub-kind so the items
 * appear under the "Quick Fix" group with a lightbulb icon (VS Code derives the
 * group header and icon from the kind; custom group titles/icons are not supported).
 */
export const WRAP_ACTION_KIND = vscode.CodeActionKind.QuickFix.append('wrappy');

/** The code action kinds Wrappy provides (for registration metadata). */
export const WRAPPY_CODE_ACTION_METADATA: vscode.CodeActionProviderMetadata = {
  providedCodeActionKinds: [WRAP_ACTION_KIND],
};

/**
 * Provider that produces code actions (quick fixes) to wrap the Flutter widget
 * under the cursor with the wrappers defined in config.
 *
 * When the cursor is on a widget expression, it returns one action per configured
 * wrapper; selecting an action runs the `wrappy.wrap` command.
 */
export class WrapWithWidgetProvider implements vscode.CodeActionProvider {
  constructor(private readonly finder: WidgetSpanFinder) {}

  public provideCodeActions(
    document: vscode.TextDocument,
    range: vscode.Range | vscode.Selection,
    _context: vscode.CodeActionContext,
    _token: vscode.CancellationToken,
  ): vscode.CodeAction[] {
    const offset = document.offsetAt(range.start);
    const config = readConfig(document.uri);
    const span = this.finder.find(document.getText(), offset, config.ignoredWidgets);
    if (!span) {
      return [];
    }

    return config.wrappers.map((wrapper) => {
      const action = new vscode.CodeAction(
        `${config.titlePrefix}${wrapper.label}`,
        WRAP_ACTION_KIND,
      );
      const request: WrapRequest = {
        spanStart: span.start,
        spanEnd: span.end,
        template: wrapper.template,
        format: config.formatAfterWrap,
      };
      action.command = {
        command: WRAP_COMMAND_ID,
        title: action.title,
        arguments: [request],
      };
      return action;
    });
  }
}
