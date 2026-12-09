# PATİ ÇARŞISI — PHASE 6.0 RAPORU
## Faz 5 Son Kontrol Hata Düzeltmeleri, Tutarlılık ve Mobil/Mağaza Ergonomisi

**Tarih:** 2026-11-27  
**Kapsam:** Phase 6.0 — Faz 5 son kontrolünde tespit edilen gerçek UI/UX, veri doğrulama, simülasyon sayacı ve ekran görüntüsü fikstürü hatalarının giderilmesi.  
**Kapsam Sınırı:** Oyun ekonomisi değerleri değiştirilmemiş, yeni mekanik/animasyon/ses eklenmemiş, mevcut 41 WebP korunmuş ve **Phase 6A başlatılmamıştır**.

---

## 1. Uygulanan 7 Düzeltme ve Değiştirilen Dosyalar

| # | Alan | Yapılan Değişiklik | Dosyalar |
|---|---|---|---|
| **1** | **Satın Alma Tutarlılığı & Kayıt Koruması** | `isValidGameState` içine ortak satın alma hakkı tutarlılık kuralı (`purchasesUsedThisTurn >= purchasedOffers + purchasedUpgrades` ve `<= maxPurchasesPerTurn`) eklendi. `loadSaveEnvelope` içindeki `INVALID_JSON` ve `INVALID_SCHEMA` dallarından sessiz `removeItem` çağrıları kaldırılarak bozuk veya uyumsuz kayıtların asla sessizce silinmemesi sağlandı. `v1–v4 -> v5` geçerli migrasyonlar korundu. | [validator.ts](../src/lib/storage/validator.ts#L368-L382), [persistence.ts](../src/lib/storage/persistence.ts#L59-L85), [migration.ts](../src/lib/storage/migration.ts#L221-L253) |
| **2** | **Kurulum Akışı (`SetupWizard`)** | 2. adımda iki oyuncu da karakter seçmeden `3. İşletmeler` sekmesine ve `setup-next-to-businesses` butonuna geçiş engellendi; `setup-start-game` iki işletme seçilene kadar kilitli tutuldu. Footer mesajı aktif adıma duyarlı hale getirildi ve geri dönüşlerde seçimler korundu. | [SetupWizard.tsx](../src/components/game/SetupWizard.tsx#L119-L135), [SetupWizard.tsx](../src/components/game/SetupWizard.tsx#L417-L454) |
| **3** | **Mobil Üst Çubuk (`360x640`)** | `max-w-[74px]` daraltması kaldırılarak `max-w-[128px]`, `px-2.5 text-xs` ile **Mönes** ve **Pril** isimlerinin `360x640` görünümünde kesilmeden tam görünmesi sağlandı; `< 400px` genişlikte `R 4/24` kompakt raund etiketi ve `36px` dokunma hedefli kare ikon butonları düzenlendi. | [GameTopBar.tsx](../src/components/game/GameTopBar.tsx#L49-L140) |
| **4** | **Mağaza Ergonomisi (`1280x800`)** | `GameModal` azami yüksekliği `sm:max-h-[92dvh]` yapılıp başlık/gövde/footer iç boşlukları dengelendi; `UpgradeShopModal` kart ve indirim kutularının dikey yüksekliği kompaktlaştırılarak `1280x800`'de 3 geliştirme kartının `Geliştir` butonları alt çubuk tarafından kapatılmadan aynı anda görünür hale getirildi (küçük ekranlarda modal içi kontrollü kaydırma korundu). | [GameModal.tsx](../src/components/ui/GameModal.tsx#L51-L92), [UpgradeShopModal.tsx](../src/components/shop/UpgradeShopModal.tsx#L172-L405) |
| **5** | **Mobilde Özel Yetenek Erişimi** | Ana alt aksiyon çubuğuna (`GameBottomBar`) 5. büyük buton eklemeden, mobil üst özet şeridine (`360x640`, `390x844`, `768x1024`) ve yatay mobil panele (`844x390`) tek dokunuşla `BusinessAbilityModal` açan `Hazır / Bekler / Kullanıldı` rozetli `mobile-ability-trigger-btn` eklendi; `mobile-business-summary` üzerinde de canlı yetenek durumu gösterildi. | [GameScreen.tsx](../src/components/game/GameScreen.tsx#L347-L660) |
| **6** | **Fikstür & Oyun Geçmişi Tutarlılığı** | Phase 5 ekran görüntüsü fikstüründeki `Round 4` `history` kaydı güncellendi; eşya mağazası görüntüsü (`05-item-shop-ozel-tasarim.png`) gerçek arayüz üzerinden satın alma yaptırılarak `0/1` hakkı ve `Tur Hakkı Doldu` durumlarıyla uyumlu hale getirildi. | [capture-phase-5-screenshots.spec.ts](../tests/e2e/capture-phase-5-screenshots.spec.ts), [phase-5-abilities-and-support.spec.ts](../tests/e2e/phase-5-abilities-and-support.spec.ts) |
| **7** | **Simülasyon `DRAW` Sayacı** | `winnerId === null \|\| winnerId === 'DRAW'` kontrolü eklenerek `36_rounds` içindeki `1` beraberlik `secondWins` hanesinden ayrıldı; `firstWins + secondWins + ties === matches` ve `sum(strategyWins) + ties === matches` assertion'ları eklendi. | [phase-5-economy-simulations.test.ts](../tests/unit/phase-5-economy-simulations.test.ts#L575-L632) |

---

## 2. Doğrulama Sonuçları (Son Düzenleme Sonrası)

| Kontrol | Komut | Sonuç |
|---|---|---|
| TypeScript Statik Kontrol | `npx tsc --noEmit` | **Geçti** (0 hata) |
| ESLint Kod Kalitesi | `npm run lint` | **Geçti** (0 hata) |
| Vitest Birim & Simülasyon Testleri | `npm run test` | **Geçti** — **27 test dosyası, 101 / 101 test** |
| Üretim Derlemesi (`next build`) | `npm run build` | **Geçti** (`next build --webpack`) |
| Playwright E2E & Responsive Testleri | `npm run test:e2e` | **Geçti** — **29 / 29 E2E testi** (6 viewport dahil) |

---

## 3. Yeniden Koşulan 90 Deterministik Simülasyon Sonuçları

Ekonomik değerlere hiç dokunulmadan, yalnızca `DRAW` ayrımı düzeltilerek koşulan güncel çıktı (`seed = 70000..72441`):

| Oyun Modu | Toplam Maç | 1. Başlayan Galibiyeti | 2. Başlayan Galibiyeti | Beraberlik (`DRAW`) | Toplam Kontrolü | Ort. Skor Farkı | Ort. Çarşı Desteği | İmza Yeteneği |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| **12 Raund (`quick`)** | 30 | 16 (%53.3) | 14 (%46.7) | 0 | `16 + 14 + 0 = 30` | 17.5 | 2.63 / maç | %93 |
| **24 Raund (`classic`)** | 30 | 15 (%50.0) | 15 (%50.0) | 0 | `15 + 15 + 0 = 30` | 19.8 | 4.73 / maç | %93 |
| **36 Raund (`grand`)** | 30 | 19 (%63.3) | 10 (%33.3) | **1** | `19 + 10 + 1 = 30` | 31.6 | 13.30 / maç | %95 |

Strateji galibiyet toplamları da `30 - ties` (`quick: 30`, `classic: 30`, `grand: 29`) ile tam örtüşmektedir.

---

## 4. Görsel Doğrulama Ekran Görüntüleri (`docs/screenshots/phase-6-0/` ve Güncellenen Faz 5)

Aşağıdaki ekranların tamamı `read_file` ile görsel olarak doğrulanmıştır:
- [01-setup-characters-step.png](screenshots/phase-6-0/01-setup-characters-step.png) — Karakterler adımında 2 seçim tamamlandığında adım-duyarlı footer (`Karakter seçimi tamam!`)
- [02-setup-businesses-step.png](screenshots/phase-6-0/02-setup-businesses-step.png) — İşletmeler adımında yalnızca işletme yönergesi (`Tüm seçimler hazır!`)
- [03-mobile-360x640-game.png](screenshots/phase-6-0/03-mobile-360x640-game.png) — `360x640` görünümde tam **Mönes** ismi, yatay taşmasız tahta, `Hazır` yetenek butonu ve Raund 4 güncel son olay bandı
- [04-mobile-360x640-ability-modal.png](screenshots/phase-6-0/04-mobile-360x640-ability-modal.png) — `360x640` görünümde tek dokunuşla açılan `Sıcak İkram` yetenek modalı
- [05-upgrade-shop-1280x800.png](screenshots/phase-6-0/05-upgrade-shop-1280x800.png) — `1280x800` geliştirme mağazasında her iki indirim kutusu açıkken 3 `Geliştir` butonunun da ilk ekranda görünürlüğü
- [06-item-shop-post-purchase.png](screenshots/phase-6-0/06-item-shop-post-purchase.png) ve [05-item-shop-ozel-tasarim.png](screenshots/phase-5/05-item-shop-ozel-tasarim.png) — Satın alma sonrası `Satın Alma Hakkı: 0/1`, `Ödenen` fiyatı, `Satın Alındı` ve diğer ürünlerde `Tur Hakkı Doldu`

---

## 5. Sonraki Aşama (Phase 6A) Durumu

Mevcut 41 özgün WebP korunmuştur; `public/assets/businesses/levels/miyav-pastanesi/level-1..5.webp` henüz oluşturulmamış/eklenmemiştir ve **Phase 6A başlatılmamıştır**. Miyav Pastanesi seviye görselleri eklendikten sonra Phase 6A için açık onayınız beklenmektedir.
