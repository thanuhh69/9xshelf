import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-gradient-to-r from-[#EEF4FF] via-[#F7F9FF] to-[#EEF4FF]',
        className,
      )}
    />
  );
}
