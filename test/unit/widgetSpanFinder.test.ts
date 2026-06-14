import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HeuristicWidgetSpanFinder } from '../../src/detection/widgetSpanFinder';

const finder = new HeuristicWidgetSpanFinder();

/** Places the cursor at the first occurrence of `marker` and returns the span text. */
function spanAtMarker(text: string, marker: string): string | undefined {
  const offset = text.indexOf(marker);
  assert.ok(offset >= 0, `marker not found: ${marker}`);
  return finder.find(text, offset)?.text;
}

test('simple widget — whole expression when on the name', () => {
  const text = `Text('hi')`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('hi')`);
});

test('head-only: no offer when the cursor is AFTER the closing paren', () => {
  const text = `Text('hi')`;
  assert.equal(finder.find(text, text.length), undefined);
});

test('head-only: offered when the cursor is on the opening paren (right after the name)', () => {
  const text = `Text('hi')`;
  assert.equal(finder.find(text, 4)?.text, `Text('hi')`); // position of '('
});

test('head-only: no offer when the cursor is between arguments (not on a widget name)', () => {
  const text = `Column(children: [Text('a'), Text('b')])`;
  // inside the 'children' argument, in whitespace after a comma:
  const offset = text.indexOf(', Text') + 1;
  assert.equal(finder.find(text, offset), undefined);
});

test('head-only: no offer when the cursor is not on any widget name', () => {
  const text = `Padding(\n  padding: EdgeInsets.all(8),\n  child: Text('x'),\n)`;
  const offset = text.indexOf('padding:'); // an argument name, not a widget
  assert.equal(finder.find(text, offset), undefined);
});

test('nested — outer widget name wraps the outer expression', () => {
  const text = `Center(child: Text('hi'))`;
  assert.equal(spanAtMarker(text, 'Center'), `Center(child: Text('hi'))`);
});

test('nested — inner widget name picks the innermost expression', () => {
  const text = `Center(child: Text('hi'))`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('hi')`);
});

test('deep nesting — innermost is picked', () => {
  const text = `A(child: B(child: C()))`;
  assert.equal(spanAtMarker(text, 'C()'), `C()`);
  assert.equal(spanAtMarker(text, 'B('), `B(child: C())`);
  assert.equal(spanAtMarker(text, 'A('), text);
});

test('named arguments + trailing comma preserved', () => {
  const text = `Column(children: [Text('a'), Text('b')],)`;
  assert.equal(spanAtMarker(text, 'Column'), text);
});

test('a paren inside a string does not break the span end', () => {
  const text = `Text('a (b) c')`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('a (b) c')`);
});

test('function call / paren inside a string interpolation', () => {
  const text = "Text('val: \${compute(1, 2)}')";
  assert.equal(spanAtMarker(text, 'Text'), text);
});

test('widget with generic arguments', () => {
  const text = `FutureBuilder<int>(builder: (c, s) => Text('x'))`;
  assert.equal(spanAtMarker(text, 'FutureBuilder'), text);
});

test('named constructor (Text.rich)', () => {
  const text = `Text.rich(TextSpan(text: 'x'))`;
  assert.equal(spanAtMarker(text, 'Text.rich'), text);
});

test('multi-line widget', () => {
  const text = ['Padding(', "  padding: EdgeInsets.all(8),", "  child: Text('hi'),", ')'].join('\n');
  assert.equal(spanAtMarker(text, 'Padding'), text);
});

test('a lowercase function call is not treated as a widget', () => {
  const text = `print('hi')`;
  assert.equal(finder.find(text, text.indexOf('print')), undefined);
});

test('undefined for a non-widget expression', () => {
  const text = `var x = 1 + 2;`;
  assert.equal(finder.find(text, text.indexOf('x')), undefined);
});

test('a _Private widget name is accepted', () => {
  const text = `_MyWidget(child: Text('x'))`;
  assert.equal(spanAtMarker(text, '_MyWidget'), text);
});

test('widget preceded by const — only the widget expression (without const)', () => {
  const text = `const Text('hi')`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('hi')`);
});

test('ignore: a non-widget constructor (EdgeInsets) is skipped', () => {
  const text = `EdgeInsets.all(8)`;
  const ignore = new Set(['EdgeInsets']);
  assert.equal(finder.find(text, text.indexOf('EdgeInsets'), ignore), undefined);
});

test('ignore: even if the inner expression is ignored, the outer widget is offered', () => {
  const text = `Padding(padding: EdgeInsets.all(8), child: Text('x'))`;
  const ignore = new Set(['EdgeInsets']);
  // cursor on the Padding name → Padding is offered
  assert.equal(finder.find(text, 0, ignore)?.text, text);
  // cursor on the EdgeInsets name → no offer (ignored)
  assert.equal(finder.find(text, text.indexOf('EdgeInsets'), ignore), undefined);
});

test('ignore: without an ignore set, EdgeInsets matches (pure finder behavior)', () => {
  const text = `EdgeInsets.all(8)`;
  assert.equal(finder.find(text, 0)?.text, text);
});
