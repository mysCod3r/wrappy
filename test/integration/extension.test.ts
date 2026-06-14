import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

const TEST_PREFIX = 'WRAPPYTEST: ';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Creates a temporary `.dart` file and opens it in the editor (scheme: file). */
async function openDart(content: string): Promise<vscode.TextEditor> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrappy-'));
  const file = path.join(dir, 'sample.dart');
  fs.writeFileSync(file, content);
  const doc = await vscode.workspace.openTextDocument(file);
  return vscode.window.showTextDocument(doc);
}

/** Returns the titles of the actions Wrappy produces for the cursor at `offset`. */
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

  test('the wrappy.wrap command wraps the widget expression', async () => {
    const source = "Text('hi')";
    const editor = await openDart(source);

    await vscode.commands.executeCommand('wrappy.wrap', {
      spanStart: 0,
      spanEnd: source.length,
      template: 'AppCard(child: $WIDGET$,)',
      format: false,
    });
    await delay(150);

    assert.match(editor.document.getText(), /AppCard\(child: Text\('hi'\),\)/);
  });

  test('configured wrappers are offered when the cursor is on a widget', async () => {
    await setWrappers([
      { widget: 'AppCard', field: 'child' },
      { widget: 'AppButton', field: 'child' },
    ]);
    const editor = await openDart("Text('hi')");

    const titles = await wrappyActionTitlesAt(editor, 1); // on 'Text'
    assert.ok(titles.includes('WRAPPYTEST: AppCard'), `titles: ${titles.join(', ')}`);
    assert.ok(titles.includes('WRAPPYTEST: AppButton'), `titles: ${titles.join(', ')}`);
  });

  test('no Wrappy action when the cursor is not on a widget', async () => {
    await setWrappers([{ widget: 'AppCard', field: 'child' }]);
    const editor = await openDart('var x = 1 + 2;');

    const titles = await wrappyActionTitlesAt(editor, editor.document.getText().indexOf('x'));
    assert.deepEqual(titles, []);
  });

  test('empty config — no Wrappy action even on a widget', async () => {
    await setWrappers([]);
    const editor = await openDart("Text('hi')");

    const titles = await wrappyActionTitlesAt(editor, 1);
    assert.deepEqual(titles, []);
  });

  test('no Wrappy action on a non-widget constructor (EdgeInsets)', async () => {
    await setWrappers([{ widget: 'AppCard', field: 'child' }]);
    const source = "Padding(padding: EdgeInsets.all(8), child: Text('x'))";
    const editor = await openDart(source);

    const onPadding = await wrappyActionTitlesAt(editor, 0);
    assert.ok(onPadding.includes('WRAPPYTEST: AppCard'), 'Padding should be offered');

    const onEdgeInsets = await wrappyActionTitlesAt(editor, source.indexOf('EdgeInsets'));
    assert.deepEqual(onEdgeInsets, [], 'EdgeInsets should not be offered');
  });

  test('no Wrappy action when the cursor is between arguments (after a comma)', async () => {
    await setWrappers([{ widget: 'AppCard', field: 'child' }]);
    const source = "Column(children: [Text('a'), Text('b')])";
    const editor = await openDart(source);

    const offset = source.indexOf(', Text') + 1; // whitespace after the comma
    const titles = await wrappyActionTitlesAt(editor, offset);
    assert.deepEqual(titles, []);
  });

  test('a malformed entry is skipped while a valid one survives (no crash)', async () => {
    await setWrappers([
      { field: 'child' }, // invalid: no widget/template
      'string-entry', // invalid type
      { widget: 'AppCard', field: 'child' }, // valid
    ]);
    const editor = await openDart("Text('hi')");

    const titles = await wrappyActionTitlesAt(editor, 1);
    assert.deepEqual(titles, ['WRAPPYTEST: AppCard']);
  });
});
