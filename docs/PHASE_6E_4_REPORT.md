# Pati Çarşısı — Phase 6E.4 Oyun İçi Ses Entegrasyonu Raporu

## Başlangıç ve Kapsam

Başlangıç ve geri dönüş noktası `main @ 240b64760a966650bf7d90083481ef96424f60c6` (Phase 6E.2 + 6E.3). Çalışma alanı başlangıçta temiz ve `origin/main` ile 0/0 senkrondu.

Phase 6E.4, mevcut hibrit ses motorunu ([audio-engine.ts](../src/lib/audio/audio-engine.ts)) değiştirmeden ve oyun motorunu ([src/game-engine/](../src/game-engine/)) saf TypeScript olarak koruyarak **30 ses efektini** ve **3 aktif arka plan müziğini** (`m01`, `m02`, `m06`) kabul edilmiş canlı oyun olaylarına, UI etkileşimlerine ve animasyon hook'larına entegre etti.

## Uygulanan Değişiklikler

- **6E.4A — Tek Yaşam Döngüsü Köprüsü & İlk Tıklama Düzeltmesi:**
  - [game-audio-controller.ts](../src/lib/audio/game-audio-controller.ts) tek uygulama seviyesi `AudioEngine` örneğini [PatiCarsisiApp.tsx](../src/components/game/PatiCarsisiApp.tsx) üzerinden bağlar, oturum tekilleştirmesini (son 256 anahtar), rehydration bastırma belirtecini, iptal edilebilir `GAME_OVER` `m06` gecikmesini ve senkron/asenkron hata yalıtımını sağlar.
  - [audio-engine.ts](../src/lib/audio/audio-engine.ts) içinde ilk güvenilir tıklama yarışı giderildi: `AudioContext` zaten `running` ise `unlocked` senkron güncellenir; `pendingUnlock` sürüyorsa `playSfx` onu bekler ve sonrasında `generation`, `canPlaySfx()` (mute/foreground/dispose) ve `maxDelayMs` koşullarını yeniden doğrular.
  - [audio-lifecycle.ts](../src/lib/audio/audio-lifecycle.ts) içindeki `onGestureChange` kancasıyla, ilk güvenilir tıklamanın anında ekran değiştirdiği durumlarda (`Devam Et` → `m01`'den `m02`'ye geçiş) yeni müzik hedefinin aynı jest penceresinde başlaması sağlandı.
- **6E.4B — Oyun Olayları, UI, Piyon Adımları ve Lisans Atıfları:**
  - Saf eşleyici [game-audio-events.ts](../src/lib/audio/game-audio-events.ts) oluşturuldu ve yalnızca [use-game-store.ts](../src/stores/use-game-store.ts) içindeki canlı `dispatchAction` commit noktasına bağlandı.
  - [use-pawn-movement.ts](../src/hooks/use-pawn-movement.ts) yalnızca `!reducedMotion` iken ekranda gerçekten görünen ara adımlarda (`1 .. steps.length - 1`) `token-step` çalar.
  - [GameScreen.tsx](../src/components/game/GameScreen.tsx), [SetupWizard.tsx](../src/components/game/SetupWizard.tsx), [ShopModal.tsx](../src/components/shop/ShopModal.tsx), [UpgradeShopModal.tsx](../src/components/shop/UpgradeShopModal.tsx) ve [BusinessAbilityModal.tsx](../src/components/business/BusinessAbilityModal.tsx) UI etkileşimleri (`ui-click`, `ui-select`, `ui-confirm`, `ui-back`, `shop-open`) ile bağlandı.
  - [SettingsModal.tsx](../src/components/game/SettingsModal.tsx) içine varsayılan kapalı, daraltılabilir **"Ses Kaynakları ve Atıflar"** (`<details>`) bölümü eklendi (Oculus Audio Pack 01 CC BY 4.0 atfı, lisans/kaynak bağlantıları, düzenleme özeti ile Kenney & OpenGameArt CC0 bilgileri).
- **6E.4C — Müzik Sahne Politikası:**
  - [music-scene.ts](../src/lib/audio/music-scene.ts) ile `m01` (menü/kurulum/başlangıç zarı), `m02` (aktif oyun/kart/mağaza/devir) ve `m06` (oyun sonu tek çalım; SFX açıksa 780 ms iptal edilebilir gecikme, kapalıysa 0 ms) bağlandı. `m03`, `m04` ve `m05` katalogda pasif bırakıldı (0 otomatik ağ isteği).
- **6E.4D — Tekilleştirme, Gizlilik ve Rehydration:**
  - Gizli ödül kartları (`hidesSecretItemInPublicLog`) ile dolu/boş envanter durumları özdeş nötr `ui-confirm` üretir; Masraf karelerinde savunma eşyalı/savunmasız iniş özdeş `coin-spend` üretir; gizli kuponlar (`pazar-kuponu`, `indirim-kuponu`) standart alışverişle özdeş ses verir; gizli eşyalar (`hediye-paketi`, `takas-fisi`) sessizdir.
  - `END_TURN` ve `CONFIRM_STARTING_WINNER` geçişlerinde önce `stopAllSfx()` ile önceki oyuncunun bekleyen efektleri iptal edilir.
  - Yenileme / dış sekme yüklemelerinde (`hydrateFromStorage`, `resumeSavedGame`, `syncFromExternalTab`) geçmiş sesler ve otomatik tamamlanan eski hareket adımları bastırılır.

## Doğrulama Sonuçları

| Komut | Çıkış Kodu | Sonuç |
|---|---:|---|
| `npm exec --offline --yes=false -- tsc --noEmit` | 0 | TypeScript doğrulandı (0 hata) |
| `npm run lint` | 0 | ESLint geçti (0 hata, 0 uyarı) |
| `npm run test` | 0 | 35 dosyada **154/154** birim testi (önceki: 139, +15 yeni) |
| `npm run build` | 0 | Next.js webpack üretim derlemesi |
| `npm run test:e2e` | 0 | **60/60** gerçek Chromium E2E testi (önceki: 55, +5 yeni; tek geçici Windows dosya kilidi alınan `phase-6e-1` yeniden koşulup 5/5 doğrulandı) |

### Bütünlük ve Performans Kontrolleri
- **Görsel Envanter:** `173/173` canlı WebP SHA-256 değeri [phase-6-asset-manifest.json](phase-6-asset-manifest.json) ile birebir eşleşti.
- **Ses Envanteri:** `36/36` üretim ses dosyasının SHA-256 değeri [audio-asset-manifest.json](audio-asset-manifest.json) ile birebir eşleşti (toplam **15.576.820 bayt**); 2 teknik fixture korundu.
- **Oyun Motoru & Kayıt:** `src/game-engine/` ve `src/lib/storage/` üzerinde **0 satır değişiklik**; `SAVE_SCHEMA_VERSION = 5`, migrasyonlar, skor formülü ve RNG determinizmi korundu.
- **Tarayıcı Ağ & Limitler:** Gerçek Chromium'da ilk render'da **0 ses isteği** ve **0 AudioContext**; ilk güvenilir tıklamada **1 AudioContext** ve yalnızca gereken varlıklar (HTTP 200/206, 0 beklenmeyen 404, 36 varlığın toplu ön yüklemesi yok, pasif `m03`/`m04`/`m05` için 0 istek). 3 MiB PCM cache, maks. 4 eşzamanlı SFX, maks. 1 düşük öncelikli SFX ve maks. 2 eşzamanlı yükleme sınırları korundu.

## Ekran Görüntüleri

Yeni ekran görüntüleri [docs/screenshots/phase-6e-4/](screenshots/phase-6e-4/) altında saklandı (önceki faz arşivlerine dokunulmadı):
- [Masaüstü seviye atlama](screenshots/phase-6e-4/01-desktop-level-up-audio.png)
- [Masaüstü ayarlar ve CC BY 4.0 atıflar](screenshots/phase-6e-4/02-desktop-settings-credits.png)
- [360×640 dar mobil ayarlar ve atıflar](screenshots/phase-6e-4/03-compact-settings-credits.png)
- [844×390 yatay mobil ayarlar ve atıflar](screenshots/phase-6e-4/04-landscape-settings-credits.png)

## Açık Manuel Kontroller ve Sonraki Faz (Phase 6E.5)

- **İşitsel Kalite & Miks:** 36 ses varlığının gerçek kulaklık/hoparlör ile işitsel kabulü henüz tamamlanmadı (otomatik Chromium testleri işitsel kaliteyi doğrulamaz).
- **`m02` Döngü Dikişi:** *Calm fireplace guitar song* parçasının kesintisiz döngü kalitesi kaynak dosyada doğrulanmamıştır; manuel dinleme kabulünde değerlendirilmelidir.
- **Cihaz & Tarayıcı:** Safari (macOS/iOS) ve fiziksel telefon (kilit ekranı, çağrı/medya kesintisi, mobil performans) doğrulamaları açık kalmaya devam eder.
- **Phase 6E.5 Başlangıç Koşulları:** Temiz ve `origin/main` ile senkronize `main` branch, 154/154 birim + 60/60 E2E yeşil baseline, kullanıcı işitsel dinleme/cihaz geri bildirimi ve açık kullanıcı onayı.

İlgili belgeler: [Olay Haritası](AUDIO_EVENT_MAPPING.md) · [Lisanslar](AUDIO_LICENSES.md) · [Proje Devir Teslimi](PROJECT_HANDOVER.md)
