import { cn } from '../lib/utils';

/**
 * Signature detail: four corner ticks that frame whatever is being checked.
 * Place inside a relatively positioned container.
 */
export default function ViewfinderCorners({ className }: { className?: string }) {
  const corner = 'absolute h-5 w-5 border-primary';
  return (
    <div className={cn('pointer-events-none absolute -inset-2', className)} aria-hidden="true">
      <span className={cn(corner, 'left-0 top-0 rounded-tl-[4px] border-l-2 border-t-2')} />
      <span className={cn(corner, 'right-0 top-0 rounded-tr-[4px] border-r-2 border-t-2')} />
      <span className={cn(corner, 'bottom-0 left-0 rounded-bl-[4px] border-b-2 border-l-2')} />
      <span className={cn(corner, 'bottom-0 right-0 rounded-br-[4px] border-b-2 border-r-2')} />
    </div>
  );
}
