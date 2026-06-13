import * as vscode from 'vscode';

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
 * Phase 3: yalnızca statik bir test aksiyonu döner (henüz dönüşüm/komut yok).
 * Sonraki fazlarda config'ten dinamik aksiyon üretimine ve gerçek wrap komutuna
 * genişletilecek.
 */
export class WrapWithWidgetProvider implements vscode.CodeActionProvider {
  public provideCodeActions(
    _document: vscode.TextDocument,
    _range: vscode.Range | vscode.Selection,
    _context: vscode.CodeActionContext,
    _token: vscode.CancellationToken,
  ): vscode.CodeAction[] {
    const action = new vscode.CodeAction('Wrap with MxTest', WRAP_ACTION_KIND);
    // Phase 3 iskeleti: henüz edit/command bağlı değil; sadece menüde görünür.
    return [action];
  }
}
