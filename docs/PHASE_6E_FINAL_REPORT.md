# Pati Çarşısı — Phase 6E Ses Sistemi Nihai Kapanış Raporu

**Kapsam:** Phase 6E.0 (Mimari Plan) → Phase 6E.1 (Motor & Ayarlar) → Phase 6E.2–6E.3 (30 SFX + 6 Müzik Koleksiyonu) → Phase 6E.4 (Canlı Oyun Olayları Entegrasyonu) → Phase 6E.5 (M02 Döngü Düzeltmesi & Kullanıcı Kabulü).

---

## 1. Ses Motoru Mimarisi
- **Hibrit Yapı:** Kısa efektler Web Audio API (`AudioBufferSourceNode`, 44,1 kHz mono PCM WAV) üzerinden, arka plan müzikleri tek `HTMLAudioElement` üzerinden (`MediaElementAudioSourceNode` → `fade` → `music` → `master`) çalışır.
- **Güvenilir Aktivasyon & Yaşam Döngüsü:** İlk render'da **0 ses isteği** ve **0 `AudioContext`** oluşturulur. İlk güvenilir kullanıcı etkileşiminde tek `AudioContext` açılır; ilk tıklamadaki `pendingUnlock` ve aynı jest içi sahne geçişi yarışları güvenli biçimde çözülür. Sekme gizlenme/odak kaybı ve `pagehide`/`pageshow` olaylarında kaynaklar yönetilir.
- **Bütçe & Sınırlar:** `3 MiB` PCM önbelleği, en fazla `4` eşzamanlı SFX, en fazla `1` düşük öncelikli SFX, en fazla `2` eşzamanlı yükleme/decode, varsayılan müzik `45` / efekt `65` (bağımsız aç/kapat ve seviye).

## 2. Entegre Ses ve Müzik Envanteri
- **30 Entegre SFX (`public/assets/sounds/sfx/`):** UI (`ui-click`, `ui-select`, `ui-confirm`, `ui-back`, `ui-error`), Tahta (`dice-roll`, `dice-land`, `token-step`, `token-arrive`, `turn-handover`, `start-tile-pass`), Ekonomi (`coin-gain`, `coin-spend`, `reputation-gain`, `shop-open`, `discount-applied`, `round-support`), Kart/Etkinlik (`card-draw`, `card-reveal`, `card-positive`, `card-negative`, `flower-festival`, `night-market`), İlerleme (`item-use`, `ability-activate`, `upgrade-purchase`, `level-up`, `game-start`, `game-victory`, `game-draw`). Tam harita: [AUDIO_EVENT_MAPPING.md](AUDIO_EVENT_MAPPING.md).
- **6 Müzik Varlığı (`public/assets/sounds/music/`):**
  - **Aktif (3):** `m01` (*Through the Snow*, menü/kurulum/başlangıç zarı, loop), `m02` (*Calm fireplace guitar song*, aktif oyun/mağaza/kart/devir, seamless AAC-LC loop), `m06` (*Regret - Short Emotional Piano*, oyun sonu, tek çalım).
  - **Pasif / Katalogda Korunan (3):** `m03` (*Buy Something!*), `m04` (*Springly Sprigs*), `m05` (*Forest Whisper*) — otomatik ağ isteği üretmez.

## 3. M02 Kesinti Problemi, Düzenleme ve Kullanıcı Onayı
- **Teknik Neden:** Orijinal `m02.mp3` dosyasında LAME gapless etiketi yoktu ve parça sonunda `3,48 sn` fade-out + `1,43 sn` dijital sessizlik (`-89 dBFS`) bulunuyordu; bu nedenle döngü sınırında müzik kesilip sertçe baştan giriyordu.
- **Uygulanan Çözüm:** Sonundaki sönümlenme/sessizlik temizlenip **`2,00 sn` equal-power crossfade** ile kesintisiz döngü oluşturuldu ve Windows WinRT ile 44,1 kHz stereo 192 kbps AAC-LC `m02.m4a` (`97,5702 sn`, `2.359.337` B, `0,03 dB` dikiş farkı, `SHA-256: 701fccd45dbd92c201fb0a91be707c93475f1cf4e6a976f76cb780057810b0a1`) üretildi. Orijinal `m02.mp3` `PatiCarsisi_Backups/` içinde korundu.
- **Kullanıcı Kabulü:** Kullanıcı yerel uygulamada M02 döngü düzeltmesini ve genel ses deneyimini onayladı. *(Bu onay 36 varlığın her birinin ayrı ayrı dinlendiği anlamına gelmez.)*

## 4. Test, Bütünlük ve Lisans Özeti
- **Otomatik Testler:** `tsc --noEmit` (0), `eslint` (0), Vitest **154/154** (35 dosya), `next build` (0), Chromium Playwright **60/60**.
- **Varlık & Motor Bütünlüğü:** `173/173` WebP SHA-256 eşleşti; `35` diğer üretim SFX/müzik değişmedi; `2` teknik fixture korundu; `src/game-engine/`, `src/lib/storage/`, RNG, ekonomi ve `SAVE_SCHEMA_VERSION = 5` değişmedi.
- **Lisans & Atıflar:** 23 Kenney efekti (`CC0-1.0`), 7 Oculus Audio Pack 01 efekti (`CC-BY-4.0` — [SettingsModal.tsx](../src/components/game/SettingsModal.tsx) içinde daraltılabilir atıf bölümü mevcut), 6 OpenGameArt müziği (`CC0-1.0`). Ayrıntılar: [AUDIO_LICENSES.md](AUDIO_LICENSES.md) · [AUDIO_ASSET_MANIFEST.md](AUDIO_ASSET_MANIFEST.md).

## 5. Açık Kalan Manuel Cihaz QA Maddeleri (Yayın Öncesi)
- macOS / iOS Safari autoplay ve AAC-LC döngü davranışı.
- Fiziksel mobil cihazlarda kilit ekranı, arka plan, çağrı/medya kesintisi ve uzun oturum performansı.
- İsteğe bağlı olarak pasif `m03`–`m05` ile tekil efektlerin tam katalog dinlemesi.

**Sonraki Aşama:** Phase 6F — Premium Animations & Visual Effects (henüz başlatılmadı).
