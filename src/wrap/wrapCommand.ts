import * as vscode from 'vscode';
import { applyTemplate } from '../config/templateBuilder';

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
}

/**
 * İmleçteki widget ifadesini, verilen template ile sarmalar.
 *
 * Phase 5: düz metin değişimi (`WorkspaceEdit`). Girinti/format Phase 6'da,
 * tabstop'lu snippet uygulaması Phase 8'de eklenecek.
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
  const newText = applyTemplate(request.template, widgetText);

  const edit = new vscode.WorkspaceEdit();
  edit.replace(document.uri, range, newText);
  await vscode.workspace.applyEdit(edit);
}
