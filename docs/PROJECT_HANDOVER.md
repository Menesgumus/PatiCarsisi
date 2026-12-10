# Pati Çarşısı — Proje Devir Teslimi

Pati Çarşısı, Mönes ve Pril için tasarlanmış iki oyunculu, yerel pass-and-play ekonomik kutu oyunudur. İstemci tek Next.js App Router sayfasında çalışır. Tarayıcı, aktif maç ve ayarlar için yerel depolama kullanır.

## Doğrulanmış sürüm

Phase 1–5 oyun kurallarını, Phase 6.0 düzeltmeleri, Phase 6A–6C işletme seviyeleri, eşya, geliştirme ve kart görsellerini kapsar. Phase 6D beş işletme iç mekânı, altı imza yeteneği amblemi ve dar kapsamlı mağaza cilasını ekledi.

Son doğrulamada **120/120 birim testi** ve **49/49 Chromium E2E** geçti. TypeScript, ESLint ve üretim derlemesi çıkış kodu 0 ile tamamlandı. Ekran ölçümleri ve test kapsamı [Phase 6D raporunda](PHASE_6D_REPORT.md).

Phase 6E.1 tek hibrit ses motorunu, bağımsız müzik/efekt ayarlarını ve iki özgün teknik fixture’ı ekledi. Son doğrulamada **138/138 birim ve 54/54 Chromium E2E** geçti. TypeScript, ESLint ve üretim derlemesi de geçti. 30 efekt ve altı tema üretim planında. [Phase 6E.1 raporu](PHASE_6E_1_REPORT.md) · [Ses envanteri](AUDIO_ASSET_MANIFEST.md) · [Phase 6E planı](PHASE_6E_IMPLEMENTATION_PLAN.md)

Phase 6E.2 ve 6E.3’te 30 hazır efekt ve altı hazır müzik eklendi. Varlıkların kaynakları, CC0/CC BY koşulları ve SHA-256 değerleri ses manifestinde. İki teknik fixture korunuyor. Son doğrulama **139/139 birim ve 55/55 Chromium E2E**. [Hazır ses koleksiyonu raporu](PHASE_6E_2_3_REPORT.md) · [Dinleme kataloğu](audio-preview/index.html) · [Lisanslar](AUDIO_LICENSES.md)

Phase 6E.4, mevcut hibrit ses motorunu tek istemci köprüsü ve saf TypeScript olay eşleyicisiyle gerçek oyun olaylarına, UI etkileşimlerine, görünür piyon adımlarına ve `m01`/`m02`/`m06` müzik sahnelerine bağladı (`m03`/`m04`/`m05` katalogda pasif). İlk güvenilir tıklama unlock yarışı giderildi, pass-and-play ses gizliliği ile rehydration sessizliği eklendi ve Ayarlar içine daraltılabilir CC BY 4.0 atıf bölümü yerleştirildi. [Phase 6E.4 raporu](PHASE_6E_4_REPORT.md) · [Ses olay haritası](AUDIO_EVENT_MAPPING.md)

Phase 6E.5, `m02` (*Calm fireplace guitar song*) sonundaki 3,48 sn sönümlenme/sessizliği temizleyip 2,00 sn equal-power crossfade ile 192 kbps AAC-LC `m02.m4a` (`97,57 sn`, `0,03 dB` dikiş farkı) üreterek döngü kesintisini çözdü; kullanıcı yerel dinlemede M02 düzeltmesini ve genel ses deneyimini onayladı. Son doğrulama **154/154 birim ve 60/60 Chromium E2E**, 173 WebP ve 36 ses SHA-256 eşleşmesi tam, oyun motoru ve kayıt şeması **v5** değişmedi. [Phase 6E.5 raporu](PHASE_6E_5_REPORT.md) · [Phase 6E nihai raporu](PHASE_6E_FINAL_REPORT.md)

[Merkezi manifest](phase-6-asset-manifest.json) 173 canlı yolu, ölçüleri ve SHA-256 değerlerini içerir. Envanter 34 temel görsel, 30 işletme seviyesi, 20 eşya, 24 geliştirme, 40 şans kartı, 12 ödül kartı, 2 etkinlik, 5 yeni iç mekân ve 6 amblemden oluşur. Temel grubun içinde Pati Kafe ve genel iç mekân bulunur. Kökteki eski manifest ilk görsel paketin tarihsel kaydıdır.

## Kaynak haritası

| Alan | Giriş noktaları |
|---|---|
| Next.js 16.4.6, React 19.3.1, Tailwind CSS 4, Zustand 5 | [Layout](../src/app/layout.tsx), [sayfa](../src/app/page.tsx), [uygulama](../src/components/game/PatiCarsisiApp.tsx), [oyun ekranı](../src/components/game/GameScreen.tsx) |
| Motor ve kataloglar | [Tur geçişleri](../src/game-engine/transitions.ts), [ekonomi](../src/game-data/economy.ts), [yetenekler](../src/game-data/business-abilities.ts) |
| Görsel çözümleme | [Registry](../src/game-data/assets.ts), [tarayıcı](../src/lib/asset-scanner.ts), [AssetProvider](../src/components/ui/AssetProvider.tsx), [GameAssetImage](../src/components/ui/GameAssetImage.tsx) |
| Ses motoru ve entegrasyon | [AudioEngine](../src/lib/audio/audio-engine.ts), [lifecycle](../src/lib/audio/audio-lifecycle.ts), [köprü](../src/lib/audio/game-audio-controller.ts), [olay eşleyici](../src/lib/audio/game-audio-events.ts), [müzik sahnesi](../src/lib/audio/music-scene.ts), [ses kataloğu](../src/game-data/audio-assets.ts) |
| Kayıt ve devam etme | [Zustand store](../src/stores/use-game-store.ts), [kayıt](../src/lib/storage/persistence.ts), [migrasyon](../src/lib/storage/migration.ts), [doğrulama](../src/lib/storage/validator.ts), [rehydration](../src/game-engine/rehydrate.ts) |

## Korunan kurallar

- Kayıt şeması **v5**. v1–v4 kayıtlarını taşıyan migrasyonlar ve yenilemede çift gelir, ödül veya satın almayı engelleyen kontroller motor kapsamındadır.
- 28 kare, zar ve RNG tüketim sırası, deste karıştırma sırası, kart ve etkinlik etkileri, fiyatlar ve seviye eşikleri korunur. Skor formülü `PP + floor(toplam ödenen geliştirme bedeli × 0,60) + itibar × 5`.
- İki mağaza bir ortak satın alma hakkı kullanır. Oyuncuya ait imza yeteneği maçta bir kez kullanılır. İndirim, başarılı alışveriş ve pozitif katkıyla tüketilir. Toplam indirim tavanı `ceil(taban fiyat × 0,5)`.
- Çarşı Desteği, Sonsuz Çarşı’nın eşit turda kapanışı ve oyuncuya özel bilgilerin gizliliği korunur. Görsel değişiklikleri bu kurallardan bağımsız doğrulayın.

## Git ile çalışma ve geri dönüş

Depo [Menesgumus/PatiCarsisi](https://github.com/Menesgumus/PatiCarsisi), ana branch `main`. Phase 6C başlangıç noktası [b89ddf3](https://github.com/Menesgumus/PatiCarsisi/commit/b89ddf3d4eb657c667a457fb5607c92b404767fd).

1. Faz başında `git status`, `git branch --show-current` ve `git remote -v` ile çalışma yerini doğrulayın.
2. `git fetch origin` sonrasında yerel HEAD ile `origin/main` geçmişini karşılaştırın. Uygunsa `git pull --ff-only` kullanın.
3. Önceki faz raporunu ve bu belgeyi okuyun. Kullanıcı değişikliklerini koruyun ve iki aracın aynı çalışma kopyasını eşzamanlı düzenlemesini önleyin.
4. Her doğrulanmış fazı ayrı commit olarak gönderin. Geçmiş ayrışırsa farkları değerlendirin. Force push ve yıkıcı temizleme komutları kapsam dışıdır.

Phase 6D öncesi ZIP, proje klasörünün yanındaki yerel `PatiCarsisi_Backups` dizininde `PatiCarsisi_Pre_Phase_6D_2026-12-09_23-49-57.zip` adıyla durur. Yanındaki `.sha256.txt` dosyası canlı 173 WebP’nin başlangıç hash’lerini içerir. Geri yüklemek için ZIP’i boş bir kardeş klasöre açın, `public/assets/` hash’lerini karşılaştırın, ardından `npm ci` ve doğrulama komutlarını çalıştırın. Arşiv yerelde saklanır.

## Çalıştırma ve doğrulama

```sh
npm ci
npm run dev
npm exec --offline --yes=false -- tsc --noEmit
npm run lint
npm run test
npm run build
npm run test:e2e
```

Üretim derlemesini `npm run start` ile çalıştırın. Playwright kurulu Chromium ile çalışır. Arşiv ekran görüntülerinin üzerine yazmamak için güncel testleri ve kaynak eşlemelerini geçici kopyaya alın. 3100 meşgulse test yapılandırmasının geçici kopyasında boş bir port seçin. Üretim sunucusunu ayrı başlatın ve Playwright’ın bu sunucuyu kullanmasını sağlayın.

## Bilinen sınırlar ve sonraki faz

Responsive ve ses doğrulaması Chromium üzerinde yapıldı. Safari (macOS/iOS) ve fiziksel mobil cihaz doğrulamaları yayın öncesi manuel QA listesinde açıktır; `m02` kesintisiz döngüsü ve genel ses deneyimi kullanıcı tarafından yerel uygulamada onaylandı. Sıradaki faz **Phase 6F — Premium Animations & Visual Effects** açık kullanıcı onayıyla başlar. Kayıt tek tarayıcı profiline bağlıdır ve sekmeler arası değişikliği store bildirir.
