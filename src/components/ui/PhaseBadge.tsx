import { cn } from '@/lib/cn';

export function PhaseBadge({
  label = 'Faz 2’de Eklenecek',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-[#C9B3E0] bg-[#F3EDF9] px-2.5 py-0.5 text-[11px] font-semibold text-[#644887]',
        className,
      )}
    >
      {label}
    </span>
  );
}
