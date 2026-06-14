import * as vscode from 'vscode';
import { buildSnippet, hasTabstops, reindentForNesting } from '../config/templateBuilder';

/** Id of the `wrappy.wrap` command. */
export const WRAP_COMMAND_ID = 'wrappy.wrap';

/**
 * The request passed to the `wrappy.wrap` command by the code action.
 * The span offsets refer to the document state at the time the action was produced.
 */
export interface WrapRequest {
  /** Start offset of the widget expression to wrap. */
  readonly spanStart: number;
  /** End offset of the widget expression to wrap (half-open). */
  readonly spanEnd: number;
  /** The template to apply, containing the `$WIDGET$` placeholder. */
  readonly template: string;
  /** Whether to trigger "Format Document" after the wrap. */
  readonly format: boolean;
}

/**
 * Wraps the widget expression under the cursor with the given template.
 *
 * Applies the wrap as a snippet (`editor.insertSnippet`) so the template's `$1`/`$0`
 * tabstops behave like real snippet tabstops. Afterwards (when there is no tabstop
 * and `format` was requested) it triggers "Format Document".
 *
 * Auto-format is skipped when there is a tabstop: formatting could end the snippet
 * session, so the user fills the fields first (and formats later manually/on save).
 */
export async function wrapCommand(request: WrapRequest): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return;
  }

  const document = editor.document;
  const startPosition = document.positionAt(request.spanStart);
  const range = new vscode.Range(startPosition, document.positionAt(request.spanEnd));

  // insertSnippet prepends this line's indent to each inserted line; make the
  // multi-line widget relative to it to avoid double indentation.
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

/** Produces one indentation level (spaces or a tab) from the editor options. */
function indentUnit(options: vscode.TextEditorOptions): string {
  if (options.insertSpaces === false) {
    return '\t';
  }
  const tabSize = typeof options.tabSize === 'number' ? options.tabSize : 2;
  return ' '.repeat(tabSize);
}

/**
 * Runs "Format Document" on the active editor. If there is no formatter (e.g. the
 * Dart extension is not installed) it is swallowed silently — the wrap was still applied.
 */
async function formatDocument(): Promise<void> {
  try {
    await vscode.commands.executeCommand('editor.action.formatDocument');
  } catch {
    // No formatter available / failed — not critical.
  }
}
