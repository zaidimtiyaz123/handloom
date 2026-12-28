import React from 'react';

interface ArtisanAvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ArtisanAvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-16 h-16 text-lg',
};

const PALETTES = [
  'from-[#4A1020] to-[#7A1E36] text-[#F7DC8C] border-[#C99B3B]/60',
  'from-[#0E5941] to-[#197B5C] text-[#F5EBDD] border-[#C99B3B]/60',
  'from-[#1E3B6B] to-[#2F599B] text-[#F7DC8C] border-[#C99B3B]/60',
  'from-[#5B2A86] to-[#7C3FAE] text-[#F5EBDD] border-[#C99B3B]/60',
  'from-[#7C2D12] to-[#B45309] text-[#FEF3C7] border-[#E4C275]/60',
];

function getInitials(name: string): string {
  const parts = name
    .replace(/\b(Sri|Smt|Dr|Master)\b\.?/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'HL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getPaletteIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % PALETTES.length;
  }
  return Math.abs(hash) % PALETTES.length;
}

export const ArtisanAvatar: React.FC<ArtisanAvatarProps> = ({
  name,
  size = 'md',
  className = '',
}) => {
  const initials = getInitials(name);
  const palette = PALETTES[getPaletteIndex(name)];

  return (
    <div
      role="img"
      aria-label={name}
      className={`rounded-full bg-gradient-to-br border-2 flex items-center justify-center font-serif font-bold tracking-wide shadow-sm select-none shrink-0 ${SIZE_CLASSES[size]} ${palette} ${className}`}
    >
      {initials}
    </div>
  );
};
