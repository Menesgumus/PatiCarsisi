# Pati Çarşısı — Ses Kaynağı ve Lisans Kaydı

Phase 6E.1 için iki teknik fixture bu proje çalışması kapsamında çevrimdışı üretildi. Başka bir kayıt, beste, ses kütüphanesi veya servis çıktısı kullanılmadı.

| ID | Üretici ve yöntem | Depodaki kapsam |
|---|---|---|
| `fixture-sfx` | Pati Çarşısı proje çalışması. Node.js ile üç frekansın kısa yükseliş ve üstel sönüm zarfıyla özgün sentezi. | Test fixture’ı olarak bu teslimle paylaşılır. Üçüncü taraf atfı bulunmaz. |
| `fixture-music` | Pati Çarşısı proje çalışması. Node.js ile özgün 11 notalı melodi, iki harmonik ve yumuşak zarfla çevrimdışı sentezlendi. | Test fixture’ı olarak bu teslimle paylaşılır. Üçüncü taraf atfı bulunmaz. |

Proje geneli için yeni bir açık kaynak lisansı belirlenmedi. İleride üçüncü taraf dosya eklenirse ID, kaynak, üretici, lisans/sürüm, atıf, değişiklik ve yeniden dağıtım hakkı kaydedilir. Yapay zekâ çıktısında üretildiği tarihte geçerli koşullar ayrıca doğrulanır. Dosya hash’leri [ses envanterinde](audio-asset-manifest.json).

## Phase 6E.2 ve 6E.3 kaynakları

**Kenney, CC0 1.0.** Seçilen 23 efektin toplandığı kaynak paketler [Interface Sounds](https://kenney.nl/assets/interface-sounds), [Casino Audio](https://kenney.nl/assets/casino-audio), [Impact Sounds](https://kenney.nl/assets/impact-sounds) ve [Music Jingles](https://kenney.nl/assets/music-jingles). Tekil OGG dosyaları [Open Game SFX Index](https://github.com/Mcamento8/open-game-sfx-index) üzerinden alınmış, özgün lisans ise her Kenney paketinin yayıncı sayfasından doğrulanmıştır. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

**Oculus Audio Pack 01, CC BY 4.0.** `ui-error`, `coin-gain`, `coin-spend`, `shop-open`, `card-positive`, `card-negative` ve `item-use` için atıf:

> “Oculus Audio Pack 01” by Oculus VR, LLC, licensed under CC BY 4.0.

Kaynak koleksiyon UCS adlandırılmış ve OGG’ye dönüştürülmüş önizlemeler sağlıyor. Bu projede dosyalar yeniden adlandırıldı, 44.100 Hz mono PCM WAV’a dönüştürüldü, kırpıldı ve kısa fade ile seviye düzenlemesi uygulandı. [Oculus paketi](https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/) · [Meta atıf metni](https://github.com/facebookincubator/Meta-open-sound/blob/main/corpora/oculus-audio-pack/ATTRIBUTION.md) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

**OpenGameArt, CC0 1.0.** Altı parçanın lisansı koleksiyon başlığı yerine her parçanın yükleme sayfasından doğrulandı. Orijinal kaynak dosya, üretici, lisans, indirme adresi, kaynak ve sonuç hash’leri [makine okunur envanterde](audio-asset-manifest.json). Alternatif müzikler kaynak sayfası bağlantısı olarak tutuluyor. Yayımlanan dosyalar için atıf ve değişiklik bilgileri [dinleme kataloğuna](audio-preview/index.html) ve envantere bağlanmıştır. Phase 6E.5 kapsamında `m02` (*Calm fireplace guitar song*, ShggothSlave, CC0 1.0) parçasının sonundaki 3,48 sn sönümlenme/sessizlik temizlenip 2,00 sn equal-power crossfade ile kesintisiz döngüye dönüştürüldü ve 44,1 kHz stereo 192 kbps AAC-LC M4A (`m02.m4a`) olarak kodlandı.
