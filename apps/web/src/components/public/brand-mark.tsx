export function customLogo(url?: string | null) {
  if (!url || url.startsWith('/brand/')) return null;
  return url;
}

type Variant = 'primary' | 'light' | 'on-dark' | 'icon' | 'gold';

const sources: Record<Variant, string> = {
  primary: '/brand/logo.webp',
  light: '/brand/logo.webp',
  'on-dark': '/brand/logo.webp',
  icon: '/brand/logo.webp',
  gold: '/brand/logo.webp',
};

export function BrandMark({
  variant = 'light',
  customUrl,
  alt = 'ALSAKR',
  className = '',
  responsive = false,
}: {
  variant?: Variant;
  customUrl?: string | null;
  alt?: string;
  className?: string;
  responsive?: boolean;
}) {
  if (customUrl) {
    return <img className={`brand-mark ${className}`.trim()} src={customUrl} alt={alt} />;
  }
  if (responsive && variant !== 'icon') {
    return (
      <>
        <img className={`brand-mark brand-full ${className}`.trim()} src={sources[variant]} alt={alt} />
        <img className={`brand-mark brand-icon ${className}`.trim()} src={sources.icon} alt={alt} />
      </>
    );
  }
  const symbol = variant === 'icon' || variant === 'gold';
  return <img className={`brand-mark ${symbol ? 'brand-icon' : 'brand-full'} ${className}`.trim()} src={sources[variant]} alt={alt} />;
}
