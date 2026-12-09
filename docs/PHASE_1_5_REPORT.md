# Pati Çarşısı — Mönes & Pril Edition: Phase 1.5 Raporu

## 1. Yapılan Değişiklikler

- **İç Mekân Kenar Temizliği ve Yedekleme:** `public/assets/businesses/interiors/pati-kafe.webp` ve `generic-shop.webp` görsellerinin orijinalleri `docs/asset-backups/interiors/` altına yedeklendi; `pati-kafe.webp` sağ kenarındaki kaynak sayfa artığı temizlenerek `473×236` → `445×236` boyutuna kırpıldı (`generic-shop.webp` `473×236` olarak temiz doğrulandı).
- **Merkezi Asset Manifesti & Önbellekli Tarama:** `src/game-data/assets.ts` içerisine 41 bağımsız WebP görselinin tamamı (`width`, `height` ve kategori eşlemeleriyle) tanımlandı. `src/lib/asset-scanner.ts` modül düzeyinde önbelleklendi (her render sırasında disk taraması yapılmaz). `GameAssetImage` bileşenine açık `width`/`height` (sıfır layout shift), kritik görseller için `priority` (`loading="eager"`, `fetchPriority="high"` + `decoding="sync"`), ikincil görseller için `loading="lazy"` ve beyaz zeminli izole ikon/kabin görselleri için kontrollü `blendMultiply` desteği eklendi.
- **Ana Menü (`MainMenu`):** `board-center.webp` merkez kahraman görseli olarak yerleştirildi; görselde yer alan *Pati Çarşısı* başlığı tekrarlanmadı, *Mönes & Pril Edition* rozeti ve **Yeni Oyun** odak butonu öne çıkarıldı, tüm teknik faz ifadeleri kaldırıldı.
- **Karakter ve İşletme Seçimi (`SetupWizard`):** Küçük SVG ikonları kaldırılarak 6 tam karakter kartı ve 6 tam işletme kartı orijinal en-boy oranında kırpmasız ve ikinci ağır çerçeve eklenmeden kullanıldı; kart üzerindeki isimler tekrarlanmadı, yüksek kontrastlı Mönes/Pril sekmeleri ve her zaman erişilebilir devam/başla alanı korundu.
- **Başlangıç Zarı (`StartingRollScreen`):** `icons/dice-pair.webp` rozeti, eşit büyüklükte karakter portreleri, aktif zar atan oyuncu için altın çerçeve vurgusu ve dinamik noktalı büyük zar bileşeni entegre edildi.
- **Oyun Tahtası ve Piyonlar (`GameBoard`, `BoardTile`, `PlayerToken`):** 28 kareli 8×8 dış çeper geometrisi ve 1:1 kare oranı korundu. 9 kare türü birbirinden belirgin karton taş renkleri, ikonları ve temiz Türkçe etiketleriyle ayrıştırıldı; kare yüzeylerindeki tekrarlı "Faz 2" yazıları kaldırılıp detay/sonuç modallarına taşındı. Merkezde `board-center.webp` üzerindeki tabela görünür bırakıldı ve alt-orta bölüme zar atışı sırasında geçici büyüyen yüksek kontrastlı kompakt zar paneli yerleştirildi. `tokens/mones.webp` ve `tokens/pril.webp` piyonları beyaz/krem madalyon + oyuncu renk halkası içinde kare değerini kapatmayacak şekilde konumlandı.
- **Oyuncu ve İşletme Panelleri (`ActivePlayerPanel`, `BusinessPanel`, `UpgradesModal`):** Büyük karakter portresi, `icons/coins.webp` ile büyütülmüş Pati Parası ve İtibar değerleri, dengeli iki yan panel düzeni kuruldu. Pati Kafe için gerçek 5 seviye görseli (`level-1..5.webp`) yalnızca Pati Kafe’ye bağlandı; diğer 5 işletmede kendi portreleri ve inceleme modalında açıkça *"Genel çarşı dükkânı iç mekân önizlemesidir"* notuyla `generic-shop.webp` kullanıldı.
- **Envanter, Kartlar, Geçiş & Oyun Sonu (`GameBottomBar`, `TileOutcomeCard`, `TileDetailModal`, `TurnHandoverOverlay`, `GameOverScreen`):** Başlangıç eşyaları (`sans-tilsimi.webp`, `indirim-kuponu.webp`) ve Şans/Ödül kart arka yüzleri (`chance-back.webp`, `reward-back.webp`) bağlandı. Alt aksiyon panelinde buton konumları sabitlenip **Zar At** / **Turu Bitir** birincil aksiyonlara dönüştürüldü. Sıra geçiş ekranı yumuşak radyal oyuncu teması ve büyük portre ile güncellendi; oyun sonu ekranına `icons/trophy.webp`, kazanan portre vurgusu ve `reduced-motion` uyumlu hafif kutlama parıltısı eklendi.
- **Responsive Genişletme:** `360×640` küçük telefonlarda dikey sıkıştırma yerine 1:1 kare tahta + kontrollü dikey kaydırma ve yapışkan alt aksiyon çubuğu sağlandı.

---

## 2. Kullanılan Görseller (41 / 41 WebP)

| Kategori | Kullanılan Dosyalar | Adet |
|---|---|---|
| Karakter Kartları (`characters/`) | `tarcin.webp`, `pamuk.webp`, `zeytin.webp`, `misket.webp`, `karamel.webp`, `gece.webp` | 6 |
| Karakter Portreleri (`characters/portraits/`) | `tarcin.webp`, `pamuk.webp`, `zeytin.webp`, `misket.webp`, `karamel.webp`, `gece.webp` | 6 |
| İşletme Kartları (`businesses/`) | `pati-kafe.webp`, `miyav-pastanesi.webp`, `cicekli-pati.webp`, `minik-kitapci.webp`, `balikci-tezgahi.webp`, `pati-butik.webp` | 6 |
| İşletme Portreleri (`businesses/portraits/`) | `pati-kafe.webp`, `miyav-pastanesi.webp`, `cicekli-pati.webp`, `minik-kitapci.webp`, `balikci-tezgahi.webp`, `pati-butik.webp` | 6 |
| İşletme Seviyeleri (`businesses/levels/pati-kafe/`) | `level-1.webp`, `level-2.webp`, `level-3.webp`, `level-4.webp`, `level-5.webp` | 5 |
| İşletme İç Mekânları (`businesses/interiors/`) | `pati-kafe.webp` (temizlenmiş `445×236`), `generic-shop.webp` (`473×236`) | 2 |
| Tahta Merkezi (`board/`) | `board-center.webp` (`726×695`) | 1 |
| Piyonlar (`tokens/`) | `mones.webp`, `pril.webp` | 2 |
| Başlangıç Eşyaları (`items/`) | `sans-tilsimi.webp`, `indirim-kuponu.webp` | 2 |
| Kart Arka Yüzleri (`cards/`) | `chance-back.webp`, `reward-back.webp` | 2 |
| Özel İkonlar (`icons/`) | `coins.webp`, `trophy.webp`, `dice-pair.webp` | 3 |
| **Toplam** | **Tüm paket görselleri** | **41** |

---

## 3. Eksik Görseller (Sonraki Fazlar)

Aşağıdaki görseller henüz görsel pakette bulunmadığından sonraki fazlarda eklenecektir:

- **Diğer 5 İşletmenin Seviye Görselleri (1–5):** `miyav-pastanesi`, `cicekli-pati`, `minik-kitapci`, `balikci-tezgahi`, `pati-butik` (şu an kendi portrelerini kullanıyorlar).
- **Diğer 5 İşletmenin Özgün İç Mekân Görselleri:** Şu an açık etiketle `generic-shop.webp` gösteriliyor.
- **Faz 2+ Eşya Görselleri:** Başlangıçtaki 2 eşya dışındaki 18 eşya görseli (`public/assets/items/`).
- **Kart Ön Yüzleri:** 40 şans kartı (`chance-cards/`) ve 12 ödül kartı (`reward-cards/`) ön yüzleri.
- **Geliştirme İkonları & Sesler:** 24 dükkân geliştirmesi görseli (`upgrades/`) ve ses efektleri/müzikler (`sounds/`).

---

## 4. Değiştirilen ve Eklenen Dosyalar

- **Görsel & Yedek Dosyalar:**
  - `docs/asset-backups/interiors/pati-kafe.webp`, `docs/asset-backups/interiors/generic-shop.webp`
  - `public/assets/businesses/interiors/pati-kafe.webp` (sağ kenar artığı temizlendi)
- **Veri & Yardımcılar:** `src/game-data/assets.ts`, `src/game-data/board-tiles.ts`, `src/lib/asset-scanner.ts`
- **Bileşenler:** `src/components/ui/GameAssetImage.tsx`, `src/components/ui/StorybookIcons.tsx`, `src/components/game/MainMenu.tsx`, `src/components/game/SetupWizard.tsx`, `src/components/game/StartingRollScreen.tsx`, `src/components/game/GameScreen.tsx`, `src/components/game/GameBottomBar.tsx`, `src/components/game/TurnHandoverOverlay.tsx`, `src/components/game/GameOverScreen.tsx`, `src/components/board/GameBoard.tsx`, `src/components/board/BoardTile.tsx`, `src/components/board/PlayerToken.tsx`, `src/components/board/TileDetailModal.tsx`, `src/components/players/ActivePlayerPanel.tsx`, `src/components/players/BusinessPanel.tsx`, `src/components/inventory/InventoryBar.tsx`, `src/components/shop/UpgradesModal.tsx`, `src/components/cards/TileOutcomeCard.tsx`
- **Testler & Çıktılar:** `tests/unit/asset-manifest.test.ts`, `tests/e2e/core-game-flow.spec.ts`, `tests/e2e/responsive-viewports.spec.ts`, `tests/e2e/capture-screenshots.spec.ts`, `docs/screenshots/phase-1.5/01-main-menu.png` … `08-game-over.png`, `docs/PHASE_1_5_REPORT.md`

---

## 5. Gerçek Test Sonuçları

Tüm doğrulamalar son kod düzenlemesinden sonra çalıştırıldı ve hatasız geçti:

| Kontrol | Komut | Gerçek Sonuç |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **Başarılı** (0 hata) |
| ESLint | `npm run lint` | **Başarılı** (0 hata, 0 uyarı) |
| Vitest Birim Testleri | `npm run test` | **Başarılı** — 7 test dosyası, 27/27 test geçti (`431ms`): motor kuralları + 41 asset manifesti doğrulaması |
| Production Build | `npm run build` | **Başarılı** — `next build --webpack` hatasız derlendi (`7.9s` + `8.7s` TS) |
| Playwright E2E | `npm run test:e2e` | **Başarılı** — 9/9 Chromium testi geçti (`54.0s`): tüm 6 karakter/işletme kartının yüklenmesi, tarayıcı konsolunda 0 asset/4xx hatası, kare tıklanabilirliği, aynı karede 2 piyon görünürlüğü, eksik asset SVG fallback, `reduced-motion`, Faz 1 kayıt uyumluluğu ve 6 viewport (`1280×800`, `1024×768`, `768×1024`, `390×844`, `844×390`, `360×640`) |

### Alınan Ekran Görüntüleri (`docs/screenshots/phase-1.5/`)
- `01-main-menu.png` — Ana Menü (`1280×800`)
- `02-character-selection.png` — Karakter Seçimi (`1280×800`)
- `03-business-selection.png` — İşletme Seçimi (`1280×800`)
- `04-starting-roll.png` — Başlangıç Zarı (`1280×800`)
- `05-tablet-landscape-game.png` — Yatay Tablet Oyun Ekranı (`1280×800`)
- `06-mobile-game.png` — Telefon Oyun Ekranı (`390×844`)
- `07-turn-handover.png` — Oyuncu Geçiş Ekranı (`1280×800`)
- `08-game-over.png` — Oyun Sonu Ekranı (`1280×800`)

---

## 6. Performans Değerlendirmesi

- Tüm görseller orijinal `.webp` formatında tutulmuş, Base64’e dönüştürülmemiştir.
- `AssetProvider` yalnızca sunucuda bir kez önbelleklenen `scanAvailableAssets()` listesini kullandığı için mevcut olmayan `.png`/`.svg` uzantılarına ağ isteği atılmaz.
- Her görsel `asset-manifest.json`’dan alınan gerçek `width` ve `height` değerleriyle render edildiği için layout shift (CLS) oluşmaz.
- Ana ekran ve tahta üzerindeki kritik görseller `eager`/`high` öncelikle, modal içi ikincil görseller `lazy` olarak yüklenir.
- `mix-blend-multiply` yalnızca beyaz zeminli izole ikon ve Pati Kafe seviye kabinlerinde kullanılmıştır; karakter ve dükkân portrelerinde renk bozulması oluşmaz.

---

## 7. Bilinen Sorunlar

- Diğer 5 işletmenin seviye görselleri ve özel iç mekânları henüz pakette bulunmadığı için şimdilik kendi portreleri ve açık etiketli genel dükkân iç mekânı kullanılmaktadır.
- Faz 2+ mekanikleri (20 eşya kullanımı, 40 şans/12 ödül kartı etkisi, 24 geliştirme satın alma, mağaza ekonomisi) bu aşamada bilerek devre dışı tutulmuştur.

---

## 8. Faz 2’ye Hazırlık Durumu

- Oyun motoru (`src/game-engine/`), ekonomi sabitleri, 28 karelik rota, skor formülü ve Faz 1 `localStorage` kayıt şeması (`pati_carsisi_save_v1`) %100 korunmuştur.
- Faz 2’de eklenecek kart ve eşya görselleri doğrudan `public/assets/` altındaki ilgili klasörlere bırakılıp `src/game-data/` eklentileriyle bağlanmaya hazırdır.
