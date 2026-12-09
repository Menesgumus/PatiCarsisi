# PATİ ÇARŞISI — MÖNES & PRİL EDITION
## Phase 2 Tamamlama Raporu (Envanter, Kullanılabilir Eşyalar, Mağaza ve Ekonomik Kararlar)

Bu rapor, Faz 1 ve Faz 1.5 temeli korunarak tamamlanan **Faz 2** kapsamını, oluşturulan/güncellenen dosyaları, eşya/mağaza/migrasyon mimarisini ve doğrulanmış test sonuçlarını belgelemektedir.

---

## 1. Faz 2 Özeti ve Teslim Edilen Özellikler

1. **Merkezi 20 Eşyalık Katalog (`src/game-data/items.ts`, `src/types/items.ts`):**
   - **18 aktif (`ACTIVE`) eşya:** Zar düzenleme (`sans-tilsimi`, `cifte-zar`, `tekrar-sansi`, `pati-haritasi`, `hizli-teslimat`, `kestirme-bilet`), savunma (`tamir-cantasi`, `sigorta-policesi`, `semsiye`), hazırlık/tur değiştirici (`reklam-brosuru`, `musteri-cani`, `carsi-pasaportu`), itibar (`kurabiye-kutusu`, `altin-kurdele`, `ortak-ikram`) ve ekonomi (`pazar-kuponu`, `hediye-paketi`, `takas-fisi`).
   - **2 ertelenmiş (`DEFERRED_UPGRADES`) eşya:** `indirim-kuponu` ve `vitrin-cilasi` katalogda tanımlı tutulur; Faz 2 boyunca mağaza teklif havuzunun (`ACTIVE_SHOP_ITEM_IDS`) ve hediye havuzunun (`GIFT_PACKAGE_POOL`) dışında kalır ve kullanılamaz olarak işaretlenir.

2. **Saf TypeScript Oyun Motoru Etkileri (`src/game-engine/item-effects.ts`, `src/game-engine/transitions.ts`):**
   - Her kişisel turda **en fazla 1 isteğe bağlı eşya** (`optionalItemUsedThisTurn`), bundan bağımsız olarak **en fazla 1 savunma eşyası** (`defenseItemUsedThisTurn`) ve **en fazla 1 mağaza satın alımı** (`purchasesUsedThisTurn`) uygulanır.
   - Başarısız veya iptal edilen işlemler kullanım hakkını ve bakiyeyi tüketmez; `pazar-kuponu` yalnızca başarılı satın alma ile aynı atomik geçişte tüketilir.
   - Mağazadan o tur satın alınan eşyalar aynı tur kullanılamaz (`acquiredSource === 'SHOP' && acquiredAtTurnNumber === turnNumber`).

3. **Zar Düzenleme ve Çifte Zar Akışı (`DiceModifierModal.tsx`, `DoubleDiceModal.tsx`, `use-pawn-movement.ts`):**
   - Zar atışından sonra `POST_ROLL` aşamasında kullanılabilir zar eşyası varsa karar penceresi (`DiceModifierModal`) açılır; oyuncu isterse mevcut zarla ilerler (`BEGIN_MOVEMENT`), isterse 1 zar eşyası uygular.
   - `cifte-zar` `PRE_ROLL` aşamasında etkinleştirildiğinde zar atışı iki bağımsız D6 üretir ve `AWAITING_DICE_CHOICE` fazında seçim (`CHOOSE_DOUBLE_DICE`) beklenir.
   - Zar değiştirme sınırları `1..6` aralığında tutulur; `tekrar-sansi` zorunlu yeni sonuç uygular, geri alma yoktur.

4. **Masraf Savunması (`ExpenseDefenseModal.tsx`, `src/game-engine/tile-resolver.ts`, `src/game-engine/item-effects.ts`):**
   - `EXPENSE` karelerinde (ve ileride kart kaynaklı masraflarda) oyuncunun geçerli ve gerçek tasarruf sağlayan bir savunma eşyası varsa oyun `AWAITING_EXPENSE_RESPONSE` aşamasında durur ve nakit kesintisi karar sonrası yapılır.
   - `tamir-cantasi` yalnızca `TILE` masrafını (-8 PP), `sigorta-policesi` (-12 PP) ve `semsiye` (-5 PP) ise `TILE` ve `CARD` masraflarını azaltır. Nakit hiçbir koşulda 0'ın altına düşmez.

5. **Mağaza, Pazar İndirimi, Pazar Kuponu ve Dolu Envanter Değişimi (`src/game-engine/shop.ts`, `ShopModal.tsx`, `FullInventoryReplaceModal.tsx`):**
   - Her tur başında `ensureShopOffersForTurn` 3 benzersiz `ACTIVE` eşya teklifi oluşturur.
   - Pazar kareleri (`3`, `11`, `20` numaralı `MARKET` kareleri) o tur için `-3 PP` mağaza indirimi (`turnModifiers.marketItemDiscount`) uygular.
   - Bir eşyada Pazar + `pazar-kuponu` toplam indirimi `Math.ceil(basePrice / 2)` sınırını aşamaz; ek fayda sağlamayan durumlarda kupon kullanımına izin verilmez.
   - Envanter `4/4` doluyken normal alımlarda değiştirilecek yuva seçimi (`FullInventoryReplaceModal`) açılır; `pazar-kuponu` kullanılarak yapılan alımda kupon kendi yuvasını boşalttığı için ekstra değişim istenmez.

6. **Kayıt Migrasyonu (v1 → v2) ve Gizlilik (`src/lib/storage/migration.ts`, `validator.ts`, `persistence.ts`, `GameHistoryDrawer.tsx`):**
   - `SAVE_SCHEMA_VERSION = 2` yapısına yükseltildi; eski `schemaVersion: 1` kayıtları geçmiş nakit, itibar, pozisyon ve tur ödüllerini değiştirmeden taşır.
   - Migrasyon başarısız olursa `MIGRATION_FAILED` döner ve mevcut `localStorage` kaydı (`pati_carsisi_save_v1`) kesinlikle silinmez.
   - `GameHistoryDrawer`, `getVisibleHistory` ile diğer oyuncuya ait `PRIVATE` kayıtları filtreler; tur/oyuncu değiştiğinde açık modallar otomatik kapanır.

7. **Türkçe Dil Bilgisi ve UI İyileştirmeleri:**
   - `formatLocativeName` (`src/lib/format.ts`) ile el değiştirme ekranında isimlere uygun Türkçe bulunma hali (`Sıra Mönes’te!`, `Sıra Pril’de!`) uygulanır.
   - Üst çubuk (`GameTopBar.tsx`), mobil durum/tur bonusu şeridi (`GameScreen.tsx`), çift piyon yerleşimi (`PlayerToken.tsx`, `BoardTile.tsx`) ve işletme kartı alt metin okunabilirliği (`SetupWizard.tsx`) iyileştirildi.

---

## 2. Asset Durumu (Eşyalar)

- `public/assets/items/` dizininde hazır bulunan mevcut WebP dosyaları:
  - `sans-tilsimi.webp`
  - `indirim-kuponu.webp`
- Diğer **18 eşya** için `src/game-data/assets.ts` içinde standart `/assets/items/{id}.webp` yolları tanımlanmış olup, `StorybookIcons.tsx` üzerinden el çizimi çizgide özgün SVG yer tutucu ikonları sunulmaktadır. Sonraki görseller eklendiğinde bileşen kodu değişikliği gerekmeyecektir.

---

## 3. Oluşturulan ve Güncellenen Dosyalar

- **Tipler ve Oyun Verileri:**
  - `src/types/items.ts`, `src/types/shop.ts`, `src/types/player.ts`, `src/types/game.ts`, `src/types/storage.ts`, `src/types/catalog.ts`, `src/types/index.ts`
  - `src/game-data/economy.ts`, `src/game-data/items.ts`, `src/game-data/starter-items.ts`, `src/game-data/board-tiles.ts`, `src/game-data/assets.ts`
- **Oyun Motoru ve Depolama:**
  - `src/game-engine/rng.ts`, `src/game-engine/shop.ts`, `src/game-engine/item-effects.ts`, `src/game-engine/state-factory.ts`, `src/game-engine/tile-resolver.ts`, `src/game-engine/transitions.ts`, `src/game-engine/rehydrate.ts`, `src/game-engine/index.ts`
  - `src/lib/format.ts`, `src/lib/storage/keys.ts`, `src/lib/storage/validator.ts`, `src/lib/storage/migration.ts`, `src/lib/storage/persistence.ts`, `src/stores/use-game-store.ts`
- **Arayüz Bileşenleri ve Hook'lar:**
  - `src/hooks/use-pawn-movement.ts`
  - `src/components/ui/StorybookIcons.tsx`, `src/components/ui/GameAssetImage.tsx`, `src/components/ui/CashDeltaToast.tsx`
  - `src/components/inventory/InventoryBar.tsx`, `src/components/inventory/ItemDetailModal.tsx`
  - `src/components/cards/DiceModifierModal.tsx`, `src/components/cards/DoubleDiceModal.tsx`, `src/components/cards/ExpenseDefenseModal.tsx`, `src/components/cards/GameHistoryDrawer.tsx`
  - `src/components/shop/ShopModal.tsx`, `src/components/shop/FullInventoryReplaceModal.tsx`
  - `src/components/game/GameScreen.tsx`, `src/components/game/GameTopBar.tsx`, `src/components/game/GameBottomBar.tsx`, `src/components/game/TurnHandoverOverlay.tsx`, `src/components/game/SetupWizard.tsx`, `src/components/board/BoardTile.tsx`, `src/components/board/PlayerToken.tsx`
- **Testler ve Ekran Görüntüleri:**
  - Birim testler: `tests/unit/items-catalog-and-effects.test.ts`, `tests/unit/dice-modifiers.test.ts`, `tests/unit/expense-defense.test.ts`, `tests/unit/shop-and-market.test.ts`, `tests/unit/save-migration-v2.test.ts` (+ güncellenen mevcut test fikstürleri)
  - E2E testler: `tests/e2e/phase-2-gameplay.spec.ts`, `tests/e2e/capture-phase-2-screenshots.spec.ts`, `tests/e2e/core-game-flow.spec.ts`, `tests/e2e/capture-screenshots.spec.ts`
  - Ekran görüntüleri: `docs/screenshots/phase-2/` altında 9 PNG (`01-tablet-game-screen.png` – `09-history-drawer.png`)

---

## 4. Doğrulama Sonuçları

- `npx tsc --noEmit`: Başarılı (0 hata)
- `npm run lint`: Başarılı (0 hata, 0 uyarı)
- `npm run test` (Vitest): **12 test dosyası, 49/49 test geçti**
- `npm run build` (`next build --webpack`): Başarılı
- `npm run test:e2e` (Playwright): **14/14 test geçti** (tüm Faz 1.5 ve Faz 2 senaryoları ile `1280x800`, `1024x768`, `768x1024`, `390x844`, `844x390`, `360x640` ekran boyutları dahil)

---

## 5. Sonraki Fazlara Bırakılan Kapsam

40 şans kartı, 12 ödül kartı, 24 kalıcı işletme geliştirmesi ve işletme özel yetenekleri plan gereği sonraki fazlara bırakılmıştır; kullanıcı onayı olmadan uygulanmamıştır.
