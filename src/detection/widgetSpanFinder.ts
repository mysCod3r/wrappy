/**
 * Module that finds the text span of the Flutter widget expression under the cursor.
 *
 * Plain TypeScript — does NOT depend on `vscode`; it works on offsets so it can be
 * called directly from unit tests.
 *
 * Approach (heuristic / bracket-matching): instead of a Dart AST, it scans the text
 * in a single pass, skipping strings/comments, and collects "widget invocation
 * heads" (an uppercase-initial `Identifier(...)`); it then picks the head the cursor
 * is on. Covers ~95% of cases. Abstracted behind the `WidgetSpanFinder` interface so
 * it can later be swapped for a real AST (Dart analyzer).
 */

/** The half-open text span `[start, end)` of the found widget expression, plus its text. */
export interface WidgetSpan {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** Widget span detection strategy (heuristic, or AST-based in the future). */
export interface WidgetSpanFinder {
  /**
   * @param text The full document text.
   * @param offset The cursor's character offset.
   * @param ignore Non-widget constructor names that should not be wrapped, e.g. `EdgeInsets`.
   * @returns The widget span whose **name** the cursor is on, or `undefined`.
   */
  find(text: string, offset: number, ignore?: ReadonlySet<string>): WidgetSpan | undefined;
}

// --- Character-class helpers --------------------------------------------------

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
 * Does this look like a widget name? (UpperCamelCase or `_PrivateWidget`.)
 * This filters out lowercase function calls like `print(...)`, `setState(...)`.
 */
function looksLikeWidgetName(text: string, start: number): boolean {
  const c = text[start];
  if (c >= 'A' && c <= 'Z') {
    return true;
  }
  // _Private widget: accepted if the letter after the underscore is uppercase.
  if (c === '_') {
    const next = text[start + 1];
    return next !== undefined && next >= 'A' && next <= 'Z';
  }
  return false;
}

// --- String / interpolation skipping ------------------------------------------

/** Determines whether `text[i]` (a quote) starts a raw string. */
function isRawStringStart(text: string, i: number): boolean {
  return text[i - 1] === 'r' && !isIdentPart(text[i - 2]);
}

/**
 * Skips the string starting at the quote `text[start]` (handling raw, triple-quote,
 * escapes and `${...}` interpolation) and returns the index AFTER the string.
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
 * Skips a `${...}` interpolation body (in code mode, accounting for nested braces
 * and strings); returns the index AFTER the closing `}`.
 * @param openBrace The index of the `{` character.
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

// --- Bracket matching ---------------------------------------------------------

/**
 * Finds the matching `)` for the `(` at `text[openParen]`, skipping strings,
 * comments and nested `()[]{}` groups.
 * @returns The index of the matching `)`, or `undefined`.
 */
function findMatchingParen(text: string, openParen: number): number | undefined {
  const stack: string[] = [];
  let i = openParen;
  while (i < text.length) {
    const c = text[i];

    // Skip comments.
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

    // Skip strings.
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

/** Skips a balanced `<...>` generic-argument block; returns the index AFTER the `>`. */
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
      // Characters that should not appear inside generic arguments → this is a comparison.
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
 * Checks whether the identifier ending at `identEnd` is an "invocation head":
 * if a `(` follows the optional generics (`<...>`) and named-constructor (`.name`)
 * parts, returns its index.
 * @returns The index of the opening `(`, or `undefined`.
 */
function invocationOpenParen(text: string, identEnd: number): number | undefined {
  let i = skipWhitespace(text, identEnd);

  // Generics on the type: Foo<int>.bar(...)
  if (text[i] === '<') {
    const after = skipAngleBrackets(text, i);
    if (after === undefined) {
      return undefined;
    }
    i = skipWhitespace(text, after);
  }

  // Named ctor / member chain: .name, .name<...> ...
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

/** The first significant (non-whitespace) preceding character. */
function prevNonWhitespaceChar(text: string, idx: number): string | undefined {
  let i = idx - 1;
  while (i >= 0 && isWhitespace(text[i])) {
    i--;
  }
  return i >= 0 ? text[i] : undefined;
}

interface InvocationHead {
  /** Start offset of the head identifier (the type name). */
  readonly identStart: number;
  /** Offset of the call's opening `(`. `[identStart, openParen]` is the "head" region. */
  readonly openParen: number;
  /** The head identifier (type name), e.g. `Center`. Used for the ignore check. */
  readonly name: string;
}

/**
 * Scans the text in a single pass (skipping strings/comments) and collects all
 * widget invocation heads.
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

      // Member access (`.name`) is not a head; we must start from the type name.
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
 * Heuristic (AST-free) widget span detection.
 */
export class HeuristicWidgetSpanFinder implements WidgetSpanFinder {
  public find(text: string, offset: number, ignore?: ReadonlySet<string>): WidgetSpan | undefined {
    let best: WidgetSpan | undefined;
    let bestHeadLength = Number.POSITIVE_INFINITY;

    for (const head of collectHeads(text)) {
      // Only offer when the cursor is on the widget's "head" (name + generics +
      // named-ctor, up to the opening `(`). This avoids producing an action when
      // the cursor is between arguments / in whitespace / inside another expression.
      if (offset < head.identStart || offset > head.openParen) {
        continue;
      }

      // Skip known non-widget constructors (EdgeInsets, TextStyle, ...).
      if (ignore?.has(head.name)) {
        continue;
      }

      const close = findMatchingParen(text, head.openParen);
      if (close === undefined) {
        continue;
      }
      const start = head.identStart;
      const end = close + 1;

      // Head regions do not overlap, but pick the innermost (shortest) head to be safe.
      const headLength = head.openParen - start;
      if (headLength < bestHeadLength) {
        bestHeadLength = headLength;
        best = { start, end, text: text.slice(start, end) };
      }
    }

    return best;
  }
}
