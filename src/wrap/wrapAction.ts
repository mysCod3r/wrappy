import * as vscode from 'vscode';
import { readConfig } from '../config/configReader';
import { WidgetSpanFinder } from '../detection/widgetSpanFinder';
import { WrapRequest, WRAP_COMMAND_ID } from './wrapCommand';

/** Wrappy aksiyonlarının ait olduğu code action türü (Refactor altında bir alt grup). */
export const WRAP_ACTION_KIND = vscode.CodeActionKind.RefactorRewrite.append('wrappy');

/** Wrappy'nin desteklediği code action türleri (registration metadata için). */
export const WRAPPY_CODE_ACTION_METADATA: vscode.CodeActionProviderMetadata = {
  providedCodeActionKinds: [WRAP_ACTION_KIND],
};

/**
 * İmleçteki Flutter widget'ını config'te tanımlı sarmalayıcılarla sarmalamak için
 * code action (quick-fix) üreten provider.
 *
 * İmleç bir widget ifadesinin üzerindeyse, config'teki her sarmalayıcı için bir
 * aksiyon döner; aksiyon seçilince `wrappy.wrap` komutu çalışır.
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
