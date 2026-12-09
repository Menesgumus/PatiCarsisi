'use client';

import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'gold' | 'wood' | 'mones' | 'pril' | 'cream' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  gold: 'bg-[#B88D49] text-[#FFFBF2] border-[#8B662B] hover:bg-[#A67D3B] active:bg-[#936D31]',
  wood: 'bg-[#93683F] text-[#FFFBF2] border-[#6D4B2B] hover:bg-[#825934] active:bg-[#6D4B2B]',
  mones: 'bg-[#51725D] text-[#FFFBF2] border-[#395242] hover:bg-[#44614F] active:bg-[#395242]',
  pril: 'bg-[#B46E7C] text-[#FFFBF2] border-[#8D4F5C] hover:bg-[#A15E6C] active:bg-[#8D4F5C]',
  cream:
    'bg-[#FFFBF2] text-[#3E3025] border-[#C9B18D] hover:bg-[#F5EBD7] active:bg-[#EADBC0]',
  danger: 'bg-[#A64B57] text-[#FFFBF2] border-[#7F343E] hover:bg-[#923F4A]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-3 py-1.5 text-sm rounded-xl',
  md: 'min-h-[44px] px-4 py-2 text-sm sm:text-base rounded-xl',
  lg: 'min-h-[50px] px-5 py-3 text-base rounded-2xl',
};

export interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function GameButton({
  variant = 'cream',
  size = 'md',
  className,
  disabled,
  type = 'button',
  children,
  ...props
}: GameButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 border-b-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88D49] cursor-pointer select-none shadow-sm',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        disabled && 'opacity-45 cursor-not-allowed pointer-events-none',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
