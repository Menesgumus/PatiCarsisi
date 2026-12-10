# Pati Çarşısı — Ses Varlıkları

Phase 6E.1 envanterinde **30 planlanan efekt**, **6 planlanan müzik teması**, **2 teknik test fixture’ı** ve **0 üretime hazır ses** bulunur.

| Durum | Çalışma zamanı davranışı |
|---|---|
| `planned` | Üretim yolu henüz atanmadı. Oynatma ve ağ isteği oluşmaz. |
| `test-fixture` | Dosya `tests/fixtures/audio/` altında durur. Playwright’ın kapalı test rotası üzerinden sunulur. |
| `available` | Dosyası, formatı, süresi, hash’i ve lisans kaydı doğrulanmış üretim varlığına ayrılan durum. |

| Fixture | Format | Süre | Boyut |
|---|---|---:|---:|
| [Ahşap vuruş](../tests/fixtures/audio/wooden-tap.wav) | 44,1 kHz mono PCM WAV, 16 bit | 0,16 sn | 14.156 B |
| [Kısa melodi](../tests/fixtures/audio/music-loop.wav) | 44,1 kHz mono PCM WAV, 16 bit | 6,00 sn | 529.244 B |

ID’ler, ölçüler ve SHA-256 için [JSON envanteri](audio-asset-manifest.json). Görsel envanter [Phase 6 görsel manifestinde](PHASE_6_ASSET_MANIFEST.md).
