import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

const TEST_PREFIX = 'WRAPPYTEST: ';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Geçici bir `.dart` dosyası oluşturup editörde açar (scheme: file). */
async function openDart(content: string): Promise<vscode.TextEditor> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrappy-'));
  const file = path.join(dir, 'sample.dart');
  fs.writeFileSync(file, content);
  const doc = await vscode.workspace.openTextDocument(file);
  return vscode.window.showTextDocument(doc);
}

/** Verilen offset'teki imleç için Wrappy'nin ürettiği aksiyon başlıklarını döner. */
async function wrappyActionTitlesAt(
  editor: vscode.TextEditor,
  offset: number,
): Promise<string[]> {
  const pos = editor.document.positionAt(offset);
  const actions = (await vscode.commands.executeCommand(
    'vscode.executeCodeActionProvider',
    editor.document.uri,
    new vscode.Range(pos, pos),
  )) as vscode.CodeAction[];
  return actions.map((a) => a.title).filter((t) => t.startsWith(TEST_PREFIX));
}

async function setWrappers(wrappers: unknown[]): Promise<void> {
  await vscode.workspace
    .getConfiguration('wrappy')
    .update('wrappers', wrappers, vscode.ConfigurationTarget.Global);
}

suite('wrappy integration', () => {
  suiteSetup(async () => {
    await vscode.extensions.getExtension('wrappy.wrappy')?.activate();
    await vscode.workspace
      .getConfiguration('wrappy')
      .update('titlePrefix', TEST_PREFIX, vscode.ConfigurationTarget.Global);
  });

  suiteTeardown(async () => {
    const config = vscode.workspace.getConfiguration('wrappy');
    await config.update('wrappers', undefined, vscode.ConfigurationTarget.Global);
    await config.update('titlePrefix', undefined, vscode.ConfigurationTarget.Global);
  });

  test('wrappy.wrap komutu widget ifadesini sarmalar', async () => {
    const source = "Text('hi')";
    const editor = await openDart(source);

    await vscode.commands.executeCommand('wrappy.wrap', {
      spanStart: 0,
      spanEnd: source.length,
      template: 'Center(child: $WIDGET$,)',
      format: false,
    });
    await delay(150);

    assert.match(editor.document.getText(), /Center\(child: Text\('hi'\),\)/);
  });

  test('imleç widget üzerindeyken yapılandırılmış sarmalayıcılar sunulur', async () => {
    await setWrappers([
      { widget: 'MxButton', field: 'child' },
      { widget: 'MxCard', field: 'child' },
    ]);
    const editor = await openDart("Text('hi')");

    const titles = await wrappyActionTitlesAt(editor, 1); // 'Text' üzerinde
    assert.ok(titles.includes('WRAPPYTEST: MxButton'), `başlıklar: ${titles.join(', ')}`);
    assert.ok(titles.includes('WRAPPYTEST: MxCard'), `başlıklar: ${titles.join(', ')}`);
  });

  test('imleç widget üzerinde değilken Wrappy aksiyonu üretmez', async () => {
    await setWrappers([{ widget: 'MxButton', field: 'child' }]);
    const editor = await openDart('var x = 1 + 2;');

    const titles = await wrappyActionTitlesAt(editor, editor.document.getText().indexOf('x'));
    assert.deepEqual(titles, []);
  });

  test('boş config — widget üzerinde bile Wrappy aksiyonu yok', async () => {
    await setWrappers([]);
    const editor = await openDart("Text('hi')");

    const titles = await wrappyActionTitlesAt(editor, 1);
    assert.deepEqual(titles, []);
  });

  test('widget olmayan constructor (EdgeInsets) üzerinde Wrappy aksiyonu yok', async () => {
    await setWrappers([{ widget: 'MxButton', field: 'child' }]);
    const source = "Padding(padding: EdgeInsets.all(8), child: Text('x'))";
    const editor = await openDart(source);

    const onPadding = await wrappyActionTitlesAt(editor, 0);
    assert.ok(onPadding.includes('WRAPPYTEST: MxButton'), 'Padding teklif edilmeli');

    const onEdgeInsets = await wrappyActionTitlesAt(editor, source.indexOf('EdgeInsets'));
    assert.deepEqual(onEdgeInsets, [], 'EdgeInsets teklif edilmemeli');
  });

  test('imleç argümanların arasındayken (virgül sonrası) Wrappy aksiyonu yok', async () => {
    await setWrappers([{ widget: 'MxButton', field: 'child' }]);
    const source = "Column(children: [Text('a'), Text('b')])";
    const editor = await openDart(source);

    const offset = source.indexOf(', Text') + 1; // virgülden sonraki boşluk
    const titles = await wrappyActionTitlesAt(editor, offset);
    assert.deepEqual(titles, []);
  });

  test('bozuk entry atlanır, geçerli olan kalır (extension çökmesin)', async () => {
    await setWrappers([
      { field: 'child' }, // geçersiz: widget/template yok
      'string-entry', // geçersiz tip
      { widget: 'MxButton', field: 'child' }, // geçerli
    ]);
    const editor = await openDart("Text('hi')");

    const titles = await wrappyActionTitlesAt(editor, 1);
    assert.deepEqual(titles, ['WRAPPYTEST: MxButton']);
  });
});
