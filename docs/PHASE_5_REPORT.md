# PATİ ÇARŞISI — PHASE 5 RAPORU
## İşletme İmza Yetenekleri, Adil Rekabet (Çarşı Desteği) ve Oynanış İyileştirmeleri

**Tarih:** 2026-11-27  
**Kapsam:** Faz 5 — 6 İşletme İmza Yeteneği, İsteğe Bağlı Mağaza İndirim Sırası, Çarşı Desteği, Kayıt Şeması `v5`, Güncel Kurallar Rehberi ve Tasarım Cilası  
**Durum:** Tamamlandı ve doğrulandı (**Faz 6 başlatılmadı**)

---

## 1. Gerçekleştirilen Teslimatlar ve Mimarî Özet

### 1.1. 6 İşletme İmza Yeteneği (Maçta 1 Kez)
Tüm yetenekler saf TypeScript oyun motoru (`src/game-data/business-abilities.ts`, `src/game-engine/business-ability-effects.ts`, `src/game-engine/transitions.ts`) üzerinden yönetilir:

| İşletme | Yetenek Adı | ID | Tür | Etki |
|---|---|---|---|---|
| **Pati Kafe** | Sıcak İkram | `sicak-ikram` | `GAIN_RESOURCES` | Anında `+7 PP` |
| **Miyav Pastanesi** | Günün Tatlısı | `gunun-tatlisi` | `GAIN_RESOURCES` | Anında `+2 PP ve +1 İtibar` |
| **Çiçekli Pati** | Bahar Buketi | `bahar-buketi` | `GAIN_RESOURCES` | Anında `+2 PP ve +1 İtibar` |
| **Minik Kitapçı** | Okuma Kulübü | `okuma-kulubu` | `UPGRADE_DISCOUNT` | Geliştirme Mağazasında `-7 PP` |
| **Balıkçı Tezgâhı** | Sabah Bereketi | `sabah-bereketi` | `GAIN_RESOURCES` | Anında `+7 PP` |
| **Pati Butik** | Özel Tasarım | `ozel-tasarim` | `SHOP_ITEM_DISCOUNT` | Eşya Mağazasında `-7 PP` |

- **Temel Kurallar:**
  - Her oyuncunun `signatureAbility` durumu birbirinden bağımsızdır (iki oyuncu aynı işletmeyi seçse bile ayrı ayrı izlenir).
  - Envanter yuvası kaplamaz; normal isteğe bağlı eşya, savunma eşyası veya ortak satın alma haklarını tüketmez.
  - Seviye atlamada, Başlangıç karesi geçişinde veya Sonsuz Çarşı moduna geçişte yenilenmez; maç sonunda kullanılmamış yetenek için ekstra puan eklenmez.
  - Kaynak yetenekleri (`USE_BUSINESS_ABILITY`) zorunlu `gameId` doğrular; yalnızca aktif oyuncunun `SHOPPING` aşamasında, satın alma hakkı henüz dolmamışken (`purchasesUsedThisTurn < maxPurchasesPerTurn`) kullanılabilir ve vazgeçilirse harcanmaz.

### 1.2. İsteğe Bağlı Mağaza İndirimleri, İndirim Sırası ve %50 Tavanı
- `Okuma Kulübü` ve `Özel Tasarım` mağazalarda **asla otomatik işaretlenmez** (tamamen kullanıcının onay kutusuyla isteğe bağlıdır).
- İndirim uygulama sırası (`src/game-engine/shop.ts`):
  1. Ücretsiz kare ve kart indirimleri (`Pazar`, `Yatırım`, şans/ödül kartı indirimleri)
  2. Kalıcı işletme indirimi (`U10 Özel Ambalaj`)
  3. İşletme imza yeteneği (`-7 PP`)
  4. Tüketilebilir kupon (`Pazar Kuponu -4 PP` / `İndirim Kuponu -5 PP`)
- Toplam indirim `Math.ceil(basePrice * 0.5)` üst sınırını aşamaz.
- Sıfır ek fayda durumunda motor işlemi `ABILITY_NO_BENEFIT` ile reddeder; iptal, bakiye yetersizliği veya tam envanter değişim iptalinde yetenek ve kupon **hiçbir zaman** tüketilmez.
- `Özel Tasarım` tam 4/4 envanterde yuva açmaz; değiştirme penceresi (`FullInventoryReplaceModal`) üzerinden onay ister. Başarılı alımda `paidPrice` alanı teklif üzerinde kaydedilir, herkese açık geçmişte eşya adı gizlenir (özel logda tam ad yazılır).

### 1.3. Adil Rekabet — Çarşı Desteği (`round-support.ts`)
- `2. raund` başlangıcından itibaren, yalnızca oyun `GAME_OVER` ile bitmeden raund geçişinde (`END_TURN` sırasında `turnIndexInRound === 1`) bir sonraki turun başlangıç gelirinden (`+3 PP` ve `U15/U16`) **önce** değerlendirilir.
- Gerçek toplam skor (`nakit + ⌊toplam ödenen geliştirme yatırımı × %60⌋ + itibar × 5`) farkı `>= 25` ise (beraberlik yoksa) geride olan oyuncuya `+4 PP` Çarşı Desteği eklenir.
- Yeni raund devrinde ve tahtada engelleyici olmayan, sakin tonlu `Çarşı Desteği` bandıyla gösterilir; sonraki raunda geçildiğinde veya fark `< 25` olduğunda otomatik temizlenir.

### 1.4. Kayıt Şeması `v5` Migrasyonu ve Arayüz İyileştirmeleri
- `SAVE_SCHEMA_VERSION = 5` (`src/lib/storage/keys.ts`, `validator.ts`, `migration.ts`).
- `v1 / v2 / v3 / v4 -> v5` migrasyonu sıfır RNG kullanır, `signatureAbility` alanını kullanılmamış olarak başlatır, geçmişe dönük Çarşı Desteği/kaynak üretmez (`lastSupportEvaluatedRound` mevcut raunda sabitlenir), `v4` geliştirme tekliflerinde yalnızca güvenilir bilinen `paidPrice` değerlerini aktarır (eski eşya `paidPrice` değerlerini uydurmaz; `"Satın Alındı"` olarak gösterir). Bozuk eski kayıtlar `MIGRATION_FAILED` döner ve ham `localStorage` verisini silmez.
- `SetupWizard.tsx`, `BusinessPanel.tsx`, `BusinessDetailsModal.tsx`, `BusinessAbilityButton.tsx`, `BusinessAbilityModal.tsx`, `ShopModal.tsx`, `UpgradeShopModal.tsx`, `TurnHandoverOverlay.tsx`, `BoardTile.tsx` (`INVESTMENT` karelerinde masaüstü `İndirim -4 PP` / dar mobil `İnd. -4`), `SettingsModal.tsx`, `ItemDetailModal.tsx`, `HowToPlayModal.tsx` güncellendi; kullanılmayan `src/components/shop/UpgradesModal.tsx` kaldırıldı.
- `HowToPlayModal.tsx`: 7 adımlı `Hızlı Başlangıç` (varsayılan açık), tüm ana başlıkları kapsayan katlanır bölümler, `ECONOMY_CONFIG` ile tam uyumlu değerler (`45 PP`, `0 İtibar`, `+12 PP` Başlangıç, `+6 PP / +1 İtibar` Mola, `Çiçek Festivali` / `Gece Pazarı`), skor örneği (`50 + 24 + 15 = 89 puan`) ve eski `"Sonraki Faz"` ibarelerinin sıfırlanması sağlandı.

---

## 2. Doğrulama Sonuçları (Son Değişiklik Sonrası)

| Kontrol | Komut | Sonuç |
|---|---|---|
| TypeScript Statik Kontrol | `npx tsc --noEmit` | **Geçti** (0 hata) |
| ESLint Kod Kalitesi | `npm run lint` | **Geçti** (0 hata) |
| Vitest Birim & Simülasyon Testleri | `npm run test` | **Geçti** — **27 test dosyası, 101 / 101 test** |
| Üretim Derlemesi (`next build`) | `npm run build` | **Geçti** (`/` ve `/_not-found` derlendi) |
| Playwright E2E & Responsive Testleri | `npm run test:e2e` | **Geçti** — **27 / 27 E2E testi** (6 görünüm dahil) |

### Phase 5 Kapsamında Eklenen / Güncellenen Testler
- `tests/unit/business-abilities.test.ts` (5 test)
- `tests/unit/ability-discounts-and-atomicity.test.ts` (4 test)
- `tests/unit/round-support-and-fairness.test.ts` (3 test — 12 raund tam motor maçı dahil)
- `tests/unit/save-migration-v5.test.ts` (2 test)
- `tests/unit/phase-5-economy-simulations.test.ts` (1 kapsamlı çoklu-strateji simülasyon testi)
- `tests/e2e/phase-5-abilities-and-support.spec.ts` (4 E2E senaryosu + 6 görünüm overflow kontrolü)
- `tests/e2e/capture-phase-5-screenshots.spec.ts` (10 görsel doğrulama yakalaması)

---

## 3. Ekonomi ve Adil Rekabet Simülasyon Telemetrisi

- **Yöntem:** Saf `dispatchGameAction` oyun motoru üzerinde belirlenmiş tohumlarla (`seed = 70000..72441`), **6 stratejinin** (`cash_hoarder`, `early_investor`, `income_focused`, `reputation_focused`, `item_heavy`, `balanced`) her oyun uzunluğunda dengeli başlangıç sırası ve döndürülmüş 6 işletme eşleşmesiyle oynadığı toplam **90 tam maç** (`30` maç × `12`, `24`, `36` raund).

| Mod (Raund) | Maç | 1. Başlayan Galibiyeti | 2. Başlayan Galibiyeti | Ort. Skor Farkı | Ort. Çarşı Desteği / Maç | İmza Yeteneği Kullanımı | Ort. Maks. İşletme Seviyesi |
|---|---|---|---|---|---|---|---|
| **12 Raund (`quick`)** | 30 | 16 (%53.3) | 14 (%46.7) | 17.5 | 2.63 | %93 | 4.47 |
| **24 Raund (`classic`)** | 30 | 15 (%50.0) | 15 (%50.0) | 19.8 | 4.73 | %93 | 5.00 |
| **36 Raund (`grand`)** | 30 | 19 (%63.3) | 11 (%36.7) | 31.6 | 13.30 | %95 | 5.00 |

- **Strateji Ortalama Skorları:**
  - `12 Raund`: `balanced` **134.3**, `cash_hoarder` 132.6, `early_investor` 127.4, `income_focused` 127.4, `reputation_focused` 121.4, `item_heavy` 113.4
  - `24 Raund`: `balanced` **254.5**, `income_focused` 243.2, `early_investor` 229.3, `cash_hoarder` 224.2, `reputation_focused` 223.7, `item_heavy` 216.2
  - `36 Raund`: `early_investor` **425.3** (10 galibiyet), `cash_hoarder` 378.9, `balanced` 373.9, `income_focused` 369.6, `item_heavy` 350.9, `reputation_focused` 336.1
- **Gözlem:** Aktif yatırım odaklı stratejiler orta ve uzun oyunlarda nakit bekletmeyi geride bırakmaktadır; başlangıç sırası dengelidir (24 raundda %50/%50); tüm 90 maç sıfır motor hatasıyla tamamlanmıştır.

---

## 4. Görsel Doğrulama Ekran Görüntüleri (`docs/screenshots/phase-5/`)

Tüm 10 görüntü Playwright ile yakalanıp `read_file` üzerinden tek tek görsel olarak denetlenmiştir:

| Dosya | Yakalama Türü | İçerik |
|---|---|---|
| `01-setup-business-abilities.png` | **Gerçek kurulum akışı** | `SetupWizard` 3. adımında 6 işletme kartı, gerçek imza yetenekleri ve `"Maçta 1 kez"` rozetleri |
| `02-game-desktop-ability-ready.png` | Tohumlanmış v5 durum (`1280x800`) | Aktif tahta, `İndirim -4 PP` yatırım kareleri ve sağ panelde `Sıcak İkram` (`Hazır`) butonu |
| `03-ability-confirm-modal.png` | Tohumlanmış v5 durum | `BusinessAbilityModal` nakit önizlemesi (`55 PP -> 62 PP`) ve iptal/onay butonları |
| `04-upgrade-shop-okuma-kulubu.png` | Tohumlanmış v5 durum | `UpgradeShopModal` içinde isteğe bağlı `Okuma Kulübü` onayı ve adım adım fiyat kırılımı |
| `05-item-shop-ozel-tasarim.png` | Tohumlanmış v5 durum | `ShopModal` içinde `Özel Tasarım`, canlı `Ödenecek` hesabı ve alınmış üründe `Ödenen` etiketi |
| `06-business-details-ability-used.png` | Tohumlanmış v5 durum | `BusinessDetailsModal` içinde kullanılan yetenek (`Kullanıldı`) durumu ve kalıcı bonus özeti |
| `07-round-support-handover.png` | Tohumlanmış v5 durum | `TurnHandoverOverlay` üstünde dostça `Çarşı Desteği — Mönes yeni raund başında +4 PP kazandı.` bandı |
| `08-how-to-play-guide.png` | **Gerçek menü akışı** | Güncellenmiş `HowToPlayModal` (7 adımlı Hızlı Başlangıç ve katlanır kurallar rehberi) |
| `09-mobile-portrait-390x844.png` | Tohumlanmış v5 durum (`390x844`) | Dikey mobil tahta, kompakt `İnd. -4` rozetleri ve taşmasız alt çubuk |
| `10-mobile-compact-360x640.png` | Tohumlanmış v5 durum (`360x640`) | Küçük mobil görünümde yatay taşma olmadan tahta ve kontrollerin okunabilir yerleşimi |

---

## 5. Faz 6 Durumu

Bu teslimatta **Faz 6 kapsamındaki hiçbir özellik geliştirilmemiştir.** Faz 5 sonrası bir sonraki aşama için kullanıcı onayı beklenmektedir.
