# PATİ ÇARŞISI — PHASE 6A RAPORU
## Business Level Artwork Integration (İşletme Gelişim Seviyesi Görselleri)

**Tarih:** 2026-11-27  
**Kapsam:** Yalnızca Phase 6A (6 işletme × 5 seviye = 30 işletme seviye görselinin denetimi, tip güvenli merkezî kayıt altına alınması, tüm UI yüzeylerine entegrasyonu, akıllı ön yükleme / işletme içi fallback mekanizması, testler ve manifest güncellemesi).  
**Durum:** Tamamlandı ve doğrulandı — Phase 6B için açık kullanıcı onayı beklenmektedir.

---

## 1. 30 İşletme Seviye Görseli Dosya ve Görsel Denetimi

Tüm 6 işletme klasöründe (`pati-kafe`, `miyav-pastanesi`, `cicekli-pati`, `minik-kitapci`, `balikci-tezgahi`, `pati-butik`) `level-1.webp` .. `level-5.webp` dosyaları doğrulandı; kopya, hatalı iç içe klasör veya bozuk RIFF/WEBP başlığı bulunmadı. 25 yeni WebP görselin tamamı görsel olarak incelendi ve L1 → L5 mimari/tabela gelişim sıralamasının her işletmeye uygun olduğu doğrulandı.

| # | Dosya Yolu | Boyut (px) | Dosya (B) | Görsel & İçerik Doğrulaması |
|---:|---|---|---:|---|
| 1 | `public/assets/businesses/levels/pati-kafe/level-1.webp` | 220×192 | 12170 | Korunan özgün Pati Kafe Seviye 1 |
| 2 | `public/assets/businesses/levels/pati-kafe/level-2.webp` | 224×216 | 16546 | Korunan özgün Pati Kafe Seviye 2 |
| 3 | `public/assets/businesses/levels/pati-kafe/level-3.webp` | 252×231 | 21390 | Korunan özgün Pati Kafe Seviye 3 |
| 4 | `public/assets/businesses/levels/pati-kafe/level-4.webp` | 291×234 | 26166 | Korunan özgün Pati Kafe Seviye 4 |
| 5 | `public/assets/businesses/levels/pati-kafe/level-5.webp` | 326×248 | 33446 | Korunan özgün Pati Kafe Seviye 5 |
| 6 | `public/assets/businesses/levels/miyav-pastanesi/level-1.webp` | 768×768 | 91616 | Küçük pembe pastane tezgâhı, çilekli pasta tabelası (Seviye 1) |
| 7 | `public/assets/businesses/levels/miyav-pastanesi/level-2.webp` | 768×768 | 114130 | Geniş vitrin, giriş kapısı ve ön masa düzeni (Seviye 2) |
| 8 | `public/assets/businesses/levels/miyav-pastanesi/level-3.webp` | 768×768 | 143828 | İki katlı teraslı pembe pastane cephesi (Seviye 3) |
| 9 | `public/assets/businesses/levels/miyav-pastanesi/level-4.webp` | 768×768 | 145880 | Çift vitrin, fiyonk armalı kemer ve şemsiyeli dış oturma (Seviye 4) |
| 10 | `public/assets/businesses/levels/miyav-pastanesi/level-5.webp` | 768×768 | 177164 | Üst kat kemerli salonuyla anıtsal pastane konağı (Seviye 5) |
| 11 | `public/assets/businesses/levels/cicekli-pati/level-1.webp` | 768×768 | 103250 | Yeşil tenteli kompakt ahşap çiçekçi standı (Seviye 1) |
| 12 | `public/assets/businesses/levels/cicekli-pati/level-2.webp` | 768×768 | 134652 | El arabası saksılı, kedi/pati amblemli çiçekçi dükkânı (Seviye 2) |
| 13 | `public/assets/businesses/levels/cicekli-pati/level-3.webp` | 768×768 | 156084 | Balkonlu, geniş çiçek vitrinli iki katlı yapı (Seviye 3) |
| 14 | `public/assets/businesses/levels/cicekli-pati/level-4.webp` | 768×768 | 183698 | Kedi heykelli kemer ve simetrik çift cephe (Seviye 4) |
| 15 | `public/assets/businesses/levels/cicekli-pati/level-5.webp` | 768×768 | 173522 | Cam sera kuleli görkemli çiçekçi amiral mağazası (Seviye 5) |
| 16 | `public/assets/businesses/levels/minik-kitapci/level-1.webp` | 768×768 | 135032 | Küçük vitrinli ve tabelalı ahşap kitapçı (Seviye 1) |
| 17 | `public/assets/businesses/levels/minik-kitapci/level-2.webp` | 768×768 | 153080 | Dış kitap standlı, çiçekli baca ve paspaslı kitapçı (Seviye 2) |
| 18 | `public/assets/businesses/levels/minik-kitapci/level-3.webp` | 768×768 | 167748 | Balkon okuma koltuğu ve üst kat kitaplığı (Seviye 3) |
| 19 | `public/assets/businesses/levels/minik-kitapci/level-4.webp` | 768×768 | 179818 | Mor bayraklı, okuma kulesi ve dış koltuklu köşe (Seviye 4) |
| 20 | `public/assets/businesses/levels/minik-kitapci/level-5.webp` | 768×768 | 196862 | Çatıdaki uyuyan kedi figürlü, iki katlı masalsı kitapçı (Seviye 5) |
| 21 | `public/assets/businesses/levels/balikci-tezgahi/level-1.webp` | 768×768 | 118052 | Mavi tenteli ahşap balıkçı tezgâhı (Seviye 1) |
| 22 | `public/assets/businesses/levels/balikci-tezgahi/level-2.webp` | 768×768 | 148098 | Kapalı dükkân kapılı ve fıçılı sahil balıkçısı (Seviye 2) |
| 23 | `public/assets/businesses/levels/balikci-tezgahi/level-3.webp` | 768×768 | 175638 | Balkonlu ve geniş deniz ürünleri tezgâhlı yapı (Seviye 3) |
| 24 | `public/assets/businesses/levels/balikci-tezgahi/level-4.webp` | 768×768 | 211154 | Altın çapa, üst teras masası ve çoklu lamba sergisi (Seviye 4) |
| 25 | `public/assets/businesses/levels/balikci-tezgahi/level-5.webp` | 768×768 | 241486 | Fener kuleli, can simitli ve bayraklı görkemli sahil dükkânı (Seviye 5) |
| 26 | `public/assets/businesses/levels/pati-butik/level-1.webp` | 768×768 | 126940 | Kıyafet vitrinli küçük ahşap butik (Seviye 1) |
| 27 | `public/assets/businesses/levels/pati-butik/level-2.webp` | 768×768 | 153906 | Çift vitrin, elbise askı tabelası ve sepetli ön cephe (Seviye 2) |
| 28 | `public/assets/businesses/levels/pati-butik/level-3.webp` | 768×768 | 168372 | Balkonlu ve patili tenteli geniş moda evi (Seviye 3) |
| 29 | `public/assets/businesses/levels/pati-butik/level-4.webp` | 768×768 | 198178 | Çift cepheli vitrin ve teras korkuluklu prestijli butik (Seviye 4) |
| 30 | `public/assets/businesses/levels/pati-butik/level-5.webp` | 768×768 | 211448 | İki kuleli, sancaklı ve ışıklı amiral Pati Butik konağı (Seviye 5) |

---

## 2. Mimari Güncellemeler ve Değişen Dosyalar

- **`src/game-data/assets.ts`:**
  - `BusinessLevelNumber` (`1 | 2 | 3 | 4 | 5`) ve `clampBusinessLevel(level)` eklendi.
  - `BUSINESS_LEVEL_ASSETS: Record<BusinessId, Record<BusinessLevelNumber, AssetSpec>>` ile tüm 6 işletmenin 5 seviyesi merkezî olarak tanımlandı; geriye dönük uyumluluk için `PATI_KAFE_LEVEL_ASSETS = BUSINESS_LEVEL_ASSETS['pati-kafe']` korundu.
  - `resolveBusinessShowcaseSpec(businessId, level, availableAssets?)` genelleştirildi: mevcut tüm işletmeler için ilgili seviye sprite'ını (`isLevelSpecific: true`) döndürür; dosya `availableAssets` içinde eksikse **yalnızca aynı işletmenin kendi portresine** (`BUSINESS_PORTRAIT_ASSETS[businessId]`, `isLevelSpecific: false`) düşer.
  - `ALL_BUSINESS_LEVEL_ASSETS` (30 dosya) ve `ALL_EXPECTED_PHASE_6A_ASSETS` (66 benzersiz dosya) eklendi; özgün 41 dosya listesi (`ALL_EXPECTED_PHASE_1_5_ASSETS`) korundu.
- **`src/components/ui/GameAssetImage.tsx`:**
  - `kind: 'business-level'` çözünürken önce işletmenin seviye görseli aranır; eksikse veya çalışma anında yüklenemezse (`failedSrcs` dizisi sayesinde 404 döngüsüne girmeden) aynı işletmenin kendi portresine, o da yoksa `BusinessIllustration` SVG yedeğine düşer. Yalnızca gerçek seviye sprite'ı çizilirken `mix-blend-multiply` uygulanır.
- **`src/hooks/use-preload-business-level.ts`:**
  - Yalnızca aktif oyuncunun bir sonraki seviyesini (`currentLevel + 1`) kontrollü şekilde ön belleğe alan `usePreloadNextBusinessLevel` hook'u eklendi (tüm 30 görsel birden ön yüklenmez).
- **UI Bileşenleri:**
  - `src/components/business/LevelUpCelebrationModal.tsx`: `isPatiKafe` koşulu kaldırıldı; tüm 6 işletmede `previousLevel → newLevel` görsel karşılaştırması etkinleştirildi (`testId="level-up-prev-artwork"`, `testId="level-up-new-artwork"`).
  - `src/components/players/BusinessPanel.tsx`, `src/components/business/BusinessDetailsModal.tsx`, `src/components/business/BusinessAbilityModal.tsx`, `src/components/game/GameScreen.tsx`: Hepsi `useAvailableAssets()` + genelleştirilmiş `resolveBusinessShowcaseSpec(...)` yapısına geçirildi; `GameScreen` içine `usePreloadNextBusinessLevel` bağlandı; sabit en-boy kutuları ve `object-contain` + `mix-blend-multiply` ile seviye geçişlerinde kayma/kırpılma önlendi.
  - `src/components/game/SetupWizard.tsx`: Korunan 6 tam işletme kartı (`/assets/businesses/<id>.webp`) değiştirilmedi.

---

## 3. Korunan Değişmezler

- Özgün 41 WebP ve 25 yeni WebP dosyasına dokunulmadı / yeniden sıkıştırılmadı.
- Seviye eşikleri (`0–1 → 1`, `2–3 → 2`, `4–6 → 3`, `7–9 → 4`, `10–24 → 5`), ekonomi değerleri, skor formülü ve kayıt şema sürümü (`SAVE_SCHEMA_VERSION = 5`) korundu.
- Production uygulamasının içine geliştirme amaçlı geçici galeri rotası eklenmedi.

---

## 4. Test ve Doğrulama Sonuçları

Son düzenlemelerden sonra tüm kontroller uçtan uca başarıyla çalıştırıldı:

1. `npx tsc --noEmit` → **Başarılı (0 hata)**
2. `npm run lint` → **Başarılı (0 hata / uyarı)**
3. `npm run test` → **28 test dosyası, 106/106 test geçti** (`tests/unit/asset-manifest.test.ts` ve `tests/unit/phase-6a-business-levels.test.ts` dahil)
4. `npm run build` (`next build --webpack`) → **Başarılı**
5. `npm run test:e2e` → **34/34 Playwright testi geçti** (tüm önceki faz E2E testleri + `tests/e2e/phase-6a-business-levels.spec.ts`: Setup kartları koruması, 5 yeni işletme seviye 1–5 karşılaştırması, 5 yeni işletmede level-up kutlaması, sayfa yenileme kalıcılığı, v4 eski kayıt migrasyonu, 6 responsive viewport ve sıfır console/pageerror/404 kontrolü).

---

## 5. Doğrulanan Ekran Görüntüleri (`docs/screenshots/phase-6a/`)

1. [01-levels-miyav-pastanesi.png](screenshots/phase-6a/01-levels-miyav-pastanesi.png)
2. [02-levels-cicekli-pati.png](screenshots/phase-6a/02-levels-cicekli-pati.png)
3. [03-levels-minik-kitapci.png](screenshots/phase-6a/03-levels-minik-kitapci.png)
4. [04-levels-balikci-tezgahi.png](screenshots/phase-6a/04-levels-balikci-tezgahi.png)
5. [05-levels-pati-butik.png](screenshots/phase-6a/05-levels-pati-butik.png)
6. [06-tablet-game-screen.png](screenshots/phase-6a/06-tablet-game-screen.png)
7. [07-phone-game-screen.png](screenshots/phase-6a/07-phone-game-screen.png)
8. [08-levelup-miyav-pastanesi.png](screenshots/phase-6a/08-levelup-miyav-pastanesi.png)
9. [09-levelup-cicekli-pati.png](screenshots/phase-6a/09-levelup-cicekli-pati.png)
10. [10-levelup-minik-kitapci.png](screenshots/phase-6a/10-levelup-minik-kitapci.png)
11. [11-levelup-balikci-tezgahi.png](screenshots/phase-6a/11-levelup-balikci-tezgahi.png)
12. [12-levelup-pati-butik.png](screenshots/phase-6a/12-levelup-pati-butik.png)
13. [13-business-details-minik-kitapci.png](screenshots/phase-6a/13-business-details-minik-kitapci.png)
14. [14-mobile-business-summary-strip.png](screenshots/phase-6a/14-mobile-business-summary-strip.png)

---

## 6. Güncellenen Phase 6 Asset Sayıları

- **Mevcut WebP Görselleri:** **66** (41 özgün + 25 Phase 6A işletme seviye görseli)
- **Kalan Çekirdek Eksik Görseller:** **96** (18 Eşya + 24 İşletme Geliştirmesi + 40 Şans Kartı + 12 Ödül Kartı + 2 Özel Etkinlik)
- **İsteğe Bağlı İkincil Cila Görselleri:** **11** (6 Yetenek Amblemi + 5 Özel İç Mekân)

Detaylı listeler [PHASE_6_ASSET_MANIFEST.md](PHASE_6_ASSET_MANIFEST.md) ve [phase-6-asset-manifest.json](phase-6-asset-manifest.json) dosyalarına işlendi.

---

**Sonraki Adım:** Phase 6A tamamlanmıştır. Phase 6B (18 eşya + 24 geliştirme görseli) için açık onay beklenmektedir.
