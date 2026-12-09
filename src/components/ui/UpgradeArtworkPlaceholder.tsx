import {
  Award,
  Flower2,
  Hammer,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import type { UpgradeCategory } from '@/types';

const CATEGORY_STYLE: Record<
  UpgradeCategory,
  {
    bg: string;
    border: string;
    badgeBg: string;
    iconColor: string;
    Icon: LucideIcon;
  }
> = {
  BRAND: {
    bg: 'from-[#FBF0DA] to-[#F3DCB4]',
    border: '#C69A50',
    badgeBg: '#93683F',
    iconColor: '#8B5B2B',
    Icon: Award,
  },
  DECOR: {
    bg: 'from-[#FAF0F3] to-[#F2DCE2]',
    border: '#B46E7C',
    badgeBg: '#9F5867',
    iconColor: '#9F5867',
    Icon: Flower2,
  },
  COMFORT: {
    bg: 'from-[#EEF6F0] to-[#DAEBE0]',
    border: '#51725D',
    badgeBg: '#3D614A',
    iconColor: '#3D614A',
    Icon: Sun,
  },
  EFFICIENCY: {
    bg: 'from-[#F5F1EC] to-[#E6DDD1]',
    border: '#8E755B',
    badgeBg: '#6D553D',
    iconColor: '#6D553D',
    Icon: Hammer,
  },
  PREMIUM: {
    bg: 'from-[#FBF2DC] to-[#EFE0B6]',
    border: '#B88D49',
    badgeBg: '#8E6723',
    iconColor: '#9A6F22',
    Icon: Sparkles,
  },
};

export function UpgradeArtworkPlaceholder({
  category,
}: {
  category: UpgradeCategory;
}) {
  const style = CATEGORY_STYLE[category];
  const Icon = style.Icon;

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border bg-gradient-to-br ${style.bg}`}
      style={{ borderColor: style.border }}
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl border bg-[#FFFBF2]/90 shadow-xs"
        style={{ borderColor: style.border }}
      >
        <Icon className="h-6 w-6" style={{ color: style.iconColor }} />
      </div>
    </div>
  );
}
