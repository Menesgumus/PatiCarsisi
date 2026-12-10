# Pati Çarşısı — Phase 6E Ses Mimarisi ve Uygulama Planı

Phase 6E.0’da onaylanan planın depo kopyası. Başlangıç noktası [Phase 6D](https://github.com/Menesgumus/PatiCarsisi/commit/ec490dc8f6b7dbdfe21a513a2b433d8b24ff877a). Oyun motoru saf TypeScript, maç kaydı v5 ve görsel envanter 173 WebP olarak kalır.

## Mimari ve lifecycle

HTMLAudioElement tek başına uzun akışlar için uygun, fakat kısa efektlerin zamanlaması ve eşzamanlılığı için oynatıcı havuzu ister. Web Audio API’nin tüm sesi buffer’a alması uzun müziklerin bellek ve ilk yükleme maliyetini artırır. Hibrit tasarımda kısa PCM efektler Web Audio buffer’ı, müzik tek medya öğesi üzerinden çalışır. SFX ve müzik gain’leri Master’a bağlanır, müzikte ayrıca fade gain bulunur. İki oynatıcılı crossfade ancak mobil doğrulama gerektirirse ele alınır.

Uygulama seviyesinde tek istemci sahibi, ayarlar hidratlandıktan sonra güvenilir kullanıcı aktivasyonunda bağlamı açar. `resume()` ve ilk medya `play()` çağrısı aktivasyon kapsamı içinde başlar. Reddedilen izin sonraki aktivasyonda yeniden denenir. Görünürlük, odak, sayfa geçişleri ve tarayıcı kesintisi sırasında eski efektler iptal edilir. Ön plana dönüşte yalnız geçerli müzik hedefi ve izinler değerlendirilir. Strict Mode temizliği ve eski async işlemleri geçersiz kılan oturum belirteçleri gerekir.

Mevcut Zustand ayar store’u kullanılır. Müzik ve efekt anahtarları ile animasyon tercihi korunur. Varsayılan müzik seviyesi 45, efekt 65 ve her seviye 0–100. Mute geciken işleri kaldırır ve ilgili kanalı anında sessizleştirir. Normal seviye değişiminde yaklaşık 50 ms gain rampası kullanılır. Başlangıç sınırları dört efekt, bir düşük öncelikli efekt, iki eşzamanlı yükleme/decode, 3 MiB PCM cache. Master ilk sürümde iç miks denetimidir.

## Olaylar ve gizlilik

6E.4’te ses köprüsü yalnızca canlı, kabul edilmiş kullanıcı işlemleri ve başarılı motor geçişlerinden beslenir. Kimlikler oturum, maç, tur, action/resolution ve cue üzerinden bellekte tekilleştirilir. Yenileme, rehydration ve dış sekmeden kayıt yükleme geçmiş olayların sesini tetiklemez. Zar ve piyon görsel işaretleri mevcut hook’larla eşlenir. Hareket azaltıldığında ara adım sesleri atlanır. Kapalı kart nötr çekme sesiyle temsil edilir. Özel eşya, ödül ve dolu envanter ayrıntıları sesle açığa çıkmaz. Devirde eski cue’lar silinir. Ses varyasyonu oyun RNG’sini kullanmaz.

## Özgün efekt kataloğu

Dosya kökü `public/assets/sounds/sfx/`. Kısa efektler için 44,1 kHz mono PCM WAV. Süre aralıkları hedeflerdir.

| Grup | ID’ler, kaynak ve ses tasarımı |
|---|---|
| UI | `ui-click` kabul edilen genel düğme, keçe tıkı 70–110 ms. `ui-select` değişen kurulum seçimi, ahşap 90–140 ms. `ui-confirm` genel onay, çift tık 140–220 ms. `ui-back` geri/iptal, kâğıt 80–140 ms. `ui-error` görünür genel hata, yumuşak vurgu 160–280 ms. |
| Tahta | `dice-roll` kabul edilmiş zar, kısa sallama ve ahşap yuvarlanma 280–440 ms. `dice-land` zarın tamamlanması, tahta 100–170 ms. `token-step` görünür adım, ahşap 60–110 ms. `token-arrive` hareket tamamlanması, tok tık 100–180 ms. `turn-handover` canlı devir, sayfa 250–420 ms. `start-tile-pass` verilmiş başlangıç bonusu, iki ahşap nota 320–550 ms. |
| Ekonomi | `coin-gain` kamuya açık nakit artışı 180–330 ms. `coin-spend` görünür ve tamamlanmış masraf 150–250 ms. `reputation-gain` görünür itibar artışı 200–360 ms. `shop-open` ilk mağaza girişi, hafif zil 160–280 ms. `discount-applied` satın almada kullanılan kamuya açık imza indirimi 180–340 ms. `round-support` kamuya açık yeni raund desteği, keçe piyano 380–650 ms. |
| Kart ve etkinlik | `card-draw` kapalı kart 120–240 ms. `card-reveal` başarılı açma 140–260 ms. `card-positive` görünür olumlu çözüm 200–380 ms. `card-negative` görünür olumsuz çözüm 180–320 ms. `flower-festival` 9. kare, flüt 600–1200 ms. `night-market` 23. kare, celesta 600–1200 ms. |
| İlerleme | `item-use` başarılı kamuya açık eşya kullanımı 130–220 ms. `ability-activate` başarılı kaynak yeteneği 300–600 ms. `upgrade-purchase` kamuya açık geliştirme alımı 300–550 ms. `level-up` kesinleşen ilerleme 650–1100 ms. `game-start` ilk oyuncunun onayı 550–900 ms. `game-victory` canlı zafer 1100–1600 ms. `game-draw` canlı beraberlik 800–1400 ms. |

UI ve adımlar düşük, oyun geri bildirimi orta, etkinlik ve kutlamalar yüksek öncelikli. UI için 120–600 ms ve mağaza girişi için 800 ms tekrar aralığı. Zar, varış, kart, alışveriş, destek ve kutlamalar kendi işlem kimliğinde bir kez. Dört küçük cue (tık, zar, zar sonucu, varış) aktivasyon sonrası hazırlanabilir. Tahta ve sık kullanılan mağaza cue’ları ilgili akışta, seyrek etkinlikler talep anında hazırlanır. Eksik, bozuk veya geç kalan cue sessizce atlanır. Aynı işlemde tek baskın sonuç sesi seçilir. Etkinlik veya final vuruşu müziği kısa süre kısabilir.

## Müzik planı

| ID | Tema ve kullanım | Süre, tempo ve biçim |
|---|---|---|
| m01 | Pati Çarşısı, menü/kurulum/başlangıç zarı. Müzik kutusu ve keçe piyano. | 75–90 sn, 70–82 BPM, loop, 1,05–1,44 MB. |
| m02 | Çarşıda Bir Sabah, oyun ve devir. Akustik gitar ve yumuşak piyano. | 105–120 sn, 74–88 BPM, loop, 1,47–1,92 MB. |
| m03 | Dükkânların Sıcaklığı, uzun alışveriş için aday. Hafif akustik caz. | 60–80 sn, 76–90 BPM, loop, 0,84–1,28 MB. Olağan kısa ziyaretlerde m02 sürer. |
| m04 | Bahar Festivali, flüt ve yaylılar. İlk kullanım kısa motif. | 45–60 sn, 78–94 BPM, tam tema isteğe bağlı, 0,63–0,96 MB. |
| m05 | Gece Pazarı, celesta ve piyano. İlk kullanım kısa motif. | 45–60 sn, 62–76 BPM, tam tema isteğe bağlı, 0,63–0,96 MB. |
| m06 | Mönes & Pril, final vuruşu sonrası sonuç ekranı. Nostaljik piyano. | 45–60 sn, 56–70 BPM, tek çalım, 0,63–0,96 MB. |

M01/M02/M06 ilk müzik setidir. Müzik için stereo 112–128 kbps MP3 ilk aday, AAC-LC alternatif. WAV kısa transient’ler için, Ogg hedef iOS doğrulamasından sonra değerlendirilebilir. Altı tema yaklaşık 7,5 MB, efektler en çok 1,5 MB. İlk render için 0 ses isteği, ilk dört PCM cue için yaklaşık 80 KB, ses izni sonrası ilk beş saniye için ölçüm hedefi 300 KB. Üretim bütçeleri varlıklar hazırlandığında ölçülür.

## Üretim, test ve Git sınırları

İlk tercih özgün Foley, sınırlı yerel sentez ve özgün beste. Ücretsiz kütüphane veya kullanıcı tarafından sağlanan AI çıktısı yalnız kaynak ve yeniden dağıtım hakkı doğrulanırsa değerlendirilir. Lisans ve hash, ayrı ses manifestine kaydedilir. Birim testleri ses izni, gain, cache, eşzamanlılık, iptal, kayıt ve saf motor sonuçlarını kapsar. Chromium teknik oynatımı ölçer. iOS Safari, gerçek telefon, kesinti ve işitsel kalite ayrı manuel kapılardır. Git geçmişi fast-forward olarak korunur.

| Alt faz | Teslimat ve kabul |
|---|---|
| 6E.1 | Tek hibrit motor, ayarlar, teknik fixture’lar ve tarayıcı doğrulaması. `feat: establish browser audio foundation` |
| 6E.2 | Katalogdaki özgün efektler ve doğrulanmış manifest. `feat: add original Pati Carsisi sound effects` |
| 6E.3 | Onaylı özgün müzikler, loop ve miks doğrulaması. `feat: add original music themes and event motifs` |
| 6E.4 | Canlı oyun olaylarına güvenli eşleme, ilk tıklama unlock düzeltmesi, gizlilik/rehydration koruması ve Ayarlar CC BY 4.0 atfı (tamamlandı — [rapor](PHASE_6E_4_REPORT.md), [harita](AUDIO_EVENT_MAPPING.md)). `feat: integrate game audio with committed actions` |
| 6E.5 | M02 `m02.m4a` kesintisiz döngü düzeltmesi, kullanıcı dinleme onayı, otomatik 154 birim / 60 E2E doğrulama ve Phase 6E kapanışı (tamamlandı — [6E.5 raporu](PHASE_6E_5_REPORT.md), [Nihai rapor](PHASE_6E_FINAL_REPORT.md)). `fix: seamless guitar music loop and finalize Phase 6E` |
