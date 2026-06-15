# Changelog

All notable changes to **Wrappy** are documented here.

## [0.0.1] — 2026-06-15

First release.

### Added

- Customizable **"Wrap with widget"** code actions for Flutter/Dart, driven by `wrappy.wrappers`.
  Each wrapper shows up as `Wrappy: <widget>` under the **Quick Fix** group (cmd+.).
- **Widget** and **builder** fields — `child:`/`body:` or `builder: (context[, constraints|index]) => …`.
- **Named constructors** (`AppButton.icon`) and **raw templates** with the `$WIDGET$` placeholder.
- **Snippet tabstops** — `$1`, `${1:default}`, `$0` for fields like `onPressed: $1`.
- **Heuristic widget detection** — AST-free, aware of strings/comments/generics/named constructors;
  only triggers on the widget name; ignores common non-widget constructors (`EdgeInsets`, `TextStyle` …).
- **Auto-format** after wrap (`wrappy.formatAfterWrap`), plus `wrappy.titlePrefix` and `wrappy.ignoreWidgets`.
- **Activity Bar side panel** (form + list) to add/edit/delete wrappers, and the
  `Wrappy: Add Wrapper` / `Wrappy: Manage Wrappers` commands.
