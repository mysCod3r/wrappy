<p align="center">
  <img src="media/icon.png" width="96" height="96" alt="Wrappy" />
</p>

<h1 align="center">Wrappy — Wrap with Widget</h1>

<p align="center">
  Flutter/Dart için <b>özelleştirilebilir</b> "Wrap with widget" code action'ları.
</p>

---

Dart/Flutter eklentisinin sunduğu **"Wrap with Column / Container / Center"** quick-fix'leri
analysis server'a gömülüdür ve **genişletilemez**. Büyük projeler ise kendi tasarım sistemlerini
kullanır (`MxButton`, `MxLayout`, `MxListTile` …). Wrappy, cmd+. (Quick Fix) menüsüne **kendi
tanımladığın sarmalayıcıları** ekler:

```dart
// İmleç Text'in üzerinde → cmd+. → "Wrap with MxButton"
Text('Merhaba')

// Sonuç:
MxButton(
  child: Text('Merhaba'),
  onTap: ▮,            // ← imleç buraya (tabstop)
)
```

## Özellikler

- 🧩 **Kendi widget'larınla sarmala** — config'te tanımladığın her widget cmd+. menüsünde.
- 🎯 **Widget alanı _veya_ builder alanı** — `MxButton(child: …)` ya da `MxLayout(builder: (context) => …)`.
- ⌨️ **Tabstop'lar** — `onTap: $1` gibi alanları sarmalamadan hemen sonra doldur (Tab ile gez).
- 🧠 **Akıllı tespit** — imleçteki widget'ın sınırlarını AST'siz, hızlı bir sezgisel ile bulur
  (string/yorum/generic/named-constructor farkındalığıyla); en içteki widget'ı seçer.
- 🎨 **Otomatik format** — sarmalama sonrası "Format Document" tetiklenir, kod düzgün girintilenir.
- 🛡️ **Dayanıklı** — bozuk config entry'leri sessizce atlanır, eklenti çökmez.

## Kurulum

> Henüz Marketplace'te değil. `.vsix` ile yerel kurulum:

```bash
npm install
npm run vsix          # wrappy-0.0.1.vsix üretir
code --install-extension wrappy-0.0.1.vsix
```

## Sarmalayıcı ekleme / yönetme

Üç yol var:

- **Side panel (Activity Bar → Wrappy) — önerilen:** Tüm sarmalayıcıları **form** üzerinden yönet.
  Her alan ayrı bir text input (zorunlu/opsiyonel etiketli), `widget`/`builder` seçimi, **canlı
  önizleme**, kapsam (Workspace/User) seçimi. Listeden **Düzenle**/**Sil**, formdan **Kaydet**.
  Değişiklikler doğrudan `settings.json`'a yazılır.
- **Komut sihirbazı:** Komut paleti (`Cmd/Ctrl+Shift+P`) →
  - **`Wrappy: Add Wrapper`** — widget adı, alan tipi (widget/builder), alan adı, (builder ise) imza
    ve opsiyonel ek argümanları (`onTap: $1`) adım adım sorar; Workspace veya User ayarlarına yazar.
  - **`Wrappy: Manage Wrappers`** — tanımlı sarmalayıcıları listeler, seçileni siler.
- **Elle JSON** — aşağıdaki şemayla `settings.json`'a yaz (gelişmiş / toplu düzenleme için).

> `titlePrefix`, `formatAfterWrap`, `ignoreWidgets` ayarları **Settings UI**'da (Cmd+, → "wrappy")
> doğrudan düzenlenebilir.

## Yapılandırma

`settings.json` (global) veya `.vscode/settings.json` (workspace — global'i ezer) içine ekle:

```jsonc
{
  "wrappy.titlePrefix": "Wrap with ",
  "wrappy.wrappers": [
    // 1) Basit widget alanı
    { "widget": "Center", "field": "child" },

    // 2) Tabstop'lu — sarmalamadan sonra onTap'a odaklanır
    { "widget": "MxButton", "field": "child", "snippetSuffix": "onTap: $1" },

    // 3) Builder alanı — özel imza
    {
      "widget": "MxLayout",
      "field": "builder",
      "fieldType": "builder",
      "builderSignature": "(context)"
    },

    // 4) Named constructor — widget adında nokta kullan
    { "widget": "MxButton.icon", "field": "child", "snippetSuffix": "onTap: $1" },

    // 5) Ham template (tam kontrol) — $WIDGET$ placeholder'ı zorunlu
    {
      "widget": "MxPadding",
      "template": "MxPadding(padding: const EdgeInsets.all($1), child: $WIDGET$,)"
    }
  ]
}
```

> **Named constructor** için `widget` alanına nokta yaz: `"widget": "MxButton.icon"` →
> `MxButton.icon(child: <widget>)`. `Add Wrapper` sihirbazı da bu biçimi kabul eder.

### Düzenlenebilir varyant (placeholder)

Bir named-constructor varyantını (örn. `md`/`lg`/`sm`) **ön-seçili, düzenlenebilir** bir tabstop
yapmak için ham template'te `${1:varsayılan}` kullan:

```jsonc
{ "widget": "MxPadding", "template": "MxPadding.${1:md}(\n  child: $WIDGET$,\n)" }
```

Sarmaladığında `md` seçili gelir: **Tab/Esc** ile `md` olarak bırak, ya da yazıp değiştir
(`lg`, `sm` …). Aynı yöntem her alan için geçerli — `$1`, `${1:default}`, `$0` (final cursor).

> **Çok satırlı çıktı:** Yapılandırılmış (structured) wrapper'lar otomatik olarak çok satırlı
> üretilir. **Ham `template`** kullanıyorsan ve tabstop içeriyorsa, format atlandığından çok
> satırlı görünüm için template'e kendin `\n` koy (yukarıdaki gibi). `insertSnippet` satırları
> imlecin girintisine göre hizalar.

### Sarmalayıcı alanları

| Alan | Zorunlu | Varsayılan | Açıklama |
|---|---|---|---|
| `widget` | `template` yoksa ✓ | — | Sarmalayıcı widget adı, örn. `MxButton`. |
| `field` | — | `child` | Mevcut widget'ın yerleşeceği alan, örn. `child`, `body`, `title`. |
| `fieldType` | — | `widget` | `widget` veya `builder`. |
| `builderSignature` | — | `(context)` | `fieldType: "builder"` için imza, örn. `(context, constraints)`. |
| `snippetSuffix` | — | — | Hedef alandan sonra eklenecek argümanlar; tabstop içerebilir, örn. `onTap: $1`. |
| `template` | — | — | Ham snippet template; verilirse diğer alanları geçersiz kılar. `$WIDGET$` içermeli. |
| `label` | — | `widget` adı | Menüde gösterilecek etiket. |

### Eklenti ayarları

| Ayar | Varsayılan | Açıklama |
|---|---|---|
| `wrappy.titlePrefix` | `"Wrap with "` | Menü etiketlerinin başına eklenen önek. |
| `wrappy.formatAfterWrap` | `true` | Sarmalama sonrası "Format Document" tetiklensin mi? (Tabstop'lu sarmalamalarda atlanır.) |
| `wrappy.ignoreWidgets` | `[]` | İmleç bunların üzerindeyken wrap teklif edilmez. Yaygın widget-olmayan tipler (`EdgeInsets`, `TextStyle`, `Duration`, `Color`, `BoxDecoration` …) zaten yerleşik olarak yok sayılır; buraya **kendi** tiplerinizi eklersiniz. |

## Nasıl çalışır?

1. Bir `.dart` dosyasında sarmalamak istediğin widget'ın **adının** üzerine imleci koy
   (örn. `Text`, `Column`). Wrappy yalnızca imleç bir widget'ın **adı (head)** üzerindeyken
   teklif sunar — argümanların arasında, boşlukta ya da virgül sonrasında değil.
2. **cmd+.** (Quick Fix) / Windows-Linux'ta **Ctrl+.**.
3. `wrappy.wrappers`'taki her sarmalayıcı `<titlePrefix><widget>` etiketiyle listede görünür.
4. Birini seç → mevcut widget, sarmalayıcının ilgili alanına yerleşir; varsa tabstop'a odaklanılır.

> Widget olmayan yaygın constructor'lar (`EdgeInsets`, `TextStyle`, `Duration` …) yok sayılır;
> kendi tiplerini `wrappy.ignoreWidgets` ile ekleyebilirsin.

## Geliştirme

```bash
npm install
npm run watch          # esbuild watch
# F5 → Extension Development Host (otomatik examples/ klasörünü açar)

npm run test:unit      # saf mantık (span tespiti, template) — hızlı
npm test               # integration (@vscode/test-electron)
```

Yol haritası ve kararlar için: [ROADMAP.md](ROADMAP.md).

## Sınırlamalar (v1)

- Widget tespiti **sezgiseldir** (AST değil); vakaların ~%95'ini karşılar. İmleci sarmak istediğin
  widget'ın **adının** üzerine koymak gerekir. Tip bilgisi olmadığı için widget olmayan
  constructor'lar yerleşik bir ignore listesiyle (+ `wrappy.ignoreWidgets`) ayıklanır.
- v1 yalnızca **wrap** yapar. Unwrap, seçili aralık ve multi-cursor desteği yol haritasında (v2).

## Lisans

[MIT](LICENSE)
