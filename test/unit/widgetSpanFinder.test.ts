import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HeuristicWidgetSpanFinder } from '../../src/detection/widgetSpanFinder';

const finder = new HeuristicWidgetSpanFinder();

/** İmleci `marker` substring'inin ilk geçişine konumlayıp span metnini döner. */
function spanAtMarker(text: string, marker: string): string | undefined {
  const offset = text.indexOf(marker);
  assert.ok(offset >= 0, `marker bulunamadı: ${marker}`);
  return finder.find(text, offset)?.text;
}

test('basit widget — ad üzerindeyken tüm ifade', () => {
  const text = `Text('hi')`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('hi')`);
});

test('imleç ifadenin tam sonunda (kapanan parantezden sonra)', () => {
  const text = `Text('hi')`;
  assert.equal(finder.find(text, text.length)?.text, `Text('hi')`);
});

test('nested — dış widget adında dış ifadeyi sarmalar', () => {
  const text = `Center(child: Text('hi'))`;
  assert.equal(spanAtMarker(text, 'Center'), `Center(child: Text('hi'))`);
});

test('nested — iç widget adında en içteki ifadeyi seçer', () => {
  const text = `Center(child: Text('hi'))`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('hi')`);
});

test('derin nesting — en içteki seçilir', () => {
  const text = `A(child: B(child: C()))`;
  assert.equal(spanAtMarker(text, 'C()'), `C()`);
  assert.equal(spanAtMarker(text, 'B('), `B(child: C())`);
  assert.equal(spanAtMarker(text, 'A('), text);
});

test('named arguments + trailing comma korunur', () => {
  const text = `Column(children: [Text('a'), Text('b')],)`;
  assert.equal(spanAtMarker(text, 'Column'), text);
});

test('string içindeki parantez span sonunu bozmaz', () => {
  const text = `Text('a (b) c')`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('a (b) c')`);
});

test('string interpolasyonu içindeki fonksiyon çağrısı/parantez', () => {
  const text = "Text('val: \${compute(1, 2)}')";
  assert.equal(spanAtMarker(text, 'Text'), text);
});

test('jenerik argümanlı widget', () => {
  const text = `FutureBuilder<int>(builder: (c, s) => Text('x'))`;
  assert.equal(spanAtMarker(text, 'FutureBuilder'), text);
});

test('adlandırılmış constructor (Text.rich)', () => {
  const text = `Text.rich(TextSpan(text: 'x'))`;
  assert.equal(spanAtMarker(text, 'Text.rich'), text);
});

test('çok satırlı widget', () => {
  const text = ['Padding(', "  padding: EdgeInsets.all(8),", "  child: Text('hi'),", ')'].join('\n');
  assert.equal(spanAtMarker(text, 'Padding'), text);
});

test('küçük harfli fonksiyon çağrısı widget sayılmaz', () => {
  const text = `print('hi')`;
  assert.equal(finder.find(text, text.indexOf('print')), undefined);
});

test('widget olmayan ifadede undefined', () => {
  const text = `var x = 1 + 2;`;
  assert.equal(finder.find(text, text.indexOf('x')), undefined);
});

test('_Private widget adı kabul edilir', () => {
  const text = `_MyWidget(child: Text('x'))`;
  assert.equal(spanAtMarker(text, '_MyWidget'), text);
});

test('const ile başlayan widget — sadece widget ifadesi (const hariç)', () => {
  const text = `const Text('hi')`;
  assert.equal(spanAtMarker(text, 'Text'), `Text('hi')`);
});
