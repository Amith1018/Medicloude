import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export function StatCard({ title, value, subtitle, icon: Icon, trend, accent = 'cyan', onClick }) {
  const gradients = {
    cyan: 'from-cyan-500/20 via-sky-500/10 to-navy-900/60 border-cyan-400/25 hover:border-cyan-400/50',
    teal: 'from-teal-500/20 via-cyan-500/10 to-navy-900/60 border-teal-400/25 hover:border-teal-400/50',
    violet: 'from-violet-500/25 via-purple-500/10 to-navy-900/60 border-violet-400/25 hover:border-violet-400/50',
    amber: 'from-amber-500/20 via-orange-500/10 to-navy-900/60 border-amber-400/25 hover:border-amber-400/50',
    emerald: 'from-emerald-500/20 via-teal-500/10 to-navy-900/60 border-emerald-400/25 hover:border-emerald-400/50',
    navy: 'from-blue-500/20 via-indigo-500/10 to-navy-900/60 border-blue-400/25 hover:border-blue-400/50',
    rose: 'from-rose-500/20 via-pink-500/10 to-navy-900/60 border-rose-400/25 hover:border-rose-400/50',
  };

  const iconStyles = {
    cyan: 'bg-cyan-500/20 text-cyan-500 dark:text-cyan-300 ring-1 ring-cyan-400/30',
    teal: 'bg-teal-500/20 text-teal-600 dark:text-teal-300 ring-1 ring-teal-400/30',
    violet: 'bg-violet-500/20 text-violet-600 dark:text-violet-300 ring-1 ring-violet-400/30',
    amber: 'bg-amber-500/20 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/30',
    emerald: 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 ring-1 ring-emerald-400/30',
    navy: 'bg-blue-500/20 text-blue-600 dark:text-blue-300 ring-1 ring-blue-400/30',
    rose: 'bg-rose-500/20 text-rose-600 dark:text-rose-300 ring-1 ring-rose-400/30',
  };

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'text-left w-full rounded-2xl border p-3.5 sm:p-4 bg-gradient-to-br backdrop-blur-xl transition-all duration-200 shadow-lg',
        gradients[accent] || gradients.cyan,
        onClick && 'cursor-pointer hover:-translate-y-0.5'
      )}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <div className={cn('h-9 w-9 rounded-xl flex items-center justify-center shrink-0', iconStyles[accent] || iconStyles.cyan)}>
            <Icon className="h-4 w-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-muted-foreground leading-tight">{title}</p>
          <p className="mt-0.5 text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">{value}</p>
        </div>
      </div>
      {(subtitle || trend || onClick) && (
        <div className="mt-3 pt-2.5 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
          <span className="truncate">
            {trend && <span className="font-semibold text-cyan-500 dark:text-cyan-300 mr-1.5">{trend}</span>}
            {subtitle}
          </span>
          {onClick && <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />}
        </div>
      )}
    </Wrapper>
  );
}
