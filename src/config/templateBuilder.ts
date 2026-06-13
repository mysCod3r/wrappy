/**
 * Structured sarmalayıcı tanımlarından `$WIDGET$` placeholder'ı içeren snippet
 * template'leri üretir.
 *
 * Saf TypeScript — `vscode`'a bağımlı değildir, unit testlerden import edilebilir.
 */

import {
  DEFAULT_BUILDER_SIGNATURE,
  RawWrapperConfig,
  WIDGET_PLACEHOLDER,
} from './schema';

/**
 * Verilen ham config'ten uygulanacak template metnini üretir.
 *
 * Öncelik sırası:
 *   1. `template` alanı verilmişse aynen kullanılır (içinde `$WIDGET$` olmalı).
 *   2. Aksi halde `widget` + `field` + `fieldType` alanlarından template kurulur.
 *
 * Üretilen template'ler bir trailing comma ile biter; nihai girinti/format
 * sarmalama sonrası "Format Document" (dart format) tarafından düzeltilir.
 *
 * @returns Template string, veya yeterli alan yoksa `undefined`.
 */
export function buildTemplate(raw: RawWrapperConfig): string | undefined {
  // 1. Ham template önceliklidir.
  if (typeof raw.template === 'string' && raw.template.includes(WIDGET_PLACEHOLDER)) {
    return raw.template;
  }

  // 2. Structured üretim — widget adı zorunlu.
  const widget = raw.widget?.trim();
  if (!widget) {
    return undefined;
  }

  const field = raw.field?.trim() || 'child';
  const fieldType = raw.fieldType === 'builder' ? 'builder' : 'widget';
  const suffix = raw.snippetSuffix?.trim();

  const fieldValue =
    fieldType === 'builder'
      ? `${(raw.builderSignature?.trim() || DEFAULT_BUILDER_SIGNATURE)} => ${WIDGET_PLACEHOLDER}`
      : WIDGET_PLACEHOLDER;

  const args = [`${field}: ${fieldValue}`];
  if (suffix) {
    args.push(suffix);
  }

  // Çok-satırlı üretilir: `insertSnippet` her satırı imlecin girintisine göre
  // indent'ler, böylece tabstop'lu (format'ın atlandığı) sarmalamalarda bile
  // çıktı düzgün açılır. Format çalışırsa (tabstop yoksa) zaten idempotenttir.
  const body = args.map((arg) => `  ${arg},`).join('\n');
  return `${widget}(\n${body}\n)`;
}

/**
 * VS Code snippet sözdiziminde özel olan karakterleri (`\`, `$`, `}`) kaçışlar.
 * Mevcut widget metni snippet olarak eklenmeden önce buradan geçirilir; aksi
 * halde widget içindeki `$` (örn. string interpolation) tabstop sanılır.
 */
export function escapeSnippet(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\$/g, '\\$').replace(/\}/g, '\\}');
}

/**
 * Template'ten, `editor.insertSnippet`'e verilebilecek bir snippet metni üretir:
 * template'in kendi tabstop'ları (`$1`, `$0`, ...) korunur; `$WIDGET$` yerine
 * **kaçışlanmış** mevcut widget metni konur.
 */
export function buildSnippet(template: string, widgetText: string): string {
  return template.split(WIDGET_PLACEHOLDER).join(escapeSnippet(widgetText));
}

/**
 * Snippet metninde (kaçışlanmamış) bir tabstop / placeholder var mı?
 * (`$1`, `$0`, `${1:...}` ...). Kaçışlanmış `\$` sayılmaz.
 */
export function hasTabstops(snippet: string): boolean {
  return /(?<!\\)\$(?:\d|\{)/.test(snippet);
}

/**
 * Menüde gösterilecek etiketi üretir.
 * `label` verilmişse o; yoksa `widget` adı; ham template ise template'in başı.
 */
export function buildLabel(raw: RawWrapperConfig): string | undefined {
  if (raw.label?.trim()) {
    return raw.label.trim();
  }
  if (raw.widget?.trim()) {
    return raw.widget.trim();
  }
  // Ham template için: ilk identifier'ı etiket olarak çıkar.
  if (raw.template) {
    const match = raw.template.match(/^\s*([A-Za-z_$][\w$]*)/);
    if (match) {
      return match[1];
    }
  }
  return undefined;
}
