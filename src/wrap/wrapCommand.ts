import * as vscode from 'vscode';
import { buildSnippet, hasTabstops, reindentForNesting } from '../config/templateBuilder';

/** `wrappy.wrap` komutunun adı. */
export const WRAP_COMMAND_ID = 'wrappy.wrap';

/**
 * `wrappy.wrap` komutuna code action tarafından geçirilen istek.
 * Span offset'leri, aksiyonun üretildiği andaki doküman durumuna göredir.
 */
export interface WrapRequest {
  /** Sarmalanacak widget ifadesinin başlangıç offset'i. */
  readonly spanStart: number;
  /** Sarmalanacak widget ifadesinin bitiş offset'i (yarı-açık). */
  readonly spanEnd: number;
  /** `$WIDGET$` placeholder'ı içeren uygulanacak template. */
  readonly template: string;
  /** Sarmalama sonrası "Format Document" tetiklensin mi? */
  readonly format: boolean;
}

/**
 * İmleçteki widget ifadesini, verilen template ile sarmalar.
 *
 * Sarmalamayı bir snippet olarak uygular (`editor.insertSnippet`), böylece
 * template'teki `$1`/`$0` tabstop'ları gerçek snippet davranışı gösterir.
 * Ardından (tabstop yoksa ve `format` istenmişse) "Format Document" tetikler.
 *
 * Tabstop varsa otomatik format atlanır: formatlama snippet oturumunu
 * bozabileceğinden, kullanıcı önce alanları doldurur (sonra elle/save'de formatlar).
 */
export async function wrapCommand(request: WrapRequest): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return;
  }

  const document = editor.document;
  const startPosition = document.positionAt(request.spanStart);
  const range = new vscode.Range(startPosition, document.positionAt(request.spanEnd));

  // insertSnippet eklenen satırlara bu satırın girintisini ekler; çok satırlı
  // widget'ı buna göre göreceli hale getirip çift girintiyi önle.
  const lineText = document.lineAt(startPosition.line).text;
  const baseIndent = lineText.slice(0, lineText.length - lineText.trimStart().length);
  const unit = indentUnit(editor.options);

  const widgetText = reindentForNesting(document.getText(range), baseIndent, unit);
  const snippetValue = buildSnippet(request.template, widgetText);

  const inserted = await editor.insertSnippet(new vscode.SnippetString(snippetValue), range);

  if (inserted && request.format && !hasTabstops(snippetValue)) {
    await formatDocument();
  }
}

/** Editör ayarlarından bir girinti seviyesini (boşluk ya da tab) üretir. */
function indentUnit(options: vscode.TextEditorOptions): string {
  if (options.insertSpaces === false) {
    return '\t';
  }
  const tabSize = typeof options.tabSize === 'number' ? options.tabSize : 2;
  return ' '.repeat(tabSize);
}

/**
 * Aktif editörde "Format Document"ı çalıştırır. Formatter yoksa (örn. Dart
 * eklentisi kurulu değil) sessizce yutulur — sarmalama yine de uygulanmıştır.
 */
async function formatDocument(): Promise<void> {
  try {
    await vscode.commands.executeCommand('editor.action.formatDocument');
  } catch {
    // Formatter mevcut değil / başarısız — kritik değil.
  }
}
