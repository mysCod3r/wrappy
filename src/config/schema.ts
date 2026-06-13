/**
 * Config şema tipleri ve sabitleri.
 *
 * Bu dosya `vscode` API'sine bağımlı DEĞİLDİR; saf TypeScript'tir, böylece unit
 * testlerden doğrudan import edilebilir.
 */

/** Template içinde mevcut widget'ın yerine geçecek placeholder. */
export const WIDGET_PLACEHOLDER = '$WIDGET$';

/** Settings namespace'i (VS Code configuration bölümü). */
export const CONFIG_SECTION = 'wrappy';

/** Settings anahtarları. */
export const CONFIG_KEYS = {
  wrappers: 'wrappers',
  titlePrefix: 'titlePrefix',
  formatAfterWrap: 'formatAfterWrap',
  ignoreWidgets: 'ignoreWidgets',
} as const;

/**
 * Büyük harfle başlayan ama widget OLMAYAN, yaygın Flutter constructor/değer
 * tipleri. İmleç bunların üzerindeyken wrap teklif edilmez. Kullanıcı
 * `wrappy.ignoreWidgets` ile bu listeyi genişletebilir.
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

/** Aksiyon başlığı varsayılan öneki. */
export const DEFAULT_TITLE_PREFIX = 'Wrap with ';

/** Sarmalama sonrası "Format Document" tetikleme varsayılanı. */
export const DEFAULT_FORMAT_AFTER_WRAP = true;

/** Builder alanı varsayılan imzası. */
export const DEFAULT_BUILDER_SIGNATURE = '(context)';

/** Hedef alanın bir widget mı yoksa builder fonksiyonu mu beklediği. */
export type FieldType = 'widget' | 'builder';

export const FIELD_TYPES: readonly FieldType[] = ['widget', 'builder'];

/**
 * Kullanıcının settings'te yazdığı ham sarmalayıcı tanımı.
 * Tüm alanlar opsiyonel/serbest olabilir; doğrulama `configReader` içinde yapılır.
 */
export interface RawWrapperConfig {
  /** Sarmalayıcı widget adı, örn. "MxButton". `template` yoksa zorunlu. */
  widget?: string;
  /** Hedef alan adı, örn. "child", "body", "builder". Varsayılan "child". */
  field?: string;
  /** Alan tipi. Varsayılan "widget". */
  fieldType?: FieldType;
  /** `fieldType: "builder"` için imza, örn. "(context)". */
  builderSignature?: string;
  /** Hedef alandan sonra eklenecek ek argümanlar, örn. "onTap: $1". */
  snippetSuffix?: string;
  /** Ham snippet template (varsa structured alanların yerine kullanılır). `$WIDGET$` içermeli. */
  template?: string;
  /** Menüde gösterilecek özel etiket (yoksa widget adından üretilir). */
  label?: string;
}

/**
 * Doğrulanmış ve normalize edilmiş sarmalayıcı tanımı.
 * Her geçerli entry, çalışma zamanında bir `$WIDGET$` içeren template'e indirgenir.
 */
export interface WrapperDefinition {
  /** Menüde gösterilecek etiket (titlePrefix hariç). */
  readonly label: string;
  /** `$WIDGET$` placeholder'ı içeren, snippet olarak uygulanacak template. */
  readonly template: string;
}

/** Çözümlenmiş, kullanıma hazır config. */
export interface WrappyConfig {
  readonly titlePrefix: string;
  readonly formatAfterWrap: boolean;
  /** Wrap teklif edilmeyecek constructor adları (varsayılanlar + kullanıcı eklemeleri). */
  readonly ignoredWidgets: ReadonlySet<string>;
  readonly wrappers: readonly WrapperDefinition[];
}
