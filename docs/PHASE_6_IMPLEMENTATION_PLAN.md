# PATİ ÇARŞISI — PHASE 6 IMPLEMENTATION PLAN
## Görsel Tamamlama, Animasyonlar, Ses Sistemi, Mobil İyileştirmeler ve Son Cila

**Tarih:** 2026-11-27  
**Hazırlık Kapsamı:** Salt inceleme, mevcut/eksik varlık denetimi, Faz 5 son UI/ekran görüntüsü kontrolü ve Phase 6A–6D yol haritası.  
**Kod / Ekonomi Değişikliği:** Bu aşamada kaynak kod, varlıklar, testler veya ekonomik kurallar değiştirilmemiştir (**Phase 6 henüz başlatılmamıştır**).

---

## 1. Faz 5 Son Kontrol Sonuçları (Gerçek Hata vs. Fikstür Ayrımı)

Faz 5 sonunda yakalanan 10 ekran görüntüsü ve ilgili bileşenlerin kaynak kodu satır satır incelenmiş, gözlenen 6 durum (+ 1 simülasyon telemetri muhasebesi bulgusu) **gerçek ürün hatası** ve **test fikstürü artefaktı** olarak ayrılmıştır:

| # | İncelenen Durum | Kaynak Dosyalar & Bulgular | Sınıflandırma | Phase 6D Düzeltme Planı |
|---|---|---|---|---|
| **1** | Eşya mağazasında satın alınmış ürün (`Şemsiye`) varken satın alma hakkının `1/1` görünmesi ve diğer tekliflerin (`Vitrin Cilası`, `Şans Tılsımı`) hâlâ satın alınabilir kalması | [ShopModal.tsx](../src/components/shop/ShopModal.tsx#L41-L44), [capture-phase-5-screenshots.spec.ts](../tests/e2e/capture-phase-5-screenshots.spec.ts#L155-L162) | **Ekran Görüntüsü Fikstür Artefaktı** | Gerçek oyun motoru `BUY_SHOP_ITEM` içinde `purchasesUsedThisTurn`'ü atomik olarak `1` arttırır; ancak ekran görüntüsü fikstürü `purchased: true` tanımlarken `purchasesUsedThisTurn: 0` bırakmıştır. Phase 6D'de fikstür `purchasesUsedThisTurn: 1` olarak düzeltilecek ve [validator.ts](../src/lib/storage/validator.ts) içine isteğe bağlı tutarlılık kuralı (`purchased teklif varsa purchasesUsedThisTurn >= 1`) eklenerek sahte kayıtlar reddedilecektir. |
| **2** | İşletme seçimi adımında (3. adım) sol altta `"Devam etmek için iki oyuncu için de karakter seçin."` uyarısının çıkması | [SetupWizard.tsx](../src/components/game/SetupWizard.tsx#L415-L452) | **Gerçek UI / Akış Hatası** | `setup-next-to-businesses` butonu 2. adımda her iki karakter seçilmeden aktif kaldığı için kullanıcı karakter seçmeden 3. adıma geçebilmekte ve footer koşulu `!isCharactersComplete`'i ilk sırada gösterdiğinden işletme ekranında karakter uyarısı vermektedir. Phase 6D'de `setup-next-to-businesses` yalnızca `isCharactersComplete` iken aktif olacak ve footer mesajı aktif adıma (`step`) göre bağlamsal gösterilecektir. |
| **3** | `360x640` küçük mobil görünümünde aktif oyuncu adının `"Mö..."` şeklinde kesilmesi | [GameTopBar.tsx](../src/components/game/GameTopBar.tsx#L50-L65) | **Gerçek UI Hatası** | `max-w-[74px] truncate` sınıfı sağdaki 4 yardımcı ikon butonuyla (`History`, `Book`, `Settings`, `Home`) ve `Raund 4 / 24` etiketiyle yan yana gelince isim rozetini aşırı daraltmaktadır. Phase 6D'de `< 400px` genişlikte üst bar buton iç boşlukları daraltılacak, `max-w-[74px]` limiti kaldırılıp/esnetilip raund etiketi dar ekranda `R 4/24` formatına sığdırılarak tam isim korunacaktır. |
| **4** | Geliştirme mağazasında alt çubuğun (`Mağazadan Çık` footer) kartlardaki `Geliştir (X PP)` butonlarını kapatması | [UpgradeShopModal.tsx](../src/components/shop/UpgradeShopModal.tsx#L128-L160), [GameModal.tsx](../src/components/ui/GameModal.tsx#L52-L86) | **Gerçek Masaüstü Görünüm / Kaydırma Ergonomisi Hatası** | `1280x800` çözünürlükte `max-h-[86dvh]` pencere içinde üstte hem `Okuma Kulübü` kutusu hem de isteğe bağlı eşya seçicisi açılınca 3 kartın altındaki `Geliştir (X PP)` butonları scroll alanı altında kalmaktadır. Phase 6D'de kart dikey boşlukları sıkılaştırılacak (ikon çerçevesi ve açıklama satır aralığı kompaktlaştırılacak), böylece tüm satın alma butonları `1280x800`'de kaydırmasız ilk bakışta görünür hale getirilecektir. |
| **5** | Mobilde işletme imza yeteneği (`business-ability-widget`) durumuna doğrudan erişim eksikliği | [GameScreen.tsx](../src/components/game/GameScreen.tsx#L418-L515) | **Gerçek Mobil UX Eksikliği** | `< lg` ekranlarda sağdaki `BusinessPanel` gizlenir; yetenek durumu yalnızca oyuncu özet modalı (`playerSheetOpen`) veya `BusinessDetailsModal` içinden açılabilir, üstelik `mobile-business-summary` şeridi `360x640`'ta gizlidir. Phase 6D'de `GameBottomBar`'a 5. büyük buton eklemeden mobil üst şeritteki işletme butonunun yanına kompakt tek dokunuşluk `Yetenek` rozeti/butonu eklenecektir. |
| **6** | `Son Olay` şeridinin Raund 4 ekran görüntüsünde `"Klasik Maç (24 Raund) hazırlandı. Başlangıç zarı bekleniyor."` mesajında kalması | [capture-phase-5-screenshots.spec.ts](../tests/e2e/capture-phase-5-screenshots.spec.ts#L19-L40), [GameScreen.tsx](../src/components/game/GameScreen.tsx#L340-L343) | **Ekran Görüntüsü Fikstür Artefaktı** | `GameScreen` gerçekten `getVisibleHistory(...).at(-1)` değerini okur ve gerçek oyun motoru her turda log ekler; fikstürdeki `makeSeededState` `round: 4` olarak ayarlanmasına rağmen başlangıç `history` kaydını güncellememiştir. Phase 6D'de fikstür tarihçesi Raund 4 olaylarıyla uyumlu hale getirilecektir. |
| **7 (Ek)** | 90 simülasyon raporundaki `36_rounds` beraberlik muhasebesi | [phase-5-economy-simulations.test.ts](../tests/unit/phase-5-economy-simulations.test.ts#L576-L586) | **Test Sayacı Küçük Hatası** | Motor tam beraberlikte `winnerId: 'DRAW'` döndürdüğü halde test satırı `winnerId === null` kontrolü yaptığı için `36_rounds` içindeki **1 beraberlik (`'DRAW'`)** yanlışlıkla `secondWins` hanesine yazılmıştır (`10` ikinci oyuncu galibiyeti + `1` beraberlik = `11` görünmüştür; `strategyWins` toplamı `29`dur). Phase 6D'de `winnerId === null \|\| winnerId === 'DRAW'` olarak düzeltilecektir (oyun ekonomisine etkisi sıfırdır). |

---

## 2. Mevcut Asset Denetimi Özeti (`public/assets/` ve `assets.ts`)

Tam tablo [PHASE_6_ASSET_MANIFEST.md](./PHASE_6_ASSET_MANIFEST.md) ve [phase-6-asset-manifest.json](./phase-6-asset-manifest.json) içinde yer almaktadır.

- **Toplam Mevcut Özgün WebP Sayısı:** **41** (ek olarak 11 boş dizinde `.gitkeep` tutucu dosyası mevcuttur).
  - **6 Karakter Kartı** (`public/assets/characters/*.webp`, 401–407×537–545 px) → Aktif (`SetupWizard.tsx`)
  - **6 Karakter Portresi** (`public/assets/characters/portraits/*.webp`, 364–369×302 px) → Aktif (`ActivePlayerPanel.tsx`, `GameScreen.tsx`, `StartingRollScreen.tsx`, `TurnHandoverOverlay.tsx`, `GameOverScreen.tsx`)
  - **6 İşletme Kartı** (`public/assets/businesses/*.webp`, 401–407×537–545 px) → Aktif (`SetupWizard.tsx`)
  - **6 İşletme Portresi** (`public/assets/businesses/portraits/*.webp`, 364–369×302 px) → 5'i geçici seviye vekili olarak aktif; `portraits/pati-kafe.webp` **`PATI_KAFE_LEVEL_ASSETS` ile geçersiz kılındığı için kayıtlı yedek (kullanılmayan)** durumdadır.
  - **5 Pati Kafe Seviye Görseli** (`public/assets/businesses/levels/pati-kafe/level-{1..5}.webp`, 220×192 → 326×248 px) → Aktif (`BusinessPanel.tsx`, `BusinessDetailsModal.tsx`, `BusinessAbilityModal.tsx`, `LevelUpCelebrationModal.tsx`, `GameScreen.tsx`)
  - **2 İşletme İç Mekânı** (`interiors/pati-kafe.webp` 445×236, `interiors/generic-shop.webp` 473×236) → Aktif (`BusinessDetailsModal.tsx`)
  - **2 Eşya Görseli** (`items/sans-tilsimi.webp` 142×166, `items/indirim-kuponu.webp` 118×97) → Aktif (`InventoryBar.tsx`, `ShopModal.tsx`, kart/savunma/değişim modalları)
  - **2 Oyuncu Piyonu** (`tokens/mones.webp` 109×118, `tokens/pril.webp` 107×118) → Aktif (`PlayerToken.tsx`)
  - **2 Kart Arka Yüzü** (`cards/chance-back.webp` 140×168, `cards/reward-back.webp` 137×168) → Aktif (`CardDrawModal.tsx`, `TileDetailModal.tsx`, `TileOutcomeCard.tsx`)
  - **1 Oyun Tahtası Merkezi** (`board/board-center.webp` 726×695) → Aktif (`GameBoard.tsx`, `MainMenu.tsx`)
  - **3 Arayüz İkonu** (`coins.webp` 174×112, `dice-pair.webp` 274×171, `trophy.webp` 133×116) → Aktif (`ActivePlayerPanel.tsx`, `StartingRollScreen.tsx`, `GameOverScreen.tsx`)
- **Zarlar:** [DiceRoller.tsx](../src/components/animations/DiceRoller.tsx) 1–6 noktalı vektörel animasyonlu zar kullanır; ayrı WebP sprite gereksinimi bulunmamaktadır (hazır zar çifti başlangıç zarında `icons/dice-pair.webp` ile yer alır).

---

## 3. Eksik Görsel Envanteri ve İşletme Portrelerinin Seviye 1 Değerlendirmesi

### 3.1. İşletme Portrelerinin Seviye 1 Olarak Kullanılabilirliği
Gerçek WebP görselleri (`portraits/pati-kafe.webp`, `portraits/miyav-pastanesi.webp`, `levels/pati-kafe/level-1.webp`, `levels/pati-kafe/level-5.webp`) görsel olarak incelenmiştir:
- **`portraits/*.webp` (örn. 364×302):** Tam ekranı dolduran sahne içi yakın plan vitrin vinyetleridir; üst köşelerinde `sevimli_kedi_dükkânları_kartları.png` kesiminden kalan süslü kart kemerleri bulunur ve dış siluetleri görülmez.
- **`levels/pati-kafe/level-1..5.webp`:** Beyaz/temiz zemin üzerinde (`mix-blend-multiply` ile parşömen karta oturan), **bütün yapının izometrik/ön cephesini gösteren bağımsız bina illüstrasyonlarıdır**. Seviye 1 minik ahşap büfe iken Seviye 5 iki katlı teraslı büyük yapıya büyür.
- **Karar:** Mevcut portreler **Seviye 1 görseli yerine kalıcı çözüm olarak kullanılmamalıdır**. Portreler mevcut haliyle güzel geçici vekil (`isLevelSpecific: false`) görevi görse de mimari bütünlük açısından diğer 5 işletme için **bağımsız Seviye 1–5 (toplam 25 adet) tam yapı illüstrasyonu** üretilmelidir.

### 3.2. Kesin Eksik Görsel Sayımı
`src/game-data/assets.ts` ile tüm katalogların birebir karşılaştırması sonucunda:
- **Çekirdek Eksik Görseller: `121` adet**
  - **25** İşletme Seviyesi (`miyav-pastanesi`, `cicekli-pati`, `minik-kitapci`, `balikci-tezgahi`, `pati-butik` × `level-1..5.webp`)
  - **18** Eşya (`20` toplam eşyadan `sans-tilsimi` ve `indirim-kuponu` hariç)
  - **24** İşletme Geliştirmesi (`U01`–`U24` → `u01.webp`–`u24.webp`)
  - **40** Şans Kartı (`S01`–`S40` → `s01.webp`–`s40.webp`)
  - **12** Ödül Kartı (`R01`–`R12` → `r01.webp`–`r12.webp`)
  - **2** Özel Etkinlik (`flower-festival.webp`, `night-market.webp`)
- **İsteğe Bağlı İkincil Cila Görselleri (121 dışı): `11` adet**
  - **6** İmza Yeteneği Amblemi (`public/assets/abilities/*.webp`)
  - **5** İşletmeye Özel İç Mekân (`public/assets/businesses/interiors/{businessId}.webp`, mevcut `generic-shop.webp` yerine)

---

## 4. Faz 6 Uygulama Planı (4 Alt Aşama)

> **Not:** Tüm alt aşamalarda yeni görseller kullanıcı tarafından sağlanan WebP dosyalarıyla `public/assets/` altında yerini alacaktır; eksik dosyalar `AssetProvider` + `GameAssetImage` mimarisi sayesinde hiçbir zaman çalışma zamanı hatasına yol açmaz.

### Phase 6A — Diğer 5 İşletmenin Seviye 1–5 Görsellerinin Entegrasyonu
- **Kapsam:** `miyav-pastanesi`, `cicekli-pati`, `minik-kitapci`, `balikci-tezgahi` ve `pati-butik` için 25 seviye görselinin (`public/assets/businesses/levels/{businessId}/level-{1..5}.webp`) sisteme bağlanması.
- **Kod Değişiklikleri:**
  - `src/game-data/assets.ts`: `PATI_KAFE_LEVEL_ASSETS` yerine tüm `BusinessId` değerlerini kapsayan `BUSINESS_LEVEL_ASSETS: Record<BusinessId, Record<1|2|3|4|5, AssetSpec>>` haritası oluşturulması.
  - `resolveBusinessShowcaseSpec(businessId, level)`: Seviye sprite'ı `availableAssets` içinde mevcutsa `isLevelSpecific: true` döndürmesi, değilse mevcut portreye zarif fallback yapması.
  - `LevelUpCelebrationModal.tsx`: Tüm işletmelerde gerçek eski/yeni seviye bina görsellerinin (`mix-blend-multiply` desteğiyle) kullanılması.
- **Kabul Kriterleri:**
  - Herhangi bir işletme 1→5 seviye atladığında panel, detay modalı ve kutlama modalında ilgili seviyenin mimari görseli yüklenir.
  - Dosyalar henüz diskte yokken portre fallback sıfır hata ve sıfır bozuk `<img>` ile çalışır.
- **Test Planı:** `asset-manifest.test.ts` uzantısı + 6 işletme × 5 seviye `resolveBusinessShowcaseSpec` birim testi + Playwright seviye atlama görsel testi.

### Phase 6B — Eksik Eşya ve İşletme Geliştirme İllüstrasyonlarının Entegrasyonu
- **Kapsam:** 18 eksik eşya (`public/assets/items/{id}.webp`) ve 24 geliştirme (`public/assets/upgrades/{u01..u24}.webp`) görselinin entegrasyonu (toplam 42 görsel).
- **Kod Değişiklikleri:**
  - `src/game-data/assets.ts`: Tüm 20 eşya için `ITEM_ASSETS` ve 24 geliştirme için `UPGRADE_ASSETS` boyut/en-boy meta verilerinin gerçek teslim edilen WebP boyutlarıyla senkronize edilmesi.
  - `ShopModal.tsx`, `UpgradeShopModal.tsx`, `InventoryBar.tsx`, `ItemDetailModal.tsx`, `BusinessDetailsModal.tsx`, `ExpenseDefenseModal.tsx`, `DiceModifierModal.tsx`: Kare/yatay çerçevelerde görsel kırpmasız (`object-contain`) ve tema uyumlu gölgelendirme.
- **Kabul Kriterleri:**
  - 20/20 eşya ve 24/24 geliştirme özgün WebP veya yedek SVG ile hatasız render edilir.
  - Mağaza ve envanterde aynı turda tüm ikonların `naturalWidth > 0` doğrulanması.
- **Test Planı:** Vitest `ITEM_ASSETS` & `UPGRADE_ASSETS` tam kapsama testi + Playwright mağaza/envanter medya yükleme doğrulaması.

### Phase 6C — Şans Kartları, Ödül Kartları ve Özel Etkinlik İllüstrasyonları
- **Kapsam:** 40 Şans kartı (`s01..s40.webp`), 12 Ödül kartı (`r01..r12.webp`) ve 2 Özel Etkinlik (`flower-festival.webp`, `night-market.webp`) görselinin entegrasyonu (toplam 54 görsel).
- **Kod Değişiklikleri:**
  - `src/game-data/assets.ts`: `CHANCE_CARD_ASSETS`, `REWARD_CARD_ASSETS`, `EVENT_ASSETS` için gerçek piksel boyutları ve ön yükleme adaylarının güncellenmesi.
  - `CardDrawModal.tsx`, `SpecialEventModal.tsx`, `TileOutcomeCard.tsx`: Kapalı yüz (`chance-back` / `reward-back`) açılışında pürüzsüz illüstrasyon geçişi, eksik kartta `CardArtworkPlaceholder` fallback garantisi.
- **Kabul Kriterleri:**
  - Çekilen her Şans/Ödül kartı ve Özel Etkinlik kartı çerçeve taşırmadan `13:10` sahne alanında görünür.
  - Gizli ödül eşyası içeren kartlar hâlâ rakibe açık log sızıntısı yapmaz.
- **Test Planı:** 52 kartlık manifest doğrulama testi + Playwright kart çekme/açma ve özel etkinlik ekranı E2E testi.

### Phase 6D — Animasyonlar, Ses Sistemi, Faz 5 Final UI/Fikstür Düzeltmeleri ve Mobil Cila
- **Kapsam:**
  1. **Faz 5 Son Kontrol Bulgularının Giderilmesi:**
     - `SetupWizard.tsx`: Step 2 → Step 3 geçişinin `isCharactersComplete` olmadan engellenmesi ve adıma duyarlı footer mesajı.
     - `GameTopBar.tsx`: `360x640` mobil görünümde `"Mö..."` isim kesilmesinin giderilmesi.
     - `UpgradeShopModal.tsx`: `1280x800`'de `Geliştir (X PP)` butonlarının kaydırmasız ilk ekranda görünürlüğü için dikey kompaktlaştırma.
     - `GameScreen.tsx`: Mobil başlıktaki işletme alanının yanına 1 dokunuşla erişilen kompakt yetenek durumu düğmesi/rozeti eklenmesi (5. büyük alt buton eklemeden).
     - `capture-phase-5-screenshots.spec.ts` ve `phase-5-economy-simulations.test.ts`: Fikstür `purchasesUsedThisTurn`/`history` tutarlılığı + `DRAW` sayaç düzeltmesi + `validator.ts` tutarlılık sertleştirmesi.
  2. **Animasyon Cilası:**
     - Kart çekme/çevirme (`CardDrawModal` 3B Y-ekseni flip), piyon adım zıplama yayları (`PlayerToken`), zar yuvarlanma ivmesi (`DiceRoller`), para/itibar değişim efektleri (`CashDeltaToast`) — tümü `useEffectiveReducedMotion()` / `animationsEnabled === false` ayarına saygılı.
  3. **Ses Efektleri ve Ortam Müziği (`SettingsModal` Aktifleştirme):**
     - `src/lib/audio/` altında hafif Web Audio API sentezleyici + `public/assets/sounds/` (varsa WebP/Audio dosyasını kullanıp yoksa Web Audio API ile yumuşak akustik ses üreten) sıfır harici bağımlılıklı ses yöneticisi.
     - Tarayıcı autoplay politikasına uyumlu (ilk kullanıcı etkileşimiyle açılan) ve `SettingsModal` içindeki `musicEnabled` / `sfxEnabled` anahtarlarıyla canlı kontrol edilen sistem.
  4. **Opsiyonel Varlık Desteği:**
     - `public/assets/abilities/*.webp` ve `public/assets/businesses/interiors/*.webp` dosyaları mevcutsa otomatik kullanımı.
- **Kabul Kriterleri:**
  - `tsc`, `eslint`, `vitest`, `next build`, Playwright E2E + 6 viewport responsive kontrolleri %100 geçer.
  - `animationsEnabled: false` iken tüm animasyonlar anlık tamamlanır; `sfxEnabled`/`musicEnabled` sessizliği anında durdurur ve sessiz modda hata fırlatmaz.
  - `docs/PHASE_6_REPORT.md` ve güncel ekran görüntüleri eksiksiz doğrulanır.

---

## 5. Görsel Tasarım ve Entegrasyon Kuralları

- Tüm görseller el çizimi/suluboya sıcak masalsı kutu oyunu estetiğinde ve birbirinden bağımsız kompozisyonlar olacaktır.
- Görsellerin içine **hiçbir fiyat (`PP`), itibar puanı, seviye rakamı veya mekanik etki metni** yazılmayacaktır; tüm sayılar arayüz katmanında Türkçe render edilir.
- Aynı işletmenin Seviye 1–5 binaları arasında renk paleti, çatı formu ve tabela motifi tutarlı tutulacaktır.
- Tüm yeni dosyalar optimize `.webp` formatında tutulacak; mevcut 41 WebP korunacak, silinmeyecek ve yeniden adlandırılmayacaktır.
- İnternetten rastgele dosya indirilmeyecektir; görseller kullanıcı tarafından sağlanacaktır.
- Eksik asset durumları hiçbir fazda oyun motorunu veya kullanıcı arayüzünü kilitlemeyecektir.

---

## 6. Faz 5 Ekonomi ve Adil Rekabet Simülasyon Sonuçları (90 Deterministik Maç)

Bu tablo, Faz 5 doğrulama çalıştırmasında `tests/unit/phase-5-economy-simulations.test.ts` üzerinden saf `dispatchGameAction` oyun motoru ile koşulan **90 tam deterministik maçın** (`seed = 70000..72441`, 6 strateji × her uzunlukta 30 çapraz eşleşme, döndürülmüş 6 işletme çifti) birebir gözlenen çıktısıdır. Ekonomik değerlerde hiçbir değişiklik yapılmamıştır.

### 6.1. Oyun Modlarına Göre Genel Dengeler

| Oyun Modu | Maç Sayısı | 1. Başlayan Galibiyeti | 2. Başlayan Galibiyeti* | Ort. Skor Farkı | Ort. Çarşı Desteği (Adet × 4 PP) | İmza Yeteneği Kullanımı | Ort. Maks. İşletme Seviyesi |
|---|---:|---:|---:|---:|---:|---:|---:|
| **12 Raund (`quick`)** | 30 | 16 (%53.3) | 14 (%46.7) | 17.5 puan | 2.63 (~10.5 PP/maç) | %93 | 4.47 |
| **24 Raund (`classic`)** | 30 | 15 (%50.0) | 15 (%50.0) | 19.8 puan | 4.73 (~18.9 PP/maç) | %93 | 5.00 |
| **36 Raund (`grand`)** | 30 | 19 (%63.3) | 11* (%36.7) | 31.6 puan | 13.30 (~53.2 PP/maç) | %95 | 5.00 |

*\*Not (Şeffaflık):* `36_rounds` testindeki `strategyWins` toplamı `29`dur (`1` maç tam beraberlik `winnerId: 'DRAW'` ile bitmiştir; simülasyon testindeki `winnerId === null` kontrolü `DRAW` değerini yakalamadığı için o 1 beraberlik `secondWins` toplamına dahil sayılmıştır — gerçek dağılım `19` birinci / `10` ikinci / `1` beraberliktir).*

### 6.2. Strateji Bazlı Ortalama Skor ve Galibiyet Dağılımı

| Strateji (Her Modda 10 Maç Oynar) | 12 Raund Ort. Skor (Galibiyet) | 24 Raund Ort. Skor (Galibiyet) | 36 Raund Ort. Skor (Galibiyet) |
|---|---:|---:|---:|
| **`balanced`** (Dengeli yatırım + indirimli eşya) | **134.3** (7 / 10) | **254.5** (7 / 10) | 373.9 (3 / 10) |
| **`early_investor`** (Erken verim/marka yatırımı) | 127.4 (6 / 10) | 229.3 (5 / 10) | **425.3** (10 / 10) |
| **`income_focused`** (Konfor/verimlilik gelir odaklı) | 127.4 (4 / 10) | 243.2 (3 / 10) | 369.6 (4 / 10) |
| **`cash_hoarder`** (Nakit koruma odaklı) | 132.6 (6 / 10) | 224.2 (6 / 10) | 378.9 (5 / 10) |
| **`reputation_focused`** (İtibar & dekorasyon odaklı) | 121.4 (4 / 10) | 223.7 (5 / 10) | 336.1 (1 / 10) |
| **`item_heavy`** (Eşya ve zar kontrolü ağırlıklı) | 113.4 (3 / 10) | 216.2 (4 / 10) | 350.9 (6 / 10) |

- **İşletme Eşleşme Tasarımı:** Simülasyon döngüsü `BUSINESS_IDS[(i + pairIdx) % 6]` vs `BUSINESS_IDS[(j + pairIdx + 1) % 6]` kuralıyla tüm 6 işletmeyi (`pati-kafe`, `miyav-pastanesi`, `cicekli-pati`, `minik-kitapci`, `balikci-tezgahi`, `pati-butik`) her strateji çifti arasında döndürmüş; `pairIdx = 0, 1` ile ilk hamle sırası da dengelenmiştir. Test toplulaştırması per-mod çıktı üretmiştir (ayrıca per-işletme dağılım metrikleri Phase 6D simülasyon raporlamasına eklenebilir).

---

**Sonraki Adım:** Kullanıcı onayı gelene kadar kod, görsel, ses veya ekonomi dosyalarında hiçbir değişiklik yapılmayacaktır. Phase 6A (veya seçilen ilk alt aşama) için onayınız beklenmektedir.
