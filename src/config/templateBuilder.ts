/**
 * Builds snippet templates containing the `$WIDGET$` placeholder from structured
 * wrapper definitions.
 *
 * Plain TypeScript — does not depend on `vscode`, so it can be imported from unit
 * tests.
 */

import { DEFAULT_BUILDER_SIGNATURE, RawWrapperConfig, WIDGET_PLACEHOLDER } from './schema';

/**
 * Produces the template text to apply from the given raw config.
 *
 * Priority:
 *   1. If a `template` field is provided it is used as-is (must contain `$WIDGET$`).
 *   2. Otherwise the template is built from the `widget` + `field` + `fieldType` fields.
 *
 * The generated templates are multi-line with a trailing comma; final indentation
 * is handled by insertSnippet and, when there are no tabstops, by "Format Document".
 *
 * @returns The template string, or `undefined` when there is not enough info.
 */
export function buildTemplate(raw: RawWrapperConfig): string | undefined {
  // 1. A raw template takes priority.
  if (typeof raw.template === 'string' && raw.template.includes(WIDGET_PLACEHOLDER)) {
    return raw.template;
  }

  // 2. Structured build — the widget name is required.
  const widget = raw.widget?.trim();
  if (!widget) {
    return undefined;
  }

  const field = raw.field?.trim() || 'child';
  const fieldType = raw.fieldType === 'builder' ? 'builder' : 'widget';
  const suffix = raw.snippetSuffix?.trim();

  const fieldValue =
    fieldType === 'builder'
      ? `${raw.builderSignature?.trim() || DEFAULT_BUILDER_SIGNATURE} => ${WIDGET_PLACEHOLDER}`
      : WIDGET_PLACEHOLDER;

  const args = [`${field}: ${fieldValue}`];
  if (suffix) {
    args.push(suffix);
  }

  // Built multi-line: `editor.insertSnippet` indents each inserted line relative
  // to the cursor, so the output looks right even for tabstop wraps (where format
  // is skipped). When format does run (no tabstop) it is idempotent.
  const body = args.map((arg) => `  ${arg},`).join('\n');
  return `${widget}(\n${body}\n)`;
}

/**
 * Escapes characters that are special in VS Code snippet syntax (`\`, `$`, `}`).
 * The existing widget text is run through this before being inserted as a snippet;
 * otherwise a `$` inside the widget (e.g. string interpolation) is mistaken for a tabstop.
 */
export function escapeSnippet(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\$/g, '\\$').replace(/\}/g, '\\}');
}

/**
 * Produces a snippet string that can be passed to `editor.insertSnippet`: the
 * template's own tabstops (`$1`, `$0`, ...) are preserved, and `$WIDGET$` is
 * replaced by the **escaped** existing widget text.
 */
export function buildSnippet(template: string, widgetText: string): string {
  return template.split(WIDGET_PLACEHOLDER).join(escapeSnippet(widgetText));
}

/**
 * Reindents the wrapped widget text so it sits one level deeper (makes the
 * continuation lines relative to the base indent).
 *
 * Why this is needed: `editor.insertSnippet` prepends the cursor's base indent to
 * every inserted line. A multi-line widget already carries its absolute indent, so
 * that would double it. This function strips the base indent from the continuation
 * lines and replaces it with one level (`unit`); once insertSnippet adds the base
 * back, the result is correct. The first line is left untouched (it is inlined).
 *
 * Plain TypeScript — callable from tests.
 *
 * @param baseIndent The leading whitespace of the line the widget sits on.
 * @param unit One indentation level (e.g. two spaces).
 */
export function reindentForNesting(widgetText: string, baseIndent: string, unit: string): string {
  const lines = widgetText.split('\n');
  if (lines.length <= 1) {
    return widgetText;
  }
  return lines
    .map((line, index) => {
      if (index === 0) {
        return line;
      }
      if (line.trim() === '') {
        return '';
      }
      const leadingLen = line.length - line.trimStart().length;
      const leading = line.slice(0, leadingLen);
      const rest = line.slice(leadingLen);
      const dedented = leading.startsWith(baseIndent) ? leading.slice(baseIndent.length) : '';
      return unit + dedented + rest;
    })
    .join('\n');
}

/**
 * Does the snippet text contain an (unescaped) tabstop / placeholder?
 * (`$1`, `$0`, `${1:...}` ...). An escaped `\$` does not count.
 */
export function hasTabstops(snippet: string): boolean {
  return /(?<!\\)\$(?:\d|\{)/.test(snippet);
}

/**
 * Produces the label shown in the menu.
 * Uses `label` if given; otherwise the `widget` name; for a raw template, its leading identifier.
 */
export function buildLabel(raw: RawWrapperConfig): string | undefined {
  if (raw.label?.trim()) {
    return raw.label.trim();
  }
  if (raw.widget?.trim()) {
    return raw.widget.trim();
  }
  // For a raw template: extract the leading identifier as the label.
  if (raw.template) {
    const match = raw.template.match(/^\s*([A-Za-z_$][\w$]*)/);
    if (match) {
      return match[1];
    }
  }
  return undefined;
}
