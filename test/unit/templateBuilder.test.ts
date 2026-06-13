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

test('buildTemplate — basit widget alanı (varsayılan child), çok satırlı', () => {
  assert.equal(buildTemplate({ widget: 'Center' }), 'Center(\n  child: $WIDGET$,\n)');
});

test('buildTemplate — özel field', () => {
  assert.equal(
    buildTemplate({ widget: 'Scaffold', field: 'body' }),
    'Scaffold(\n  body: $WIDGET$,\n)',
  );
});

test('buildTemplate — named constructor (MxButton.icon) + suffix', () => {
  assert.equal(
    buildTemplate({ widget: 'MxButton.icon', field: 'child', snippetSuffix: 'onTap: $1' }),
    'MxButton.icon(\n  child: $WIDGET$,\n  onTap: $1,\n)',
  );
});

test('buildLabel — named constructor adını korur', () => {
  assert.equal(buildLabel({ widget: 'MxButton.filled' }), 'MxButton.filled');
});

test('buildTemplate — builder alanı varsayılan imza', () => {
  assert.equal(
    buildTemplate({ widget: 'MxLayout', field: 'builder', fieldType: 'builder' }),
    'MxLayout(\n  builder: (context) => $WIDGET$,\n)',
  );
});

test('buildTemplate — builder özel imza', () => {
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

test('buildTemplate — snippetSuffix ayrı satıra eklenir', () => {
  assert.equal(
    buildTemplate({ widget: 'MxButton', field: 'child', snippetSuffix: 'onTap: $1' }),
    'MxButton(\n  child: $WIDGET$,\n  onTap: $1,\n)',
  );
});

test('buildTemplate — ham template önceliklidir', () => {
  const raw = { widget: 'Yok', template: 'Padding(padding: x, child: $WIDGET$,)' };
  assert.equal(buildTemplate(raw), 'Padding(padding: x, child: $WIDGET$,)');
});

test('buildTemplate — $WIDGET$ içermeyen ham template reddedilir (widget yoksa undefined)', () => {
  assert.equal(buildTemplate({ template: 'Foo(child: bar)' }), undefined);
});

test('buildTemplate — ne widget ne geçerli template → undefined', () => {
  assert.equal(buildTemplate({}), undefined);
  assert.equal(buildTemplate({ field: 'child' }), undefined);
});

test('buildLabel — label > widget > template identifier', () => {
  assert.equal(buildLabel({ label: 'Özel', widget: 'Foo' }), 'Özel');
  assert.equal(buildLabel({ widget: 'MxButton' }), 'MxButton');
  assert.equal(buildLabel({ template: 'Padding(child: $WIDGET$)' }), 'Padding');
  assert.equal(buildLabel({}), undefined);
});

test('escapeSnippet — $, } ve \\ kaçışlanır', () => {
  assert.equal(escapeSnippet("Text('\${x}')"), "Text('\\\${x\\}')");
  assert.equal(escapeSnippet('a\\b'), 'a\\\\b');
});

test('buildSnippet — $WIDGET$ yerine kaçışlanmış widget metni, tabstop korunur', () => {
  assert.equal(
    buildSnippet('MxButton(child: $WIDGET$, onTap: $1,)', "Text('hi')"),
    "MxButton(child: Text('hi'), onTap: $1,)",
  );
});

test('buildSnippet — widget metnindeki $ tabstop sanılmaz (kaçışlanır)', () => {
  // Mevcut widget bir interpolation içeriyorsa snippet motoru bozulmamalı.
  assert.equal(buildSnippet('A(child: $WIDGET$,)', "Text('\${v}')"), "A(child: Text('\\\${v\\}'),)");
});

test('buildSnippet — named ctor varyantı placeholder olarak korunur (${1:md})', () => {
  const out = buildSnippet('MxPadding.${1:md}(child: $WIDGET$,)', "Text('x')");
  assert.equal(out, "MxPadding.${1:md}(child: Text('x'),)");
  assert.equal(hasTabstops(out), true); // placeholder var → auto-format atlanır
});

test('reindentForNesting — tek satırlı widget değişmez', () => {
  assert.equal(reindentForNesting("Text('x')", '    ', '  '), "Text('x')");
});

test('reindentForNesting — continuation satırları base sökülüp bir seviye eklenir', () => {
  // base indent 4 boşluk, unit 2 boşluk; widget bir Column (child satırı base+2'de)
  const widget = ['Column(', '      children: [],', '    )'].join('\n');
  const out = reindentForNesting(widget, '    ', '  ');
  // children: 6 - 4 + 2 = 4 ; kapanış )' : 4 - 4 + 2 = 2
  assert.equal(out, ['Column(', '    children: [],', '  )'].join('\n'));
});

test('reindentForNesting — boş satır boş kalır', () => {
  const widget = ['A(', '', '    b: 1,', '  )'].join('\n');
  const out = reindentForNesting(widget, '  ', '  ');
  assert.equal(out, ['A(', '', '    b: 1,', '  )'].join('\n'));
});

test('hasTabstops — template tabstopları algılar, kaçışlananları saymaz', () => {
  assert.equal(hasTabstops('MxButton(child: x, onTap: $1,)'), true);
  assert.equal(hasTabstops('MxLayout(builder: (context) => x,)'), false);
  assert.equal(hasTabstops('A(child: Text(\'\\$money\'),)'), false);
  assert.equal(hasTabstops('Foo(${1:default})'), true);
});
