'use client';

import React from 'react';

// Common Neo-Brutalist Border & Shadow Styles
export const NEO_BORDER = 'border-[2px] border-[#111218]';
export const NEO_BORDER_SM = 'border-[1.5px] border-[#111218]';
export const NEO_SHADOW = 'shadow-[4px_4px_0px_#111218]';
export const NEO_SHADOW_SM = 'shadow-[3px_3px_0px_#111218]';
export const NEO_SHADOW_LG = 'shadow-[6px_6px_0px_#111218]';
export const NEO_PRESS = 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#111218] transition-all duration-75';

export interface NeoButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'amber' | 'dark' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export function NeoButton({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled,
  ...props
}: NeoButtonProps) {
  const variantStyles = {
    primary: 'bg-[#B8FF3D] text-[#111218] hover:bg-[#C6FF57]',
    secondary: 'bg-[#FFFDF7] text-[#111218] hover:bg-[#F5F3EC]',
    amber: 'bg-[#E9DFFF] text-[#111218] hover:bg-[#D0BAFF]',
    dark: 'bg-[#111218] text-[#FFFDF7] hover:bg-[#21232C]',
    danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
    ghost: 'bg-transparent text-[#111218] hover:bg-[#F5F3EC]',
  };

  const sizeStyles = {
    sm: 'px-3 py-1.5 text-xs font-black uppercase tracking-wider',
    md: 'px-5 py-2.5 text-sm font-black uppercase tracking-wider',
    lg: 'px-7 py-3.5 text-base font-black uppercase tracking-wider',
  };

  return (
    <button
      disabled={disabled}
      className={`
        ${NEO_BORDER}
        ${variant !== 'ghost' ? NEO_SHADOW : ''}
        ${!disabled ? NEO_PRESS : 'opacity-50 cursor-not-allowed'}
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${fullWidth ? 'w-full' : ''}
        rounded-[2px] inline-flex items-center justify-center gap-2 font-display select-none
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
}

export interface NeoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'surface' | 'canvas' | 'yellow' | 'amber';
  elevation?: 'sm' | 'md' | 'lg';
}

export function NeoCard({
  children,
  variant = 'surface',
  elevation = 'md',
  className = '',
  ...props
}: NeoCardProps) {
  const bgStyles = {
    surface: 'bg-[#FFFDF7]',
    canvas: 'bg-[#F5F3EC]',
    yellow: 'bg-[#B8FF3D]',
    amber: 'bg-[#E9DFFF]',
  };

  const shadowStyles = {
    sm: NEO_SHADOW_SM,
    md: NEO_SHADOW,
    lg: NEO_SHADOW_LG,
  };

  return (
    <div
      className={`
        ${NEO_BORDER}
        ${shadowStyles[elevation]}
        ${bgStyles[variant]}
        rounded-[2px] p-5
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}

export function NeoBadge({
  children,
  variant = 'yellow',
  className = '',
}: {
  children: React.ReactNode;
  variant?: 'yellow' | 'amber' | 'brown' | 'danger' | 'dark' | 'success';
  className?: string;
}) {
  const badgeStyles = {
    yellow: 'bg-[#B8FF3D] text-[#111218]',
    amber: 'bg-[#E9DFFF] text-[#111218]',
    brown: 'bg-[#565862] text-[#FFFDF7]',
    danger: 'bg-[#DC2626] text-white',
    dark: 'bg-[#111218] text-[#FFFDF7]',
    success: 'bg-[#16A34A] text-white',
  };

  return (
    <span
      className={`
        ${NEO_BORDER_SM}
        ${badgeStyles[variant]}
        px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider rounded-[2px] inline-flex items-center gap-1 font-display
        ${className}
      `}
    >
      {children}
    </span>
  );
}

export interface NeoInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function NeoInput({ label, error, className = '', ...props }: NeoInputProps) {
  return (
    <div className="flex flex-col gap-1 w-full">
      {label && (
        <label className="text-xs font-black uppercase tracking-wider text-[#111218] font-display">
          {label}
        </label>
      )}
      <input
        className={`
          ${NEO_BORDER}
          bg-[#FFFDF7] px-3.5 py-2 text-sm text-[#111218] font-medium
          focus:outline-none focus:bg-white focus:shadow-[3px_3px_0px_#111218]
          placeholder:text-[#565862]/60 rounded-[8px]
          ${className}
        `}
        {...props}
      />
      {error && <span className="text-xs font-bold text-[#DC2626]">{error}</span>}
    </div>
  );
}
