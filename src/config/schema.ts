/**
 * Config schema types and constants.
 *
 * This file does NOT depend on the `vscode` API; it is plain TypeScript so it
 * can be imported directly from unit tests.
 */

/** Placeholder that the existing widget replaces inside a template. */
export const WIDGET_PLACEHOLDER = '$WIDGET$';

/** Settings namespace (VS Code configuration section). */
export const CONFIG_SECTION = 'wrappy';

/** Settings keys. */
export const CONFIG_KEYS = {
  wrappers: 'wrappers',
  titlePrefix: 'titlePrefix',
  formatAfterWrap: 'formatAfterWrap',
  ignoreWidgets: 'ignoreWidgets',
} as const;

/**
 * Common Flutter constructor/value types that start with an uppercase letter but
 * are NOT widgets. Wrap is not offered when the cursor is on one of these. Users
 * can extend this list via `wrappy.ignoreWidgets`.
 */
export const DEFAULT_IGNORED_WIDGETS: readonly string[] = [
  'EdgeInsets',
  'EdgeInsetsDirectional',
  'EdgeInsetsGeometry',
  'TextStyle',
  'TextSpan',
  'TextTheme',
  'TextPainter',
  'Color',
  'Colors',
  'ColorScheme',
  'Duration',
  'Curve',
  'Curves',
  'Tween',
  'Offset',
  'Size',
  'Rect',
  'Radius',
  'BorderRadius',
  'BorderRadiusDirectional',
  'Border',
  'BorderSide',
  'BoxDecoration',
  'BoxConstraints',
  'BoxShadow',
  'Shadow',
  'LinearGradient',
  'RadialGradient',
  'SweepGradient',
  'Alignment',
  'AlignmentDirectional',
  'FractionalOffset',
  'Matrix4',
  'Key',
  'ValueKey',
  'ObjectKey',
  'UniqueKey',
  'GlobalKey',
  'ThemeData',
  'IconThemeData',
  'Locale',
  'TimeOfDay',
  'DateTime',
  'Uri',
  'TextEditingController',
  'ScrollController',
  'FocusNode',
];

/** Default prefix for action titles. */
export const DEFAULT_TITLE_PREFIX = 'Wrap with ';

/** Default for triggering "Format Document" after a wrap. */
export const DEFAULT_FORMAT_AFTER_WRAP = true;

/** Default builder field signature. */
export const DEFAULT_BUILDER_SIGNATURE = '(context)';

/** Whether the target field expects a widget or a builder function. */
export type FieldType = 'widget' | 'builder';

export const FIELD_TYPES: readonly FieldType[] = ['widget', 'builder'];

/**
 * Raw wrapper definition as written by the user in settings.
 * All fields may be optional/free-form; validation happens in `configReader`.
 */
export interface RawWrapperConfig {
  /** Wrapper widget name, e.g. "Center". Required when no `template` is given. */
  widget?: string;
  /** Target field name, e.g. "child", "body", "builder". Defaults to "child". */
  field?: string;
  /** Field type. Defaults to "widget". */
  fieldType?: FieldType;
  /** Signature for `fieldType: "builder"`, e.g. "(context)". */
  builderSignature?: string;
  /** Extra arguments appended after the target field, e.g. "onTap: $1". */
  snippetSuffix?: string;
  /** Raw snippet template (used instead of the structured fields when present). Must contain `$WIDGET$`. */
  template?: string;
  /** Custom label shown in the menu (derived from the widget name when omitted). */
  label?: string;
}

/**
 * Validated and normalized wrapper definition.
 * Every valid entry is reduced to a template containing `$WIDGET$` at runtime.
 */
export interface WrapperDefinition {
  /** Label shown in the menu (without the titlePrefix). */
  readonly label: string;
  /** Template containing the `$WIDGET$` placeholder, applied as a snippet. */
  readonly template: string;
}

/** Resolved, ready-to-use config. */
export interface WrappyConfig {
  readonly titlePrefix: string;
  readonly formatAfterWrap: boolean;
  /** Constructor names for which wrap is not offered (defaults + user additions). */
  readonly ignoredWidgets: ReadonlySet<string>;
  readonly wrappers: readonly WrapperDefinition[];
}
