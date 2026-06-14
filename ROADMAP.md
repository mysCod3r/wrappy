# ROADMAP — wrappy

Flutter projeleri için özelleştirilebilir "Wrap with widget" VS Code extension'ı.

## 📍 Durum
- Aktif faz: **Phase 10 — Polish (TAMAM)** → 🎉 **v1 TAMAMLANDI**
- Aktif görev: — (v1 bitti; sıradaki opsiyonel Phase 11/v2; main'e PR onayı bekleniyor)
- Son tamamlanan: **Phase 11.2** (Activity Bar side panel — full form Webview: ekle/düzenle/sil + canlı önizleme)
- Önceki: indent fix; named ctor + ${1:default}; bugfix (head-only + ignoreWidgets); Phase 10
- Sıradaki: **Phase 11 (ops.)** — Unwrap / structured settings UI / multi-cursor
- Branch: `feat/v1-wrap` (origin: github.com/mysCod3r/wrappy, private)
- Son güncelleme: 2026-06-14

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
- [2026-06-14] **Bugfix (tespit precision):** İki yanlış-pozitif giderildi. (1) `find` artık **head-only**: imleç yalnızca widget'ın adı (`[identStart, openParen]`) üzerindeyse teklif sunar — argüman arası/boşluk/virgül sonrası artık aksiyon üretmez. (2) Widget olmayan yaygın constructor'lar (EdgeInsets, TextStyle, Duration, Color, BoxDecoration … = `DEFAULT_IGNORED_WIDGETS`) + kullanıcı `wrappy.ignoreWidgets` listesi yok sayılır. 4 unit + 2 integration regresyon testi eklendi.
- [2026-06-14] **Phase 7 → Phase 5 birleştirme:** Wrap dönüşümünü uçtan uca test edebilmek için provider'ın config'ten dinamik aksiyon üretmesi ve titlePrefix uygulaması Phase 5'te yapıldı. Phase 7 ayrı bir adım olarak kalmadı (kapsam aynı, yalnızca daha erken). Builder alanı + tabstop hâlâ Phase 8'de.
- [2026-06-13] **Sıralama düzeltmesi:** `templateBuilder.ts` (plan: Phase 5/8) Phase 2'ye çekildi, çünkü `configReader` her geçerli entry'yi normalize ederken `$WIDGET$` template'ine indirgemek zorunda. Template **üretimi** artık config katmanında; Phase 5/8 template'i **uygulama** (span replace, insertSnippet, format) işine odaklanacak. Kapsam değişmedi, yalnızca yer değişti.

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
- [x] 1.1 package.json + tsconfig + esbuild + .eslintrc + .prettierrc + .vscodeignore + .gitignore + launch.json + tasks.json (commit 227c78a)
- [x] 1.2 src/extension.ts + Output channel + `wrappy.hello` komutu (commit 227c78a)
- [x] 1.3 `git init` + ilk commit; `npm install` ✓, compile ✓, typecheck ✓, lint ✓, dist/extension.js üretildi

### Phase 2 — Config şeması & okuma
**Amaç:** `wrappy.wrappers` settings okuma + doğrulama.
**Kabul:** Geçerli config okunup loglanıyor; bozuk entry sessizce atlanıyor, çökmüyor.
- [x] 2.1 package.json contributes.configuration (`wrappy.wrappers` items şeması, `wrappy.titlePrefix`)
- [x] 2.2 config/schema.ts tipleri + sabitler (WIDGET_PLACEHOLDER, CONFIG_KEYS, FieldType, RawWrapperConfig, WrapperDefinition)
- [x] 2.3 config/configReader.ts (readConfig + saf `validateWrappers`) + config/templateBuilder.ts (buildTemplate/buildLabel) + extension.ts'te aktivasyon & onDidChangeConfiguration logu

### Phase 3 — CodeActionProvider iskeleti
**Amaç:** Dart diline register; statik test aksiyonu.
**Kabul:** Dart dosyasında cmd+. menüde "Wrap with MxTest" görünüyor.
- [x] 3.1 wrap/wrapAction.ts — WrapWithWidgetProvider + WRAP_ACTION_KIND (RefactorRewrite.wrappy), statik "Wrap with MxTest"
- [x] 3.2 extension.ts'te registerCodeActionsProvider (dil: dart, scheme: file) + metadata

### Phase 4 — Widget tespiti (heuristik)
**Amaç:** İmleçteki widget aralığını bul.
**Kabul:** Span unit testleri yeşil.
- [x] 4.1 detection/widgetSpanFinder.ts — WidgetSpanFinder arayüzü + HeuristicWidgetSpanFinder (tek geçiş tarama, string/yorum/interpolation/generic/named-ctor atlama, en içteki span seçimi)
- [x] 4.2 Test altyapısı (tsx + node:test, `npm run test:unit`) + 15 kenar durum unit testi (nested, named args, trailing comma, string-içi paren, interpolation, generic, named ctor, multiline, lowercase fn elenir, _Private, const)

### Phase 5 — Wrap dönüşümü
**Amaç:** Template uygula + span değiştir.
**Kabul:** Tek sarmalayıcıyla gerçek kod değişiyor.
- [x] 5.1 templateBuilder.applyTemplate ($WIDGET$ replace) + 12 templateBuilder unit testi
- [x] 5.2 wrap/wrapCommand.ts — `wrappy.wrap` komutu (span→applyTemplate→WorkspaceEdit, snippet'siz)
- [x] 5.3 wrapAction provider config'ten dinamik aksiyon üretir (titlePrefix + her wrapper) + extension'da komut register + finder enjekte
- [x] 5.4 Örnek `.vscode/settings.json` (Center/Expanded/Padding) + examples/sample.dart + .vscodeignore examples/

### Phase 6 — Indent + format
**Amaç:** Trailing comma + Format Document.
**Kabul:** Sarmalama sonrası düzgün girinti.
- [x] 6.1 wrapCommand'da applyEdit sonrası `editor.action.formatDocument` tetikleme (formatter yoksa sessiz yutma)
- [x] 6.2 `wrappy.formatAfterWrap` ayarı (schema + configReader + package.json + request.format bayrağı)
- (not: ayrı util/indentation.ts'e gerek kalmadı — trailing comma template'lerde, girintiyi Dart formatter yapıyor)

### Phase 7 — Dinamik aksiyon üretimi → **Phase 5'e KATILDI**
**Amaç:** Config'teki tüm sarmalayıcılar menüde.
**Kabul:** Config'e widget eklenince menüde otomatik görünüyor.
- [x] 7.1 wrapAction.ts config'ten dinamik aksiyon + titlePrefix (Phase 5.3'te yapıldı — provider zaten config'ten okuyup üretiyor)

### Phase 8 — Builder alanı + tabstop
**Amaç:** builder fieldType + insertSnippet tabstop.
**Kabul:** Builder sarmalama doğru, tabstop geçişi çalışıyor.
- [x] 8.1 builder desteği (signature => $WIDGET$) — zaten Phase 2 templateBuilder'da vardı; örnek config'e MxLayout builder eklendi
- [x] 8.2 wrapCommand insertSnippet'e geçti + escapeSnippet/buildSnippet/hasTabstops (widget metnindeki $ kaçışlanır; tabstop varken auto-format atlanır) + onTap:$1 örnek wrapper

### Phase 9 — Kenar durumlar & test suite
**Amaç:** Integration testleri + fixture'lar.
**Kabul:** Unit + integration yeşil.
- [x] 9.1 test/integration/extension.test.ts (@vscode/test-electron, .vscode-test.mjs, compile-tests/pretest) — 5 test yeşil
- [x] 9.2 kenar durumlar test edildi: wrap komutu sarmalar, config'ten aksiyon sunulur, widget yok → aksiyon yok, boş config → aksiyon yok, bozuk entry atlanır (çökme yok)

### Phase 10 — Polish
**Amaç:** README, ikon, packaging.
**Kabul:** `.vsix` üretiliyor, temiz kurulumda çalışıyor.
- [x] 10.1 README (kurulum, config örnekleri, sarmalayıcı+ayar tabloları, akış, sınırlamalar)
- [x] 10.2 ikon (media/icon.png 128×128, SVG kaynağı), package.json metadata (icon/repository/bugs/homepage), @vscode/vsce devDep, `npm run vsix` → wrappy-0.0.1.vsix (14 KB, temiz içerik)

### Phase 11 (opsiyonel) — v2
- [ ] 11.1 Unwrap
- [x] 11.2 Sarmalayıcı yönetimi UI — (a) komut sihirbazı: `Wrappy: Add Wrapper` + `Wrappy: Manage Wrappers` (src/ui/wrapperWizard.ts); (b) Activity Bar **side panel WebviewView** (`Wrappy` → `Wrappers`): tam form (her alan text input, zorunlu/opsiyonel etiketli, widget/builder seçimi, canlı önizleme, scope seçimi) + liste (Düzenle/Sil), settings.json'a yazar, config değişince auto-refresh (src/ui/wrappersView.ts). [TreeView ilk denendi, form için webview'a yükseltildi.]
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
