import * as vscode from 'vscode';
import { buildSnippet, hasTabstops } from '../config/templateBuilder';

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
  const range = new vscode.Range(
    document.positionAt(request.spanStart),
    document.positionAt(request.spanEnd),
  );

  const widgetText = document.getText(range);
  const snippetValue = buildSnippet(request.template, widgetText);

  const inserted = await editor.insertSnippet(new vscode.SnippetString(snippetValue), range);

  if (inserted && request.format && !hasTabstops(snippetValue)) {
    await formatDocument();
  }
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
