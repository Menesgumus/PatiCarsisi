# Pati Çarşısı — Ses Olayları ve Sahne Haritası (Phase 6E.4)

Bu belge, Phase 6E.4 kapsamında mevcut hibrit ses motoruna (`AudioEngine`) bağlanan **30 ses efekti** ve **6 arka plan müziğinin** gerçek oyun olayları, öncelikleri, tekilleştirme anahtarları ve pass-and-play gizlilik kurallarını belgeler.

## Mimari İlkeler

- **Saf Oyun Motoru:** `src/game-engine/` içine hiçbir tarayıcı ses API'si eklenmemiştir. Oyun kuralları, RNG tüketim sırası ve `SAVE_SCHEMA_VERSION = 5` korunmuştur.
- **Kabul Edilmiş İşlemler:** Oyun içi olay sesleri yalnızca `useGameStore.dispatchAction` içinde `dispatchGameAction` ve `saveGameState` tamamlandıktan sonra saf eşleyici [game-audio-events.ts](../src/lib/audio/game-audio-events.ts) tarafından üretilir ve [game-audio-controller.ts](../src/lib/audio/game-audio-controller.ts) üzerinden yalıtımlı biçimde oynatılır.
- **Tek Baskın Ses:** Aynı aksiyonda birden fazla etki oluşursa yalnızca en yüksek öncelikli tek sonuç sesi seçilir. Toast veya modal render'ları ikinci bir ses tetiklemez.
- **Rehydration Sessizliği:** `hydrateFromStorage`, `resumeSavedGame` ve `syncFromExternalTab` geçmiş olayları yeniden çalmaz; yenileme sonrası otomatik tamamlanan `POST_ROLL → MOVING → COMPLETE_MOVEMENT` akışları bellek içi oturum belirteciyle sessiz tutulur.

## 30 SFX Olay Eşleme Tablosu

| Grup | SFX ID | Öncelik | Tekrar / Tekilleştirme | Tetikleyici Kaynak | Gizlilik & Koşul |
|---|---|---|---|---|---|
| UI | `ui-click` | `low` | 120 ms | Ana menü düğmeleri, detay/geçmiş/yetenek modalı açma, mağazalar arası geçiş, `RETRY_STARTING_ROLL` | Pasif düğmelerde çalmaz |
| UI | `ui-select` | `low` | 120 ms | `SetupWizard` değişen mod/karakter/işletme/oyuncu/sekme seçimleri, `CHOOSE_DOUBLE_DICE`, mağaza opsiyon kutuları, ayar sıfırlama | Yalnızca değer değiştiğinde |
| UI | `ui-confirm` | `low` | 180 ms / key | `ACCEPT_HANDOVER`, `CONFIRM_TILE_OUTCOME`, `REQUEST_ENDLESS_FINISH`, kurulum adım onayı, gizli kart onayı, savunmasız `RESOLVE_EXPENSE(null)`, `RESOLVE_REWARD_INVENTORY` (değiştir), `LevelUpCelebrationModal` kapatma | Gizli kart/envanter ve savunma reddinde nötr simetri |
| UI | `ui-back` | `low` | 140 ms | Geri/Vazgeç/Kapat düğmeleri, `BusinessAbilityModal` iptali, `FullInventoryReplaceModal` iptali, `RESOLVE_REWARD_INVENTORY` (reddet) | İptal edilen yetenekte yalnız `ui-back` |
| UI | `ui-error` | `normal` | 300 ms | Kullanıcı kaynaklı görünür reddedilen aksiyonlar (`INSUFFICIENT_FUNDS`, `QUOTA_EXHAUSTED`, `ITEM_UNUSABLE`, `ABILITY_UNAVAILABLE`, `ABILITY_NO_BENEFIT`, `COUPON_NO_BENEFIT`, `CONFLICTING_ITEMS`, `UPGRADE_ALREADY_OWNED`, `INVALID_CHOICE`, `INVALID_OFFER`, `INVALID_TARGET`) | Sistem/Strict Mode (`STALE_*`, `ALREADY_APPLIED`, `INVALID_PHASE`) ve gizli `INVENTORY_FULL` için **çalmaz** |
| Tahta | `dice-roll` | `normal` | Action key | Başarılı `ROLL_STARTING_DICE`, `ROLL_DICE` | Başarısız zar denemesinde çalmaz |
| Tahta | `dice-land` | `normal` | Action key | Başarılı `COMPLETE_STARTING_ROLL_ANIMATION`, `COMPLETE_ROLL_ANIMATION` | Rehydration tamamlamasında çalmaz |
| Tahta | `token-step` | `low` | 80 ms / step key | `usePawnMovement` görünür ara adımları (`1 .. steps.length - 1`) | `animationsEnabled = false` / reduced motion, 1 adımlık hareket ve rehydration'da **çalmaz** |
| Tahta | `token-arrive` | `normal` | Action key | Başarılı `COMPLETE_MOVEMENT` — Mola, Pazar, Yatırım veya nötr kareler | Daha baskın olay/gelir/masraf/kart yoksa |
| Tahta | `turn-handover` | `normal` | Turn key | Başarılı `END_TURN` → `TURN_HANDOVER` (yeni Çarşı Desteği yoksa) | Önce `stopAllSfx()` ile eski bekleyen efektler iptal edilir |
| Tahta | `start-tile-pass` | `normal` | Turn key | Başarılı `COMPLETE_MOVEMENT` — `startPassBonusAwarded > 0` | Özel etkinlik veya kart çekimi baskın değilse |
| Ekonomi | `coin-gain` | `normal` | Action key | Başarılı `COMPLETE_MOVEMENT` nakit geliri, `SUBMIT_CHOICE` (`cash`) | Otomatik `APPLY_TURN_START` ve gizli `takas-fisi` kullanımında **çalmaz** |
| Ekonomi | `coin-spend` | `normal` | Action key | Başarılı `COMPLETE_MOVEMENT` tüm Masraf kareleri (savunmalı veya savunmasız), `BUY_SHOP_ITEM` (imza indirimsiz) | Savunma varlığı ve özel `pazar-kuponu` kullanımı sesle ayırt edilmez |
| Ekonomi | `reputation-gain` | `normal` | Action key | Başarılı `COMPLETE_MOVEMENT` itibar artışı, `SUBMIT_CHOICE` (`reputation`) | Kamuya açık itibar artışı |
| Ekonomi | `shop-open` | `normal` | 800 ms | Tahtadan/HUD'dan ilk kez Eşya veya Geliştirme Mağazası açıldığında | Mağazalar arası geçişte tekrar çalmaz (`ui-click`) |
| Ekonomi | `discount-applied` | `normal` | Action key | Başarılı `BUY_SHOP_ITEM` veya `BUY_UPGRADE` içinde kamuya açık imza indirimi (`useBusinessAbility: true`) | Özel Pazar/İndirim Kuponu kullanımında **çalmaz** |
| Ekonomi | `round-support` | `high` | Round key | Başarılı `END_TURN` yeni raunda geçerken yeni Çarşı Desteği verildiğinde | `turn-handover` yerine tek baskın ses; önce `stopAllSfx()` |
| Kart/Etkinlik | `card-draw` | `normal` | Resolution key | Başarılı `COMPLETE_MOVEMENT` → `CARD_REVEAL` (`FACE_DOWN`) | Şans ve Ödül için özdeş nötr ses |
| Kart/Etkinlik | `card-reveal` | `normal` | Resolution key | Başarılı `REVEAL_CARD` | Tüm kartlarda özdeş nötr açma sesi |
| Kart/Etkinlik | `card-positive` | `normal` | Resolution key | Başarılı `CONFIRM_CARD` / `SUBMIT_CARD_CHOICE` — kamuya açık olumlu/ödül/ortak çözüm | `hidesSecretItemInPublicLog` kartlarında ve dolu envanterde **çalmaz** (nötr `ui-confirm`) |
| Kart/Etkinlik | `card-negative` | `normal` | Resolution key | Başarılı `CONFIRM_CARD` / `SUBMIT_CARD_CHOICE` — kamuya açık olumsuz çözüm veya kart kaynaklı `AWAITING_EXPENSE_RESPONSE` | Savunma eşyalı ve savunmasız durumda özdeş |
| Kart/Etkinlik | `flower-festival` | `high` | Turn key | Başarılı `COMPLETE_MOVEMENT` — 9. kare (Çiçek Festivali) | Kısa özel motif; `m02` kesilmez |
| Kart/Etkinlik | `night-market` | `high` | Turn key | Başarılı `COMPLETE_MOVEMENT` — 23. kare (Gece Pazarı) | Kısa özel motif; `m02` kesilmez |
| İlerleme | `item-use` | `normal` | Action key | Kamuya açık `USE_ITEM` (`visibility === 'PUBLIC'`) ve savunmalı `RESOLVE_EXPENSE` | Gizli `hediye-paketi` ve `takas-fisi` (`visibility === 'PRIVATE'`) sessizdir |
| İlerleme | `ability-activate` | `high` | `${gameId}:ability:${actorId}` | Başarılı `USE_BUSINESS_ABILITY` (kamuya açık kaynak imza yeteneği) | Modal iptalinde çalmaz |
| İlerleme | `upgrade-purchase` | `normal` | Action key | Başarılı `BUY_UPGRADE` (seviye artışı ve imza indirimi yoksa) | Özel `indirim-kuponu` ile özdeş ses |
| İlerleme | `level-up` | `high` | `${gameId}:level-up:${actorId}:${level}` | Başarılı `BUY_UPGRADE` sonrasında `next.business.level > prev.business.level` | `LevelUpCelebrationModal` ikinci ses üretmez |
| İlerleme | `game-start` | `high` | `${gameId}:game-start` | Başarılı `CONFIRM_STARTING_WINNER` | Önce `stopAllSfx()` |
| İlerleme | `game-victory` | `high` | `${gameId}:game-over:victory` | Başarılı `END_TURN` → `GAME_OVER` (`mones` / `pril`) | Önce `stopAllSfx()` |
| İlerleme | `game-draw` | `high` | `${gameId}:game-over:draw` | Başarılı `END_TURN` → `GAME_OVER` (`DRAW`) | Önce `stopAllSfx()` |

**`COMPLETE_MOVEMENT` Baskın Ses Önceliği:**
`flower-festival` / `night-market` > `card-draw` > `start-tile-pass` > `coin-spend` (Masraf karesi) > `reputation-gain` > `coin-gain` > `token-arrive`.

## 6 Müzik Sahne Politikası

| ID | Parça | Durum | Döngü | Kapsam | Notlar |
|---|---|---|---|---|---|
| `m01` | Through the Snow | **Aktif** | `loop: true` | `menu`, `setup`, `STARTING_ROLL` | Menü → Kurulum → Başlangıç Zarı geçişinde yeniden başlamaz. İlk render'da 0 ağ isteği. |
| `m02` | Calm fireplace guitar song | **Aktif** | `loop: true` | Tüm aktif oyun fazları (tahta, kartlar, mağazalar, devir) | Kısa mağaza ve devir ekranlarında kesilmez. **Kesintisiz döngü kalitesi kullanıcı dinleme onayına açıktır.** |
| `m03` | Buy Something! | **Pasif (Katalogda)** | `loop: true` | Otomatik tetiklenmez | Kısa mağaza girişlerinde sürekli parça değişimini önlemek için pasif; 0 otomatik ağ isteği. |
| `m04` | Springly Sprigs | **Pasif (Katalogda)** | `loop: true` | Otomatik tetiklenmez | 9. karede kısa `flower-festival` SFX motifi kullanılır; 0 otomatik ağ isteği. |
| `m05` | Forest Whisper | **Pasif (Katalogda)** | `loop: true` | Otomatik tetiklenmez | 23. karede kısa `night-market` SFX motifi kullanılır; 0 otomatik ağ isteği. |
| `m06` | Regret – Short Emotional Piano | **Aktif** | `loop: false` | `GAME_OVER` | Canlı geçişte SFX açıksa 780 ms iptal edilebilir gecikme sonrası, SFX kapalıysa anında başlar; tek çalım bittikten sonra odak/görünürlük dönüşünde tekrarlamaz. |
