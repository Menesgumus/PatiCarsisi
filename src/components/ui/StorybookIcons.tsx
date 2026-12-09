import type { AssetIconId, CardBackId } from '@/game-data/assets';
import type { BusinessId, CharacterId, PlayerId } from '@/types';

export function PawCrestIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#FFFBF2" stroke="#B88D49" strokeWidth="3" />
      <ellipse cx="32" cy="39" rx="12" ry="10" fill="#93683F" />
      <circle cx="19" cy="26" r="4.5" fill="#93683F" />
      <circle cx="27" cy="20" r="4.5" fill="#93683F" />
      <circle cx="37" cy="20" r="4.5" fill="#93683F" />
      <circle cx="45" cy="26" r="4.5" fill="#93683F" />
    </svg>
  );
}

const CHARACTER_COLORS: Record<
  CharacterId,
  { fur: string; ear: string; accessory: string; stripe?: string }
> = {
  tarcin: { fur: '#D8844A', ear: '#B5622D', accessory: '#51725D', stripe: '#A85725' },
  pamuk: { fur: '#FDFBF7', ear: '#E8C5CD', accessory: '#B46E7C' },
  zeytin: { fur: '#949CA4', ear: '#6D7680', accessory: '#3E3025' },
  misket: { fur: '#F5E8D3', ear: '#C97B48', accessory: '#B88D49', stripe: '#3E3025' },
  karamel: { fur: '#E3C298', ear: '#C19664', accessory: '#FFFBF2' },
  gece: { fur: '#3E3947', ear: '#6B5980', accessory: '#A58BC7' },
};

export function CharacterIllustration({
  characterId,
  className = 'w-full h-full',
}: {
  characterId: CharacterId;
  className?: string;
}) {
  const palette = CHARACTER_COLORS[characterId];

  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <rect width="120" height="120" rx="20" fill="#FBF4E6" />
      <circle cx="60" cy="64" r="44" fill="#F2E4CC" opacity="0.7" />
      <path d="M30 50 L36 22 L54 38 Z" fill={palette.fur} stroke="#3E3025" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M90 50 L84 22 L66 38 Z" fill={palette.fur} stroke="#3E3025" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M35 45 L39 29 L49 38 Z" fill={palette.ear} />
      <path d="M85 45 L81 29 L71 38 Z" fill={palette.ear} />
      <ellipse cx="60" cy="65" rx="31" ry="27" fill={palette.fur} stroke="#3E3025" strokeWidth="2.5" />
      {characterId === 'tarcin' && (
        <>
          <path d="M60 39 V48" stroke={palette.stripe} strokeWidth="3" strokeLinecap="round" />
          <path d="M52 41 L54 47" stroke={palette.stripe} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M68 41 L66 47" stroke={palette.stripe} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {characterId === 'misket' && (
        <>
          <circle cx="44" cy="54" r="9" fill="#C97B48" opacity="0.85" />
          <circle cx="77" cy="72" r="8" fill="#4A413A" opacity="0.85" />
        </>
      )}
      <circle cx="48" cy="63" r="3.6" fill={characterId === 'gece' ? '#E8BC61' : '#3E3025'} />
      <circle cx="72" cy="63" r="3.6" fill={characterId === 'gece' ? '#E8BC61' : '#3E3025'} />
      <circle cx="49" cy="61.8" r="1.2" fill="#FFFBF2" />
      <circle cx="73" cy="61.8" r="1.2" fill="#FFFBF2" />
      {characterId === 'zeytin' && (
        <g stroke="#3E3025" strokeWidth="2.2">
          <circle cx="48" cy="63" r="8.5" fill="rgba(255,255,255,0.22)" />
          <circle cx="72" cy="63" r="8.5" fill="rgba(255,255,255,0.22)" />
          <line x1="56.5" y1="63" x2="63.5" y2="63" />
        </g>
      )}
      <path d="M56.5 70 H63.5 L60 74 Z" fill="#D47A84" />
      <path d="M54 77 Q60 81 60 74 Q60 81 66 77" stroke="#3E3025" strokeWidth="2" strokeLinecap="round" />
      {characterId === 'tarcin' && (
        <path d="M36 88 Q60 99 84 88 L80 98 Q60 106 40 98 Z" fill={palette.accessory} stroke="#3E3025" strokeWidth="2" />
      )}
      {characterId === 'pamuk' && (
        <g transform="translate(72 28)">
          <circle cx="0" cy="6" r="4" fill={palette.accessory} stroke="#3E3025" strokeWidth="1.5" />
          <path d="M-11 0 L-3 6 L-11 12 Z" fill={palette.accessory} stroke="#3E3025" strokeWidth="1.5" />
          <path d="M11 0 L3 6 L11 12 Z" fill={palette.accessory} stroke="#3E3025" strokeWidth="1.5" />
        </g>
      )}
      {characterId === 'misket' && (
        <path d="M40 36 Q60 20 82 34 L78 40 Q60 32 42 40 Z" fill="#B88D49" stroke="#3E3025" strokeWidth="2" />
      )}
      {characterId === 'karamel' && (
        <path d="M41 37 C38 22, 82 22, 79 37 Z" fill="#FFFBF2" stroke="#3E3025" strokeWidth="2" />
      )}
      {characterId === 'gece' && (
        <g>
          <path d="M38 89 Q60 98 82 89" stroke={palette.accessory} strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="95" r="4" fill="#E8BC61" stroke="#3E3025" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

const BUSINESS_AWNING_COLORS: Record<BusinessId, { awning: string; door: string; sign: string }> = {
  'pati-kafe': { awning: '#93683F', door: '#6D4B2B', sign: '#E8BC61' },
  'miyav-pastanesi': { awning: '#B46E7C', door: '#8E4E5B', sign: '#F7F0E3' },
  'cicekli-pati': { awning: '#51725D', door: '#3A5544', sign: '#E8BC61' },
  'minik-kitapci': { awning: '#6E7B85', door: '#4A555E', sign: '#D9C3A1' },
  'balikci-tezgahi': { awning: '#4E7C88', door: '#345862', sign: '#E8BC61' },
  'pati-butik': { awning: '#A58BC7', door: '#7D639F', sign: '#F7F0E3' },
};

export function BusinessIllustration({
  businessId,
  className = 'w-full h-full',
}: {
  businessId: BusinessId;
  className?: string;
}) {
  const colors = BUSINESS_AWNING_COLORS[businessId];

  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <rect width="120" height="120" rx="20" fill="#FBF4E6" />
      <rect x="20" y="96" width="80" height="8" rx="4" fill="#D7C19E" />
      <rect x="26" y="42" width="68" height="54" rx="6" fill="#FFFDF8" stroke="#3E3025" strokeWidth="2.5" />
      <path d="M20 44 L28 28 H92 L100 44 Z" fill={colors.awning} stroke="#3E3025" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M20 44 Q28 52 36 44 Q44 52 52 44 Q60 52 68 44 Q76 52 84 44 Q92 52 100 44" fill={colors.sign} stroke="#3E3025" strokeWidth="2" />
      <rect x="36" y="60" width="20" height="36" rx="3" fill={colors.door} stroke="#3E3025" strokeWidth="2" />
      <circle cx="52" cy="78" r="2" fill="#E8BC61" />
      <rect x="64" y="60" width="22" height="20" rx="3" fill="#E6EEF2" stroke="#3E3025" strokeWidth="2" />
      <rect x="44" y="18" width="32" height="10" rx="4" fill="#E8BC61" stroke="#3E3025" strokeWidth="2" />
    </svg>
  );
}

export function ItemIllustration({
  itemId,
  className = 'w-full h-full',
}: {
  itemId: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <rect width="80" height="80" rx="16" fill="#FBF4E6" />
      <rect x="5" y="5" width="70" height="70" rx="13" stroke="#D7BE96" strokeWidth="2" />
      {renderItemArt(itemId)}
    </svg>
  );
}

function renderItemArt(itemId: string) {
  switch (itemId) {
    case 'indirim-kuponu':
      return (
        <g>
          <rect x="14" y="23" width="52" height="34" rx="6" fill="#E8BC61" stroke="#3E3025" strokeWidth="2.5" />
          <line x1="26" y1="23" x2="26" y2="57" stroke="#3E3025" strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="48" cy="40" r="9" fill="#FFFBF2" stroke="#3E3025" strokeWidth="2" />
          <path d="M43 44 L53 36" stroke="#B46E7C" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'pazar-kuponu':
      return (
        <g>
          <rect x="14" y="22" width="52" height="36" rx="6" fill="#51725D" stroke="#3E3025" strokeWidth="2.5" />
          <line x1="27" y1="22" x2="27" y2="58" stroke="#FFFBF2" strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="48" cy="40" r="9.5" fill="#E8BC61" stroke="#3E3025" strokeWidth="2" />
          <path d="M43 40 H53 M48 35 V45" stroke="#3E3025" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'cifte-zar':
      return (
        <g>
          <rect x="14" y="22" width="24" height="24" rx="5" fill="#FFFBF2" stroke="#93683F" strokeWidth="2.5" />
          <rect x="40" y="34" width="24" height="24" rx="5" fill="#E8BC61" stroke="#3E3025" strokeWidth="2.5" />
          <circle cx="21" cy="29" r="2.3" fill="#3E3025" />
          <circle cx="31" cy="39" r="2.3" fill="#3E3025" />
          <circle cx="47" cy="41" r="2.3" fill="#3E3025" />
          <circle cx="57" cy="51" r="2.3" fill="#3E3025" />
          <circle cx="52" cy="46" r="2.3" fill="#3E3025" />
        </g>
      );
    case 'tekrar-sansi':
      return (
        <g>
          <path d="M22 36 A18 18 0 1 1 28 54" stroke="#B88D49" strokeWidth="4" strokeLinecap="round" />
          <path d="M16 32 L22 40 L29 33" fill="none" stroke="#B88D49" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="30" y="30" width="20" height="20" rx="4" fill="#FFFBF2" stroke="#3E3025" strokeWidth="2.2" />
          <circle cx="40" cy="40" r="3" fill="#B46E7C" />
        </g>
      );
    case 'tamir-cantasi':
      return (
        <g>
          <path d="M30 26 V21 C30 19 32 18 34 18 H46 C48 18 50 19 50 21 V26" stroke="#3E3025" strokeWidth="2.5" />
          <rect x="16" y="26" width="48" height="34" rx="6" fill="#93683F" stroke="#3E3025" strokeWidth="2.5" />
          <line x1="16" y1="39" x2="64" y2="39" stroke="#3E3025" strokeWidth="2.5" />
          <rect x="36" y="34" width="8" height="10" rx="2" fill="#E8BC61" stroke="#3E3025" strokeWidth="1.8" />
        </g>
      );
    case 'sigorta-policesi':
      return (
        <g>
          <rect x="20" y="16" width="40" height="48" rx="5" fill="#FFFBF2" stroke="#3E3025" strokeWidth="2.5" />
          <line x1="27" y1="26" x2="53" y2="26" stroke="#93683F" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="27" y1="34" x2="48" y2="34" stroke="#93683F" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M40 39 L51 43 V51 C51 56 46 60 40 62 C34 60 29 56 29 51 V43 Z" fill="#51725D" stroke="#3E3025" strokeWidth="2" />
          <path d="M36 50 L39 53 L45 47" stroke="#FFFBF2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'semsiye':
      return (
        <g>
          <path d="M16 42 C18 24, 62 24, 64 42 Z" fill="#A58BC7" stroke="#3E3025" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M40 20 V56 C40 61, 47 61, 47 56" stroke="#93683F" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'reklam-brosuru':
      return (
        <g>
          <path d="M18 22 L38 18 L60 23 L60 58 L38 54 L18 59 Z" fill="#FFFBF2" stroke="#3E3025" strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="38" y1="18" x2="38" y2="54" stroke="#D7BE96" strokeWidth="2" />
          <circle cx="28" cy="36" r="5" fill="#E8BC61" stroke="#3E3025" strokeWidth="1.8" />
          <line x1="44" y1="33" x2="55" y2="35" stroke="#51725D" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="44" y1="42" x2="55" y2="44" stroke="#51725D" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'musteri-cani':
      return (
        <g>
          <path d="M24 48 C24 30, 56 30, 56 48 Z" fill="#E8BC61" stroke="#3E3025" strokeWidth="2.5" />
          <rect x="18" y="48" width="44" height="7" rx="3.5" fill="#93683F" stroke="#3E3025" strokeWidth="2" />
          <circle cx="40" cy="24" r="4" fill="#B88D49" stroke="#3E3025" strokeWidth="2" />
          <circle cx="40" cy="58" r="4" fill="#3E3025" />
        </g>
      );
    case 'kurabiye-kutusu':
      return (
        <g>
          <rect x="18" y="28" width="44" height="32" rx="6" fill="#B46E7C" stroke="#3E3025" strokeWidth="2.5" />
          <rect x="15" y="22" width="50" height="9" rx="4" fill="#E8BC61" stroke="#3E3025" strokeWidth="2.5" />
          <circle cx="40" cy="45" r="9" fill="#E3C298" stroke="#3E3025" strokeWidth="2" />
          <circle cx="37" cy="43" r="1.5" fill="#6D4B2B" />
          <circle cx="43" cy="46" r="1.5" fill="#6D4B2B" />
        </g>
      );
    case 'altin-kurdele':
      return (
        <g>
          <path d="M40 36 C25 22, 14 34, 24 44 C30 49, 36 42, 40 38 Z" fill="#E8BC61" stroke="#3E3025" strokeWidth="2.3" />
          <path d="M40 36 C55 22, 66 34, 56 44 C50 49, 44 42, 40 38 Z" fill="#E8BC61" stroke="#3E3025" strokeWidth="2.3" />
          <path d="M36 41 L26 62 L36 57 Z" fill="#B88D49" stroke="#3E3025" strokeWidth="2" />
          <path d="M44 41 L54 62 L44 57 Z" fill="#B88D49" stroke="#3E3025" strokeWidth="2" />
          <circle cx="40" cy="38" r="5" fill="#FFFBF2" stroke="#3E3025" strokeWidth="2" />
        </g>
      );
    case 'hediye-paketi':
      return (
        <g>
          <rect x="18" y="29" width="44" height="33" rx="5" fill="#F5E6EA" stroke="#3E3025" strokeWidth="2.5" />
          <rect x="15" y="23" width="50" height="9" rx="3" fill="#B46E7C" stroke="#3E3025" strokeWidth="2.2" />
          <rect x="36" y="23" width="8" height="39" fill="#E8BC61" stroke="#3E3025" strokeWidth="1.8" />
          <path d="M40 23 C31 13, 25 20, 34 23 M40 23 C49 13, 55 20, 46 23" stroke="#B46E7C" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'pati-haritasi':
      return (
        <g>
          <rect x="18" y="20" width="44" height="40" rx="5" fill="#F2E2C4" stroke="#93683F" strokeWidth="2.5" />
          <path d="M25 48 Q38 30 54 32" stroke="#51725D" strokeWidth="2.5" strokeDasharray="4 3" strokeLinecap="round" />
          <circle cx="53" cy="32" r="4" fill="#B46E7C" stroke="#3E3025" strokeWidth="1.8" />
        </g>
      );
    case 'hizli-teslimat':
      return (
        <g>
          <rect x="24" y="26" width="32" height="28" rx="4" fill="#D4A36A" stroke="#3E3025" strokeWidth="2.5" />
          <path d="M24 34 H56" stroke="#3E3025" strokeWidth="2" />
          <path d="M12 32 H22 M10 40 H22 M14 48 H22" stroke="#51725D" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'kestirme-bilet':
      return (
        <g>
          <rect x="14" y="25" width="52" height="30" rx="5" fill="#5D8794" stroke="#3E3025" strokeWidth="2.5" />
          <line x1="27" y1="25" x2="27" y2="55" stroke="#FFFBF2" strokeWidth="2" strokeDasharray="3 3" />
          <path d="M36 40 H54 M48 34 L54 40 L48 46" stroke="#E8BC61" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'carsi-pasaportu':
      return (
        <g>
          <rect x="22" y="16" width="36" height="48" rx="5" fill="#51725D" stroke="#3E3025" strokeWidth="2.5" />
          <circle cx="40" cy="38" r="9" fill="#E8BC61" stroke="#3E3025" strokeWidth="2" />
          <ellipse cx="40" cy="40" rx="4" ry="3.2" fill="#3E3025" />
        </g>
      );
    case 'ortak-ikram':
      return (
        <g>
          <ellipse cx="40" cy="54" rx="24" ry="5" fill="#93683F" stroke="#3E3025" strokeWidth="2" />
          <rect x="22" y="34" width="14" height="16" rx="4" fill="#FFFBF2" stroke="#51725D" strokeWidth="2.3" />
          <rect x="44" y="34" width="14" height="16" rx="4" fill="#FFFBF2" stroke="#B46E7C" strokeWidth="2.3" />
          <path d="M29 24 V29 M51 24 V29" stroke="#B88D49" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 'vitrin-cilasi':
      return (
        <g>
          <rect x="28" y="28" width="24" height="32" rx="6" fill="#A58BC7" stroke="#3E3025" strokeWidth="2.5" />
          <rect x="34" y="18" width="12" height="10" rx="2" fill="#E8BC61" stroke="#3E3025" strokeWidth="2" />
          <path d="M55 24 L57 29 L62 31 L57 33 L55 38 L53 33 L48 31 L53 29 Z" fill="#E8BC61" />
        </g>
      );
    case 'takas-fisi':
      return (
        <g>
          <rect x="16" y="22" width="48" height="36" rx="6" fill="#F2E4CC" stroke="#93683F" strokeWidth="2.5" />
          <path d="M28 34 H50 M45 29 L51 34 L45 39" stroke="#51725D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M52 46 H30 M35 41 L29 46 L35 51" stroke="#B46E7C" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx="40" cy="42" r="20" fill="#A58BC7" stroke="#3E3025" strokeWidth="2.5" />
          <path d="M40 16 V22" stroke="#B88D49" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="40" cy="45" rx="7" ry="6" fill="#FFFBF2" />
          <circle cx="33" cy="36" r="2.6" fill="#FFFBF2" />
          <circle cx="40" cy="33" r="2.6" fill="#FFFBF2" />
          <circle cx="47" cy="36" r="2.6" fill="#FFFBF2" />
        </g>
      );
  }
}

export function TokenIllustration({
  playerId,
  className = 'w-full h-full',
}: {
  playerId: PlayerId;
  className?: string;
}) {
  const fill = playerId === 'mones' ? '#51725D' : '#B46E7C';
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill={fill} stroke="#FFFBF2" strokeWidth="3" />
      <circle cx="24" cy="24" r="16" stroke="#E8BC61" strokeWidth="1.5" />
      <ellipse cx="24" cy="28" rx="6" ry="5" fill="#FFFBF2" />
      <circle cx="17.5" cy="21" r="2.2" fill="#FFFBF2" />
      <circle cx="22" cy="17.5" r="2.2" fill="#FFFBF2" />
      <circle cx="26.5" cy="17.5" r="2.2" fill="#FFFBF2" />
      <circle cx="30.5" cy="21" r="2.2" fill="#FFFBF2" />
    </svg>
  );
}

export function CardBackIllustration({
  cardBackId,
  className = 'w-full h-full',
}: {
  cardBackId: CardBackId;
  className?: string;
}) {
  const isChance = cardBackId === 'chance-back';
  return (
    <svg viewBox="0 0 100 120" fill="none" className={className} aria-hidden="true">
      <rect
        x="4"
        y="4"
        width="92"
        height="112"
        rx="12"
        fill={isChance ? '#6F4C9B' : '#E2A63C'}
        stroke="#B88D49"
        strokeWidth="4"
      />
      <circle cx="50" cy="60" r="24" fill="#FFFBF2" opacity="0.22" />
      <text
        x="50"
        y="70"
        textAnchor="middle"
        fill="#FFFBF2"
        fontSize="34"
        fontWeight="bold"
      >
        {isChance ? '?' : '★'}
      </text>
    </svg>
  );
}

export function AssetIconFallback({
  iconId,
  className = 'w-full h-full',
}: {
  iconId: AssetIconId;
  className?: string;
}) {
  if (iconId === 'trophy') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M20 14 H44 V30 C44 38 38 44 32 44 C26 44 20 38 20 30 Z" fill="#E8BC61" stroke="#93683F" strokeWidth="2.5" />
        <rect x="28" y="44" width="8" height="8" fill="#B88D49" />
        <rect x="20" y="52" width="24" height="6" rx="3" fill="#93683F" />
      </svg>
    );
  }
  if (iconId === 'dice-pair') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect x="10" y="18" width="24" height="24" rx="5" fill="#FFFBF2" stroke="#93683F" strokeWidth="2.5" />
        <rect x="30" y="24" width="24" height="24" rx="5" fill="#F3E9D6" stroke="#93683F" strokeWidth="2.5" />
        <circle cx="22" cy="30" r="2.8" fill="#3E3025" />
        <circle cx="38" cy="32" r="2.4" fill="#3E3025" />
        <circle cx="46" cy="40" r="2.4" fill="#3E3025" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="28" cy="34" r="14" fill="#E8BC61" stroke="#93683F" strokeWidth="2.5" />
      <circle cx="40" cy="38" r="12" fill="#F5D37E" stroke="#93683F" strokeWidth="2.5" />
    </svg>
  );
}

export function BoardCenterIllustration({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" fill="none" className={className} aria-hidden="true">
      <rect width="240" height="240" rx="24" fill="#FBF4E6" />
      <circle cx="120" cy="120" r="96" fill="#F3E5CB" stroke="#D9C3A1" strokeWidth="2" />
      <circle cx="120" cy="120" r="76" stroke="#B88D49" strokeWidth="1.5" strokeDasharray="5 5" />
      <path d="M64 114 L82 82 H158 L176 114 Z" fill="#B46E7C" opacity="0.22" stroke="#93683F" strokeWidth="2" />
      <rect x="74" y="114" width="92" height="54" rx="8" fill="#FFFBF2" stroke="#93683F" strokeWidth="2" />
      <circle cx="120" cy="141" r="14" fill="#51725D" opacity="0.16" />
    </svg>
  );
}
