/**
 * VS Code settings'ten `wrappy.*` config'ini okur, doğrular ve normalize eder.
 *
 * Bu dosya `vscode` API'sine bağımlıdır; saf doğrulama mantığı `validateWrappers`
 * fonksiyonunda izole edilmiştir, böylece testlerden vscode'suz çağrılabilir.
 */

import * as vscode from 'vscode';
import { buildLabel, buildTemplate } from './templateBuilder';
import {
  CONFIG_KEYS,
  CONFIG_SECTION,
  DEFAULT_FORMAT_AFTER_WRAP,
  DEFAULT_IGNORED_WIDGETS,
  DEFAULT_TITLE_PREFIX,
  RawWrapperConfig,
  WrapperDefinition,
  WrappyConfig,
} from './schema';

/** Doğrulama sırasında oluşan, kullanıcıya/loglara yansıtılacak uyarı. */
export interface ValidationWarning {
  readonly index: number;
  readonly message: string;
}

export interface ValidationResult {
  readonly wrappers: WrapperDefinition[];
  readonly warnings: ValidationWarning[];
}

/**
 * Ham `wrappers` dizisini doğrular ve `WrapperDefinition[]`'e indirger.
 * Hatalı entry'ler atlanır ve `warnings` içine kaydedilir (çökme yok).
 *
 * Saf fonksiyon — `vscode`'a bağımlı değildir.
 */
export function validateWrappers(rawValue: unknown): ValidationResult {
  const wrappers: WrapperDefinition[] = [];
  const warnings: ValidationWarning[] = [];

  if (rawValue === undefined || rawValue === null) {
    return { wrappers, warnings };
  }

  if (!Array.isArray(rawValue)) {
    warnings.push({ index: -1, message: `'wrappers' bir dizi olmalı, alınan: ${typeof rawValue}` });
    return { wrappers, warnings };
  }

  rawValue.forEach((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      warnings.push({ index, message: 'entry bir nesne olmalı; atlandı' });
      return;
    }

    const raw = entry as RawWrapperConfig;
    const template = buildTemplate(raw);
    if (!template) {
      warnings.push({
        index,
        message: "geçersiz: 'widget' (ya da '$WIDGET$' içeren 'template') gerekli; atlandı",
      });
      return;
    }

    const label = buildLabel(raw);
    if (!label) {
      warnings.push({ index, message: 'etiket üretilemedi; atlandı' });
      return;
    }

    wrappers.push({ label, template });
  });

  return { wrappers, warnings };
}

/**
 * Aktif editör/doküman scope'una göre `wrappy` config'ini çözer.
 * VS Code doğal olarak workspace > global önceliğini kendisi uygular.
 *
 * @param scope Önceliği doğru çözmek için doküman URI'si (opsiyonel).
 * @param onWarning Doğrulama uyarıları için callback (loglama).
 */
export function readConfig(
  scope?: vscode.Uri,
  onWarning?: (warning: ValidationWarning) => void,
): WrappyConfig {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION, scope ?? null);

  const titlePrefix = config.get<string>(CONFIG_KEYS.titlePrefix, DEFAULT_TITLE_PREFIX);
  const formatAfterWrap = config.get<boolean>(
    CONFIG_KEYS.formatAfterWrap,
    DEFAULT_FORMAT_AFTER_WRAP,
  );
  const userIgnored = config.get<string[]>(CONFIG_KEYS.ignoreWidgets, []) ?? [];
  const ignoredWidgets = new Set<string>([
    ...DEFAULT_IGNORED_WIDGETS,
    ...userIgnored.filter((name) => typeof name === 'string' && name.trim().length > 0),
  ]);
  const rawWrappers = config.get<unknown>(CONFIG_KEYS.wrappers);

  const { wrappers, warnings } = validateWrappers(rawWrappers);
  if (onWarning) {
    warnings.forEach(onWarning);
  }

  return { titlePrefix, formatAfterWrap, ignoredWidgets, wrappers };
}
