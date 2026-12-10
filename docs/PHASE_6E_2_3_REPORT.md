# Pati Çarşısı — Phase 6E.2 + 6E.3 Hazır Ses Koleksiyonu

Başlangıç noktası [Phase 6E.1](https://github.com/Menesgumus/PatiCarsisi/commit/e8f2d4bdd2ad0eda1f849ec20eba2cbce7190e77). Yerel ve uzak `main` başlangıçta bu SHA’da ve çalışma alanı temizdi. Üretim ses klasöründe yalnız `.gitkeep` vardı. İki teknik fixture korundu.

## Kaynak ve seçim

- **Kenney, Open Game SFX Index ve Meta Open Sound** — Menü için Interface Sounds, fiziksel zar ve kart sesi için Casino Audio, ahşap için Impact Sounds, tel çekmeli kısa motifler için Music Jingles. Meta’nın Oculus Audio Pack 01 koleksiyonundan ahşap uyarı, para, kumaş ve akustik gitar vuruşları alındı. Kumar makinesi, jackpot ve retro NES jingle ailesi seçim dışında kaldı. [Kenney Casino Audio](https://kenney.nl/assets/casino-audio) · [Kaynak dizini](https://github.com/Mcamento8/open-game-sfx-index) · [Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound)
- **OpenGameArt** — Sakin müzik koleksiyonu ve temaya özel aramalar üzerinden altı parça önerildi. Her seçilen dosyanın kendi yükleme sayfası ve lisansı kaydedildi. [Sakin müzik koleksiyonu](https://opengameart.org/content/cc0-calm-relaxing-music)
- **Diğer indeksler** — [Free Sound Effects](https://github.com/hipdiscovery/Free-Sound-Effects), [Free Game Dev Assets](https://github.com/TMHSDigital/Free-Game-Dev-Assets), [assets-sfx-ui](https://github.com/GeorgeQLe/assets-sfx-ui) ve [OmniTender ses kataloğu](https://github.com/OmniTender-Systems/game-audio-assets) karşılaştırma ve kaynak keşfi için incelendi. Kenney Board Game Pack’in lisansı da doğrulandı. Nihai seçimlerde ses dosyasına ve lisansına dosya düzeyinde iz sürülebilen yukarıdaki üç kaynak kullanıldı.

**30/30 efekt ve 6/6 müzik** katalogda `available`. Bütün ID’leri, orijinal dosyaları, üreticileri, lisansları, süreleri ve boyutları içeren seçim tablosu [ses manifestinde](AUDIO_ASSET_MANIFEST.md). 29 üretim dosyası CC0 1.0, yedi efekt CC BY 4.0. [Atıf ve lisans kaydı](AUDIO_LICENSES.md)

| ID | Önerilen parça | Alternatifler |
|---|---|---|
| M01 | Through the Snow · Cleyton Kauffman | [Simple menu/background music loop](https://opengameart.org/content/simple-menubackground-music-loop), [Opening Theme](https://opengameart.org/content/opening-theme) |
| M02 | Calm fireplace guitar song · ShggothSlave | [A Small Fire Will Do](https://opengameart.org/content/a-small-fire-will-do-calming-loop), [In the middle of nowhere](https://opengameart.org/content/in-the-middle-of-nowhere) |
| M03 | Buy Something! · Cleyton Kauffman | [A Small Fire Will Do](https://opengameart.org/content/a-small-fire-will-do-calming-loop), [The Bard’s Tale](https://opengameart.org/content/medieval-the-bards-tale) |
| M04 | Springly Sprigs · troubadour | [The Bard’s Tale](https://opengameart.org/content/medieval-the-bards-tale), [Fantasy - Grasslands](https://opengameart.org/content/fantasy-grasslands) |
| M05 | Forest Whisper · Cleyton Kauffman | [Space Arp](https://opengameart.org/content/space-arp), [Midnight](https://opengameart.org/content/midnight) |
| M06 | Regret - Short Emotional Piano · Wolfgang_ | [Piano Emotional Solo 139](https://opengameart.org/content/piano-emotional-solo-139), [Emotional Piano](https://opengameart.org/content/emotional-piano-0) |

M01, M03 ve M05 için kaynak yayıncı döngü uygunluğu belirtiyor. M02’nin kaynak dosyasında kesintisiz döngü doğrulaması yok. Daha uzun akustik dinleme için M02 önerildi. Tekrar dikişi öncelik kazanırsa kaynakta döngü olarak sunulan A Small Fire Will Do kıyaslanabilir. M03–M05’in oyun içi kullanım süresi ve olay eşlemeleri Phase 6E.4’ün konusudur.

## Düzenleme ve bütçe

Efektler Ogg kaynaktan **44.100 Hz mono 16 bit PCM WAV** biçimine dönüştürüldü. Kenar sessizliği kırpıldı, kısa başlangıç/son fade’i ve tepe seviyesi düzenlemesi uygulandı. Uzun kaynaklar cue uzunluğuna göre sınırlandı. Ödeme sesi kaynak para döngüsünün kısa bölümüdür. Teknik doğrulama, tarihsel test fixture’larını ve özgün kaynak varlıklarını ayrı tutar.

| Grup | Bayt |
|---|---:|
| 30 WAV efekt | 1.209.558 |
| 6 MP3/Ogg müzik | 14.367.262 |
| Toplam üretim koleksiyonu | **15.576.820** |

Efekt grubu 1,5 MB hedefinin altında. Toplam yaklaşık 9 MB hedefini **6,58 MB** aşıyor. Müzikler üreticinin dağıttığı sıkıştırılmış sürümlerde tutuldu. Böylece MP3/Ogg üzerine ikinci bir kayıplı kodlama uygulanmadı. Müzik ve efektler başlangıçta yüklenmiyor.

## Dinleme ve kabul

[Yerel dinleme kataloğu](audio-preview/index.html), tek oynatıcıyla kategori seçimi, önceki/sonraki, sıra, durdurma ve ses seviyesi sağlıyor. Müzik kategorisinde yerel altı parça arasında A/B dinleme ve alternatiflerin özgün sayfa bağlantıları var. Beğeni, değişiklik işareti ve kişisel notlar tarayıcıda tutulup JSON olarak dışa aktarılabilir. Alternatif dosyalar koleksiyona eklenmedi.

Otomatik doğrulama biçim, çözümleme ve oynatım başlangıcını ölçer. Miks kalitesi, tekrar yorgunluğu ve dikişin işitsel kabulü için **36 varlığın kullanıcı dinleme onayı bekleniyor**.

## Teknik doğrulama

| Komut | Çıkış kodu | Sonuç |
|---|---:|---|
| `npm exec --offline --yes=false -- tsc --noEmit` | 0 | TypeScript geçti |
| `npm run lint` | 0 | ESLint geçti |
| `npm run test` | 0 | 33 dosyada 139/139 |
| `npm run build` | 0 | Next.js webpack üretim derlemesi |
| `npm run test:e2e` | 0 | 55/55 gerçek Chromium, 4,2 dakika |

Chromium üretim sunucusundan gelen 30 WAV'ı çözümledi ve altı müziğin oynatımını başlattı. Tarayıcı ayrıca yerel HTML’yi `file://` üzerinden açtı. A/B geçişi, durdurma, beğeni kaydı ve JSON dışa aktarımı doğrulandı. Baseline mute, cache, kanal ve başlangıçta sıfır ses isteği testleri geçti. E2E arşiv yazımları geçici kopyada kaldı.

**173 WebP’nin tamamı** Phase 6D SHA-256 değerleriyle eşleşti. Ses motoru kaynakları, oyun motoru, RNG, kayıt sistemi ve şema **v5** korundu.
