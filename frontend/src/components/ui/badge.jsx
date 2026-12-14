import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
        success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
        warning: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
        destructive: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
        info: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
        secondary: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function statusVariant(status) {
  const s = String(status || '').toUpperCase();
  if (['ACTIVE', 'COMPLETED', 'PAID', 'AVAILABLE', 'VERIFIED', 'GRANTED', 'DISPENSED', 'DELIVERED'].includes(s)) {
    return 'success';
  }
  if (['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'PARTIAL', 'PARTIALLY_DISPENSED', 'SAMPLE_COLLECTED', 'ADMITTED', 'RESCHEDULED'].includes(s)) {
    return 'info';
  }
  if (['MAINTENANCE', 'PENDING_VERIFICATION', 'ORDERED', 'PENDING_COLLECTION'].includes(s)) {
    return 'warning';
  }
  if (['SUSPENDED', 'CANCELLED', 'REVOKED', 'EXPIRED', 'OCCUPIED', 'FAILED', 'NO_SHOW'].includes(s)) {
    return 'destructive';
  }
  return 'secondary';
}
