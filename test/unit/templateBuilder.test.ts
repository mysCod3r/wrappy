import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLabel,
  buildSnippet,
  buildTemplate,
  escapeSnippet,
  hasTabstops,
} from '../../src/config/templateBuilder';

test('buildTemplate — basit widget alanı (varsayılan child)', () => {
  assert.equal(buildTemplate({ widget: 'Center' }), 'Center(child: $WIDGET$,)');
});

test('buildTemplate — özel field', () => {
  assert.equal(buildTemplate({ widget: 'Scaffold', field: 'body' }), 'Scaffold(body: $WIDGET$,)');
});

test('buildTemplate — named constructor (MxButton.icon)', () => {
  assert.equal(
    buildTemplate({ widget: 'MxButton.icon', field: 'child', snippetSuffix: 'onTap: $1' }),
    'MxButton.icon(child: $WIDGET$, onTap: $1,)',
  );
});

test('buildLabel — named constructor adını korur', () => {
  assert.equal(buildLabel({ widget: 'MxButton.filled' }), 'MxButton.filled');
});

test('buildTemplate — builder alanı varsayılan imza', () => {
  assert.equal(
    buildTemplate({ widget: 'MxLayout', field: 'builder', fieldType: 'builder' }),
    'MxLayout(builder: (context) => $WIDGET$,)',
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
    'LayoutBuilder(builder: (context, constraints) => $WIDGET$,)',
  );
});

test('buildTemplate — snippetSuffix ek argüman olarak eklenir', () => {
  assert.equal(
    buildTemplate({ widget: 'MxButton', field: 'child', snippetSuffix: 'onTap: $1' }),
    'MxButton(child: $WIDGET$, onTap: $1,)',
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

test('hasTabstops — template tabstopları algılar, kaçışlananları saymaz', () => {
  assert.equal(hasTabstops('MxButton(child: x, onTap: $1,)'), true);
  assert.equal(hasTabstops('MxLayout(builder: (context) => x,)'), false);
  assert.equal(hasTabstops('A(child: Text(\'\\$money\'),)'), false);
  assert.equal(hasTabstops('Foo(${1:default})'), true);
});
