# PATİ ÇARŞISI — MÖNES & PRİL EDITION
## Phase 3 Tamamlama Raporu (Şans Kartları, Ödül Kartları ve Özel Etkinlikler)

Bu rapor, Faz 1, Faz 1.5 ve Faz 2 temeli korunarak tamamlanan **Faz 3** kapsamını, 40 şans + 12 ödül kartının uygulanma durumunu, deste bütünlüğü ve kart çözüm güvenliği mimarisini, özel etkinlikleri, Faz 4'e bırakılan geçici etkileri, kayıt şeması migrasyonunu (`v1/v2 → v3`), mobil iyileştirmeleri ve doğrulanmış test sonuçlarını belgelemektedir.

---

## 1. Tamamlanan Özellikler

1. **Merkezi Kart & Etkinlik Kataloğu:**
   - [chance-cards.ts](../src/game-data/chance-cards.ts): **40 benzersiz şans kartı (`S01`–`S40`)** (`2, 8, 13, 17, 22, 27` numaralı `CHANCE` karelerine bağlı).
   - [reward-cards.ts](../src/game-data/reward-cards.ts): **12 benzersiz ödül kartı (`R01`–`R12`)** (`5, 18, 26` numaralı `REWARD` karelerine bağlı; olumsuz kart yok).
   - [events.ts](../src/game-data/events.ts): **2 özel etkinlik** (Kare 9 `Çiçek Festivali`, Kare 23 `Gece Pazarı`).
   - [feature-flags.ts](../src/game-data/feature-flags.ts): `GAME_FEATURE_FLAGS = { upgradesEnabled: false }`.

2. **Bağımsız Ortak Deste Algoritması (`src/game-engine/decks.ts`):**
   - Şans (40) ve Ödül (12) desteleri başlangıçta mevcut `RngProvider` üzerinden Fisher-Yates ile bağımsız olarak karıştırılır ve her iki oyuncu tarafından ortak kullanılır.
   - Bütünlük değişmezi: `drawPile + discardPile + (aktif aynı türden pendingCard)` her zaman Şans için **40**, Ödül için **12** benzersiz geçerli kart içerir (`validateDeckIntegrity`).
   - Çekilen kart çözülene kadar `discardPile`'a eklenmez (`PendingCard` olarak taşınır); deste tükenince yalnızca tamamlanmış `discardPile` kartları yeniden karıştırılır.
   - Bozuk başlatılmış deste verileri sessizce sıfırlanmaz (`DECK_CORRUPTED` hatası ve kayıt şema reddi).

3. **Kart Çözüm Güvenliği (`src/game-engine/transitions.ts`, `card-effects.ts`):**
   - Çekme (`COMPLETE_MOVEMENT`), açma (`REVEAL_CARD`: RNG ve ekonomi etkisi üretmez) ve çözüm (`CONFIRM_CARD` / `SUBMIT_CARD_CHOICE` / `RESOLVE_REWARD_INVENTORY` / `RESOLVE_EXPENSE`) ayrılmıştır.
   - Her işlem `gameId`, `actorId`, `turnNumber` ve `resolutionId` doğrulamasına tabidir; çift onay (`applied` + `cardResolved`), erken tur bitirme ve `REQUEST_ENDLESS_FINISH` engellenir.
   - Çoklu etkiye sahip kartlar (`S29 Tatlı Mola`: `+3 PP` ve `+1 İtibar`) ve iki oyunculu kartlar (`S30`–`S38`) tek atomik motor geçişinde uygulanır.
   - `S33 Müşteri Kapmaca` yalnızca `Math.min(4, opponent.cash)` kadar tutarı doğrudan aktarır; pasif oyuncuya savunma modalı açmaz ve envanterini ifşa etmez.

4. **Kart Kaynaklı Masraflar, Ücretsiz Eşya Ödülleri ve İndirimler:**
   - `LOSE_CASH` etkileri (`S16`–`S22`, `S26`) uygun savunma eşyası (`sigorta-policesi`, `semsiye`) ve gerçek nakit tasarrufu (`actualSavings > 0`) varsa `AWAITING_EXPENSE_RESPONSE` akışına girer; `tamir-cantasi` kart masrafında reddedilir.
   - Nakit ve itibar hiçbir koşulda 0'ın altına düşmez; geçmiş ve sonuç kartları nominal değer yerine gerçek tahsilat/değişim tutarını kaydeder.
   - Ücretsiz eşya ödülleri (`S11`–`S13`, `S28`, `S39`, `R06`–`R09`) 0 PP ile ve mağaza hakkı tüketmeden verilir; `4/4` dolu envanterde önceden belirlenip kaydedilmiş eşya için [RewardInventoryModal.tsx](../src/components/cards/RewardInventoryModal.tsx) açılır (yerine koy veya 0 PP ile reddet). Kazanılan ödül eşyası mevcut faz ve haklara uygunsa aynı tur kullanılabilir (`acquiredSource: 'REWARD'`).
   - Kart indirimleri (`S15`, `S27` geçici, `R11`: `turnModifiers.cardItemDiscount`) mağaza fiyatlandırmasında (`shop.ts`) Pazar indirimiyle birlikte ücretsiz öncelik alır; `Math.ceil(basePrice / 2)` tavanına tabidir ve `END_TURN` / `ACCEPT_HANDOVER` sırasında temizlenir.

5. **Kutu Oyunu Kart Tasarımı ve Mobil İyileştirmeler:**
   - [CardDrawModal.tsx](../src/components/cards/CardDrawModal.tsx), [SpecialEventModal.tsx](../src/components/cards/SpecialEventModal.tsx), [TileOutcomeCard.tsx](../src/components/cards/TileOutcomeCard.tsx) ve [CardArtworkPlaceholder.tsx](../src/components/ui/CardArtworkPlaceholder.tsx) ile 6 kategori renk teması (adaçayı yeşili, mercan kırmızısı, mor, mavi/turkuaz, altın, sıcak turuncu), `chance-back.webp` / `reward-back.webp` kapalı yüzleri ve `450ms` kart dönüş animasyonu (reduced-motion desteğiyle) eklendi.
   - Bölüm 12 mobil iyileştirmeleri: portre telefonda tahta üst şeride yaklaştırıldı, tahta altında ayrı kompakt **Son Olay** (`last-event-banner`) satırı eklendi, aktif tur bonusları (`active-turn-buffs`) ayrı alanda korundu ve tur başında eski zar yüzü yerine nötr hazır zar göstergesi (`DiceRoller.tsx`) kullanıldı.

---

## 2. 40 Şans Kartı & 12 Ödül Kartı Durumu

- **Şans Kartları (`S01`–`S40`):** 40 kartın tamamı aktif ve test edilmiştir.
  - Doğrudan Nakit / İtibar: `S01` (+12 PP), `S02` (+15 PP), `S03` (+8 PP), `S04` (+10 PP), `S05` (+6 PP), `S06` (+10 PP), `S07` (+2 İtibar), `S08` (+1 İtibar), `S09` (+1 İtibar), `S10` (+5 PP), `S40` (+4 PP).
  - Ücretsiz Eşya / İndirim: `S11` (Tamir Çantası), `S12` (Şans Tılsımı), `S13` (Kurabiye Kutusu), `S15` (Bu tur eşyaya 4 PP indirim).
  - Olumsuz Nakit / İtibar: `S16` (-6 PP), `S17` (-4 PP), `S18` (-5 PP), `S19` (-8 PP), `S20` (-7 PP), `S21` (-5 PP), `S22` (-6 PP), `S23` (-1 İtibar), `S24` (-1 İtibar).
  - Seçim & Çoklu Etki: `S25` (+8 PP veya +1 İtibar), `S26` (-6 PP veya -1 İtibar [`reputation >= 1` şartlı]), `S28` (+4 PP veya rastgele temel eşya), `S29` (+3 PP ve +1 İtibar atomik), `S39` (+10 PP veya rastgele temel eşya).
  - Ortak & Rekabet: `S30` (İkinize +5 PP), `S31` (İkinize +1 İtibar), `S32` (Aktif +6 / Rakip +3 PP), `S33` (Rakipten en fazla 4 PP al), `S34` (Aktif +1 İtibar / Rakip +3 PP), `S35` (Aktif +6 / Rakip +2 PP), `S36` (İkinize +4 PP), `S37` (Aktif +5 / Rakip +2 PP), `S38` (Aktif +1 İtibar / Rakip +3 PP).
- **Ödül Kartları (`R01`–`R12`):** 12 kartın tamamı aktif ve test edilmiştir (sıfır olumsuz kart):
  - `R01` (+12 PP), `R02` (+8 PP), `R03` (+5 PP), `R04` (+1 İtibar), `R05` (+2 İtibar), `R06` (Şans Tılsımı), `R08` (Tamir Çantası), `R09` (Kurabiye Kutusu), `R10` (+6 PP veya +1 İtibar), `R11` (Bu tur eşyaya 4 PP indirim).
- **Faz 4'e Bağlı Geçici Etkiler ve Orijinal Etkileri (`phase3Override`):**
  - **S14 İşletme Desteği:** Faz 3 aktif etkisi `+5 PP` | Faz 4 orijinal etkisi: `Bu tur geliştirmeye 5 PP indirim`.
  - **S27 Yatırım mı Kasa mı?:** Faz 3 aktif etkisi `+6 PP veya bu tur eşyaya 4 PP indirim` | Faz 4 orijinal etkisi: `+6 PP veya bu tur geliştirmeye 6 PP indirim`.
  - **R07 Kupon Zarfı:** Faz 3 aktif etkisi `Ücretsiz Pazar Kuponu` | Faz 4 orijinal etkisi: `Ücretsiz İndirim Kuponu`.
  - **R12 Mimar Rozeti:** Faz 3 aktif etkisi `+5 PP` | Faz 4 orijinal etkisi: `Bu tur geliştirmeye 5 PP indirim`.

---

## 3. Kayıt Şeması Migrasyonu (`v1/v2 → v3`)

- [keys.ts](../src/lib/storage/keys.ts): `SAVE_SCHEMA_VERSION = 3`.
- [migration.ts](../src/lib/storage/migration.ts): Hem `schemaVersion: 1` hem `schemaVersion: 2` kayıtlarını RNG çalıştırmadan `v3`'e yükseltir; nakit, itibar, pozisyon, envanter, tur ve raund sayılarını korur.
- Eski kayıtta yarım kalmış tur (`ROLLING`, `POST_ROLL`, `MOVING`, `RESOLVING_TILE`) varsa `legacyTurnCompatMode: true` atanır; eski tur güvenli tamamlandıktan sonra `END_TURN` / `ACCEPT_HANDOVER` ile temizlenir ve desteler ilk motor işleminde oluşturulup kaydedilir.
- Başarısız migrasyonda `MIGRATION_FAILED` döner ve mevcut `localStorage` kaydı (`pati_carsisi_save_v1`) silinmez.

---

## 4. Doğrulama Sonuçları

- `npx tsc --noEmit`: Başarılı (0 hata)
- `npm run lint`: Başarılı (0 hata, 0 uyarı)
- `npm run test` (Vitest): **17/17 test dosyası, 65/65 test geçti**
- `npm run build` (`next build --webpack`): Başarılı (statik üretim derlemesi tamamlandı)
- `npm run test:e2e` (Playwright): **17/17 test geçti** (tüm Faz 1.5, Faz 2, Faz 3 senaryoları ve `1280x800`, `1024x768`, `768x1024`, `390x844`, `844x390`, `360x640` viewportları)

### Faz 3 Ekran Görüntüleri (`docs/screenshots/phase-3/`)
1. `01-tablet-game-screen.png`
2. `02-mobile-game-screen.png`
3. `03-chance-card-face-down.png`
4. `04-chance-card-positive.png`
5. `05-chance-card-negative.png`
6. `06-chance-card-choice.png`
7. `07-card-expense-defense.png`
8. `08-chance-card-shared.png`
9. `09-reward-card.png`
10. `10-free-item-reward.png`
11. `11-full-inventory-reward.png`
12. `12-special-event-flower-festival.png`
13. `13-special-event-night-market.png`
14. `14-shop-card-discount.png`

---

## 5. Eksik Görseller (Manifest Kayıtlı, SVG Yer Tutuculu)

Merkezi [assets.ts](../src/game-data/assets.ts) manifestinde tanımlı olup henüz WebP dosyası eklenmemiş görseller için `CardArtworkPlaceholder` / `StorybookIcons` SVG yer tutucuları kullanılmaktadır:
- 40 şans kartı ön yüz illüstrasyonu (`/assets/chance-cards/s01.webp` – `s40.webp`; arka yüz `chance-back.webp` mevcut).
- 12 ödül kartı ön yüz illüstrasyonu (`/assets/reward-cards/r01.webp` – `r12.webp`; arka yüz `reward-back.webp` mevcut).
- 2 özel etkinlik illüstrasyonu (`/assets/events/flower-festival.webp`, `/assets/events/night-market.webp`).
- Faz 2'den kalan 18 eşya ikonu (`/assets/items/*.webp`, `sans-tilsimi.webp` ve `indirim-kuponu.webp` mevcut).

---

## 6. Faz 7 Ekonomi Dengeleme Notları

Faz 3 değerleri spesifikasyona sadık kalınarak değiştirilmeden korunmuştur; ileride Faz 7 simülasyonlarında değerlendirilmek üzere aşağıdaki başlıklar not edilmiştir:
- **S25 Hızlı Karar:** `+8 PP` ile `+1 İtibar` (`+5` oyun sonu skoru değeri + kart/eşya getirisi farkı) seçimi karşılaştırması.
- **S27 Yatırım mı Kasa mı? (Faz 3 geçici):** `+6 PP` nakit ile en fazla `4 PP` eşya indiriminin değer dengesi (`%50` indirim sınırı nedeniyle 4 PP indirim ancak `>= 7 PP` eşyalarda tam kullanılabiliyor).
- **S39 Altın Balık:** `+10 PP` nakit ile ortalama değeri `6–8 PP` olan rastgele temel eşya havuzunun karşılaştırması.
- **Kare 23 Gece Pazarı:** `+8 PP` ile `+1 İtibar` seçiminin oyun sonu skor etkisi (`8 PP` vs `5` puanlık itibar).
- **Pazar Kuponu:** Satın alma fiyatı (`5 PP`) ile sağladığı maksimum indirim (`4 PP`, indirim üst sınırı kısıtıyla bazen daha düşük) arasındaki net maliyet dengesi.

---

## 7. Bilinen Sorunlar ve Sonraki Faz Kapsamı

- 6, 15 ve 24 numaralı `INVESTMENT` kareleri, 24 kalıcı işletme geliştirmesi ve işletme özel yetenekleri plan gereği **Faz 4** kapsamına bırakılmıştır.
- `upgradeDiscount` alanı state ve `card-effects` üzerinde hazır tanımlanmıştır ancak `GAME_FEATURE_FLAGS.upgradesEnabled === false` iken Faz 3 geçici etkileri aktif kalır.
- Kayıt gizliliği tek cihaz `localStorage` üzerinden arayüz düzeyinde uygulanmaktadır.
