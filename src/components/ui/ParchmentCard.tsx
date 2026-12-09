import { cn } from '@/lib/cn';

export function ParchmentCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('card-parchment rounded-2xl', className)}>
      {children}
    </div>
  );
}
