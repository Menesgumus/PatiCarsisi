# Pati Çarşısı — Phase 6E.1 Ses Altyapısı

## Başlangıç ve kapsam

Başlangıç ve geri dönüş noktası [Phase 6D](https://github.com/Menesgumus/PatiCarsisi/commit/ec490dc8f6b7dbdfe21a513a2b433d8b24ff877a). Başlangıçta yerel `main`, `origin/main` ve uzak `main` eşleşti. Phase 6E.0 kararları [uygulama planında](PHASE_6E_IMPLEMENTATION_PLAN.md).

- [AudioEngine](../src/lib/audio/audio-engine.ts), decode edilmiş kısa efektleri Web Audio API ile, müziği tek `HTMLAudioElement` ile yönetir. SFX ve müzik ayrı gain üzerinden Master’a, müzik ayrıca fade gain üzerinden bağlanır.
- [Uygulama lifecycle’ı](../src/lib/audio/audio-lifecycle.ts) hidratasyondan sonra güvenilir aktivasyonu bekler. Açılış izni veya `play()` reddedildiğinde sonraki aktivasyon yeniden deneme sağlar. Sekme/görünürlük, sayfa geçişi ve unmount sırasında bekleyen efektler temizlenir. Müzik yalnız güncel ayarlar ve geçerli izinle sürdürülebilir.
- [Ayarlar](../src/components/game/SettingsModal.tsx) iki bağımsız 0–100 ses seviyesi, aç/kapat ve varsayılanlara döndürme kontrolü kazandı. Varsayılanlar müzik **45**, efekt **65**. Eski üç boolean korunur. Geçersiz veya eksik bir seviye yalnız kendi varsayılanına döner. Store yazma hatasını bildirirken yeni tercih mevcut oturumda kalır.
- Mute ilgili gain’i hemen sıfırlar. SFX kaynaklarını durdurur ve bekleyen yüklemeleri iptal eder. Müzik mute edilince kaynak kaldırılır. Gizlenmede güncel parça duraklatılabilir ve ön plana dönüşte izin varsa aynı konumdan devam eder.
- Efekt cache’i gerçek PCM uzunluğunu `length × channels × 4` ile hesaplar. Etkin buffer korunur, boşta olan eski buffer önce çıkarılır. Yüklemeler aynı URL için birleştirilir. Kapasite dolu veya sonucu geçmiş cue atlanır.
- 36 üretim ID’si `planned`. İki özgün teknik fixture `test-fixture`. Yerel MP3 kodlayıcısı bulunmadığından iki dosya da PCM WAV. Paket **543.400 bayt**. Örnek tepe değerleri efektte **−13,4 dBFS**, melodide **−19,1 dBFS**. [Envanter](AUDIO_ASSET_MANIFEST.md) · [Lisans ve üretim kaydı](AUDIO_LICENSES.md)

## Doğrulama

| Komut | Çıkış kodu | Sonuç |
|---|---:|---|
| `npm exec --offline --yes=false -- tsc --noEmit` | 0 | TypeScript doğrulandı |
| `npm run lint` | 0 | ESLint geçti |
| `npm run test` | 0 | 32 dosyada 138/138, 18 yeni birim testi |
| `npm run build` | 0 | Next.js webpack üretim derlemesi |
| `npm run test:e2e` | 0 | 54/54 Chromium, 5 yeni senaryo, 3,6 dakika |

İlk TypeScript koşusunda iki test double için zorunlu `override` işaretleri eksikti. İşaretler eklendikten sonra TypeScript ve build geçti. İlk tam E2E koşusundan sonra, biten tek çalımlık parçanın tekrar başlamasını engelleyen koruma ve eski oynatma yanıtı testi eklendi. Tablodaki E2E sonucu son üretim derlemesiyle, güncel kaynak ve test dosyaları hash ile doğrulanan geçici kopyada alındı.

| Ölçüt | Sonuç ve yöntem |
|---|---|
| Üretimde ilk render ve demo varlık isteği | Gerçek Chromium’da **0 ses isteği**. Sentetik tıklama ses bağlamını açmadı. Klavyeyle gerçek düğme aktivasyonu tek bağlam açtı. |
| Planlanan eksik üretim sesleri | Üretim akışında **0 istek**, dolayısıyla planlanan seslere ait **0 404**. Test rotasındaki kasıtlı 404 ayrı doğrulandı. |
| Eşzamanlılık | Birim testinde **4 etkin efekt**, en fazla **1 düşük öncelikli efekt**, en fazla **2 yükleme/decode**. Yüksek öncelik düşük önceliği kesebiliyor. |
| Cache | Birim testinde **3 MiB** sınırı, PCM boyutuna göre çıkarma ve sığmayan buffer reddi doğrulandı. |
| Gerçek oynatma | Chromium’da özgün PCM efekt decode edildi ve kaynak başlatıldı. Altı saniyelik WAV’ın medya zamanı ilerledi, loop yeniden başa döndü. Ayrı kanal mute, `pagehide`/`pageshow` ve kaynak temizliği gerçekleşti. |
| Hata yolları | Simüle edilmiş autoplay reddinin ardından yeni tıklama oynattı. Kasıtlı 404 ve geçersiz PCM sessiz sonuç verdi. |
| Kayıt ve motor | `SAVE_SCHEMA_VERSION = 5`. Maç store’u, `src/game-engine/`, migrasyonlar ve RNG kodu aynı. 173 WebP’nin hash’i Phase 6D envanteriyle eşleşti. |

## Ekran görüntüleri

Yedi Chromium görüntüsü görsel olarak incelendi. Son koşunun görüntüleri incelenen karelerle eşleşti. Önceki fazların arşiv ekran görüntüleri korundu.

[Masaüstü](screenshots/phase-6e-1/01-desktop-settings.png) · [390×844](screenshots/phase-6e-1/02-portrait-settings.png) · [360×640](screenshots/phase-6e-1/03-compact-settings.png) · [844×390](screenshots/phase-6e-1/04-landscape-settings.png) · [Müzik kapalı](screenshots/phase-6e-1/05-music-muted.png) · [Efekt kapalı](screenshots/phase-6e-1/06-sfx-muted.png) · [Bağımsız seviyeler](screenshots/phase-6e-1/07-independent-levels.png)

## Açık manuel doğrulamalar ve sonraki faz

Ses sahipliği görünürlük ve odakla yönetilir. Web Locks yerine bu basit politika kullanıldığından ayrı pencerelerde kesin tek sekme garantisi yoktur. iOS Safari autoplay, telefon arka planı/kilit ekranı, medya kesintisi, hoparlör/kulaklık kalitesi ve gerçek mobil performans manuel cihaz kabulünde açık. Üretim varlıkları hazırlandığında toplam ses boyutu, decode gecikmesi ve miks dinleme bütçesi ölçülür.

Phase 6E.2 özgün üretim efektleriyle başlar. Başlangıç koşulları temiz, uzakla eşleşen `main`, bu envanter ve 30 efektlik kapsam için açık kullanıcı onayıdır.
