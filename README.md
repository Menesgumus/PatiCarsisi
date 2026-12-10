# Pati Çarşısı — Mönes & Pril Edition

Pati Çarşısı, iki oyuncunun aynı cihazda sırayla oynadığı, masalsı kedi temalı bir ekonomik kutu oyunudur. Oyuncular 28 karelik çarşıda dolaşır, işletmelerini geliştirir, eşyalar kullanır ve şans kartları, ödüller ve özel etkinliklerle karşılaşır.

- Altı karakter ve altı işletme, işletmeye özel maçlık yetenekler ve beş işletme seviyesi.
- 12, 24 ve 36 raundluk maçlar ile eşit turda tamamlanan Sonsuz Çarşı.
- Mobil, tablet ve masaüstü düzenleri, oyuncular arası devir ekranı ve tarayıcıda otomatik kayıt.

## Kurulum ve çalıştırma

Proje Next.js 16.4.6, React 19.3.1, TypeScript 6, Tailwind CSS 4, Zustand, Vitest ve Playwright kullanır. Doğrulama Node.js 24 ve npm 11 ile yapıldı.

```sh
npm ci
npm run dev
```

Geliştirme sırasında [yerel oyun adresini](http://localhost:3000) açın.

```sh
npm run build
npm run start
```

## Testler

```sh
npm exec --offline --yes=false -- tsc --noEmit
npm run lint
npm run test
npm run build
npm run test:e2e
```

E2E paketi kurulu Playwright Chromium’u ve varsayılan olarak 3100 portunu kullanır. Bazı senaryolar `docs/screenshots/` altına görsel yazar. Faz arşivlerini korumak için tam paketi geçici test kopyasında çalıştırın. Ayrıntılar [devir teslim belgesinde](docs/PROJECT_HANDOVER.md).

| Klasör | İçerik |
|---|---|
| `src/app/`, `src/components/`, `src/stores/` | Next.js girişi, oyun arayüzü ve istemci durumu |
| `src/game-engine/`, `src/game-data/` | Saf oyun geçişleri, kataloglar, görsel ve ses envanteri |
| `src/lib/audio/` | Hibrit Web Audio + HTMLAudioElement ses motoru, yaşam döngüsü, saf olay eşleyici ve müzik sahne yöneticisi |
| `src/lib/storage/` | Kayıt (şema v5), doğrulama ve migrasyon |
| `public/assets/` | 173 canlı WebP + 30 ses efekti + 6 arka plan müziği |
| `tests/`, `docs/` | Motor ve tarayıcı testleri (154 birim / 60 E2E), faz raporları, görsel/ses manifestleri ve ekran görüntüleri |

Phase 1–5 oyun mekaniklerini, Phase 6.0 hata düzeltmelerini, Phase 6A–6D görsel entegrasyon ve arayüz cilasını, Phase 6E.1–6E.5 ses altyapısı, hazır ses koleksiyonu, oyun içi ses entegrasyonu ve M02 kesintisiz döngü kapanışını kapsar. [Phase 6E nihai raporu](docs/PHASE_6E_FINAL_REPORT.md) · [Phase 6E.5 raporu](docs/PHASE_6E_5_REPORT.md) · [Ses olay haritası](docs/AUDIO_EVENT_MAPPING.md) · [Proje devir teslimi](docs/PROJECT_HANDOVER.md) · [Görsel envanteri](docs/PHASE_6_ASSET_MANIFEST.md) · [Ses lisansları](docs/AUDIO_LICENSES.md)
