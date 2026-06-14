/**
 * Reads, validates and normalizes the `wrappy.*` config from VS Code settings.
 *
 * This file depends on the `vscode` API; the pure validation logic is isolated in
 * `validateWrappers` so it can be called from tests without vscode.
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

/** A warning produced during validation, surfaced to the user / logs. */
export interface ValidationWarning {
  readonly index: number;
  readonly message: string;
}

export interface ValidationResult {
  readonly wrappers: WrapperDefinition[];
  readonly warnings: ValidationWarning[];
}

/**
 * Validates the raw `wrappers` array and reduces it to `WrapperDefinition[]`.
 * Invalid entries are skipped and recorded in `warnings` (no crash).
 *
 * Pure function — does not depend on `vscode`.
 */
export function validateWrappers(rawValue: unknown): ValidationResult {
  const wrappers: WrapperDefinition[] = [];
  const warnings: ValidationWarning[] = [];

  if (rawValue === undefined || rawValue === null) {
    return { wrappers, warnings };
  }

  if (!Array.isArray(rawValue)) {
    warnings.push({ index: -1, message: `'wrappers' must be an array, got: ${typeof rawValue}` });
    return { wrappers, warnings };
  }

  rawValue.forEach((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      warnings.push({ index, message: 'entry must be an object; skipped' });
      return;
    }

    const raw = entry as RawWrapperConfig;
    const template = buildTemplate(raw);
    if (!template) {
      warnings.push({
        index,
        message: "invalid: 'widget' (or a 'template' containing '$WIDGET$') is required; skipped",
      });
      return;
    }

    const label = buildLabel(raw);
    if (!label) {
      warnings.push({ index, message: 'could not derive a label; skipped' });
      return;
    }

    wrappers.push({ label, template });
  });

  return { wrappers, warnings };
}

/**
 * Resolves the `wrappy` config for the given editor/document scope.
 * VS Code naturally applies the workspace > global precedence itself.
 *
 * @param scope Document URI to resolve precedence correctly (optional).
 * @param onWarning Callback for validation warnings (logging).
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
