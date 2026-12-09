# Pati Çarşısı — Mönes & Pril Edition: Faz 1 Implementation Plan

## 1. Proje Klasörünün Mevcut Durumu

Çalışma dizini (`.`) incelendi:

- **Dizin içeriği:** Başlangıçta boştu; Faz 1 kurulumu ile kök dizinde başlatılacaktır.
- **Kurulu geliştirme araçları:**
  - Node.js: `v24.13.1`
  - npm: `11.6.1`
  - pnpm: `11.25.0`
  - Git: `2.54.0.windows.1`
- **Kurulum kararı:** Gereksiz iç içe klasör derinliği oluşturmamak adına proje doğrudan mevcut `PatiCarsisi/` kök dizininde başlatılacak (`package.json` içinde `"name": "pati-carsisi"`). Tek paket yöneticisi olarak **npm** kullanılacak ve tüm paket sürümleri `package-lock.json` üzerinden sabitlenecektir.

---

## 2. Önerilen Teknoloji ve Mimari

### Teknoloji Yığını

| Katman | Teknoloji | Seçim Gerekçesi |
|---|---|---|
| Çatı (Framework) | **Next.js (App Router, kararlı sürüm)** | Modern routing, kolay statik/production build, ileride PWA ve Docker uyumu |
| Dil | **TypeScript (Strict Mode)** | `strict: true`, `noUncheckedIndexedAccess: true` ile yüksek tip güvenliği |
| Stil & Tema | **Tailwind CSS v4** | CSS değişkenleriyle tasarım token'larını doğrudan tema sınıflarına bağlama |
| Durum Yönetimi | **Zustand** | Hafif, boilerplate'siz UI/store köprüsü (oyun kurallarını barındırmaz) |
| Animasyon | **Motion (`motion/react`)** | React 19 ile uyumlu, akıcı piyon/zar/modal/geçiş animasyonları |
| İkonlar | **Lucide React** | Tutarlı, hafif UI ikon seti |
| Kalıcılık | **LocalStorage (try/catch + şema doğrulama)** | Harici şema kütüphanesi eklemeden sıfır bağımlılıklı, sürümlendirilmiş kayıt |
| Birim Testi | **Vitest** | Hızlı, saf TypeScript oyun motoru ve state machine testleri |
| E2E & Responsive | **Playwright** | 5 hedef viewport, yatay taşma ve gerçek kullanıcı akışı doğrulaması |
| Kod Kalitesi | **ESLint (`eslint-config-next`)** | Next.js + TypeScript kurallarıyla statik doğrulama |

> **Yalınlık & Çevrimdışı Derleme İlkesi:** Gereksiz bağımlılık eklenmeyecektir. Üretim derlemesinde font kaynaklı ağ bağımlılıklarını önlemek için harici Google Fonts ağ indirmesi (`next/font/google`) yerine yerel/sistem editöryal serif ve okunabilir sans-serif font yığını kullanılacaktır.

### Mimari Ayrım (Katmanlı ve Çerçeveden Bağımsız)

```text
[ UI Components (React / Tailwind / Motion) ]
                     │  (yalnızca aksiyon tetikler & state okur)
                     ▼
[ Zustand Store + Storage Adapter (src/stores, src/lib/storage) ]
                     │  (saf fonksiyon çağrısı: dispatch(state, action, rng))
                     ▼
[ Pure TypeScript Game Engine (src/game-engine) ]  ◄── Sıfır React / DOM / window bağımlılığı
                     │
                     ▼
[ Central Game Data & Config (src/game-data) ]     ◄── Karakterler, işletmeler, 28 kare, ekonomi & seviye sabitleri
```

- **Deterministik Oyun Motoru:** Zar ve deste işlemleri `RngProvider` arayüzü ile enjekte edilir. Normal oyunda rastgele kaynak, testlerde ise sabit/tohumlu RNG kullanılır.
- **Dil Kuralı:** Tüm arayüz metinleri **Türkçe**; tüm dosya adları, tip adları, değişkenler, sabitler ve teknik yorumlar **İngilizce** olacaktır.

---

## 3. Oluşturulacak Dosyalar

```text
PatiCarsisi/
├── package.json
├── package-lock.json
├── tsconfig.json
├── next.config.ts
├── eslint.config.mjs
├── postcss.config.mjs
├── vitest.config.ts
├── playwright.config.ts
├── IMPLEMENTATION_PLAN.md
├── public/
│   └── assets/
│       ├── characters/          # .gitkeep + gelecek görseller (.webp/.png/.svg)
│       ├── businesses/          # .gitkeep + gelecek görseller
│       ├── items/               # .gitkeep + gelecek görseller
│       ├── upgrades/            # .gitkeep
│       ├── chance-cards/        # .gitkeep
│       ├── reward-cards/        # .gitkeep
│       ├── board/               # .gitkeep + board-center.webp
│       ├── tokens/              # .gitkeep
│       ├── backgrounds/         # .gitkeep
│       ├── icons/               # .gitkeep
│       └── sounds/              # .gitkeep
├── docs/
│   ├── PHASE_1_REPORT.md        # Faz 1 tamamlanma raporu
│   └── screenshots/phase-1/     # Gerçek tarayıcı ekran görüntüleri
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Türkçe lang="tr", asset tarayıcı provider, genel tema kabuğu
│   │   ├── globals.css          # Renk paleti token'ları, yerel fontlar, kart/ahşap yüzey stilleri
│   │   └── page.tsx             # Ana uygulama girişi (Menü / Kurulum / Oyun / Oyun Sonu)
│   ├── types/
│   │   ├── game.ts              # GameState, TurnPhase, GameModeId, GameAction, EngineResult
│   │   ├── player.ts            # PlayerId, PlayerState, InventoryItemInstance, ScoreBreakdown
│   │   ├── board.ts             # TileType, TileDefinition, BoardCoordinate, PendingMovement
│   │   ├── catalog.ts           # CharacterDefinition, BusinessDefinition, ItemDefinition
│   │   ├── storage.ts           # SaveEnvelope, GameSettings, StorageResult
│   │   └── index.ts
│   ├── game-data/
│   │   ├── economy.ts           # Başlangıç parası, +3 PP, +12 PP, skor katsayıları, işletme seviye eşikleri
│   │   ├── game-modes.ts        # 12 / 24 / 36 / Sınırsız mod tanımları
│   │   ├── characters.ts        # 6 karakter (tarcin, pamuk, zeytin, misket, karamel, gece)
│   │   ├── businesses.ts        # 6 işletme tanımı ve gelecek yetenek metadata'ları
│   │   ├── board-tiles.ts       # 28 karenin tamamı (0–27), etkileri ve Faz 1 aktif/geçici durumu
│   │   ├── starter-items.ts     # Şans Tılsımı ve İndirim Kuponu tanımları
│   │   └── assets.ts            # Merkezi asset manifesti (WebP/PNG/SVG + board-center.webp)
│   ├── game-engine/
│   │   ├── rng.ts               # RngProvider (default + deterministik test RNG)
│   │   ├── board-geometry.ts    # 28 kare -> 8x8 dış çeper koordinatları, komşuluk ve döngüsel adım
│   │   ├── economy.ts           # Alt sınır 0 para/itibar, skor formülü, işletme seviye ilerleme hesabı
│   │   ├── state-factory.ts     # Yeni oyun state oluşturma, başlangıç eşyaları ve deste iskeleti
│   │   ├── transitions.ts       # State machine doğrulaması (STARTING_ROLL'da activeRoller, tur/actionId kilidi)
│   │   ├── tile-resolver.ts     # Kare etkileri (START, INCOME, EXPENSE, REST ve Faz 2+ geçici işaretleri)
│   │   ├── rehydrate.ts         # Sayfa yenileme sonrası güvenli faz toparlama (çift ödül önleme)
│   │   └── index.ts             # Motorun tek dışa aktarım noktası
│   ├── lib/
│   │   ├── cn.ts                # Tailwind sınıf birleştirme yardımcısı
│   │   ├── format.ts            # Türkçe sayı, PP ve skor biçimlendirme
│   │   ├── asset-scanner.ts     # Sunucu tarafı public/assets dosya tarayıcısı (404 spam önleme)
│   │   └── storage/
│   │       ├── keys.ts          # LocalStorage anahtarları ve şema sürümü
│   │       ├── validator.ts     # Bozuk/uyumsuz kayıt doğrulayıcı
│   │       └── persistence.ts   # try/catch korumalı Save/Load/Clear/Revision servisleri
│   ├── stores/
│   │   ├── use-game-store.ts    # Zustand oyun store'u (bellek içi fallback, çoklu sekme uyarısı, onay akışı)
│   │   └── use-settings-store.ts# Ses, müzik, animasyon ayarları store'u
│   ├── hooks/
│   │   ├── use-hydrated.ts      # SSR/Client hydration güvenliği
│   │   ├── use-reduced-motion.ts# İşletim sistemi reduced-motion + ayar birleşimi
│   │   ├── use-dice-animation.ts# turnNumber + actionId bağlı zar animasyon akışı
│   │   └── use-pawn-movement.ts # turnNumber + actionId bağlı kare kare hareket sekansı
│   └── components/
│       ├── ui/
│       │   ├── AssetProvider.tsx    # Sunucudan gelen mevcut asset yollarını paylaşır
│       │   ├── GameAssetImage.tsx   # WebP/PNG/SVG yükleyici + masalsı SVG placeholder
│       │   ├── StorybookIcons.tsx   # Özel çizim SVG kedi/işletme/zar/madalyon ikonları (emojisiz)
│       │   ├── GameButton.tsx       # Ahşap/altın/oyuncu temalı dokunmatik butonlar
│       │   ├── ParchmentCard.tsx    # Krem yüzeyli, yumuşak gölgeli kart kabuğu
│       │   ├── GameModal.tsx        # Tablet modal & mobil içi kaydırılabilir bottom sheet
│       │   └── PhaseBadge.tsx       # "Faz 2'de Eklenecek" rozeti
│       ├── game/
│       │   ├── MainMenu.tsx         # Yeni Oyun (kayıt üzerine yazma onayıyla), Devam Et, Nasıl Oynanır, Ayarlar
│       │   ├── HowToPlayModal.tsx   # Türkçe kurallar ve skor özeti
│       │   ├── SettingsModal.tsx    # Ses/müzik/animasyon ayarları + kayıt sıfırlama
│       │   ├── SetupWizard.tsx      # Oyuncu adları, mod, karakter ve işletme seçimi
│       │   ├── StartingRollScreen.tsx # Başlangıç zarı ve eşitlikte tekrar atma ekranı
│       │   ├── TurnHandoverOverlay.tsx # Tam ekran Mönes/Pril gizlilik geçiş ekranı
│       │   ├── GameTopBar.tsx       # Logo, aktif oyuncu, raund sayacı, sınırsız bitirme & ayarlar
│       │   ├── GameBottomBar.tsx    # 4 envanter yuvası + Zar At / Mağaza / Geliştirmeler / Turu Bitir
│       │   ├── GameScreen.tsx       # Responsive ana oyun kabuğu (5 viewport uyumlu)
│       │   └── GameOverScreen.tsx   # Kazanan/Beraberlik, karakterler, skor kırılımı, Yeni Oyun/Ana Menü
│       ├── board/
│       │   ├── GameBoard.tsx        # 8x8 dış çeper ızgarası + 6x6 board-center.webp alanı
│       │   ├── BoardTile.tsx        # Tekil kare kartı (küçük ekranda sadeleştirilmiş)
│       │   ├── PlayerToken.tsx      # Hareketli oyuncu piyonu (aynı kare ofsetli)
│       │   └── TileDetailModal.tsx  # Kareye tıklanınca detay diyaloğu
│       ├── players/
│       │   ├── ActivePlayerPanel.tsx# Sol panel: yalnızca aktif oyuncu metrikleri
│       │   └── BusinessPanel.tsx    # Sağ panel: işletme görseli, seviye, kalan geliştirme ilerlemesi
│       ├── inventory/
│       │   ├── InventoryBar.tsx     # 4 envanter yuvası (yalnızca aktif oyuncu)
│       │   └── ItemDetailModal.tsx  # Başlangıç eşyaları inceleme
│       ├── shop/
│       │   ├── ShopModal.tsx        # Geçici Faz 2 önizleme/bilgi modalı
│       │   └── UpgradesModal.tsx    # İşletme inceleme & seviye eşikleri önizlemesi
│       ├── cards/
│       │   ├── RestChoiceModal.tsx  # Kare 14 (Mola) para veya itibar seçim kartı
│       │   └── TileOutcomeCard.tsx  # Gelir/masraf/geçici kare sonuç kartı
│       └── animations/
│           └── DiceRoller.tsx       # Zar yüzü animasyonu (gerçek sonuçtan bağımsız)
└── tests/
    ├── unit/
    │   ├── starting-roll.test.ts
    │   ├── board-movement.test.ts
    │   ├── economy-and-score.test.ts
    │   ├── turn-state-machine.test.ts
    │   ├── game-modes-and-endless.test.ts
    │   └── storage-and-rehydrate.test.ts
    └── e2e/
        ├── core-game-flow.spec.ts
        ├── responsive-viewports.spec.ts
        └── capture-screenshots.spec.ts
```

---

## 4. Oyun Motorunun Veri Modelleri

Tüm tipler JSON ile doğrudan serileştirilebilir olacak (`Date`, `Map`, `Set` yerine ISO string, dizi ve record kullanılır).

### Temel Türler

- `PlayerId = 'mones' | 'pril'`
- `GameModeId = 'quick' | 'classic' | 'grand' | 'endless'`
- `CharacterId = 'tarcin' | 'pamuk' | 'zeytin' | 'misket' | 'karamel' | 'gece'`
- `BusinessId = 'pati-kafe' | 'miyav-pastanesi' | 'cicekli-pati' | 'minik-kitapci' | 'balikci-tezgahi' | 'pati-butik'`
- `TileType = 'START' | 'INCOME' | 'CHANCE' | 'MARKET' | 'EXPENSE' | 'REWARD' | 'INVESTMENT' | 'EVENT' | 'REST'`
- `TurnPhase = 'SETUP' | 'STARTING_ROLL' | 'TURN_HANDOVER' | 'TURN_START' | 'PRE_ROLL' | 'ROLLING' | 'POST_ROLL' | 'MOVING' | 'RESOLVING_TILE' | 'AWAITING_CHOICE' | 'SHOPPING' | 'TURN_END' | 'GAME_OVER'`

### Ekonomi & Dükkân Seviyesi Konfigürasyonu (`src/game-data/economy.ts`)

```ts
export const ECONOMY_CONFIG = {
  boardSize: 28,
  startingCash: 45,
  startingReputation: 0,
  startingBusinessLevel: 1,
  inventorySlotCount: 4,
  turnStartIncome: 3,
  startTilePassBonus: 12,
  restTileCashOption: 6,
  restTileReputationOption: 1,
  upgradeScoreMultiplier: 0.6,
  reputationScoreMultiplier: 5,
  diceMin: 1,
  diceMax: 6,
  maxHistoryEntries: 100,
} as const;

export const BUSINESS_LEVEL_THRESHOLDS = [
  { level: 1, minUpgrades: 0, maxUpgrades: 1 },
  { level: 2, minUpgrades: 2, maxUpgrades: 3 },
  { level: 3, minUpgrades: 4, maxUpgrades: 6 },
  { level: 4, minUpgrades: 7, maxUpgrades: 9 },
  { level: 5, minUpgrades: 10, maxUpgrades: null },
] as const;
```

Skor hesaplaması:
```ts
score = cash + Math.floor(totalUpgradeInvestment * 0.60) + reputation * 5
```

### Ana Oyun Durumu (`GameState`)

- `activeActionId: string | null`: Devam eden zar veya hareket animasyonu için benzersiz işlem kimliği.
- `turnFlags`: `{ turnNumber, startIncomeApplied, startPassBonusApplied, tileResolved }` — tek seferlik gelir/ödül koruması.
- `startingRoll`: `{ attempt, rolls, activeRoller, pendingRoll, isAnimatingRoll, isTie, winnerId }`.
- `pendingMovement`, `pendingChoice`, `lastTileOutcome`, `decks`, `endlessFinishRequestedBy`, `winnerId`.
- `history`: Sınırsız modda bellek ve depolama şişmesini önlemek için en fazla `100` kayıtla sınırlandırılır.

---

## 5. Tur State Machine ve Animasyon Güvenliği

### Aşama Akışı

```mermaid
stateDiagram-v2
    [*] --> SETUP
    SETUP --> STARTING_ROLL : START_SETUP_COMPLETE
    STARTING_ROLL --> STARTING_ROLL : ROLL_STARTING_DICE / RETRY_STARTING_ROLL
    STARTING_ROLL --> TURN_HANDOVER : CONFIRM_STARTING_WINNER

    TURN_HANDOVER --> TURN_START : ACCEPT_HANDOVER ("Hazırım")
    TURN_START --> PRE_ROLL : APPLY_TURN_START (+3 PP, tek seferlik)
    PRE_ROLL --> ROLLING : ROLL_DICE (1-6 değer + movementPlan + actionId)
    ROLLING --> POST_ROLL : COMPLETE_ROLL_ANIMATION (turnNumber + actionId doğrular)
    POST_ROLL --> MOVING : BEGIN_MOVEMENT (actionId üretir)
    MOVING --> RESOLVING_TILE : COMPLETE_MOVEMENT (turnNumber + actionId doğrular, +12 PP)

    RESOLVING_TILE --> AWAITING_CHOICE : Kare 14 Mola seçimi
    RESOLVING_TILE --> SHOPPING : CONFIRM_TILE_OUTCOME
    AWAITING_CHOICE --> SHOPPING : SUBMIT_CHOICE

    SHOPPING --> TURN_END : END_TURN
    TURN_END --> TURN_HANDOVER : Oyun devam ediyorsa
    TURN_END --> GAME_OVER : maxRounds veya sınırsız mod eşit tur kapanışı
    GAME_OVER --> [*]
```

### Doğrulama & Güvenlik Kuralları

1. **`STARTING_ROLL` Aktör Doğrulaması:** `STARTING_ROLL` fazındaki aksiyonlarda `actorId`, `activePlayerId` yerine `startingRoll.activeRoller` ile doğrulanır. Normal oyun fazlarında `actorId === state.activePlayerId` kontrolü zorunludur.
2. **Animasyon İzolasyonu:** `COMPLETE_STARTING_ROLL_ANIMATION`, `COMPLETE_ROLL_ANIMATION` ve `COMPLETE_MOVEMENT` aksiyonları `turnNumber` ve `actionId` taşır. Önceki turlardan veya iptal edilmiş zamanlayıcılardan gelen geçersiz tamamlama çağrıları motor tarafından reddedilir.
3. **Reduced-Motion & Sekme Arka Plan Koruması:** Animasyonlar kapalıysa veya kullanıcı `prefers-reduced-motion` kullanıyorsa görsel bekleme atlanır; sekme arka plana alınsa dahi zaman damgası (deadline) + `visibilitychange` kontrolüyle animasyon kilitlenmeden tamamlanır.
4. **Sınırsız Mod Kuralları:**
   - Oyunu bitirme talebi onay penceresi üzerinden alınır.
   - Devam eden zar, hareket veya bekleyen zorunlu seçim varken (`ROLLING`, `POST_ROLL`, `MOVING`, `RESOLVING_TILE`, `AWAITING_CHOICE`) oyun bitirme talebi reddedilir.
   - 1. veya 2. oyuncu talepte bulunsa da oyun ancak her iki oyuncunun `turnsCompleted` sayısı eşitlendiğinde (`turnIndexInRound === 1` sonunda) biter.

---

## 6. Tahta Koordinat Sistemi

28 kare `0..27` arasında indekslenir ve 8x8 dış çeperde saat yönünde ilerler (`27 -> 0` döngüsel geçiş):

- Üst kenar `0..7`: `(1, index + 1)`
- Sağ kenar `8..14`: `(index - 6, 8)`
- Alt kenar `15..21`: `(8, 22 - index)`
- Sol kenar `22..27`: `(29 - index, 1)`

Birim testlerinde tüm 28 koordinatın benzersizliği ve her ardışık kare çiftinin (`i` ve `(i + 1) % 28`) ızgarada doğrudan komşu olduğu (Manhattan uzaklığı = 1) doğrulanır. Aynı karede iki piyon deterministik alt-ofset ile birbirini kapatmadan gösterilir.

---

## 7. Responsive Ekran Planı

Gerçek tarayıcı testleri 5 ekranda uygulanacaktır:
- `1280x800` (yatay tablet — birincil hedef, kaydırmasız ana ekran)
- `1024x768` (yatay tablet — kaydırmasız ana ekran)
- `768x1024` (dikey tablet)
- `390x844` (dikey telefon — sadeleştirilmiş kareler, `env(safe-area-inset-bottom)`, içi kaydırılabilir bottom sheet)
- `844x390` (yatay telefon — sol kare tahta + sağ kompakt durum & erişilebilir aksiyon paneli)

Tüm ekranlarda `100dvh` kullanımıyla tarayıcı adres çubuğu değişimlerinde düzen korunur ve ana aksiyon butonları her zaman erişilebilir kalır.

---

## 8. Görsel Asset Yönetimi

- Desteklenen formatlar: `.webp`, `.png`, `.svg` (öncelik sırası: `webp -> png -> svg`).
- Tahta merkezi dosya adı proje genelinde `/assets/board/board-center.webp` olarak standartlaştırılmıştır.
- Sunucu tarafı tarayıcı (`src/lib/asset-scanner.ts`) mevcut dosyaları tespit eder; görsel henüz eklenmemişse tarayıcı konsolunda 404 üretmeden özel çizim masalsı SVG placeholder kartları gösterilir.
- Kullanıcı görselleri `public/assets/...` dizinlerine bıraktığında bileşen kodunda değişiklik yapılmadan otomatik yüklenir.

---

## 9. Otomatik Kayıt ve Çoklu Sekme Güvenliği

- Tüm `localStorage` okumaları/yazmaları `try/catch` ile korunur; yazma başarısız olursa oyun bellekte çalışmaya devam eder ve üst bölümde kullanıcıya açık Türkçe uyarı gösterilir.
- `SaveEnvelope` şema sürümü (`schemaVersion: 1`) ve `revision` sayacı içerir.
- `window` `storage` olayı dinlenerek başka bir sekmede aynı kayıt üzerinde değişiklik yapılırsa mevcut sekme uyarılır ve güncel kaydı yükleme/koruma seçeneği sunulur.
- Yeni oyun başlatılırken aktif bir kayıt varsa kullanıcıdan üzerine yazma onayı alınır.

---

## 10. Test Planı

- **Vitest Birim Testleri (`tests/unit/`):** Başlangıç zarı ve `activeRoller` doğrulaması, 28 kare komşuluk ve `27 -> 0` geçişi, çift ödeme engeli, ekonomi/negatif bakiye/seviye eşikleri, state machine + stale animasyon kilidi, 12/24/36/Sınırsız mod kuralları (1. ve 2. oyuncu bitirme talebi ayrı ayrı), bozuk kayıt & rehydrate testleri.
- **Playwright E2E & Görsel Doğrulama (`tests/e2e/`):** Tam oyun akışı, sayfa yenileme kalıcılığı, 5 viewportta yatay taşma ve erişilebilirlik kontrolleri, `docs/screenshots/phase-1/` altında 8 ekran görüntüsü yakalama.
- **Statik & Derleme Kontrolleri:** `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e`.

---

## 11. Olası Teknik Riskler ve Önlemler

- Windows'ta boşluklu/Türkçe karakterli çalışma yolu kaynaklı bundler sorunlarına karşı gerekirse `--webpack` derleme seçeneği doğrulanacaktır.
- Ağ bağımsız production build için yerel/sistem font yığını kullanılacaktır.
- Animasyon kilitlenmelerini önlemek için her animasyon `turnNumber` + `actionId` ve deadline korumasına bağlanacaktır.

---

## 12. Faz 1 Kabul Kriterleri & Raporlama

Tüm teknik kontroller geçildikten sonra `docs/PHASE_1_REPORT.md` ve `docs/screenshots/phase-1/` altındaki 8 gerçek tarayıcı ekran görüntüsü hazırlanacak ve Faz 2'ye geçmeden önce kullanıcı onayı beklenecektir.
