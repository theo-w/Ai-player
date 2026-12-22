import { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
};

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initial = (name || '玩').trim().slice(0, 1);

  if (!src || failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} ${className} rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-semibold flex items-center justify-center shrink-0 select-none`}
        aria-label={name}
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_CLASSES[size]} ${className} rounded-lg object-cover border border-[#E4E7EC] shrink-0 bg-[#F2F4F7]`}
    />
  );
}
