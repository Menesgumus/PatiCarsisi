# Pati Çarşısı — Mönes & Pril Edition: Faz 1 Implementation Plan

## 1. Proje Klasörünün Mevcut Durumu

Çalışma dizini (`.`) incelendi:

- **Dizin içeriği:** Tamamen boş (herhangi bir dosya, alt klasör veya `.git` deposu bulunmuyor).
- **Kurulu geliştirme araçları:**
  - Node.js: `v24.13.1`
  - npm: `11.6.1`
  - pnpm: `11.25.0`
  - Git: `2.54.0.windows.1`
- **Kurulum kararı:** Gereksiz iç içe klasör derinliği oluşturmamak adına proje doğrudan mevcut `PatiCarsisi/` kök dizininde başlatılacak (`package.json` içinde `"name": "pati-carsisi"`). Paket yöneticisi olarak Windows ve Next.js ekosistemiyle en öngörülebilir uyumu sağlayan **npm** (isteğe bağlı olarak `pnpm` ile değiştirilebilir) kullanılacaktır.

---

## 2. Önerilen Teknoloji ve Mimari

### Teknoloji Yığını

| Katman | Teknoloji | Seçim Gerekçesi |
|---|---|---|
| Çatı (Framework) | **Next.js (App Router, kararlı sürüm)** | Modern routing, kolay statik/production build, ileride PWA ve Docker uyumu |
| Dil | **TypeScript (Strict Mode)** | `strict: true`, `noUncheckedIndexedAccess: true` ile yüksek tip güvenliği |
| Stil & Tema | **Tailwind CSS v4** | CSS değişkenleriyle tasarım token'larını doğrudan tema sınıflarına bağlama |
| Durum Yönetimi | **Zustand v5** | Hafif, boilerplate'siz UI/store köprüsü (oyun kurallarını barındırmaz) |
| Animasyon | **Motion (`motion/react`)** | React 19 ile tam uyumlu, akıcı piyon/zar/modal/geçiş animasyonları |
| İkonlar | **Lucide React** | Tutarlı, hafif UI ve yer tutucu ikon seti |
| Kalıcılık | **LocalStorage (Özel Tip Doğrulamalı Katman)** | Harici şema kütüphanesi eklemeden sıfır bağımlılıklı, sürümlendirilmiş kayıt |
| Birim Testi | **Vitest** | Hızlı, saf TypeScript oyun motoru ve state machine testleri |
| E2E & Responsive | **Playwright** | Çoklu viewport, yatay taşma ve gerçek kullanıcı akışı doğrulaması |
| Kod Kalitesi | **ESLint (`eslint-config-next`)** | Next.js + TypeScript kurallarıyla statik doğrulama |

> **Yalınlık İlkesi:** Gereksiz bağımlılık (Redux, ORM, ağır UI kitleri vb.) eklenmeyecektir.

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
[ Central Game Data & Config (src/game-data) ]     ◄── Karakterler, işletmeler, 28 kare, ekonomi sabitleri
```

- **Deterministik Oyun Motoru:** Zar ve deste işlemleri `RngProvider` arayüzü ile enjekte edilir. Normal oyunda güvenli/rastgele kaynak, testlerde ise sabit/tohumlu (seeded) RNG kullanılır.
- **Dil Kuralı:** Tüm arayüz metinleri **Türkçe**; tüm dosya adları, tip adları, değişkenler, sabitler ve teknik yorumlar **İngilizce** olacaktır.

---

## 3. Oluşturulacak Dosyalar

```text
PatiCarsisi/
├── package.json
├── tsconfig.json
├── next.config.ts
├── eslint.config.mjs
├── postcss.config.mjs
├── vitest.config.ts
├── playwright.config.ts
├── public/
│   └── assets/
│       ├── characters/          # .gitkeep + gelecek görseller (tarcin.png vb.)
│       ├── businesses/          # .gitkeep + pati-kafe.png vb.
│       ├── items/               # .gitkeep + sans-tilsimi.png vb.
│       ├── upgrades/            # .gitkeep
│       ├── chance-cards/        # .gitkeep
│       ├── reward-cards/        # .gitkeep
│       ├── board/               # .gitkeep
│       ├── tokens/              # .gitkeep
│       ├── backgrounds/         # .gitkeep
│       ├── icons/               # .gitkeep
│       └── sounds/              # .gitkeep
├── docs/
│   └── phase-1-architecture.md  # Kısa teknik referans ve asset yerleştirme kılavuzu
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Türkçe lang="tr", fontlar, genel tema kabuğu
│   │   ├── globals.css          # Renk paleti token'ları, kart/ahşap yüzey stilleri
│   │   └── page.tsx             # Ana uygulama girişi (Menü / Kurulum / Oyun / Oyun Sonu yönlendirici)
│   ├── types/
│   │   ├── game.ts              # GameState, TurnPhase, GameMode, GameAction, EngineResult
│   │   ├── player.ts            # PlayerId, PlayerState, InventorySlot, ScoreBreakdown
│   │   ├── board.ts             # TileType, TileDefinition, BoardCoordinate, MovementPlan
│   │   ├── catalog.ts           # CharacterDefinition, BusinessDefinition, ItemDefinition
│   │   └── storage.ts           # SaveEnvelope, GameSettings, StorageValidationResult
│   ├── game-data/
│   │   ├── economy.ts           # Başlangıç parası, +3 PP tur geliri, +12 PP başlangıç, skor katsayıları
│   │   ├── game-modes.ts        # 12 / 24 / 36 / Sınırsız mod tanımları
│   │   ├── characters.ts        # 6 karakter (tarcin, pamuk, zeytin, misket, karamel, gece)
│   │   ├── businesses.ts        # 6 işletme tanımı ve pasif/yetenek metadata'ları
│   │   ├── board-tiles.ts       # 28 karenin tamamı, etkileri ve Faz 1 aktif/geçici durumu
│   │   ├── starter-items.ts     # Şans Tılsımı ve İndirim Kuponu tanımları
│   │   └── assets.ts            # Merkezi asset yolları ve placeholder metadata'ları
│   ├── game-engine/
│   │   ├── rng.ts               # RngProvider (default + deterministik test RNG)
│   │   ├── board-geometry.ts    # 28 kare -> 8x8 dış çeper koordinatları ve döngüsel adım hesabı
│   │   ├── economy.ts           # Güvenli para/itibar hesaplama (alt sınır 0) ve skor formülü
│   │   ├── state-factory.ts     # Yeni oyun state oluşturma, başlangıç eşyaları ve deste iskeleti
│   │   ├── transitions.ts       # State machine doğrulaması ve tüm aksiyon işleyicileri
│   │   ├── tile-resolver.ts     # Kare etkileri (START, INCOME, EXPENSE, REST ve Faz 2+ geçici işaretleri)
│   │   ├── rehydrate.ts         # Sayfa yenileme sonrası güvenli faz toparlama (çift ödül önleme)
│   │   └── index.ts             # Motorun tek dışa aktarım noktası
│   ├── lib/
│   │   ├── cn.ts                # Tailwind sınıf birleştirme yardımcısı
│   │   ├── format.ts            # Türkçe sayı, PP ve skor biçimlendirme
│   │   └── storage/
│   │       ├── keys.ts          # LocalStorage anahtarları ve şema sürümü
│   │       ├── validator.ts     # Bozuk/uyumsuz kayıt doğrulayıcı
│   │       └── persistence.ts   # Save/Load/Clear/Settings servisleri
│   ├── stores/
│   │   ├── use-game-store.ts    # Zustand oyun store'u (engine adaptörü + animasyon kilitleri)
│   │   └── use-settings-store.ts# Ses, müzik, animasyon ayarları store'u
│   ├── hooks/
│   │   ├── use-hydrated.ts      # SSR/Client hydration güvenliği
│   │   ├── use-dice-animation.ts# Gerçek zar sonucundan bağımsız görsel zar animasyon akışı
│   │   └── use-pawn-movement.ts # Kare kare hareket sekansı yönetimi
│   └── components/
│       ├── ui/
│       │   ├── GameButton.tsx       # Ahşap/altın/oyuncu temalı dokunmatik butonlar
│       │   ├── ParchmentCard.tsx    # Krem yüzeyli, sıcak gölgeli kart kabuğu
│       │   ├── GameModal.tsx        # Tablet/masaüstü modal & mobil bottom sheet bileşeni
│       │   ├── GameAssetImage.tsx   # Görsel + premium placeholder fallback bileşeni
│       │   └── PhaseBadge.tsx       # "Yakında — Faz 2" gibi açık geçici durum rozetleri
│       ├── game/
│       │   ├── MainMenu.tsx         # Yeni Oyun, Devam Et, Nasıl Oynanır, Ayarlar
│       │   ├── HowToPlayModal.tsx   # Türkçe kurallar ve skor özeti
│       │   ├── SettingsModal.tsx    # Ses/müzik/animasyon ayarları + kayıt sıfırlama
│       │   ├── SetupWizard.tsx      # Oyuncu adları, mod, karakter ve işletme seçimi
│       │   ├── StartingRollScreen.tsx # Başlangıç zarı ve eşitlikte tekrar atma ekranı
│       │   ├── TurnHandoverOverlay.tsx # Tam ekran Mönes/Pril gizlilik geçiş ekranı
│       │   ├── GameTopBar.tsx       # Logo, aktif oyuncu, raund sayacı, ayarlar
│       │   ├── GameBottomBar.tsx    # 4 envanter yuvası + Zar At / Mağaza / Geliştirmeler / Turu Bitir
│       │   ├── GameScreen.tsx       # Responsive ana oyun kabuğu (tablet 3 sütun + mobil düzen)
│       │   └── GameOverScreen.tsx   # Skor kırılımı, kazanan ilanı, yeni oyun/menü
│       ├── board/
│       │   ├── GameBoard.tsx        # 8x8 dış çeper ızgarası + 6x6 merkez alanı
│       │   ├── BoardTile.tsx        # Tekil kare kartı (ikon, başlık, etki, vurgu)
│       │   ├── PlayerToken.tsx      # Hareketli oyuncu piyonu (aynı kare ofsetli)
│       │   └── TileDetailModal.tsx  # Kareye tıklanınca detay / Faz 1 çözüm diyaloğu
│       ├── players/
│       │   ├── ActivePlayerPanel.tsx# Sol panel: yalnızca aktif oyuncu metrikleri
│       │   └── BusinessPanel.tsx    # Sağ panel: işletme görseli, seviye, ilerleme, bonuslar
│       ├── inventory/
│       │   ├── InventoryBar.tsx     # 4 envanter yuvası (yalnızca aktif oyuncu)
│       │   └── ItemDetailModal.tsx  # Başlangıç eşyaları inceleme (Faz 2 bilgi etiketiyle)
│       ├── shop/
│       │   ├── ShopModal.tsx        # Geçici Faz 2 önizleme/bilgi modalı
│       │   └── UpgradesModal.tsx    # İşletme inceleme & geçici Faz 2 geliştirme modalı
│       ├── cards/
│       │   ├── RestChoiceModal.tsx  # Kare 14 (Mola) para veya itibar seçim kartı
│       │   └── TileOutcomeCard.tsx  # Gelir/masraf/geçici kare sonuç kartı
│       └── animations/
│           └── DiceRoller.tsx       # Zar yüzü animasyonu (gerçek sonuçtan ayrıştırılmış)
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
        └── responsive-viewports.spec.ts
```

---

## 4. Oyun Motorunun Veri Modelleri

Tüm tipler JSON ile doğrudan serileştirilebilir olacak (`Date`, `Map`, `Set` yerine ISO string, dizi ve record kullanılır).

### Temel Türler

```ts
export type PlayerId = 'mones' | 'pril';
export type GameModeId = 'quick' | 'classic' | 'grand' | 'endless';
export type CharacterId = 'tarcin' | 'pamuk' | 'zeytin' | 'misket' | 'karamel' | 'gece';
export type BusinessId =
  | 'pati-kafe'
  | 'miyav-pastanesi'
  | 'cicekli-pati'
  | 'minik-kitapci'
  | 'balikci-tezgahi'
  | 'pati-butik';

export type TileType =
  | 'START'
  | 'INCOME'
  | 'CHANCE'
  | 'MARKET'
  | 'EXPENSE'
  | 'REWARD'
  | 'INVESTMENT'
  | 'EVENT'
  | 'REST';

export type TurnPhase =
  | 'SETUP'
  | 'STARTING_ROLL'
  | 'TURN_HANDOVER'
  | 'TURN_START'
  | 'PRE_ROLL'
  | 'ROLLING'
  | 'POST_ROLL'
  | 'MOVING'
  | 'RESOLVING_TILE'
  | 'AWAITING_CHOICE'
  | 'SHOPPING'
  | 'TURN_END'
  | 'GAME_OVER';
```

### Oyuncu, İşletme ve Envanter

```ts
export interface BusinessState {
  id: BusinessId;
  level: number;                    // Başlangıç: 1
  purchasedUpgradeIds: string[];    // Başlangıç: []
  totalUpgradeInvestment: number;   // Başlangıç: 0
  activePassiveIds: string[];       // Faz 2+ pasif bonus hook'ları
}

export interface InventoryItemInstance {
  instanceId: string;
  itemId: 'sans-tilsimi' | 'indirim-kuponu' | string;
  acquiredAtRound: number;
}

export interface PlayerState {
  id: PlayerId;
  name: string;                     // Varsayılan: 'Mönes' | 'Pril'
  characterId: CharacterId;
  business: BusinessState;
  cash: number;                     // Başlangıç: 45, alt sınır: 0
  reputation: number;               // Başlangıç: 0, alt sınır: 0
  position: number;                 // 0..27
  inventory: (InventoryItemInstance | null)[]; // Sabit 4 yuva
  turnsCompleted: number;           // Eşit tur doğrulaması için
}
```

### Ekonomi Sabitleri (`src/game-data/economy.ts`)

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
} as const;
```

Skor hesaplaması:
```ts
score = cash + Math.floor(totalUpgradeInvestment * 0.60) + reputation * 5
```

### Ana Oyun Durumu (`GameState`)

```ts
export interface TurnFlags {
  turnNumber: number;              // Monotonik artan tur sayacı (1, 2, 3...)
  startIncomeApplied: boolean;     // +3 PP yalnızca 1 kez
  startPassBonusApplied: boolean;  // Başlangıç +12 PP yalnızca 1 kez
  tileResolved: boolean;           // Kare etkisi yalnızca 1 kez
}

export interface PendingMovement {
  diceValue: number;               // 1..6
  fromPosition: number;
  toPosition: number;
  steps: number[];                 // Kare kare adım listesi (örn. [26, 27, 0, 1])
  passedOrLandedStart: boolean;    // 0'dan geçti mi veya 0'a mı indi
}

export interface PendingChoice {
  id: string;
  type: 'REST_CHOICE';             // Faz 2+'da kart/etkinlik seçimleri eklenecek
  tileIndex: number;
  title: string;
  description: string;
  options: Array<{
    id: string;
    label: string;
    effectSummary: string;
  }>;
}

export interface StartingRollState {
  attempt: number;
  rolls: Record<PlayerId, number | null>;
  activeRoller: PlayerId;
  isTie: boolean;
  winnerId: PlayerId | null;
}

export interface DeckState {
  chanceDrawPile: string[];
  chanceDiscardPile: string[];
  rewardDrawPile: string[];
  rewardDiscardPile: string[];
}

export interface GameState {
  version: number;
  mode: GameModeId;
  maxRounds: number | null;        // 12 | 24 | 36 | null
  phase: TurnPhase;
  round: number;                   // 1'den başlar
  turnIndexInRound: 0 | 1;         // 0: raundun 1. oyuncusu, 1: raundun 2. oyuncusu
  firstPlayerId: PlayerId | null;  // Başlangıç zarı kazananı (oyun boyunca sabit)
  activePlayerId: PlayerId;
  players: Record<PlayerId, PlayerState>;
  startingRoll: StartingRollState;
  lastDiceRoll: number | null;
  lastLandedTileIndex: number | null;
  pendingMovement: PendingMovement | null;
  pendingChoice: PendingChoice | null;
  lastTileOutcome: TileOutcome | null;
  turnFlags: TurnFlags;
  decks: DeckState;
  endlessFinishRequestedBy: PlayerId | null; // Sınırsız mod eşit tur kapanış bayrağı
  winnerId: PlayerId | 'DRAW' | null;
  history: GameLogEntry[];
}
```

---

## 5. Tur State Machine Tasarımı

### Aşama Akışı

```mermaid
stateDiagram-v2
    [*] --> SETUP
    SETUP --> STARTING_ROLL : START_SETUP_COMPLETE
    STARTING_ROLL --> STARTING_ROLL : ROLL_STARTING_DICE (sıradaki / eşitlik tekrarı)
    STARTING_ROLL --> TURN_HANDOVER : CONFIRM_STARTING_WINNER

    TURN_HANDOVER --> TURN_START : ACCEPT_HANDOVER ("Hazırım")
    TURN_START --> PRE_ROLL : APPLY_TURN_START (+3 PP, tek seferlik)
    PRE_ROLL --> ROLLING : ROLL_DICE (gerçek 1-6 değer + movementPlan üretilir)
    ROLLING --> POST_ROLL : COMPLETE_ROLL_ANIMATION
    POST_ROLL --> MOVING : BEGIN_MOVEMENT (Faz 2'de zar eşyaları burada)
    MOVING --> RESOLVING_TILE : COMPLETE_MOVEMENT (konum + varsa tek seferlik +12 PP)

    RESOLVING_TILE --> AWAITING_CHOICE : Kare seçim gerektiriyorsa (Kare 14 Mola)
    RESOLVING_TILE --> SHOPPING : Kare etkisi onaylandıysa (CONFIRM_TILE_OUTCOME)
    AWAITING_CHOICE --> SHOPPING : SUBMIT_CHOICE

    SHOPPING --> TURN_END : END_TURN
    TURN_END --> TURN_HANDOVER : Oyun devam ediyorsa (sıradaki oyuncu)
    TURN_END --> GAME_OVER : maxRounds tamamlandıysa veya sınırsız mod eşit turda bittiyse
    GAME_OVER --> [*]
```

### Temel Motor Kuralları ve Reddetme Politikası

Her aksiyon `dispatchGameAction(state, action, rng)` üzerinden geçer ve şu doğrulamaları zorunlu kılar:

1. **Faz Kilidi:** Her aksiyon yalnızca kendi izinli `TurnPhase` değerinde kabul edilir; örneğin `ROLLING` veya `MOVING` fazında gelen ikinci `ROLL_DICE`, `END_TURN` veya `SUBMIT_CHOICE` aksiyonu `{ ok: false, errorCode: 'INVALID_PHASE' }` ile reddedilir.
2. **Aktif Oyuncu Kilidi:** Aksiyon payload'undaki `actorId`, `state.activePlayerId` ile eşleşmiyorsa reddedilir (`UNAUTHORIZED_PLAYER`). Böylece bir oyuncunun sırasındayken diğer oyuncunun envanteri veya aksiyonları motor düzeyinde kilitlidir.
3. **Başlangıç Karesi (0) Çift Ödeme Engeli:**
   - `fromPosition = 26`, `dice = 2` → `steps = [27, 0]`, `passedOrLandedStart = true`. Hareket tamamlandığında `+12 PP` verilir ve `turnFlags.startPassBonusApplied = true` yapılır. `RESOLVING_TILE` fazında Kare `0` (`START`) tekrar `+12 PP` vermez; yalnızca bilgilendirme özeti gösterir.
   - `fromPosition = 26`, `dice = 4` → `steps = [27, 0, 1, 2]`, `passedOrLandedStart = true`. Hareket tamamlandığında `+12 PP` verilir, ardından Kare `2` çözülür.
4. **Raund ve Sınırsız Mod Kapanış Mantığı:**
   - `turnIndexInRound === 0` iken `END_TURN`: Oyuncu değişir, `turnIndexInRound = 1` olur, `round` **değişmez**.
   - `turnIndexInRound === 1` iken `END_TURN`: İki oyuncu da bu raundu tamamlamıştır (`players.mones.turnsCompleted === players.pril.turnsCompleted`).
     - Eğer `maxRounds !== null && round >= maxRounds` ise → `GAME_OVER`.
     - Eğer `mode === 'endless' && endlessFinishRequestedBy !== null` ise → `GAME_OVER`.
     - Aksi halde `round += 1`, `turnIndexInRound = 0`, `activePlayerId = firstPlayerId`, faz `TURN_HANDOVER`.
   - Sınırsız modda 1. oyuncu "Oyunu Bitir" derse `endlessFinishRequestedBy` işaretlenir ve kullanıcıya *"Eşit tur sayısı için [Diğer Oyuncu] son turunu oynayacak"* bilgisi gösterilir; 2. oyuncu turunu bitirdiğinde oyun adil şekilde sona erer.
5. **Faz 1'de Aktif ve Geçici (Placeholder) Kareler:**
   - **Tam aktif:** `START` (0), `INCOME` (1, 7, 12, 16, 21, 25), `EXPENSE` (4, 10, 19), `REST` (14 — `AWAITING_CHOICE` ile "+6 PP" veya "+1 İtibar" seçimi).
   - **Açıkça geçici işaretli (Faz 2+):** `CHANCE` (2, 8, 13, 17, 22, 27), `MARKET` (3, 11, 20), `REWARD` (5, 18, 26), `INVESTMENT` (6, 15, 24), `EVENT` (9, 23). Bu karelere gelindiğinde sahte bir etki uydurulmaz; *"Faz 2'de Eklenecek"* rozetli zarif bir önizleme kartı açılır ve "Devam Et" ile tur akışı güvenle `SHOPPING` fazına ilerler.

---

## 6. Tahta Koordinat Sistemi

28 karelik saat yönündeki kapalı döngü, **8x8 CSS Grid**'in yalnızca dış çeperine yerleştirilir (`8 + 7 + 7 + 6 = 28` kare). İçteki `6x6` alan (`row 2..7, col 2..7`) tahta orta sahnesine ayrılır.

### 1-İndeksli Grid Eşlemesi `(row, col)`

| Kenar | Kare Aralığı | Yön | Formül `(row, col)` | Köşe Kareleri |
|---|---|---|---|---|
| **Üst** | `0 .. 7` (8 kare) | Soldan sağa | `(1, index + 1)` | `0` Başlangıç `(1,1)`, `7` Yoğun Müşteri `(1,8)` |
| **Sağ** | `8 .. 14` (7 kare) | Yukarıdan aşağıya | `(index - 6, 8)` | `14` Mola `(8,8)` |
| **Alt** | `15 .. 21` (7 kare) | Sağdan sola | `(8, 22 - index)` | `21` Sadık Müşteri `(8,1)` |
| **Sol** | `22 .. 27` (6 kare) | Aşağıdan yukarıya | `(29 - index, 1)` | `27` Şans `(2,1)` → sonraki adım `0` `(1,1)` |

### Görsel Katman Ayrımı

- **Katman 1 (Arka Plan):** 8x8 ahşap dokulu çerçeve + iç 6x6 merkezde masa/harita görseli (`board/center-map.png` veya tematik krem/altın illüstrasyon alanı).
- **Katman 2 (28 Bağımsız Kare):** Her kare `board-tiles.ts` verisinden bağımsız olarak render edilir. Kare türüne göre ince üst renk şeridi (Şans `#A58BC7`, Ödül `#E8BC61`, Gelir `#51725D`, Masraf `#B46E7C`, Pazar/Yatırım `#B88D49`), ikon, kısa ad ve değer rozeti (`+12 PP`, `-8 PP`).
- **Katman 3 (Piyonlar):** Piyonlar gerçek `player.position` değerinden hesaplanan hücre koordinatlarına yerleşir. İki piyon aynı karedeyken deterministik alt-ofset uygulanır (`mones`: sol-üst `(-18%, -14%)`, `pril`: sağ-alt `(+18%, +14%)`). Aktif oyuncunun piyonu yumuşak altın halo/nabız vurgusu taşır.
- **Katman 4 (Merkez Etkileşim Alanı):** 6x6 orta alanda aktif zar animasyonu, son gelen kare bildirimi ve aktif oyuncu göstergesi yer alır; hiçbir zaman tahta karelerinin üzerine taşmaz.

---

## 7. Responsive Ekran Planı

Tüm ekranlarda **yatay taşma (`scrollWidth > innerWidth`) sıfır** olacak ve dokunmatik hedefler en az `44x44px` olarak tasarlanacaktır.

### 1. Yatay Tablet (`1280x800` ve `1024x768`) — Birincil Hedef
- **Tek ekran, kaydırmasız düzen:** `h-[100dvh] w-full overflow-hidden flex flex-col`.
- **Üst Bar (`56px`):** Sol: Pati Çarşısı logosu; Orta: Aktif oyuncu rozeti + Raund Sayacı (`Raund 1 / 24`); Sağ: Nasıl Oynanır, Ayarlar, Ana Menü butonları.
- **Orta 3 Sütun (`flex-1 min-h-0`):**
  - **Sol Panel (`230px–264px`):** Yalnızca aktif oyuncu — büyük karakter portresi, oyuncu adı, Pati Parası (PP), İtibar, Toplam Skor, İşletme Seviyesi.
  - **Orta Panel (`flex-1`):** Mevcut yükseklik ve genişliğin minimumuna göre tam kare (`aspect-square max-h-full max-w-full`) 28 karelik tahta.
  - **Sağ Panel (`230px–264px`):** Aktif işletme görseli, adı, seviye rozeti, geliştirme ilerleme çubuğu (`0 / 4`), aktif pasif bonus listesi (Faz 1'de başlangıç durumu), *"İşletmeyi İncele"* butonu.
- **Alt Bar (`80px–88px`):** Sol tarafta 4 dokunmatik envanter yuvası; sağ tarafta büyük birincil butonlar: **Zar At**, **Mağaza**, **Geliştirmeler**, **Turu Bitir**.

### 2. Dikey Tablet (`768x1024`)
- Üst bar (`56px`).
- Hemen altında 2 sütunlu kompakt bilgi şeridi: Sol kart (Aktif Oyuncu özeti), Sağ kart (Aktif İşletme özeti + "İncele").
- Orta bölümde ekran genişliğine oturan büyük 8x8 tahta (`~640x640px`).
- Alt bölümde 4 envanter yuvası + aksiyon butonları (tek ekrana sığan dikey yerleşim).

### 3. Telefon (`390x844`)
- Kompakt üst bar (`48px`): Aktif oyuncu mini rozet + Raund + Ayarlar ikonu.
- Kompakt metrik çubuğu (`56px`): Portre + PP + İtibar + Skor + İşletme Seviyesi + *"Oyuncu & İşletme"* detay çekmecesi tetikleyicisi.
- Merkezde ekran genişliğine tam oturan kare tahta (`~366x366px`, karelerde okunabilir büyük ikon + kısa etiket; herhangi bir kareye dokununca bottom sheet ile tam açıklama).
- Alt sabit aksiyon çubuğu: Üst satırda 4 kompakt envanter yuvası, alt satırda birincil aksiyon (**Zar At** veya **Turu Bitir**) + ikincil modal tetikleyicileri (**Mağaza**, **Geliştirmeler**, **İşletme**).
- Tüm modallar telefonda alttan kayan **Bottom Sheet** olarak açılır.

### 4. Pass & Play Geçiş Ekranı (`TURN_HANDOVER`)
- Mevcut oyuncu **Turu Bitir** dediğinde sol/sağ/alt paneller anında gizlenir ve tam ekran geçiş açılır:
  - Mönes sırası: Sıcak orman yeşili (`#51725D`) + krem/altın kart.
  - Pril sırası: Gül pembesi (`#B46E7C`) + krem/altın kart.
  - Metin: *"Sıra Pril'de!"* / *"Cihazı Pril'e ver ve hazır olduğunda başla."*
  - **"Hazırım"** butonuna basılmadan sıradaki oyuncunun envanteri ve işletme bilgileri ekrana gelmez.

---

## 8. Görsel Asset Yönetimi

- **Merkezi Manifest (`src/game-data/assets.ts`):** Hiçbir bileşen ham dosya yolu (`/assets/...`) yazmaz; tüm yollar tipli sabitlerden okunur:
  - Karakterler: `/assets/characters/{characterId}.png`
  - İşletmeler: `/assets/businesses/{businessId}.png`
  - Eşyalar: `/assets/items/{itemId}.png`
  - Piyonlar: `/assets/tokens/{playerId}.png` (veya karakter bazlı `/assets/tokens/{characterId}.png`)
  - Tahta merkezi: `/assets/board/board-center.png`
- **`GameAssetImage` Bileşeni:**
  - Önce tanımlı görseli yüklemeyi dener.
  - Dosya henüz yerleştirilmemişse (404 / `onError`), kırık resim yerine her öğenin renk kimliğine uygun, sıcak krem (`#F7F0E3`), ahşap çerçeve (`#93683F`) ve altın detay (`#B88D49`) taşıyan, ikon + isim + kısa görsel kimlik etiketli **düzenli placeholder** gösterir.
  - Kullanıcı ileride ilgili dosyayı `public/assets/...` içine bıraktığında kod değiştirmeden otomatik görünür.
  - İnternetten hiçbir rastgele görsel indirilmez.
- **Tipografi & Tasarım Sistemi:**
  - `next/font/google` ile yerel paketlenen sıcak, masalsı-okunabilir başlık fontu (örn. `Fraunces` veya `Fredoka`) + yüksek okunabilirlikli Türkçe karakter destekli gövde fontu (`Nunito` veya `Plus Jakarta Sans`).
  - Tüm renk paleti (`#F7F0E3`, `#51725D`, `#B46E7C`, `#B88D49`, `#93683F`, `#3E3025`, `#A58BC7`, `#E8BC61`) CSS değişkenleri olarak tanımlanır.

---

## 9. Otomatik Kayıt Stratejisi

- **Depolama Anahtarları:**
  - Oyun kaydı: `pati_carsisi_save_v1`
  - Kullanıcı ayarları: `pati_carsisi_settings_v1`
- **Kayıt Zarfı (`SaveEnvelope`):**
  ```ts
  interface SaveEnvelope {
    schemaVersion: 1;
    savedAt: string;
    state: GameState;
  }
  ```
- **Kaydetme Zamanlaması:** Her başarılı motor aksiyonundan hemen sonra senkron olarak `localStorage`'a yazılır (debouncing kullanılmaz; böylece aksiyon sonrası anında sayfa yenilense bile son durum kaybolmaz).
- **Sayfa Yenilemesinde Çift Uygulama Önleme (`rehydrateGameState`):**
  - `turnFlags` (`startIncomeApplied`, `startPassBonusApplied`, `tileResolved`) kaydedilir.
  - Yenileme anında oyun `TURN_START` fazındaysa bile yalnızca `startIncomeApplied === false` ise `+3 PP` uygulanır.
  - Yenileme anında oyun animasyon fazlarından birindeyse (`ROLLING` veya `MOVING`), animasyon zaten hesaplanmış `pendingMovement` verisi üzerinden güvenli bir sonraki bekleme fazına (`POST_ROLL` veya `RESOLVING_TILE`) deterministik olarak ilerletilir; tekrar zar atılmaz, başlangıç bonusu veya kare ödülü iki kez verilmez.
- **Bozuk / Uyumsuz Kayıt Yönetimi:**
  - `validateSaveEnvelope()` katı alan doğrulaması yapar (geçerli `schemaVersion`, geçerli `TurnPhase`, `0..27` arası konumlar, `>= 0` para ve itibar, geçerli karakter/işletme ID'leri).
  - Geçersiz JSON veya uyumsuz şema durumunda uygulama çökmez; kayıt güvenli şekilde temizlenir/yok sayılır, Ana Menü'de **Devam Et** pasif görünür ve kullanıcıya tek seferlik nazik bilgi gösterilir.
- **Devam Et Butonu Kuralı:** Yalnızca geçerli bir kayıt varsa ve oyun aktif bir maç aşamasındaysa (`phase !== 'SETUP' && phase !== 'GAME_OVER'`) aktif olur.

---

## 10. Test Planı

### A. Birim & Entegrasyon Testleri (Vitest)

1. **Başlangıç Zarı (`starting-roll.test.ts`):**
   - Mönes büyük attığında Mönes başlar ve `firstPlayerId = 'mones'` sabit kalır.
   - Pril büyük attığında Pril başlar ve `firstPlayerId = 'pril'` sabit kalır.
   - Eşitlik durumunda tekrar zar atma döngüsüne girilir, kazanan belirleninceye kadar oyun başlamaz.
2. **Tahta Hareketi & Başlangıç Geçişi (`board-movement.test.ts`):**
   - `27 -> 0` ve `25 + 5 -> 2` döngüsel geçişleri doğru adım dizisi üretir ve `+12 PP` verir.
   - `26 + 2 -> 0` (tam Başlangıç karesine iniş) durumunda `+12 PP` **yalnızca bir kez** verilir (çift ödeme yok).
   - 28 karenin tamamı benzersiz 8x8 dış çeper koordinatlarına eşlenir.
3. **Ekonomi & Skor (`economy-and-score.test.ts`):**
   - Başlangıç değerleri (45 PP, 0 itibar, 1. seviye, 4 envanter yuvası, Şans Tılsımı + İndirim Kuponu) doğrulanır.
   - Tur başı `+3 PP` gelir doğru uygulanır.
   - Negatif bakiye engeli: 4 PP varken `-10 PP` masraf karesi bakiyeyi `0 PP` yapar (negatif olmaz); itibar `0` altına inmez.
   - Skor formülü `cash + Math.floor(totalUpgradeInvestment * 0.60) + reputation * 5` uç değerlerle doğrulanır.
4. **Tur State Machine Korumaları (`turn-state-machine.test.ts`):**
   - `ROLLING` veya `POST_ROLL` fazında ikinci kez `ROLL_DICE` reddedilir.
   - `MOVING` sırasında başka aksiyonlar reddedilir.
   - Kare etkisi veya Mola seçimi çözülmeden `END_TURN` reddedilir.
   - Pasif oyuncunun aksiyonları motor tarafından reddedilir.
5. **Oyun Modları & Raund Yönetimi (`game-modes-and-endless.test.ts`):**
   - Raund sayacı yalnızca her iki oyuncu da turunu bitirdiğinde artar.
   - 12, 24 ve 36 raund modları tam olarak `24`, `48` ve `72` kişisel tur sonunda `GAME_OVER` olur.
   - Sınırsız modda 1. oyuncu bitirme talebinde bulunduğunda 2. oyuncuya son tur hakkı verilir ve oyun eşit `turnsCompleted` ile biter.
6. **Otomatik Kayıt & Yenileme (`storage-and-rehydrate.test.ts`):**
   - Kayıt/yükleme döngüsünde tüm oyun state'i kayıpsız korunur.
   - `TURN_START`, `ROLLING`, `MOVING`, `RESOLVING_TILE`, `AWAITING_CHOICE` fazlarında yenileme simülasyonunda çift gelir/ödül uygulanmaz.
   - Bozuk JSON, eksik alan ve yanlış `schemaVersion` çökmeye yol açmadan reddedilir.

### B. Uçtan Uca & Responsive Testleri (Playwright)

- **Tam Akış (`core-game-flow.spec.ts`):** Ana menü ("Devam Et" başlangıçta pasif) → Yeni Oyun (eksik seçimde başlatma engelli) → Karakter & İşletme seçimi → Başlangıç zarı → Pass & Play geçiş ekranı (Mönes/Pril renk ve gizlilik kontrolü) → Zar atma, hareket, kare çözümü → Sayfa yenileme (`page.reload()`) sonrası kaldığı yerden devam ve çift ödül olmaması.
- **Viewport & Taşma Doğrulaması (`responsive-viewports.spec.ts`):**
  - `1280x800` (yatay tablet)
  - `1024x768` (yatay tablet)
  - `768x1024` (dikey tablet)
  - `390x844` (telefon)
  - Her birinde `document.documentElement.scrollWidth <= window.innerWidth` ve temel etkileşim butonlarının görünür/tıklanabilir olması doğrulanır.

### C. Derleme ve Statik Doğrulama
- `npx tsc --noEmit` (sıfır TypeScript hatası)
- `npm run lint` (sıfır ESLint hatası)
- `npm run test` (tüm Vitest testleri yeşil)
- `npm run test:e2e` (tüm Playwright testleri yeşil)
- `npm run build` (hatasız Next.js production build)

---

## 11. Olası Teknik Riskler ve Önlemler

| Risk | Etki | Önlem |
|---|---|---|
| **Klasör yolunda boşluk ve Türkçe karakterler** (`Her Şey\Yazılım projeleri`) | Windows üzerinde bazı bundler/test koşucuları (özellikle Turbopack veya Playwright webServer) path çözümlemesinde sorun yaşayabilir. | Kurulum hemen ardından `npm run build` ve Playwright çalıştırılarak doğrulanacak; gerekirse `next.config.ts` / script bayraklarında kararlı bundler ayarı kullanılacak. |
| **SSR / Client Hydration Uyuşmazlığı** | `localStorage` tarayıcıya özgü olduğundan "Devam Et" butonu ve kayıt yüklemede React hydration hatası oluşabilir. | `useHasHydrated` kancası ile client mount tamamlanmadan kayıt bağımlı UI render edilmeyecek, temiz bir yükleme iskeleti gösterilecek. |
| **Çift Tıklama / Animasyon Yarış Durumu** | Kullanıcı "Zar At" veya "Turu Bitir" butonuna art arda tıkladığında çift aksiyon tetiklenebilir. | Çift katmanlı koruma: hem UI buton kilidi (`disabled`) hem de oyun motoru faz kontrolü (`phase !== 'PRE_ROLL'`). |
| **Küçük Ekranlarda 28 Karenin Okunabilirliği** | `390x844` telefonda 8x8 tahtadaki kare başına ~44px alan düşer; uzun metinler taşabilir. | Karelerde kompakt ikon + kısa değer etiketi (`+12`, `Şans`, `Mola`) ve kareye dokununca açılan detay kartı kullanılacak; `overflow-hidden` ve responsive font ölçeği uygulanacak. |
| **Animasyon Sırasında Sayfa Yenileme** | Kullanıcı piyon yürürken sayfayı yenilerse state ara aşamada kilitlenebilir veya bonus tekrarlanabilir. | `pendingMovement` + `turnFlags` kalıcı tutulacak ve `rehydrateGameState()` ile ara fazlar tek seferlik ve güvenli biçimde tamamlanacak. |

---

## 12. Faz 1 Kabul Kriterleri (Definition of Done)

- [ ] Proje Next.js App Router, TypeScript Strict Mode, Tailwind CSS, Zustand, Motion, Lucide, Vitest, Playwright ve ESLint ile hatasız kurulmuş ve derleniyor.
- [ ] Oyun motoru (`src/game-engine`) React bileşenlerinden tamamen bağımsız; hiçbir oyun verisi UI içine hardcode edilmemiş.
- [ ] Arayüz metinlerinin %100'ü Türkçe; kod, tip ve dosya isimlerinin %100'ü İngilizce.
- [ ] Ana Menü çalışıyor; **Devam Et** yalnızca geçerli bir aktif kayıt varsa tıklanabilir.
- [ ] Yeni Oyun ekranında varsayılan isimler (Mönes & Pril), 4 oyun uzunluğu (12 / 24 / 36 / Sınırsız), 6 karakter ve 6 bağımsız işletme seçilebiliyor; eksik seçimde oyun başlatılamıyor.
- [ ] Başlangıç zarı sırayla atılıyor, eşitlikte tekrarlanıyor ve kazanan oyun boyunca ilk oyuncu kalıyor.
- [ ] 28 karelik saat yönünde tahta 8x8 dış çeperde bağımsız render ediliyor; piyonlar gerçek state'e göre kare kare ilerliyor ve 28→0 geçişinde `+12 PP` yalnızca bir kez uygulanıyor.
- [ ] Gelir, masraf ve Mola (seçimli) kareleri tam çalışıyor; Faz 2+ mekanikleri (Şans, Ödül, Pazar, Yatırım, Etkinlik, Mağaza, Geliştirmeler, Eşya kullanımı) açıkça "Faz 2'de Eklenecek" olarak işaretlenmiş.
- [ ] Pass & Play tam ekran geçiş ekranı (Mönes yeşil, Pril pembe) "Hazırım" denmeden sıradaki oyuncunun envanter ve işletme detaylarını göstermiyor.
- [ ] Negatif para/itibar, çift zar atma ve çift ödül/gelir uygulanması engelleniyor.
- [ ] LocalStorage otomatik kaydı yenileme sonrası durumu koruyor ve bozuk kayıtları güvenle ele alıyor.
- [ ] `1280x800`, `1024x768`, `768x1024` ve `390x844` görünümlerinde yatay taşma yok.
- [ ] `tsc --noEmit`, `npm run lint`, Vitest birim testleri, Playwright E2E testleri ve `npm run build` tamamı başarıyla geçiyor.

---

## 13. Sonraki Fazlara Geçiş Stratejisi

Faz 1 mimarisi, sonraki fazların mevcut motoru kırmadan **eklenti (additive)** olarak oturması için şu genişletme noktalarıyla kurulacaktır:

1. **Faz 2 — Eşyalar, Kartlar & Mağaza Ekonomisi:**
   - `POST_ROLL` ve `SHOPPING` fazları state machine'de şimdiden yer alır.
   - `DeckState` (`chanceDrawPile`, `rewardDrawPile` ve discard yığınları) kayıt şemasına dahildir.
   - 20 kullanılabilir eşya, 40 şans kartı ve 12 ödül kartı yalnızca `src/game-data/` altına veri dosyaları ve `src/game-engine/effects/` altına efekt işleyicileri eklenerek bağlanacaktır.
2. **Faz 3 — 24 Dükkân Geliştirmesi & İşletme Yetenekleri:**
   - `BusinessState` (`level`, `purchasedUpgradeIds`, `totalUpgradeInvestment`, `activePassiveIds`) ve skor formülündeki `totalUpgradeInvestment * 0.60` şimdiden hazırdır.
   - Gelir/masraf/indirim hesaplamaları `src/game-engine/economy.ts` içindeki saf fonksiyonlardan geçtiği için işletme pasifleri ve yükseltme çarpanları tek noktadan (modifier pipeline) devreye alınabilecektir.
3. **Faz 4 — Görsel Zenginleştirme, Ses, PWA & Docker:**
   - Kullanıcı tarafından sağlanacak tüm illüstrasyonlar yalnızca `public/assets/...` klasörüne bırakılarak otomatik etkinleşir.
   - `use-settings-store.ts` müzik, ses efektleri ve animasyon ayarlarını şimdiden saklar; ses dosyaları geldiğinde `src/lib/sound.ts` adaptörüne bağlanır.
   - Next.js `output: 'standalone'` ve web manifest eklenerek Docker ve PWA desteğine doğrudan geçilebilir.
   - Oyun motoru aksiyon tabanlı ve saf JSON state kullandığı için ileride Online Multiplayer istendiğinde aynı `src/game-engine` paketi sunucu tarafında da birebir çalışabilir.
