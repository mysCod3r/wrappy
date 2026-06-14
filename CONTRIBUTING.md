# Contributing to Wrappy

Thanks for your interest in improving Wrappy! This guide gets you from a clone to a working
change with passing tests.

## Prerequisites

- **Node.js** 20+ and **npm**
- **VS Code** `^1.85.0`
- (Optional) the **Dart-Code** extension, if you want to exercise `formatAfterWrap` end to end

## Setup

```bash
git clone https://github.com/mysCod3r/wrappy.git
cd wrappy
npm install
```

## Dev workflow

```bash
npm run watch     # esbuild watch (rebuilds dist/extension.js on save)
```

Then press **F5** in VS Code to launch the **Extension Development Host**. It automatically opens the
[`examples/`](examples/) folder, which ships a [`.vscode/settings.json`](examples/.vscode/settings.json)
with sample wrappers and a [`sample.dart`](examples/sample.dart) to try them on. Put the cursor on a
widget name and press **cmd+.** (Quick Fix).

> The Dart analyzer errors in `examples/sample.dart` are expected (there is no Flutter SDK there) and
> do not affect Wrappy — detection is text-based.

## Tests

```bash
npm run test:unit     # pure logic (span detection, templates) — fast, no VS Code
npm test              # integration (@vscode/test-electron) — downloads VS Code on first run
npm run typecheck     # tsc --noEmit
npm run lint          # eslint
```

- **Unit tests** ([`test/unit/`](test/unit/)) run with `node:test` + `tsx` and import the pure modules
  directly. Anything that does not touch the `vscode` API should be unit-tested here.
- **Integration tests** ([`test/integration/`](test/integration/)) run inside a real VS Code instance
  via `@vscode/test-cli`.

Please add or update tests for any behavior change, and make sure all four commands above are green
before opening a PR.

## Project structure

```
src/
  extension.ts            # activate(): registers the provider, command, webview + logging
  config/
    schema.ts             # types + constants (no vscode dependency)
    configReader.ts       # reads/validates settings; pure validateWrappers()
    templateBuilder.ts    # builds/applies $WIDGET$ templates and snippets (pure)
  detection/
    widgetSpanFinder.ts   # heuristic bracket-matching to find the widget under the cursor (pure)
  wrap/
    wrapAction.ts         # CodeActionProvider: dynamic actions from config
    wrapCommand.ts        # the wrappy.wrap command: span → snippet → insertSnippet → format
  ui/
    wrapperWizard.ts      # Add/Manage Wrapper command wizards
    wrappersView.ts       # Activity Bar webview (form + list)
test/ unit/ integration/
```

## Coding conventions

- **TypeScript strict mode.** Keep `npm run typecheck` clean.
- **Formatting & lint:** Prettier + ESLint. Run `npm run format` and `npm run lint`.
- **Keep pure modules pure.** `schema.ts`, `templateBuilder.ts`, `widgetSpanFinder.ts` and the
  `validateWrappers` function must **not** import `vscode`, so they stay unit-testable. vscode-facing
  code lives in `extension.ts`, `configReader.ts`, `wrap*.ts` and `ui/`.
- **No magic strings.** Reuse the constants/keys in `schema.ts`.
- **Be resilient.** Malformed config must never crash the extension — skip and warn.

## Commits & pull requests

- Branch off `main` (e.g. `feat/unwrap`, `fix/detection-generics`).
- Use clear, conventional-style commit subjects: `feat(detection): …`, `fix(panel): …`, `docs: …`.
- Open a PR against `main` with a short description of the change and how you verified it
  (which tests, manual F5 steps).
- One logical change per PR where possible; include tests.

## Roadmap & decisions

See [ROADMAP.md](ROADMAP.md) for phases, the decision log, and the v2 backlog (unwrap, structured
settings, multi-cursor). If you are picking up a larger item, opening an issue first to align on the
approach is appreciated.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
