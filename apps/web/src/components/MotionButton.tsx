import { ArrowUpRight } from '@phosphor-icons/react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface MotionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  withTrailingCircle?: boolean;
  children: ReactNode;
}

export function MotionButton({
  variant = 'primary',
  withTrailingCircle = false,
  children,
  className = '',
  disabled,
  ...rest
}: MotionButtonProps) {
  const base =
    'group inline-flex items-center justify-center gap-2.5 rounded-full font-semibold whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants = {
    primary:
      'bg-[#10B981] text-[#0B1410] hover:bg-[#34D399] shadow-[0_0_24px_rgba(16,185,129,0.22)] px-5 py-2.5 text-sm',
    secondary:
      'bg-[#F3F6F1]/[0.06] text-[#F3F6F1] ring-1 ring-[#F3F6F1]/15 hover:bg-[#F3F6F1]/[0.12] px-4 py-2.5 text-sm',
    ghost:
      'bg-transparent text-[#F3F6F1]/75 hover:text-[#F3F6F1] hover:bg-[#F3F6F1]/[0.06] px-3.5 py-2 text-sm',
  };

  return (
    <button
      disabled={disabled}
      className={`${base} ${variants[variant]} ${className}`}
      {...rest}
    >
      <span>{children}</span>
      {withTrailingCircle && (
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:scale-105 ${
            variant === 'primary' ? 'bg-[#0B1410]/15' : 'bg-[#F3F6F1]/10'
          }`}
        >
          <ArrowUpRight size={14} weight="bold" />
        </span>
      )}
    </button>
  );
}
