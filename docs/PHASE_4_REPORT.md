# PATİ ÇARŞISI — MÖNES & PRİL EDITION
## Phase 4 Implementation Report: İşletme Geliştirmeleri, Yatırım Sistemi ve Dükkân İlerlemesi

**Tarih:** 27 Kasım 2026  
**Kapsam:** 24 Kalıcı İşletme Geliştirmesi (`U01`–`U24`), Kalıcı Pasif Bonuslar & Bağımsız Tavanlar, Ortak Satın Alma Hakkı, Yatırım Kareleri (`6, 15, 24`), Etkinleşen İki Eşya (`İndirim Kuponu`, `Vitrin Cilası`), Orijinal Etkilerine Dönen Dört Kart (`S14`, `S27`, `R07`, `R12`), Beş İşletme Seviyesi, Schema `v4` Kayıt Migrasyonu (`v1/v2/v3 → v4`) ve Mobil Dükkân Özeti.

---

## 1. 24 Geliştirme Mekanizmasının Uygulanma Durumu

Tüm 24 işletme geliştirmesi `src/types/upgrades.ts` ve `src/game-data/upgrades.ts` içinde tek merkezî katalogda tanımlanmış, tüm ekonomik etkiler React/DOM'dan tamamen bağımsız saf TypeScript oyun motoru katmanında (`src/game-engine/business-progression.ts`, `upgrade-effects.ts`, `shop.ts`, `tile-resolver.ts`, `event-resolver.ts`, `transitions.ts`) uygulanmıştır.  
`business.purchasedUpgrades: PurchasedUpgradeRecord[]` tek doğruluk kaynağıdır (`purchasedUpgradeIds`, `totalUpgradeInvestment`, `level`, `activePassiveIds` her mutasyonda `syncBusinessFromUpgrades` ile atomik olarak türetilir ve `validator.ts` tarafından sıkı biçimde doğrulanır).

| ID | İsim | Fiyat | Kategori | Anlık / Kalıcı Etki | Durum |
|---|---|---:|---|---|---|
| U01 | Ahşap Tabela | 10 PP | BRAND | Başlangıç geçiş/varışta `+2 PP` | Tam |
| U02 | Çiçekli Vitrin | 12 PP | DECOR | Anında `+1 İtibar` | Tam |
| U03 | Rahat Koltuklar | 14 PP | COMFORT | Gelir karelerinden `+2 PP` | Tam |
| U04 | Sıcak Işıklar | 16 PP | DECOR | Anında `+2 İtibar` | Tam |
| U05 | Yeni Raflar | 12 PP | EFFICIENCY | Gelir karelerinden `+1 PP` | Tam |
| U06 | Servis Tezgâhı | 16 PP | EFFICIENCY | Gelir karelerinden `+2 PP` | Tam |
| U07 | Enerji Tasarrufu | 15 PP | COMFORT | Kare masraflarına `-2 PP` | Tam |
| U08 | Pati Maskotu | 18 PP | BRAND | Anında `+2 İtibar` | Tam |
| U09 | Reklam Panosu | 18 PP | BRAND | Başlangıç geçiş/varışta `+3 PP` | Tam |
| U10 | Özel Ambalaj | 14 PP | EFFICIENCY | Eşya mağazasında kalıcı `-2 PP` | Tam |
| U11 | Mini Kitaplık | 13 PP | DECOR | Anında `+1 İtibar` | Tam |
| U12 | Fotoğraf Köşesi | 18 PP | DECOR | Anında `+2 İtibar` | Tam |
| U13 | Çiçek Bahçesi | 22 PP | DECOR | Anında `+3 İtibar` | Tam |
| U14 | Tente | 15 PP | COMFORT | Kare masraflarına `-2 PP` | Tam |
| U15 | Kasa Otomasyonu | 24 PP | EFFICIENCY | Sonraki kişisel turdan itibaren tur başı `+1 PP` | Tam |
| U16 | Sadakat Sistemi | 20 PP | BRAND | Satın alımdan sonraki her 3. kişisel tur başında `+1 İtibar` | Tam |
| U17 | Festival Standı | 18 PP | BRAND | Özel etkinlik karelerinde aktif oyuncuya `+4 PP` | Tam |
| U18 | İmza Ürünler | 25 PP | EFFICIENCY | Gelir karelerinden `+3 PP` | Tam |
| U19 | Cam Teras | 28 PP | PREMIUM | Anında `+1 İtibar` + gelir karelerinden `+2 PP` | Tam |
| U20 | İkinci Vitrin | 22 PP | PREMIUM | Anında `+2 İtibar` | Tam |
| U21 | İç Mimari | 30 PP | PREMIUM | Anında `+4 İtibar` | Tam |
| U22 | Pati Bahçesi | 26 PP | PREMIUM | Anında `+3 İtibar` | Tam |
| U23 | Güneş Paneli | 28 PP | PREMIUM | Kare masraflarına `-3 PP` | Tam |
| U24 | Altın Tabela | 32 PP | PREMIUM | Anında `+2 İtibar` + başlangıç geçiş/varışta `+3 PP` | Tam |

---

## 2. Kalıcı Bonus Sistemi

Tüm kalıcı bonuslar `computeBusinessPassives(business, currentPersonalTurn)` ve `evaluateTurnStartUpgradeBonuses(player, currentPersonalTurn)` üzerinden hesaplanır:

- **Bağımsız Tavanlar (`+6 PP`):**
  - `effectiveIncomeTileBonus = Math.min(6, rawIncomeTileBonus)` yalnızca `INCOME` karelerinde çalışır.
  - `effectiveStartPassBonus = Math.min(6, rawStartPassBonus)` yalnızca `START` geçiş ve varışlarında uygulanır; başlangıç karesine tam inişte temel `+12 PP`, kalıcı bonus (`<= +6 PP`) ve geçici `Çarşı Pasaportu` (`+6 PP`) tek seferde toplanır.
  - Faz 2 geçici eşyaları (`Reklam Broşürü +8 PP`, `Müşteri Çanı +1 İtibar`, `Çarşı Pasaportu +6 PP`) kalıcı `+6 PP` tavanına takılmadan ayrı olarak eklenir.
  - Karma geliştirmelerde (ör. `U19 Cam Teras`: gelir `+2 PP` + anlık `+1 İtibar`), gelir tavanına ulaşılsa dahi `previewUpgradeEffectiveGain` kullanıcıya gerçek kalan marjinal faydayı açıklar ve `+1 İtibar` etkisini korur.
- **Masraf Azaltma Sırası (Yalnızca `EXPENSE` Kareleri):**
  - Sıralama: `1. Temel masraf → 2. Kalıcı işletme indirimi (U07/U14/U23) → 3. Kalan masraf → 4. Uygun savunma eşyası → 5. Nakit tahsilatı (0 taban)`.
  - Kalıcı indirim masrafı `0 PP`'ye düşürürse `AWAITING_EXPENSE_RESPONSE` açılmaz ve doğrudan `RESOLVING_TILE` üzerinden özetlenir. Kart masrafları (`LOSE_CASH`) ve `S33 Müşteri Kapmaca` transferi etkilenmez.
- **Kasa Otomasyonu (`U15`):** `acquiredPersonalTurn < currentPersonalTurn` koşuluyla bir sonraki kişisel tur başlangıcında `+1 PP` ekler (`APPLY_TURN_START` / `rehydrateGameState`).
- **Sadakat Sistemi (`U16`):** Kişisel tur sayacı üzerinden satın alımdan sonraki her `3.` kişisel turda (`5 → 8 → 11`) `+1 İtibar` ekler ve `lastTriggeredPersonalTurn` günceller. Sayfa yenileme veya tekrar `APPLY_TURN_START` çağrısı çift ödeme üretmez. Geri sayım göstergesi bonus tetiklendikten hemen sonra `3 tur kaldı` değerine döner (hiçbir zaman `0`'da takılmaz).
- **Festival Standı (`U17`):**
  - `Çiçek Festivali` (Kare 9): Aktif oyuncuya `+6 + 4 = +10 PP`, rakibe `+3 PP` verir (rakip `U17` sahibi olsa da pasif oyuncuya ek bonus verilmez).
  - `Gece Pazarı` (Kare 23): Oyuncu `+8 PP` seçtiğinde `+12 PP`, `+1 İtibar` seçtiğinde `+1 İtibar` ve `+4 PP` aynı atomik işlemde uygulanır.
- **Özel Ambalaj (`U10`):** Yalnızca eşya mağazası fiyatlamasında `permanentItemDiscount = 2 PP` olarak uygulanır; geliştirme fiyatını etkilemez.

---

## 3. Ortak Satın Alma Hakkı, Yatırım Kareleri ve İndirim Sırası

- **Ortak Satın Alma Hakkı:** `ShopState.purchasesUsedThisTurn / maxPurchasesPerTurn (1)` eşya ve geliştirme mağazalarında ortaktır. Eşya alındıktan sonra geliştirme, geliştirme alındıktan sonra eşya satın alınamaz (`QUOTA_EXHAUSTED`). Ücretsiz kart/hediye ödülleri bu kotayı tüketmez.
- **Teklif Sabitliği ve `24/24` Tamamlama:** Her kişisel turda sahip olunmayan geliştirmeler arasından en fazla 3 benzersiz teklif (`upgradeOffers`) yalnızca motor geçişinde (`ensureShopOffersForTurn`) üretilir (`22` → `2`, `23` → `1`, `24/24` → `0`). `upgradeOffersInitialized` ve `upgradeOffersOwnerId` alanları sayesinde `24/24` tamamlanmış oyuncunun boş teklif dizisi yeniden rastgele teklif tetiklemez.
- **Yatırım Kareleri (`6, 15, 24`):** `board-tiles.ts` içinde `implementedInPhase1: true` ve `-4 PP` rozetiyle etkinleştirildi; aynı tur geliştirme mağazasında `-4 PP` indirim sağlar (`turnModifiers.investmentUpgradeDiscount`), tur sonunda sıfırlanır.
- **Geliştirme İndirim Hesaplama Sırası (`calculateUpgradePrice`):**
  1. Tavan: `Math.ceil(basePrice * 0.5)`.
  2. Ücretsiz indirimler (`Yatırım -4 PP` + `S14/S27/R12`) önce uygulanır.
  3. Tüketilebilir `İndirim Kuponu (-5 PP)` yalnızca kalan tavan boşluğunda `> 0 PP` ek indirim sağlıyorsa uygulanabilir (`COUPON_NO_BENEFIT`).
  4. `İndirim Kuponu` ve `Vitrin Cilası` birbirini dışlayan tek seçenektir (`CONFLICTING_ITEMS`); başarılı alımda `optionalItemUsedThisTurn` tüketilir, başarısız alımda veya vazgeçmede hiçbir eşya/para harcanmaz; dükkândan aynı tur alınan eşyalar en erken bir sonraki kişisel turda kullanılabilir.

---

## 4. Etkinleşen İki Eşya ve Orijinal Etkilerine Dönen Dört Kart

- **`src/game-data/items.ts`:** `indirim-kuponu` ve `vitrin-cilasi` `availability: 'ACTIVE'` konumuna geçirildi (`20/20` eşya aktif) ve `indirim-kuponu` tekrar `GIFT_PACKAGE_POOL` havuzuna eklendi (`5` temel eşya).
- **`src/game-data/feature-flags.ts`:** `GAME_FEATURE_FLAGS.upgradesEnabled = true` yapılarak **S14** (`Geliştirmeye -5 PP`), **S27** (`+6 PP veya Geliştirmeye -6 PP`), **R07** (`Ücretsiz İndirim Kuponu`) ve **R12** (`Geliştirmeye -5 PP`) orijinal Faz 4 etkilerine döndürüldü.
- **Eski Kayıt Koruması:** Faz 3'ten taşınan açık veya ödül bekleyen kartlarda `pendingCard.usesLegacyPhase3Variant = true` işaretlenerek oyuncunun gördüğü kart varyantı bozulmadan tamamlanır.

---

## 5. İşletme Seviyeleri, Görseller ve Skorlama

- **Seviye Eşikleri (`BUSINESS_LEVEL_THRESHOLDS`):**
  - Seviye 1 (`0–1`): Minik Dükkân
  - Seviye 2 (`2–3`): Mahalle Dükkânı
  - Seviye 3 (`4–6`): Popüler İşletme
  - Seviye 4 (`7–9`): Çarşının Gözdesi
  - Seviye 5 (`10–24`): Çarşının Yıldızı
- **Seviye 5 vs `24/24` Ayrımı:** Seviye 5'e ulaşıldığında "Sonraki Seviye" ilerleme çubuğu gizlenir (sahte Seviye 6 gösterilmez); koleksiyon sayacı `X/24` ayrı takip edilir ve **Tamamlanmış İşletme** rozeti yalnızca `24/24` olduğunda gösterilir (Sonsuz Çarşı modunu bitirmez).
- **Görseller & Seviye Atlama Deneyimi (`LevelUpCelebrationModal.tsx`, `BusinessDetailsModal.tsx`):** `Pati Kafe` kendi 5 seviye görselini (`level-1.webp`–`level-5.webp`) ve önceki/yeni görünüm karşılaştırmasını kullanır; diğer 5 işletmede yalnızca kendi özgün portreleri yeni seviye çerçevesiyle gösterilir.
- **Skor Formülü:** `score = cash + Math.floor(totalPaidUpgradePrice * 0.60) + reputation * 5`. Gerçek ödenmiş `paidPrice` değerleri önce toplanır, ardından `%60` değeri tek sefer aşağı yuvarlanır; işletme seviyesi ekstra skor üretmez.

---

## 6. Kayıt Şeması Migrasyonu (`v1 / v2 / v3 → v4`) ve Mobil İyileştirmeler

- **Schema `v4` (`src/lib/storage/keys.ts`, `validator.ts`, `migration.ts`):**
  - `v1`, `v2` ve `v3` kayıtları RNG çalıştırmadan `v4`'e taşınır; bakiye, itibar, envanter, konum, desteler, kullanılan `SHOPPING` kotası (`purchasesUsedThisTurn`), kazanılmış `cardItemDiscount` ve bekleyen `pendingCard` (`usesLegacyPhase3Variant: true`) korunur.
  - Çelişkili işletme veya teklif verisi taşıyan eski kayıtlar sessizce sıfırlanmaz; `MIGRATION_FAILED` döner ve ham `localStorage` verisi korunur.
- **Mobil İyileştirme (`GameScreen.tsx`):**
  - `390x844` gibi yeterli dikey alana sahip portre telefonlarda (`min-height: 740px` ve `orientation: portrait`) tahta + Son Olay şeridi ile alt aksiyon barı arasına kompakt aktif işletme özeti (`mobile-business-summary`) eklendi.
  - `360x640` küçük telefonlarda, `844x390` yatay telefonda ve masaüstü/tablet yatayda gizlenerek 1:1 tahta oranı ve ana buton görünürlüğü korundu.

---

## 7. Gerçek Doğrulama ve Test Sonuçları

Son düzenlemelerin ardından aşağıdaki komutların tamamı arka arkaya sıfır hata (çıkış kodu `0`) ile çalıştırılmıştır:

- `npx tsc --noEmit` — **Başarılı (0 hata)**
- `npm run lint` (`eslint`) — **Başarılı (0 hata / uyarı)**
- `npm run test` (`vitest run`) — **22 test dosyası / 86 test geçti** (mevcut 65 test kapsamı korundu + 5 yeni Faz 4 test paketi eklendi)
- `npm run build` (`next build --webpack`) — **Başarılı**
- `npm run test:e2e` (`playwright test`) — **22 E2E test geçti** (`phase-4-upgrades.spec.ts`, `capture-phase-4-screenshots.spec.ts` ve tüm 6 viewport doğrulaması dahil)
- **`docs/screenshots/phase-4/` Ekran Görüntüleri:** 12 gerçek tarayıcı ekran görüntüsü (`01-tablet-main-game.png` … `12-game-over-with-upgrades.png`) üretildi ve görsel olarak incelendi.

---

## 8. Eksik Görseller

- `src/game-data/assets.ts` içinde 24 geliştirme için `/assets/upgrades/u01.webp`–`u24.webp` kayıtları `UPGRADE_ASSETS` altında tanımlanmıştır.
- Proje kökündeki görsel paketinde henüz `u01.webp`–`u24.webp` dosyaları yer almadığından, `UpgradeArtworkPlaceholder.tsx` üzerinden kategori renkleri ve simgeleriyle tutarlı masalsı SVG yer tutucular render edilmektedir. Görseller eklendiğinde kod değişikliği gerekmeden otomatik yüklenecektir.

---

## 9. Ekonomi Dengeleme Notları (Faz 7 Hazırlığı — Deterministik Simülasyonlar)

5 farklı deterministik tohum (`101, 202, 303, 404, 505`) ile **Nakit Biriktiren (Mönes)** ve **Yatırımcı (Pril)** stratejilerinin tam oyun simülasyonlarından elde edilen gözlemler:

| Mod | Ort. Nakit Biriktiren Skor | Ort. Yatırımcı Skor | Yatırımcı Ort. Geliştirme | Masraf İndirimi Tetikleme | Gözlem |
|---|---:|---:|---:|---:|---|
| 12 Raund (`quick`) | **118.4** | **103.2** | 7.2 / 24 | 0.8 kez | Kısa oyunda `%60` yatırım değeri nedeniyle erken geliştirme harcaması puan dezavantajı yaratıyor (`-15.2` puan). |
| 24 Raund (`classic`) | **218.4** | **211.4** | 13.4 / 24 | 1.2 kez | Pasif gelir ve itibarlar farkı neredeyse kapatıyor (`-7.0` puan); dengeli geçiş noktası (~26–28 raund). |
| 36 Raund (`grand`) | **324.4** | **341.4** | 20.2 / 24 | 1.8 kez | Yatırımcı uzun vadede öne geçiyor (`+17.0` puan); kalıcı bonuslar ve anlık itibar birikiyor. |
| Sonsuz Mod (`160` tur) | **687.2** | **919.0** | **24.0 / 24** | 1.8 kez | Yatırımcı `24/24` koleksiyonunu tamamlayıp `+231.8` puan fark açıyor ve oyun sonlanmadan devam ediyor. |

Ek Faz 7 dengeleme bulguları:
1. **Kasa Otomasyonu (`U15`, 24 PP):** `24 PP` yatırımın `%60` işletme değeri (`14.4` puan) hemen dönse de kalan ~`10` puanlık farkın nakit akışıyla kapanması sonraki `10` kişisel turu (20 global raund) gerektiriyor; `12` ve `24` raundda maliyet/getiri oranı zayıf, `36` raund ve Sonsuz modda anlamlı.
2. **Sadakat Sistemi (`U16`, 20 PP):** Her `3` kişisel turda `+1 İtibar` (`+5 puan`); `12` raundda erken alınmazsa `1–2` kez, `24` raundda `4–6` kez, `36` raundda `8–10` kez tetiklenerek en güçlü orta/uzun vade yatırımlarından biri haline geliyor.
3. **Masraf Azaltma (`U07`, `U14`, `U23`):** Ortalama `0.8–1.8` kez tetiklendiği için tek başına ROI düşük; ancak `Pati Parası` dalgalanmalarını ve koruma eşyası tüketimini azalttığı için savunma stratejisini destekliyor.
4. **Gelir Tavanı (`+6 PP`) Etkisi:** `U03 + U05 + U06 + U18 + U19` toplamı `10 PP` olduğu için tam koleksiyona giden oyuncular `4 PP` nominal tavan taşması yaşıyor; geç oyunda tavan sonrası `U19 Cam Teras` yalnızca `+1 İtibar` ve `%60` değer için alınır hale geliyor.
5. **İndirim Kuponu ve Vitrin Cilası:** Ortak `optionalItemUsedThisTurn` sınırında olmalarına rağmen `İndirim Kuponu` (maks. `5 PP`) yüksek fiyatlı geliştirmelerde (`25–32 PP`) güçlü tasarruf, `Vitrin Cilası` ise doğrudan `+5` skor (`+1 İtibar`) katkısı sunarak `8 PP` mağaza fiyatını kolayca amorti ediyor.

---

## 10. Bilinen Sorunlar

- Bu aşamada kritik veya bloklayıcı bilinen bir hata yoktur.
- `src/components/shop/UpgradesModal.tsx` (Faz 1 geçici inceleme modalı) geriye dönük dosya uyumu adına projede tutulmuş olup `GameScreen.tsx` tarafından artık kullanılmamaktadır (Faz 5 temizliğinde kaldırılabilir).
- İşletmelere özgü özel imza yetenekleri kapsam gereği Faz 5'e bırakılmıştır (`BusinessPanel` ve `BusinessDetailsModal` üzerinde "Sonraki fazda açılır" bilgisi korunmuştur).
