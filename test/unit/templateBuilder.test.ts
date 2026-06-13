import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTemplate, buildLabel, buildTemplate } from '../../src/config/templateBuilder';

test('buildTemplate — basit widget alanı (varsayılan child)', () => {
  assert.equal(buildTemplate({ widget: 'Center' }), 'Center(child: $WIDGET$,)');
});

test('buildTemplate — özel field', () => {
  assert.equal(buildTemplate({ widget: 'Scaffold', field: 'body' }), 'Scaffold(body: $WIDGET$,)');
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

test('applyTemplate — tüm $WIDGET$ yerine widget metni konur', () => {
  assert.equal(
    applyTemplate('Center(child: $WIDGET$,)', "Text('hi')"),
    "Center(child: Text('hi'),)",
  );
});

test('applyTemplate — birden fazla $WIDGET$ değiştirilir', () => {
  assert.equal(applyTemplate('$WIDGET$ + $WIDGET$', 'X'), 'X + X');
});

test('applyTemplate — widget metnindeki $ regex sorunu yaratmaz', () => {
  assert.equal(applyTemplate('A($WIDGET$)', "Text('\$x')"), "A(Text('\$x'))");
});
