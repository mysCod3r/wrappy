# ROADMAP — wrappy

Flutter projeleri için özelleştirilebilir "Wrap with widget" VS Code extension'ı.

## 📍 Durum
- Aktif faz: **Phase 1 — Scaffold**
- Aktif görev: **1.1** (scaffold dosyaları)
- Son tamamlanan: Phase 0 (keşif & kararlar, ROADMAP kilitlendi)
- Sıradaki: Phase 2 — Config şeması & okuma
- Son güncelleme: 2026-06-13 (git henüz init değil)

## Karar Günlüğü
- [2026-06-13] **Widget tespiti: Heuristik (A)** — saf TS bracket-matching seçildi; dış bağımlılık yok, hızlı, ~%95 vaka. `WidgetSpanFinder` arayüzü ardına soyutlanacak ki ileride Dart analyzer (B) eklenebilsin.
- [2026-06-13] **Config formatı: Structured** (`widget`/`field`/`fieldType`/`builderSignature`/`snippetSuffix`) → arkada `$WIDGET$` template üretilir; opsiyonel raw `template` alanı da desteklenir (varsa o öncelikli).
- [2026-06-13] **Config scope:** VS Code settings, **workspace > global** öncelik. Namespace `wrappy.*`.
- [2026-06-13] **v1 kapsamı: Sadece Wrap.** Unwrap / selection / multi-cursor → Phase 11 (v2).
- [2026-06-13] **Dağıtım:** Önce local/.vsix; mimari marketplace-ready (publisher, MIT, ikon, README).
- [2026-06-13] **Builder imzası:** Config'te özelleştirilebilir serbest string; varsayılan `(context)`.
- [2026-06-13] **Tabstop: Evet** — aksiyon command'a bağlı, `editor.insertSnippet` ile `$1`/`$0` tabstop + final cursor.
- [2026-06-13] **Formatlama:** Trailing comma + "Format Document" (Dart formatter); elle indent yok.
- [2026-06-13] **Tooling:** npm + esbuild + ESLint + Prettier. CI sonra.
- [2026-06-13] **Test:** Unit (span/template) + integration (`@vscode/test-electron`) + `.dart` fixture'ları.
- [2026-06-13] **Aksiyon başlığı:** Özelleştirilebilir önek `wrappy.titlePrefix` (varsayılan `"Wrap with "`).
- [2026-06-13] **Editör/Log:** Birincil VS Code, OpenVSX uyumlu. Output channel debug log. Telemetri YOK.
- [2026-06-13] **Min VS Code:** `^1.85.0`.

## Mimari (hedef)
```
src/
  extension.ts            # activate(): provider + command register, output channel
  config/
    schema.ts             # WrapperConfig tipleri + sabitler/enum
    configReader.ts       # workspace>global okuma, doğrulama, hatalı entry'leri atla
    templateBuilder.ts    # structured config -> "$WIDGET$" içeren snippet template
  detection/
    widgetSpanFinder.ts   # arayüz + HeuristicWidgetSpanFinder (bracket-matching)
  wrap/
    wrapAction.ts         # CodeActionProvider: config'ten dinamik aksiyonlar
    wrapCommand.ts        # command: span bul -> template uygula -> insertSnippet -> format
  util/
    indentation.ts        # trailing comma yardımcıları
    logger.ts             # output channel sarmalayıcı
test/
  unit/ integration/ fixtures/*.dart
```

## Fazlar

### Phase 0 — Keşif & kararlar
**Amaç:** Soruları netleştir, kararları kilitle.
**Kabul:** Karar günlüğü dolu, ROADMAP kilitli.
- [x] 0.1 Sorular yanıtlandı (3 tur AskUserQuestion)
- [x] 0.2 Kararlar günlüğe yazıldı, ROADMAP oluşturuldu

### Phase 1 — Scaffold
**Amaç:** `F5` ile açılan, tek "Hello wrappy" komutu olan boş extension.
**Kabul:** `F5` → Extension Development Host'ta `Wrappy: Hello` komutu çalışıyor; `npm run compile`/lint temiz.
- [ ] 1.1 package.json (publisher, engines ^1.85.0, activationEvents, contributes.command, MIT), tsconfig, esbuild, .eslintrc, .prettierrc, .vscodeignore, .gitignore, launch.json
- [ ] 1.2 src/extension.ts + Output channel + `wrappy.hello` komutu
- [ ] 1.3 `git init`, ilk commit; `npm install` + compile doğrulaması

### Phase 2 — Config şeması & okuma
**Amaç:** `wrappy.wrappers` settings okuma + doğrulama.
**Kabul:** Geçerli config okunup loglanıyor; bozuk entry sessizce atlanıyor, çökmüyor.
- [ ] 2.1 package.json contributes.configuration (`wrappy.wrappers`, `wrappy.titlePrefix`)
- [ ] 2.2 config/schema.ts tipleri + sabitler
- [ ] 2.3 config/configReader.ts (workspace>global, validation, logger uyarı)

### Phase 3 — CodeActionProvider iskeleti
**Amaç:** Dart diline register; statik test aksiyonu.
**Kabul:** Dart dosyasında cmd+. menüde "Wrap with MxTest" görünüyor.
- [ ] 3.1 wrap/wrapAction.ts statik aksiyon
- [ ] 3.2 extension.ts'te registerCodeActionsProvider (dil: dart)

### Phase 4 — Widget tespiti (heuristik)
**Amaç:** İmleçteki widget aralığını bul.
**Kabul:** Span unit testleri yeşil.
- [ ] 4.1 detection/widgetSpanFinder.ts arayüz + HeuristicWidgetSpanFinder
- [ ] 4.2 Kenar durum unit testleri (nested, named args, trailing comma, string, generic)

### Phase 5 — Wrap dönüşümü
**Amaç:** Template uygula + span değiştir.
**Kabul:** Tek sarmalayıcıyla gerçek kod değişiyor.
- [ ] 5.1 config/templateBuilder.ts ($WIDGET$ replace)
- [ ] 5.2 wrap/wrapCommand.ts edit uygulaması (snippet'siz)

### Phase 6 — Indent + format
**Amaç:** Trailing comma + Format Document.
**Kabul:** Sarmalama sonrası düzgün girinti.
- [ ] 6.1 util/indentation.ts + formatDocument tetikleme

### Phase 7 — Dinamik aksiyon üretimi
**Amaç:** Config'teki tüm sarmalayıcılar menüde.
**Kabul:** Config'e widget eklenince menüde otomatik görünüyor.
- [ ] 7.1 wrapAction.ts config'ten dinamik aksiyon + titlePrefix

### Phase 8 — Builder alanı + tabstop
**Amaç:** builder fieldType + insertSnippet tabstop.
**Kabul:** Builder sarmalama doğru, tabstop geçişi çalışıyor.
- [ ] 8.1 templateBuilder builder desteği (signature => $WIDGET$)
- [ ] 8.2 wrapCommand insertSnippet + snippetSuffix tabstop

### Phase 9 — Kenar durumlar & test suite
**Amaç:** Integration testleri + fixture'lar.
**Kabul:** Unit + integration yeşil.
- [ ] 9.1 test/integration (@vscode/test-electron) + fixtures/*.dart
- [ ] 9.2 widget bulunamadı / boş config / çoklu eşleşme zarif ele alma

### Phase 10 — Polish
**Amaç:** README, ikon, packaging.
**Kabul:** `.vsix` üretiliyor, temiz kurulumda çalışıyor.
- [ ] 10.1 README (kurulum, config örnekleri, akış)
- [ ] 10.2 ikon + LICENSE + `vsce package`

### Phase 11 (opsiyonel) — v2
- [ ] 11.1 Unwrap
- [ ] 11.2 Structured settings UI
- [ ] 11.3 Selection / multi-cursor

## Örnek Config (hedef şema)
```jsonc
// .vscode/settings.json
"wrappy.titlePrefix": "Wrap with ",
"wrappy.wrappers": [
  { "widget": "MxButton",  "field": "child",   "fieldType": "widget",  "snippetSuffix": "onTap: $1" },
  { "widget": "MxLayout",  "field": "builder", "fieldType": "builder", "builderSignature": "(context)" },
  { "widget": "Padding",   "template": "Padding(padding: const EdgeInsets.all($1), child: $WIDGET$,)" }
]
```
