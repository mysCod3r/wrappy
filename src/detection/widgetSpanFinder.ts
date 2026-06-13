/**
 * İmleçteki Flutter widget ifadesinin metin aralığını (span) bulan modül.
 *
 * Saf TypeScript — `vscode`'a bağımlı DEĞİLDİR; offset tabanlı çalışır, böylece
 * unit testlerden doğrudan çağrılabilir.
 *
 * Yaklaşım (heuristik / bracket-matching): Dart AST'si yerine, metni tek geçişte
 * tarayıp string/yorumları atlayarak "widget invocation head"lerini (büyük harfle
 * başlayan `Identifier(...)`) toplar; imleci içeren en küçük (en içteki) aralığı
 * seçer. Vakaların ~%95'ini karşılar. İleride gerçek AST (Dart analyzer) ile
 * değiştirilebilmesi için `WidgetSpanFinder` arayüzü ardına soyutlanmıştır.
 */

/** Bulunan widget ifadesinin yarı-açık metin aralığı `[start, end)` ve metni. */
export interface WidgetSpan {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** Widget span tespit stratejisi (heuristik veya ileride AST tabanlı). */
export interface WidgetSpanFinder {
  /**
   * @param text Tam doküman metni.
   * @param offset İmlecin karakter offset'i.
   * @param ignore Sarmalanmayacak (widget olmayan) constructor adları, örn. `EdgeInsets`.
   * @returns İmlecin **adının üzerinde olduğu** widget aralığı, yoksa `undefined`.
   */
  find(text: string, offset: number, ignore?: ReadonlySet<string>): WidgetSpan | undefined;
}

// --- Karakter sınıfı yardımcıları ---------------------------------------------

function isIdentStart(c: string | undefined): boolean {
  return c !== undefined && /[A-Za-z_$]/.test(c);
}

function isIdentPart(c: string | undefined): boolean {
  return c !== undefined && /[A-Za-z0-9_$]/.test(c);
}

function isWhitespace(c: string | undefined): boolean {
  return c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v';
}

/**
 * Widget adı gibi mi görünüyor? (UpperCamelCase ya da `_PrivateWidget`).
 * Bu, `print(...)`, `setState(...)` gibi küçük harfli fonksiyon çağrılarını eler.
 */
function looksLikeWidgetName(text: string, start: number): boolean {
  const c = text[start];
  if (c >= 'A' && c <= 'Z') {
    return true;
  }
  // _Private widget: alt çizgiden sonraki harf büyükse kabul.
  if (c === '_') {
    const next = text[start + 1];
    return next !== undefined && next >= 'A' && next <= 'Z';
  }
  return false;
}

// --- String / interpolation atlama --------------------------------------------

/** `text[i]`'nin (bir tırnak) ham (raw) string mi başlattığını belirler. */
function isRawStringStart(text: string, i: number): boolean {
  return text[i - 1] === 'r' && !isIdentPart(text[i - 2]);
}

/**
 * `text[start]`'taki tırnaktan başlayan string'i atlar (raw, üçlü tırnak, kaçış
 * ve `${...}` interpolasyonu dahil) ve string'ten SONRAKİ indeksi döner.
 */
function skipString(text: string, start: number, raw: boolean): number {
  const quote = text[start];
  const isTriple = text[start + 1] === quote && text[start + 2] === quote;
  const delim = isTriple ? quote.repeat(3) : quote;
  let i = start + delim.length;
  while (i < text.length) {
    if (!raw && text[i] === '\\') {
      i += 2;
      continue;
    }
    if (!raw && text[i] === '$' && text[i + 1] === '{') {
      i = skipInterpolation(text, i + 1);
      continue;
    }
    if (text.startsWith(delim, i)) {
      return i + delim.length;
    }
    i++;
  }
  return text.length;
}

/**
 * `${...}` interpolasyon gövdesini (kod modunda, iç içe süslü parantez ve
 * string'leri dikkate alarak) atlar; kapanan `}`'den SONRAKİ indeksi döner.
 * @param openBrace `{` karakterinin indeksi.
 */
function skipInterpolation(text: string, openBrace: number): number {
  let depth = 0;
  let i = openBrace;
  while (i < text.length) {
    const c = text[i];
    if (c === "'" || c === '"') {
      i = skipString(text, i, isRawStringStart(text, i));
      continue;
    }
    if (c === '{') {
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) {
        return i + 1;
      }
    }
    i++;
  }
  return text.length;
}

// --- Bracket eşleme -----------------------------------------------------------

/**
 * `text[openParen]`'daki `(`'in eşleşen `)`'ini bulur; string, yorum ve iç içe
 * `()[]{}` gruplarını atlar.
 * @returns Eşleşen `)`'in indeksi, yoksa `undefined`.
 */
function findMatchingParen(text: string, openParen: number): number | undefined {
  const stack: string[] = [];
  let i = openParen;
  while (i < text.length) {
    const c = text[i];

    // Yorumları atla.
    if (c === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i + 2);
      i = nl === -1 ? text.length : nl + 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? text.length : end + 2;
      continue;
    }

    // String'leri atla.
    if (c === "'" || c === '"') {
      i = skipString(text, i, isRawStringStart(text, i));
      continue;
    }

    if (c === '(') {
      stack.push(')');
    } else if (c === '[') {
      stack.push(']');
    } else if (c === '{') {
      stack.push('}');
    } else if (c === ')' || c === ']' || c === '}') {
      stack.pop();
      if (stack.length === 0) {
        return c === ')' ? i : undefined;
      }
    }
    i++;
  }
  return undefined;
}

/** Dengeli `<...>` jenerik argüman bloğunu atlar; `>`'den SONRAKİ indeksi döner. */
function skipAngleBrackets(text: string, openAngle: number): number | undefined {
  let depth = 0;
  let i = openAngle;
  while (i < text.length) {
    const c = text[i];
    if (c === '<') {
      depth++;
    } else if (c === '>') {
      depth--;
      if (depth === 0) {
        return i + 1;
      }
    } else if (c === ';' || c === '{' || c === '}') {
      // Jenerik argüman içinde olmaması gereken karakterler → bu bir karşılaştırma.
      return undefined;
    }
    i++;
  }
  return undefined;
}

function skipWhitespace(text: string, i: number): number {
  while (i < text.length && isWhitespace(text[i])) {
    i++;
  }
  return i;
}

/**
 * `identEnd`'de biten bir identifier'ın bir "invocation head" olup olmadığını
 * kontrol eder: opsiyonel jenerik (`<...>`) ve adlandırılmış ctor (`.name`)
 * parçalarından sonra bir `(` geliyorsa onun indeksini döner.
 * @returns Açan `(`'in indeksi, yoksa `undefined`.
 */
function invocationOpenParen(text: string, identEnd: number): number | undefined {
  let i = skipWhitespace(text, identEnd);

  // Type üzerindeki jenerikler: Foo<int>.bar(...)
  if (text[i] === '<') {
    const after = skipAngleBrackets(text, i);
    if (after === undefined) {
      return undefined;
    }
    i = skipWhitespace(text, after);
  }

  // Adlandırılmış ctor / member zinciri: .name, .name<...> ...
  while (text[i] === '.' && isIdentStart(text[i + 1])) {
    i++;
    while (isIdentPart(text[i])) {
      i++;
    }
    i = skipWhitespace(text, i);
    if (text[i] === '<') {
      const after = skipAngleBrackets(text, i);
      if (after === undefined) {
        return undefined;
      }
      i = skipWhitespace(text, after);
    }
  }

  return text[i] === '(' ? i : undefined;
}

/** İlk önemli (boşluk olmayan) önceki karakter. */
function prevNonWhitespaceChar(text: string, idx: number): string | undefined {
  let i = idx - 1;
  while (i >= 0 && isWhitespace(text[i])) {
    i--;
  }
  return i >= 0 ? text[i] : undefined;
}

interface InvocationHead {
  /** Baş identifier'ın (type adı) başlangıç offset'i. */
  readonly identStart: number;
  /** Çağrının açan `(` offset'i. `[identStart, openParen]` "head" bölgesidir. */
  readonly openParen: number;
  /** Baş identifier (type adı), örn. `MxButton`. Ignore kontrolü için. */
  readonly name: string;
}

/**
 * Metni tek geçişte tarayarak (string/yorum atlanarak) tüm widget invocation
 * head'lerini toplar.
 */
function collectHeads(text: string): InvocationHead[] {
  const heads: InvocationHead[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];

    if (c === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i + 2);
      i = nl === -1 ? text.length : nl + 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? text.length : end + 2;
      continue;
    }
    if (c === "'" || c === '"') {
      i = skipString(text, i, isRawStringStart(text, i));
      continue;
    }

    if (isIdentStart(c)) {
      const start = i;
      i++;
      while (i < text.length && isIdentPart(text[i])) {
        i++;
      }
      const end = i;

      // Member erişimi (`.name`) bir baş değildir; type adından başlamalıyız.
      const precededByDot = prevNonWhitespaceChar(text, start) === '.';
      if (!precededByDot && looksLikeWidgetName(text, start)) {
        const openParen = invocationOpenParen(text, end);
        if (openParen !== undefined) {
          heads.push({ identStart: start, openParen, name: text.slice(start, end) });
        }
      }
      continue;
    }

    i++;
  }
  return heads;
}

/**
 * Heuristik (AST'siz) widget span tespiti.
 */
export class HeuristicWidgetSpanFinder implements WidgetSpanFinder {
  public find(text: string, offset: number, ignore?: ReadonlySet<string>): WidgetSpan | undefined {
    let best: WidgetSpan | undefined;
    let bestHeadLength = Number.POSITIVE_INFINITY;

    for (const head of collectHeads(text)) {
      // Sadece imleç widget'ın "head"i (ad + jenerik + named-ctor, açan `(`'e
      // kadar) üzerindeyse teklif et. Böylece argümanların arasında/boşlukta
      // ya da çevreleyen başka bir ifadenin içinde olunca aksiyon üretilmez.
      if (offset < head.identStart || offset > head.openParen) {
        continue;
      }

      // Widget olmayan, bilinen constructor'ları (EdgeInsets, TextStyle, ...) atla.
      if (ignore?.has(head.name)) {
        continue;
      }

      const close = findMatchingParen(text, head.openParen);
      if (close === undefined) {
        continue;
      }
      const start = head.identStart;
      const end = close + 1;

      // Head bölgeleri çakışmaz ama güvenlik için en içteki (en kısa) head'i seç.
      const headLength = head.openParen - start;
      if (headLength < bestHeadLength) {
        bestHeadLength = headLength;
        best = { start, end, text: text.slice(start, end) };
      }
    }

    return best;
  }
}
