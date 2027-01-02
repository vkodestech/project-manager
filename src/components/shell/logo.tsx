import type { CSSProperties } from 'react';
import { cn } from './format';

/** Chevron "A" mark from the wordmark reference (viewBox 0 0 783 686). */
const MARK_PATH = 'M301 0H482L769 686H593L392 171H382L182 686H13Z';

const MARK_STYLE: CSSProperties = {
  display: 'inline-block',
  width: 'auto',
  height: '0.72em',
  marginInline: '0.015em',
  fill: 'currentColor',
  verticalAlign: 'baseline',
};

function MarkSvg({ className, style }: { readonly className?: string; readonly style?: CSSProperties }) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 783 686"
      aria-hidden="true"
      focusable="false"
    >
      <path d={MARK_PATH} fill="currentColor" />
    </svg>
  );
}

/** Standalone chevron mark for icon-only contexts and the app icon. */
export function LogoMark({ className }: { readonly className?: string }) {
  return (
    <span
      className={cn('logo-mark', className)}
      aria-hidden="true"
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        flex: 'none',
        width: 'var(--logo-mark-size, 38px)',
        height: 'var(--logo-mark-size, 38px)',
        borderRadius: 'var(--logo-mark-radius, 12px)',
        background: 'var(--act)',
        color: '#fff',
      }}
    >
      <MarkSvg
        style={{
          display: 'block',
          width: 'auto',
          height: 'var(--logo-mark-glyph, 19px)',
          fill: 'currentColor',
        }}
      />
    </span>
  );
}

interface BrandLogoProps {
  /** Stacked for narrow shell headers; inline for the auth card. */
  readonly variant?: 'stacked' | 'inline';
  readonly className?: string;
}

/** PROJECT MANAGER wordmark with the two A's replaced by the chevron mark. */
export function BrandLogo({ variant = 'stacked', className }: BrandLogoProps) {
  const classes = cn(
    'logo-wordmark',
    variant === 'stacked' ? 'logo-wordmark-stacked' : 'logo-wordmark-inline',
    className,
  );

  // Keep the core layout in inline styles too: dev CSS chunks can be cached
  // separately from the JS/HTML, and without these rules the SVG marks fall
  // back to their intrinsic size and wrap onto their own lines.
  const wordmarkStyle: CSSProperties = {
    display: variant === 'stacked' ? 'inline-flex' : 'inline-block',
    flexDirection: variant === 'stacked' ? 'column' : undefined,
    gap: variant === 'stacked' ? '0.06em' : undefined,
    color: 'var(--ink)',
    fontFamily: "var(--f-logo, 'Archivo Variable', 'Archivo', system-ui, sans-serif)",
    fontSize:
      variant === 'inline' ? 'clamp(18px, 5.2vw, 24px)' : 'var(--logo-wordmark-size, 21px)',
    fontWeight: 700,
    fontStretch: '112%',
    letterSpacing: '0.03em',
    lineHeight: 1,
    whiteSpace: 'nowrap',
  };
  const lineStyle: CSSProperties = { display: 'block' };

  if (variant === 'inline') {
    return (
      <span className={classes} role="img" aria-label="Project Manager" style={wordmarkStyle}>
        <span aria-hidden="true" style={lineStyle}>
          PROJECT M<MarkSvg className="logo-a" style={MARK_STYLE} />N
          <MarkSvg className="logo-a" style={MARK_STYLE} />GER
        </span>
      </span>
    );
  }

  return (
    <span className={classes} role="img" aria-label="Project Manager" style={wordmarkStyle}>
      <span className="logo-line" aria-hidden="true" style={lineStyle}>
        PROJECT
      </span>
      <span className="logo-line" aria-hidden="true" style={lineStyle}>
        M<MarkSvg className="logo-a" style={MARK_STYLE} />N
        <MarkSvg className="logo-a" style={MARK_STYLE} />GER
      </span>
    </span>
  );
}
