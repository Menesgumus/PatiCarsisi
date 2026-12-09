'use client';

import { useState } from 'react';
import {
  ChevronDown,
  Coins,
  Compass,
  Dice5,
  Gift,
  HeartHandshake,
  HelpCircle,
  Lock,
  ShoppingBag,
  Sparkles,
  Store,
  Trophy,
  Wrench,
} from 'lucide-react';
import { BUSINESS_ABILITY_CATALOG } from '@/game-data/business-abilities';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { ECONOMY_CONFIG } from '@/game-data/economy';
import { cn } from '@/lib/cn';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

interface GuideSection {
  id: string;
  title: string;
  summary: string;
  icon: typeof Compass;
  content: React.ReactNode;
}

const TILE_LEGEND = [
  { label: 'Başlangıç', badge: `+${ECONOMY_CONFIG.startTilePassBonus} PP Geçiş / Varış`, color: 'bg-[#FFF5D9] text-[#7A5714] border-[#B88D49]' },
  { label: 'Gelir', badge: '+PP veya +İtibar', color: 'bg-[#EAF5ED] text-[#245234] border-[#51725D]' },
  { label: 'Masraf', badge: '-PP Ödeme (Savunmalı)', color: 'bg-[#FDF0F3] text-[#7E3140] border-[#B46E7C]' },
  { label: 'Şans', badge: '40 Şans Kartından 1', color: 'bg-[#FDF4DF] text-[#7C5920] border-[#D09A3A]' },
  { label: 'Ödül', badge: '12 Ödül Kartından 1', color: 'bg-[#E9F6EF] text-[#245234] border-[#61946F]' },
  { label: 'Yatırım', badge: `Geliştirme İnd. -${ECONOMY_CONFIG.investmentTileDiscount} PP`, color: 'bg-[#FBF3E2] text-[#73512B] border-[#B5834B]' },
  { label: 'Pazar', badge: `Eşya İndirimi -${ECONOMY_CONFIG.marketTileDiscount} PP`, color: 'bg-[#FCEFE1] text-[#8A4414] border-[#C87D44]' },
  { label: 'Mola (Dinlenme)', badge: `+${ECONOMY_CONFIG.restTileCashOption} PP veya +${ECONOMY_CONFIG.restTileReputationOption} İtibar`, color: 'bg-[#EEF5F7] text-[#335867] border-[#6F9AA8]' },
  { label: 'Etkinlik', badge: 'Çiçek Festivali / Gece Pazarı', color: 'bg-[#F5EEF8] text-[#5F3C70] border-[#9673A8]' },
];

export function HowToPlayModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [openSectionId, setOpenSectionId] = useState<string>('quick-start');

  const sections: GuideSection[] = [
    {
      id: 'quick-start',
      title: 'Hızlı Başlangıç (7 Adım)',
      summary: 'Yeni oyuncular için turun başından sonuna tam akış',
      icon: Compass,
      content: (
        <ol className="space-y-2 text-xs text-[#3E3025]">
          <li>
            <strong>1. Karakter ve İşletmeni Seç:</strong> Mönes veya Pril olarak başla ve 6 özgün işletmeden birini seç. Karakterlerin istatistikleri eşittir; her işletmenin kendine özgü <em>maçta 1 kez</em> imza yeteneği vardır.
          </li>
          <li>
            <strong>2. Başlangıç Zarını At:</strong> İki oyuncu yüksek zar atarak ilk turu belirler (eşitlikte tekrar atılır). Herkes <strong>{ECONOMY_CONFIG.startingCash} PP</strong> ve <strong>{ECONOMY_CONFIG.startingReputation} İtibar</strong> ile başlar.
          </li>
          <li>
            <strong>3. Tur Başı Gelirini Al:</strong> Her kişisel turunun başında otomatik <strong>+{ECONOMY_CONFIG.turnStartIncome} PP</strong> (varsa Kasa Otomasyonu bonusuyla) kasana eklenir.
          </li>
          <li>
            <strong>4. İsteğe Bağlı Zar Eşyası + Zar At:</strong> Zar öncesi veya sonrasında (tur başına en fazla 1 isteğe bağlı eşya) hamleni destekle.
          </li>
          <li>
            <strong>5. Kare Etkisini Çöz:</strong> 28 karelik çarşıda ilerle; Başlangıç karesinden geçişte veya varışta +{ECONOMY_CONFIG.startTilePassBonus} PP al. Masraf karesi gelirse savunma eşyası kullanabilirsin.
          </li>
          <li>
            <strong>6. Alışveriş & İmza Yeteneği:</strong> Alışveriş aşamasında Eşya veya Geliştirme Mağazasından ortak hakla <strong>en fazla 1 satın alma</strong> yapabilirsin; uygun anda işletme yeteneğini değerlendirebilirsin.
          </li>
          <li>
            <strong>7. Sırayı Devret ve Raundları Tamamla:</strong> Eşit tur sayısı sonunda toplam skoru yüksek olan kazanır.
          </li>
        </ol>
      ),
    },
    {
      id: 'board-and-tiles',
      title: 'Çarşı Tahtası ve 28 Kare Türü',
      summary: 'Tahta düzeni, Başlangıç geçiş/varış ödülleri ve kare renkleri',
      icon: Store,
      content: (
        <div className="space-y-2.5 text-xs text-[#3E3025]">
          <p>
            Pati Çarşısı <strong>28 karelik</strong> kare çevresi düzeninden oluşur. Başlangıç karesinden geçmek veya tam üzerine durmak <strong>+{ECONOMY_CONFIG.startTilePassBonus} PP</strong> kazandırır.
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {TILE_LEGEND.map((item) => (
              <div
                key={item.label}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5',
                  item.color,
                )}
              >
                <span className="font-bold">{item.label}</span>
                <span className="text-[11px] font-semibold">{item.badge}</span>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 'dice-and-movement',
      title: 'Zar, Taş Hareketi ve Müdahaleler',
      summary: '1-6 zar aralığı, Çift Zar seçimi, +1/+2 Zar ve Geri Çekilme',
      icon: Dice5,
      content: (
        <p className="text-xs leading-relaxed text-[#3E3025]">
          Standart zar 1–6 atar ve toplam modifiye edilmiş adım <strong>0–8 kare</strong> aralığında uygulanır. Atış öncesi <strong>+1 Zar</strong>, <strong>+2 Zar</strong> veya <strong>Çift Zar (iki zardan birini seç)</strong>; atış sonrasında ise duruma göre <strong>Zar Düzeltici (±1/±2)</strong>, <strong>Ek Zar</strong> ya da <strong>Geri Çekilme</strong> eşyaları kullanılabilir. Her kişisel turda savunma ve satın almadan bağımsız <strong>en fazla 1 isteğe bağlı eşya</strong> hakkın vardır.
        </p>
      ),
    },
    {
      id: 'items-and-inventory',
      title: '20 Eşya, Envanter (4 Yuva) ve Savunma',
      summary: 'Eşya kullanma sınırları, tam envanter değişimi ve aynı tur kuralı',
      icon: ShoppingBag,
      content: (
        <ul className="space-y-1.5 text-xs text-[#3E3025]">
          <li>
            <strong>• 4 Yuvalı Özel Envanter:</strong> Rakipler envanterini ve kapalı kart içeriğini göremez.
          </li>
          <li>
            <strong>• Tur Limitleri:</strong> Her kişisel turda <strong>en fazla 1 isteğe bağlı eşya</strong>, buna ek <strong>en fazla 1 savunma eşyası</strong> (Masraf karesinde), ayrıca <strong>en fazla 1 satın alma</strong> hakkı bulunur.
          </li>
          <li>
            <strong>• Aynı Tur Kuralı:</strong> Mağazadan o tur satın alınan bir eşya aynı turda kullanılamaz (ödül olarak kazanılanlar kullanım penceresi uyuyorsa kullanılabilir).
          </li>
          <li>
            <strong>• Dolu Envanter (4/4):</strong> Pazar Kuponu satın alma anında harcandığı için 1 yuva boşaltır; ancak eşyasız veya yalnızca İşletme Yeteneğiyle alım yaparken mevcut bir eşyayla değiştirmen ya da alımdan vazgeçmen gerekir.
          </li>
        </ul>
      ),
    },
    {
      id: 'cards-and-events',
      title: '40 Şans Kartı, 12 Ödül Kartı ve Etkinlikler',
      summary: 'Ortak desteler, seçim kartları ve özel Çarşı etkinlikleri',
      icon: Gift,
      content: (
        <p className="text-xs leading-relaxed text-[#3E3025]">
          Şans ve Ödül desteleri tüm oyuncular tarafından ortak kullanılır; açılan kartlar bittiğinde atılanlar karıştırılarak deste yenilenir. Bazı kartlar <strong>seçimli karar</strong> sunar. Seçtiğin gizli eşyaların türü rakibe açık geçmişte paylaşılmaz. <strong>Çiçek Festivali</strong> ve <strong>Gece Pazarı</strong> kareleri oyuna özel toplu bonus veya risk-ödül tercihleri ekler.
        </p>
      ),
    },
    {
      id: 'upgrades-and-levels',
      title: '24 Geliştirme, 5 İşletme Seviyesi ve Tavanlar',
      summary: 'Ortak satın alma, kalıcı bonus tavanları (+6) ve İşletme Değeri',
      icon: Wrench,
      content: (
        <ul className="space-y-1.5 text-xs text-[#3E3025]">
          <li>
            <strong>• 5 Seviye İlerlemesi:</strong> Seviye 1 (0–2), Seviye 2 (3–5), Seviye 3 (6–9), Seviye 4 (10–14) ve Seviye 5 (15–24 geliştirme). Her seviye artışı kalıcı vitrin gelişimidir.
          </li>
          <li>
            <strong>• Ortak Satın Alma Hakkı:</strong> Eşya Mağazası ve Geliştirme Mağazası her turda aynı <strong>1 satın alma hakkını</strong> paylaşır.
          </li>
          <li>
            <strong>• Kalıcı Bonus Tavanları:</strong> Gelir karesi ve Başlangıç geçişi kalıcı bonusları ayrı ayrı en fazla <strong>+6 PP</strong> ile sınırlıdır (ekipman almadan önce uyarı gösterilir).
          </li>
          <li>
            <strong>• Yatırım Değeri & Skor:</strong> Satın alınan geliştirmeler, gerçekten ödenen toplam tutar üzerinden <strong>%60 İşletme Değeri</strong> olarak skora yansır.
          </li>
        </ul>
      ),
    },
    {
      id: 'signature-abilities',
      title: '6 İşletme İmza Yeteneği & İndirim Sırası',
      summary: 'Maçta 1 kez kullanılan yetenekler ve indirim hesaplama kuralı',
      icon: Sparkles,
      content: (
        <div className="space-y-2.5 text-xs text-[#3E3025]">
          <p>
            Her işletme maç boyunca <strong>yalnızca 1 kez</strong> çalışan özgün bir imza yeteneğine sahiptir. Seviye artışında, Başlangıç geçişinde veya Sonsuz moda geçerken yenilenmez; en fazla 1 eşya/savunma/satın alma limitini tüketmez.
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {BUSINESS_ABILITY_CATALOG.map((ability) => {
              const biz = BUSINESSES_BY_ID[ability.businessId];
              return (
                <div
                  key={ability.id}
                  className="rounded-xl border border-[#DFCDAE] bg-[#FFFBF2] px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-1 font-bold text-[#3E3025]">
                    <span>{biz.name}</span>
                    <span className="rounded-full bg-[#D3EEDB] px-2 py-0.5 text-[10px] text-[#245234]">
                      {ability.shortEffectLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#6D4B2B]">
                    {ability.name}
                  </p>
                  <p className="text-[11px] text-[#5B493A]">{ability.description}</p>
                </div>
              );
            })}
          </div>
          <div className="rounded-xl border border-[#DFC278] bg-[#FDF5E4] p-2.5 text-[11px] text-[#5B493A]">
            <strong className="text-[#7C5920]">İndirim Kuralları:</strong> Okuma Kulübü ve Özel Tasarım mağazada kendiliğinden seçilmez. İndirimler şu sırayla ve ürün/geliştirme baz fiyatının en fazla yarısı (<code>yukarı yuvarlanmış taban yarı fiyat</code>) sınırında uygulanır: <strong>1. Ücretsiz Kare/Kart Etkisi → 2. Kalıcı İndirim → 3. İşletme Yeteneği (-7 PP) → 4. Kullanılabilir Kupon</strong>. Vazgeçerseniz veya ek fayda sağlamazsa hakkınız harcanmaz.
          </div>
        </div>
      ),
    },
    {
      id: 'round-support',
      title: 'Adil Rekabet — Çarşı Desteği',
      summary: '25+ puan farkında yeni raund başında +4 PP destek kuralı',
      icon: HeartHandshake,
      content: (
        <p className="text-xs leading-relaxed text-[#3E3025]">
          <strong>2. raunddan itibaren</strong>, bir raund tamamlanıp oyun bitmeden yeni raunda geçilirken iki oyuncunun gerçek toplam skoru karşılaştırılır. Skor farkı <strong>25 puan veya daha fazla</strong> ise geride olan oyuncuya tur başlangıcından hemen önce <strong>+4 PP</strong> Çarşı Desteği eklenir. Eşitlikte veya ilk raundda tetiklenmez.
        </p>
      ),
    },
    {
      id: 'modes-and-scoring',
      title: 'Oyun Modları, Skor Örneği ve Eşitlik Bozucular',
      summary: '12 / 24 / 36 / Sınırsız modlar, 89 puan örneği ve beraberlik kuralları',
      icon: Trophy,
      content: (
        <div className="space-y-2 text-xs text-[#3E3025]">
          <p>
            <strong>Oyun Modları:</strong> Hızlı (12 Raund), Standart (24 Raund), Uzun (36 Raund) ve Sonsuz Çarşı (her iki oyuncunun eşit tur tamamlamasını koruyarak manuel bitirme talebi).
          </p>
          <div className="rounded-xl border border-[#C6DEC9] bg-[#EAF5ED] p-2.5">
            <p className="font-bold text-[#245234]">Skor Formülü ve Somut Örnek</p>
            <p className="mt-0.5 text-[#245234]">
              <code>Toplam Skor = Nakit + ⌊Toplam Ödenen Geliştirme Yatırımı × %60⌋ + (İtibar × 5)</code>
            </p>
            <p className="mt-1 text-[11px] text-[#245234]">
              Örnek: <strong>50 PP</strong> nakit, geliştirmelere ödenen toplam <strong>40 PP</strong> (%60 = <strong>24</strong> puan) ve <strong>3 İtibar</strong> (3 × 5 = <strong>15</strong> puan) için toplam skor: <strong>50 + 24 + 15 = 89 puan</strong>.
            </p>
          </div>
          <p className="text-[11px] text-[#5B493A]">
            <strong>Eşitlik Bozucular (sırayla):</strong> Toplam Skor → Toplam İşletme Yatırımı → İtibar → Nakit → Tam Beraberlik. Kullanılmamış eşyalar veya imza yetenekleri maç sonu ekstra puan vermez.
          </p>
        </div>
      ),
    },
    {
      id: 'privacy-and-save',
      title: 'Tek Cihaz Gizliliği ve Otomatik Kayıt',
      summary: 'Tur devir perdesi, gizli envanter ve yerel kayıt koruması',
      icon: Lock,
      content: (
        <div className="space-y-1.5 text-xs text-[#3E3025]">
          <p className="flex items-start gap-1.5">
            <Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#93683F]" />
            <span>
              <strong>Tur Devir Perdesi:</strong> Tek cihazda iki kişi oynarken her turun başında perde ekranı açılır; yeni oyuncu <em>Hazırım</em> butonuna basmadan el ve özel kayıtlar gösterilmez.
            </span>
          </p>
          <p>
            <strong>Otomatik Kayıt:</strong> Oyun durumunuz her hamlede tarayıcıya güvenli biçimde kaydedilir ve devam ettiğinizde kaldığınız aşamadan devam edebilirsiniz.
          </p>
        </div>
      ),
    },
  ];

  return (
    <GameModal
      open={open}
      onClose={onClose}
      title="Nasıl Oynanır?"
      subtitle="Pati Çarşısı Resmi Kuralları ve Rehberi"
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex justify-end">
          <GameButton variant="wood" onClick={onClose}>
            Anladım, Kapat
          </GameButton>
        </div>
      }
    >
      <div data-testid="how-to-play-modal" className="space-y-2.5">
        <div className="flex items-center gap-2 rounded-2xl border border-[#DFC278] bg-[#FDF5E4] px-3.5 py-2.5 text-xs text-[#6D4B2B]">
          <HelpCircle className="h-4 w-4 shrink-0 text-[#8A621C]" />
          <span>
            Başlamak için <strong>Hızlı Başlangıç</strong> bölümüne göz atın; detaylar için dilediğiniz başlığı açabilirsiniz.
          </span>
        </div>

        <div className="space-y-2">
          {sections.map((section) => {
            const Icon = section.icon;
            const isOpen = openSectionId === section.id;
            return (
              <div
                key={section.id}
                data-testid={`how-to-play-section-${section.id}`}
                className={cn(
                  'overflow-hidden rounded-2xl border transition-colors',
                  isOpen
                    ? 'border-[#B88D49] bg-[#FFFBF2]'
                    : 'border-[#E5D4B7] bg-[#F7F0E3]',
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenSectionId((prev) => (prev === section.id ? '' : section.id))
                  }
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFE3CE] text-[#7C5920]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#3E3025]">
                        {section.title}
                      </h3>
                      <p className="truncate text-[11px] text-[#6E5B4B]">
                        {section.summary}
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-[#7A6552] transition-transform',
                      isOpen && 'rotate-180',
                    )}
                  />
                </button>

                {isOpen && (
                  <div className="border-t border-[#E5D4B7] bg-[#FFFBF2] px-4 py-3">
                    {section.content}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </GameModal>
  );
}
