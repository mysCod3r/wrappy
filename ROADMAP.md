# ROADMAP — wrappy

Customizable "Wrap with widget" VS Code extension for Flutter projects.

## 📍 Status
- Active phase: **Phase 10 — Polish (DONE)** → 🎉 **v1 COMPLETE**
- Active task: — (v1 done; next is optional Phase 11/v2; awaiting approval for a PR to main)
- Last completed: **i18n** (all UI strings + code comments + docs translated to English; design-system prefixed examples removed in favor of real Flutter widgets)
- Earlier: Phase 11.2 (Activity Bar side panel — full form Webview); indent fix; named ctor + ${1:default}; bugfix (head-only + ignoreWidgets); Phase 10
- Next: **Phase 11 (opt.)** — Unwrap / multi-cursor
- Branch: `feat/v1-wrap` (origin: github.com/mysCod3r/wrappy, private)
- Last updated: 2026-06-14

## Decision Log
- [2026-06-13] **Widget detection: Heuristic (A)** — pure-TS bracket-matching chosen; no external deps, fast, ~95% of cases. Abstracted behind the `WidgetSpanFinder` interface so a Dart analyzer (B) can be added later.
- [2026-06-13] **Config format: Structured** (`widget`/`field`/`fieldType`/`builderSignature`/`snippetSuffix`) → a `$WIDGET$` template is produced behind the scenes; an optional raw `template` field is also supported (takes priority when present).
- [2026-06-13] **Config scope:** VS Code settings, **workspace > global** precedence. Namespace `wrappy.*`.
- [2026-06-13] **v1 scope: Wrap only.** Unwrap / selection / multi-cursor → Phase 11 (v2).
- [2026-06-13] **Distribution:** local/.vsix first; architecture marketplace-ready (publisher, MIT, icon, README).
- [2026-06-13] **Builder signature:** free-form string customizable in config; default `(context)`.
- [2026-06-13] **Tabstop: Yes** — action bound to a command, `editor.insertSnippet` with `$1`/`$0` tabstops + final cursor.
- [2026-06-13] **Formatting:** Trailing comma + "Format Document" (Dart formatter); no manual indent.
- [2026-06-13] **Tooling:** npm + esbuild + ESLint + Prettier. CI later.
- [2026-06-13] **Test:** Unit (span/template) + integration (`@vscode/test-electron`) + `.dart` fixtures.
- [2026-06-13] **Action title:** customizable prefix `wrappy.titlePrefix` (default `"Wrap with "`).
- [2026-06-13] **Editor/Log:** primarily VS Code, OpenVSX-compatible. Output channel debug log. NO telemetry.
- [2026-06-13] **Min VS Code:** `^1.85.0`.
- [2026-06-14] **Menu group/icon:** action kind changed from `RefactorRewrite` to `QuickFix` so items show with a lightbulb under the "Quick Fix" group (VS Code derives group header + icon from the kind; a custom "Wrappy" header or navy lightbulb is not possible — microsoft/vscode#194803). Default `titlePrefix` changed to `"Wrappy: "` so the branding lives in the item labels.
- [2026-06-14] **i18n:** all UI strings, code comments, tests, README and examples translated to English; the design-system widget prefix removed everywhere in favor of real Flutter widgets; examples now show every case (child / body / builder with `(context)`, `(context, constraints)`, `(context, index)`).
- [2026-06-14] **Indent fix:** for tabstop wraps (where auto-format is skipped), `wrapCommand` reindents the wrapped widget's continuation lines relative to the base indent so insertSnippet does not double the indentation.
- [2026-06-14] **Detection precision bugfix:** two false positives fixed. (1) `find` is now **head-only**: it only offers when the cursor is on the widget name (`[identStart, openParen]`) — no action between args / in whitespace / after a comma. (2) Common non-widget constructors (EdgeInsets, TextStyle, Duration, Color, BoxDecoration … = `DEFAULT_IGNORED_WIDGETS`) + the user `wrappy.ignoreWidgets` list are ignored. Added 4 unit + 2 integration regression tests.
- [2026-06-14] **Phase 7 → Phase 5 merge:** to test the wrap transform end-to-end, the provider's config-driven action generation and titlePrefix application were done in Phase 5. Phase 7 did not remain a separate step (same scope, just earlier). Builder field + tabstop still in Phase 8.
- [2026-06-13] **Reordering:** `templateBuilder.ts` (plan: Phase 5/8) pulled into Phase 2, because `configReader` must reduce every valid entry to a `$WIDGET$` template when normalizing. Template **generation** now lives in the config layer; Phase 5/8 focus on **applying** the template (span replace, insertSnippet, format). Scope unchanged, only moved.

## Architecture
```
src/
  extension.ts            # activate(): provider + command registration, output channel
  config/
    schema.ts             # WrapperConfig types + constants/enums
    configReader.ts       # workspace>global read, validation, skip bad entries
    templateBuilder.ts    # structured config -> snippet template containing "$WIDGET$"
  detection/
    widgetSpanFinder.ts   # interface + HeuristicWidgetSpanFinder (bracket-matching)
  wrap/
    wrapAction.ts         # CodeActionProvider: dynamic actions from config
    wrapCommand.ts        # command: find span -> apply template -> insertSnippet -> format
  ui/
    wrapperWizard.ts      # Add/Manage Wrapper command wizards
    wrappersView.ts       # Activity Bar webview (form + list)
test/
  unit/ integration/
```

## Phases

### Phase 0 — Discovery & decisions
- [x] 0.1 Questions answered (3 rounds of AskUserQuestion)
- [x] 0.2 Decisions logged, ROADMAP created

### Phase 1 — Scaffold
**Acceptance:** `F5` → `Wrappy: Hello` command runs in the Extension Development Host; compile/lint clean.
- [x] 1.1 package.json + tsconfig + esbuild + ESLint + Prettier + .vscodeignore + .gitignore + launch.json + tasks.json
- [x] 1.2 src/extension.ts + Output channel + `wrappy.hello` command
- [x] 1.3 `git init` + first commit; npm install / compile / typecheck / lint all green

### Phase 2 — Config schema & reading
**Acceptance:** valid config read & logged; bad entries skipped silently, no crash.
- [x] 2.1 package.json contributes.configuration (`wrappy.wrappers` items schema, `wrappy.titlePrefix`)
- [x] 2.2 config/schema.ts types + constants
- [x] 2.3 config/configReader.ts (readConfig + pure `validateWrappers`) + config/templateBuilder.ts + activation/onDidChangeConfiguration logging

### Phase 3 — CodeActionProvider skeleton
- [x] 3.1 wrap/wrapAction.ts — WrapWithWidgetProvider + WRAP_ACTION_KIND (RefactorRewrite.wrappy), static action
- [x] 3.2 registerCodeActionsProvider (language: dart, scheme: file) + metadata

### Phase 4 — Widget detection (heuristic)
**Acceptance:** span unit tests green.
- [x] 4.1 detection/widgetSpanFinder.ts — interface + HeuristicWidgetSpanFinder (single-pass scan; skips strings/comments/interpolation/generics/named-ctor; picks innermost; head-only)
- [x] 4.2 Test infra (tsx + node:test, `npm run test:unit`) + edge-case unit tests

### Phase 5 — Wrap transform (+ folds Phase 7)
**Acceptance:** real code changes with a wrapper.
- [x] 5.1 templateBuilder + applyTemplate/buildSnippet + tests
- [x] 5.2 wrap/wrapCommand.ts — `wrappy.wrap` command
- [x] 5.3 wrapAction provider generates dynamic actions from config (titlePrefix + each wrapper) + command registration + finder injection
- [x] 5.4 example `.vscode/settings.json` + examples/sample.dart + .vscodeignore examples/

### Phase 6 — Indent + format
- [x] 6.1 trigger `editor.action.formatDocument` after the edit (silent if no formatter)
- [x] 6.2 `wrappy.formatAfterWrap` setting

### Phase 7 — Dynamic action generation → **MERGED INTO Phase 5**
- [x] 7.1 done in Phase 5.3

### Phase 8 — Builder field + tabstop
- [x] 8.1 builder support (signature => $WIDGET$)
- [x] 8.2 wrapCommand moved to insertSnippet + escapeSnippet/buildSnippet/hasTabstops (escape `$` in the widget text; skip auto-format when a tabstop is present)

### Phase 9 — Edge cases & test suite
**Acceptance:** unit + integration green.
- [x] 9.1 test/integration/extension.test.ts (@vscode/test-electron, .vscode-test.mjs, compile-tests/pretest)
- [x] 9.2 edge cases: wrap command transforms, actions offered from config, no widget → no action, empty config → no action, malformed entry skipped (no crash)

### Phase 10 — Polish
**Acceptance:** `.vsix` builds and works on a clean install.
- [x] 10.1 README (install, config examples, wrapper + setting tables, flow, limitations)
- [x] 10.2 icon (media/icon.png 128×128, SVG source), package.json metadata, @vscode/vsce, `npm run vsix`

### Phase 11 (optional) — v2
- [ ] 11.1 Unwrap
- [x] 11.2 Wrapper management UI — (a) command wizard: `Wrappy: Add Wrapper` + `Wrappy: Manage Wrappers` (src/ui/wrapperWizard.ts); (b) Activity Bar **side panel WebviewView** (`Wrappy` → `Wrappers`): full form (each field a text input, required/optional labels, widget/builder selector, live preview, scope selector) + list (Edit/Delete), writes to settings.json, auto-refreshes on config change (src/ui/wrappersView.ts). [TreeView tried first, upgraded to a webview for the form.]
- [ ] 11.3 Selection / multi-cursor

## Example config (target schema)
```jsonc
// .vscode/settings.json
"wrappy.titlePrefix": "Wrap with ",
"wrappy.wrappers": [
  { "widget": "AppButton", "field": "child", "snippetSuffix": "onPressed: $1" },
  { "widget": "ResponsiveBuilder", "field": "builder", "fieldType": "builder", "builderSignature": "(context, constraints)" },
  { "widget": "AppPadding", "template": "AppPadding(\n  size: ${1:AppSpacing.md},\n  child: $WIDGET$,\n)" }
]
```
