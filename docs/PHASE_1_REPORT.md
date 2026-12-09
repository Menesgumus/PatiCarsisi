# Pati Çarşısı — Mönes & Pril Edition: Faz 1 Tamamlanma Raporu

## 1. Tamamlanan Özellikler

- **Proje Altyapısı ve Tasarım Sistemi:** Next.js App Router (`16.4.6`), React (`19.3.1`), TypeScript Strict Mode (`strict: true`, `noUncheckedIndexedAccess: true`), Tailwind CSS v4, Zustand, Motion, Lucide React, Vitest, Playwright ve ESLint kuruldu; tüm bağımlılıklar `package-lock.json` ile sabitlendi. Harici font indirmesi olmadan yerel tipografi yığını ve sıcak masalsı kutu oyunu renk paleti (`#F7F0E3`, `#51725D`, `#B46E7C`, `#B88D49`, `#93683F`, `#3E3025`, `#A58BC7`, `#E8BC61`) uygulandı.
- **Ana Menü (`MainMenu`):** Yeni Oyun, Devam Et (yalnızca geçerli aktif kayıt varsa aktif), Nasıl Oynanır? ve Ayarlar seçenekleri oluşturuldu. Aktif kayıt varken Yeni Oyun seçildiğinde üzerine yazma onay diyaloğu açılır.
- **Oyun Kurulumu (`SetupWizard`):** Varsayılan oyuncu adları (`Mönes`, `Pril`), 4 oyun modu (`12`, `24`, `36` raund ve `Sınırsız — Sonsuz Çarşı`), mekanik olarak eşit 6 karakter (`Tarçın`, `Pamuk`, `Zeytin`, `Misket`, `Karamel`, `Gece`) ve birbirinden bağımsız 6 işletme (`Pati Kafe`, `Miyav Pastanesi`, `Çiçekli Pati`, `Minik Kitapçı`, `Balıkçı Tezgâhı`, `Pati Butik`) seçimi eklendi. Her iki oyuncu karakter ve işletme seçmeden oyun başlatılamaz.
- **Başlangıç Zarı (`StartingRollScreen`):** `STARTING_ROLL` aşamasında `actorId` doğrulaması `startingRoll.activeRoller` üzerinden yapılır. Eşitlikte tekrar zar atılır; kazanan oyun boyunca raundun ilk oyuncusu olarak kalır.
- **Saf TypeScript Oyun Motoru (`src/game-engine/`):** React ve DOM’dan tamamen bağımsız olarak 13 aşamalı state machine (`SETUP` → `GAME_OVER`), 28 kareli saat yönünde tahta geometrisi (`0..27`, `27 → 0` döngüsel), tek seferlik `+3 PP` tur başı geliri, tek seferlik `+12 PP` başlangıç geçiş/iniş ödülü, 0 alt sınırlı para/itibar ekonomisi, dükkân seviye eşikleri (`L1: 0–1`, `L2: 2–3`, `L3: 4–6`, `L4: 7–9`, `L5: 10+`), sınırsız mod eşit tur kapanışı ve `cash + floor(totalUpgradeInvestment * 0.60) + reputation * 5` skor formülü geliştirildi.
- **28 Karelik Tahta ve Piyonlar (`GameBoard`, `BoardTile`, `PlayerToken`):** 8x8 dış çeper koordinatları motor geometrisinden okunur; aynı karedeki piyonlar birbirini kapatmayacak şekilde ofsetlenir. Küçük ekranlarda kareler sadeleştirilmiş görünür ve tıklanınca detay modalı açılır.
- **Pass & Play Geçişi (`TurnHandoverOverlay`):** Tur bitiminde mevcut oyuncunun paneli kapatılır; Mönes (`#51725D`) ve Pril (`#B46E7C`) renkli tam ekran gizlilik kalkanı açılır ve "Hazırım" denmeden sıradaki oyuncunun envanter/işletme bilgileri gösterilmez.
- **Kare Etkileri ve Faz 2+ İşaretleri:** Gelir, Masraf, Başlangıç ve Mola (seçimli: `+6 PP` veya `+1 İtibar`) kareleri aktiftir. Şans, Pazar, Ödül, Yatırım ve Etkinlik kareleri ile Mağaza/Geliştirmeler/Başlangıç Eşyaları açıkça *"Faz 2’de Eklenecek"* / *"Sonraki Faz"* olarak işaretlenmiştir.
- **Otomatik Kayıt ve Çoklu Sekme Güvenliği:** `try/catch` korumalı `localStorage` kalıcılığı, şema sürümü (`schemaVersion: 1`), sayfa yenilemesinde çift gelir/ödül önleyen `rehydrateGameState()`, bellek içi fallback + kullanıcı uyarısı ve `storage` olayı üzerinden çoklu sekme uyarısı eklendi.
- **Oyun Sonu Ekranı (`GameOverScreen`):** Mönes ve Pril karakterleri, kazanan/beraberlik bilgisi, kalan para, itibar puanı, işletme değeri, toplam skor, tamamlanan raund sayısı, Yeni Oyun ve Ana Menü butonları ile tamamlandı.

---

## 2. Oluşturulan Dosyalar

- **Kök Konfigürasyon & Plan:** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`, `.gitignore`, `IMPLEMENTATION_PLAN.md`
- **Tipler (`src/types/`):** `board.ts`, `catalog.ts`, `game.ts`, `player.ts`, `storage.ts`, `index.ts`
- **Merkezi Oyun Verisi (`src/game-data/`):** `assets.ts`, `board-tiles.ts`, `businesses.ts`, `characters.ts`, `economy.ts`, `game-modes.ts`, `starter-items.ts`
- **Oyun Motoru (`src/game-engine/`):** `board-geometry.ts`, `economy.ts`, `rehydrate.ts`, `rng.ts`, `state-factory.ts`, `tile-resolver.ts`, `transitions.ts`, `index.ts`
- **Depolama & Yardımcılar (`src/lib/`):** `asset-scanner.ts`, `cn.ts`, `format.ts`, `storage/keys.ts`, `storage/persistence.ts`, `storage/validator.ts`
- **Store & Hook’lar (`src/stores/`, `src/hooks/`):** `use-game-store.ts`, `use-settings-store.ts`, `use-dice-animation.ts`, `use-hydrated.ts`, `use-pawn-movement.ts`, `use-reduced-motion.ts`
- **Arayüz Bileşenleri (`src/app/`, `src/components/`):**
  - `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`
  - `src/components/ui/`: `AssetProvider.tsx`, `GameAssetImage.tsx`, `GameButton.tsx`, `GameModal.tsx`, `ParchmentCard.tsx`, `PhaseBadge.tsx`, `StorybookIcons.tsx`
  - `src/components/animations/DiceRoller.tsx`
  - `src/components/board/`: `BoardTile.tsx`, `GameBoard.tsx`, `PlayerToken.tsx`, `TileDetailModal.tsx`
  - `src/components/players/`: `ActivePlayerPanel.tsx`, `BusinessPanel.tsx`
  - `src/components/inventory/`: `InventoryBar.tsx`, `ItemDetailModal.tsx`
  - `src/components/shop/`: `ShopModal.tsx`, `UpgradesModal.tsx`
  - `src/components/cards/`: `RestChoiceModal.tsx`, `TileOutcomeCard.tsx`
  - `src/components/game/`: `GameBottomBar.tsx`, `GameOverScreen.tsx`, `GameScreen.tsx`, `GameTopBar.tsx`, `HowToPlayModal.tsx`, `MainMenu.tsx`, `PatiCarsisiApp.tsx`, `SettingsModal.tsx`, `SetupWizard.tsx`, `StartingRollScreen.tsx`, `TurnHandoverOverlay.tsx`
- **Testler & Çıktılar:**
  - `tests/unit/`: `board-movement.test.ts`, `economy-and-score.test.ts`, `game-modes-and-endless.test.ts`, `starting-roll.test.ts`, `storage-and-rehydrate.test.ts`, `turn-state-machine.test.ts`
  - `tests/e2e/`: `capture-screenshots.spec.ts`, `core-game-flow.spec.ts`, `responsive-viewports.spec.ts`
  - `public/assets/*/.gitkeep`
  - `docs/screenshots/phase-1/01-main-menu.png` … `08-game-over.png`
  - `docs/PHASE_1_REPORT.md`

---

## 3. Mimari Kararlar

1. **Çerçeveden Bağımsız Motor:** `src/game-engine` yalnızca saf TypeScript fonksiyonları içerir ve RNG enjeksiyonu (`RngProvider`) kullanır; React/Zustand/DOM bağımlılığı yoktur.
2. **Animasyon-Sonuç Ayrımı & Bayat Çağrı Koruması:** Gerçek zar ve hareket planı motor tarafından `ROLL_DICE` sırasında üretilir. Animasyon tamamlama aksiyonları (`COMPLETE_STARTING_ROLL_ANIMATION`, `COMPLETE_ROLL_ANIMATION`, `COMPLETE_MOVEMENT`) `turnNumber` ve `actionId` doğrular; ayrıca duvar saati süresi + `visibilitychange` kontrolüyle arka plan sekmelerinde veya `prefers-reduced-motion` durumunda kilitlenme engellenir.
3. **404’süz Merkezi Asset Taraması:** Sunucu tarafında çalışan `scanAvailableAssets()` `public/assets/` altındaki `.webp`, `.png` ve `.svg` dosyalarını tarayıp `AssetProvider` ile istemciye aktarır. Dosya mevcut değilse `GameAssetImage` ağ isteği atmadan doğrudan özel çizim SVG placeholder gösterir; görsel eklendiğinde kod değişikliği gerekmeden otomatik devreye girer.
4. **Ağ Bağımlılığı Olmayan Tipografi:** Üretim derlemesinde harici font indirme riskini ortadan kaldırmak için `globals.css` içinde yerel editöryal serif (`--font-display`) ve yüksek okunabilirlikli sans-serif (`--font-sans`) font yığını kullanılmıştır.
5. **Windows Yol Uyumluluğu:** `package.json` betiklerinde `--webpack` ve `next.config.ts` içinde `outputFileTracingRoot: path.resolve(process.cwd())` tanımlanarak boşluk ve Türkçe karakter içeren çalışma yolunda kararlı derleme sağlanmıştır.

---

## 4. Test Komutları ve Gerçek Sonuçları

Tüm kontroller son düzenlemeden sonra çalıştırıldı ve hatasız geçti:

| Kontrol | Komut | Gerçek Sonuç |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **Başarılı** (0 hata) |
| ESLint | `npm run lint` | **Başarılı** (0 hata, 0 uyarı) |
| Vitest Birim Testleri | `npm run test` | **Başarılı** — 6 test dosyası, 24/24 test geçti (`3.66s`) |
| Production Build | `npm run build` | **Başarılı** — `next build --webpack` hatasız derlendi ve statik sayfalar üretildi |
| Playwright E2E | `npm run test:e2e` | **Başarılı** — Chromium üzerinde 7/7 test geçti (`36.2s`): `core-game-flow`, `capture-screenshots` ve 5 viewport (`1280x800`, `1024x768`, `768x1024`, `390x844`, `844x390`) |

### Alınan Gerçek Tarayıcı Ekran Görüntüleri (`docs/screenshots/phase-1/`)

- `01-main-menu.png` — Ana Menü (`1280x800`)
- `02-character-selection.png` — Karakter Seçimi (`1280x800`)
- `03-business-selection.png` — İşletme Seçimi (`1280x800`)
- `04-starting-roll.png` — Başlangıç Zarı (`1280x800`)
- `05-tablet-landscape-game.png` — Yatay Tablet Oyun Ekranı (`1280x800`)
- `06-mobile-game.png` — Telefon Oyun Ekranı (`390x844`)
- `07-turn-handover.png` — Oyuncu Geçiş Ekranı (`1280x800`)
- `08-game-over.png` — Oyun Sonu Ekranı (`1280x800`)

---

## 5. Bilinen Eksiklikler (Faz 2+ Kapsamı)

Aşağıdaki mekanikler bilinçli olarak Faz 1 dışında bırakılmış ve arayüzde geçici olarak işaretlenmiştir:

- 20 kullanılabilir eşya ve eşya kullanma aksiyonu (yalnızca 2 başlangıç eşyası envanterde incelenebilir).
- 24 dükkân geliştirmesi ve satın alma akışı (seviye eşikleri altyapısı hazırdır).
- 40 şans kartı ve 12 ödül kartı destesi (Şans/Hediye/Ödül kareleri Faz 2 bilgilendirme kartı açar).
- Pazar, Yatırım ve Etkinlik karelerinin tam ekonomik etkileri.
- İşletmelere özgü özel yetenekler ve pasif bonuslar.
- Ses efektleri, arka plan müziği dosyaları, PWA manifest/service worker ve Docker paketlemesi.

---

## 6. Kullanıcı Tarafından Eklenmesi Gereken Görseller

Kod değişikliği yapılmadan doğrudan aşağıdaki yollara `.webp` (öncelikli), `.png` veya `.svg` dosyaları bırakılabilir:

- **Tahta Merkezi:** `public/assets/board/board-center.webp`
- **Karakter Portreleri (`public/assets/characters/`):** `tarcin.webp`, `pamuk.webp`, `zeytin.webp`, `misket.webp`, `karamel.webp`, `gece.webp`
- **İşletme Görselleri (`public/assets/businesses/`):** `pati-kafe.webp`, `miyav-pastanesi.webp`, `cicekli-pati.webp`, `minik-kitapci.webp`, `balikci-tezgahi.webp`, `pati-butik.webp`
- **Başlangıç Eşyaları (`public/assets/items/`):** `sans-tilsimi.webp`, `indirim-kuponu.webp`
- **Oyuncu Piyonları (`public/assets/tokens/`):** `mones.webp`, `pril.webp`

---

## 7. Sonraki Faza Hazırlık Durumu

- `TurnPhase` (`POST_ROLL`, `SHOPPING`, `AWAITING_CHOICE`), `DeckState`, `BusinessState` (`purchasedUpgradeIds`, `totalUpgradeInvestment`, `activePassiveIds`) ve `BUSINESS_LEVEL_THRESHOLDS` sonraki fazlara doğrudan eklenebilecek şekilde hazırdır.
- Faz 2’de eklenecek eşya/kart/geliştirme sistemleri `src/game-data/` ve `src/game-engine/` içine eklenti olarak bağlanacaktır.

---

## 8. Lokal Çalıştırma Komutları

```bash
# Geliştirme sunucusu
npm run dev

# TypeScript + ESLint + Birim testler + Production Build + E2E
npx tsc --noEmit
npm run lint
npm run test
npm run build
npm run test:e2e

# Production sunucusu (build sonrası)
npm run start
```
