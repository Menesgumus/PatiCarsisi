# Pati Çarşısı — Phase 6E.5 M02 Döngü Düzeltmesi ve Kullanıcı Kabul Raporu

## Başlangıç ve Sorun Teşhisi

Başlangıç noktası `main @ 34cfa354b62880d44613b22577adb5a399d47f88` (Phase 6E.4). Kullanıcının yerel oyundaki işitsel geri bildiriminde (`m02` gitar müziğinin döngü sırasında kesik kesik duyulması) yapılan MP3 başlık, Chromium `OfflineAudioContext` PCM ve `HTMLAudioElement` gözlemi şu bulguları doğruladı:

- Orijinal `m02.mp3` (*Calm fireplace guitar song*, ShggothSlave, CC0-1.0) dosyasında **LAME gapless delay/padding etiketi yoktu** ve parça sonunda `99,55–103,03 sn` arasında **3,48 sn fade-out** ile **1,43 sn tam dijital sessizlik (`-89 dBFS`)** bulunuyordu.
- `AudioEngine`, `audio-lifecycle`, mağaza/kart/devir geçişleri ve parça içi (`0–99 sn`) dijital süreklilikte sorun yoktu; kesinti doğrudan dosya sonundaki sessizliğin başlangıca sert bağlanmasından kaynaklanıyordu.

## Uygulanan Çözüm ve Ölçümler

1. **Proje Dışı Yedekleme:** Orijinal `m02.mp3` `PatiCarsisi_Backups/m02_original_2026-12-10.mp3` konumuna yedeklendi (`SHA-256: 746079dea79033b587cd243739402338af02f2495c7f080a7cfad4c0d6cb453a`).
2. **PCM Crossfade & AAC-LC Kodlama:** Sonundaki `3,48 sn` fade-out ve `1,43 sn` dijital sessizlik temizlendi; `99,5482 sn` sonu ile başlangıç arasında **`2,00 sn` equal-power crossfade** uygulanarak parça içindeki doğal gitar nefes araları korundu ve yerleşik Windows WinRT `MediaTranscoder` ile **44,1 kHz stereo 192 kbps AAC-LC M4A** (`public/assets/sounds/music/m02.m4a`) olarak kodlandı.

| Ölçüt | Orijinal `m02.mp3` | Düzenlenmiş `m02.m4a` |
|---|---:|---:|
| Süre | `103,028 sn` | `97,5702 sn` |
| Boyut | `2.474.571` B | `2.359.337` B |
| Baş / Son Sessizlik | `10 ms` / `1.920 ms` (`< -45 dBFS`) | `10,16 ms` / `7,19 ms` |
| Döngü Sınırı RMS Farkı (`200 ms`) | `-89 dBFS` → `-30,4 dBFS` | **`0,03 dB`** (`-28,00` → `-28,03 dBFS`) |
| Tepe / Clipping | — | `-5,35 dBFS` / `0` kırpılmış örnek |
| SHA-256 | `746079dea7...53a` | `701fccd45dbd92c201fb0a91be707c93475f1cf4e6a976f76cb780057810b0a1` |

## Kullanıcı Kabulü ve Doğrulama

- **Kullanıcı Onayı:** Kullanıcı hem yerel A/B dinleme karşılaştırmasında hem de `http://127.0.0.1:3100` canlı oyununda M02 düzeltmesini ve genel ses deneyimini onayladı (*"Tamam dostum, çok güzel oldu şu an."*). Bu onay, 36 varlığın tamamının tek tek dinlenip onaylandığı anlamına gelmez; yayın öncesi Safari ve fiziksel mobil cihaz kontrolleri açık QA listesinde korunur.
- **Otomatik Doğrulama:** `tsc --noEmit` (0), `eslint` (0), Vitest **154/154**, `next build` (0), Chromium Playwright **60/60** (`m02.m4a` üzerinde 3 ardışık döngüde 0 `pause`/`stalled`/restart dahil).
- **Korunan Alanlar:** Diğer 35 üretim ses varlığı, 2 teknik fixture, 173 WebP, `AudioEngine`, `audio-lifecycle`, varsayılan `45`/`65` seviyeleri, `src/game-engine/`, RNG ve `SAVE_SCHEMA_VERSION = 5` değişmedi.
