import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLabel,
  buildSnippet,
  buildTemplate,
  escapeSnippet,
  hasTabstops,
  reindentForNesting,
} from '../../src/config/templateBuilder';

test('buildTemplate — simple widget field (default child), multi-line', () => {
  assert.equal(buildTemplate({ widget: 'Center' }), 'Center(\n  child: $WIDGET$,\n)');
});

test('buildTemplate — custom field', () => {
  assert.equal(
    buildTemplate({ widget: 'Scaffold', field: 'body' }),
    'Scaffold(\n  body: $WIDGET$,\n)',
  );
});

test('buildTemplate — named constructor (Text.rich) + suffix', () => {
  assert.equal(
    buildTemplate({ widget: 'InkWell.icon', field: 'child', snippetSuffix: 'onTap: $1' }),
    'InkWell.icon(\n  child: $WIDGET$,\n  onTap: $1,\n)',
  );
});

test('buildLabel — preserves the named constructor name', () => {
  assert.equal(buildLabel({ widget: 'Text.rich' }), 'Text.rich');
});

test('buildTemplate — builder field default signature', () => {
  assert.equal(
    buildTemplate({ widget: 'Builder', field: 'builder', fieldType: 'builder' }),
    'Builder(\n  builder: (context) => $WIDGET$,\n)',
  );
});

test('buildTemplate — builder custom signature', () => {
  assert.equal(
    buildTemplate({
      widget: 'LayoutBuilder',
      field: 'builder',
      fieldType: 'builder',
      builderSignature: '(context, constraints)',
    }),
    'LayoutBuilder(\n  builder: (context, constraints) => $WIDGET$,\n)',
  );
});

test('buildTemplate — snippetSuffix added on its own line', () => {
  assert.equal(
    buildTemplate({ widget: 'InkWell', field: 'child', snippetSuffix: 'onTap: $1' }),
    'InkWell(\n  child: $WIDGET$,\n  onTap: $1,\n)',
  );
});

test('buildTemplate — raw template takes priority', () => {
  const raw = { widget: 'None', template: 'Padding(padding: x, child: $WIDGET$,)' };
  assert.equal(buildTemplate(raw), 'Padding(padding: x, child: $WIDGET$,)');
});

test('buildTemplate — raw template without $WIDGET$ is rejected (undefined without widget)', () => {
  assert.equal(buildTemplate({ template: 'Foo(child: bar)' }), undefined);
});

test('buildTemplate — neither widget nor valid template → undefined', () => {
  assert.equal(buildTemplate({}), undefined);
  assert.equal(buildTemplate({ field: 'child' }), undefined);
});

test('buildLabel — label > widget > template identifier', () => {
  assert.equal(buildLabel({ label: 'Custom', widget: 'Foo' }), 'Custom');
  assert.equal(buildLabel({ widget: 'Center' }), 'Center');
  assert.equal(buildLabel({ template: 'Padding(child: $WIDGET$)' }), 'Padding');
  assert.equal(buildLabel({}), undefined);
});

test('escapeSnippet — escapes $, } and \\', () => {
  assert.equal(escapeSnippet("Text('\${x}')"), "Text('\\\${x\\}')");
  assert.equal(escapeSnippet('a\\b'), 'a\\\\b');
});

test('buildSnippet — escaped widget text replaces $WIDGET$, tabstop preserved', () => {
  assert.equal(
    buildSnippet('InkWell(child: $WIDGET$, onTap: $1,)', "Text('hi')"),
    "InkWell(child: Text('hi'), onTap: $1,)",
  );
});

test('buildSnippet — a $ in the widget text is not mistaken for a tabstop (escaped)', () => {
  // If the existing widget contains interpolation, the snippet engine must not break.
  assert.equal(buildSnippet('A(child: $WIDGET$,)', "Text('\${v}')"), "A(child: Text('\\\${v\\}'),)");
});

test('buildSnippet — named ctor variant kept as a placeholder (${1:md})', () => {
  const out = buildSnippet('Padding.${1:md}(child: $WIDGET$,)', "Text('x')");
  assert.equal(out, "Padding.${1:md}(child: Text('x'),)");
  assert.equal(hasTabstops(out), true); // has a placeholder → auto-format is skipped
});

test('reindentForNesting — single-line widget is unchanged', () => {
  assert.equal(reindentForNesting("Text('x')", '    ', '  '), "Text('x')");
});

test('reindentForNesting — continuation lines lose the base indent and gain one level', () => {
  // base indent 4 spaces, unit 2 spaces; the widget is a Column (child line at base+2)
  const widget = ['Column(', '      children: [],', '    )'].join('\n');
  const out = reindentForNesting(widget, '    ', '  ');
  // children: 6 - 4 + 2 = 4 ; closing ')': 4 - 4 + 2 = 2
  assert.equal(out, ['Column(', '    children: [],', '  )'].join('\n'));
});

test('reindentForNesting — blank line stays blank', () => {
  const widget = ['A(', '', '    b: 1,', '  )'].join('\n');
  const out = reindentForNesting(widget, '  ', '  ');
  assert.equal(out, ['A(', '', '    b: 1,', '  )'].join('\n'));
});

test('hasTabstops — detects template tabstops, ignores escaped ones', () => {
  assert.equal(hasTabstops('InkWell(child: x, onTap: $1,)'), true);
  assert.equal(hasTabstops('Builder(builder: (context) => x,)'), false);
  assert.equal(hasTabstops('A(child: Text(\'\\$money\'),)'), false);
  assert.equal(hasTabstops('Foo(${1:default})'), true);
});
