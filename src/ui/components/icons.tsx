import type { SVGProps } from 'react';

/** Iconos originales (SVG, currentColor). No son placeholders. */
type IconProps = SVGProps<SVGSVGElement>;

const base = (props: IconProps): IconProps => ({
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
  width: '1em',
  height: '1em',
  ...props,
});

export const PlayIcon = (p: IconProps) => (
  <svg {...base(p)} fill="currentColor" stroke="none">
    <path d="M14 8.5v31a2 2 0 0 0 3 1.7l25-15.5a2 2 0 0 0 0-3.4L17 7a2 2 0 0 0-3 1.5Z" />
  </svg>
);

export const SpeakerIcon = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M6 18v12h8l10 8V10l-10 8H6Z" fill="currentColor" />
    <path d="M32 17a10 10 0 0 1 0 14M37 11a18 18 0 0 1 0 26" />
  </svg>
);

export const BackIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={7}>
    <path d="M30 8 14 24l16 16" />
  </svg>
);

export const HomeIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={4.5}>
    <path d="M6 22 24 7l18 15M11 19v21h26V19" />
  </svg>
);

export const ReplayIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={5}>
    <path d="M10 24a14 14 0 1 0 4.5-10.3M10 6v9h9" />
  </svg>
);

export const GearIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={4}>
    <circle cx="24" cy="24" r="6" />
    <path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.9 9.9l4.2 4.2M33.9 33.9l4.2 4.2M9.9 38.1l4.2-4.2M33.9 14.1l4.2-4.2" />
  </svg>
);

export const CloseIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={7}>
    <path d="m11 11 26 26M37 11 11 37" />
  </svg>
);

export const CheckIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={8}>
    <path d="m9 25 10 10 20-22" />
  </svg>
);

export const StarIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={3} fill="currentColor">
    <path d="m24 4.5 5.9 12 13.1 1.9-9.5 9.2 2.2 13.1L24 34.6 12.3 40.7l2.2-13.1L5 18.4l13.1-1.9L24 4.5Z" />
  </svg>
);

export const VoiceIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={4.5}>
    <path d="M7 10h34v22H22l-9 8v-8H7V10Z" />
    <path d="M15 19h18M15 25h11" />
  </svg>
);

export const MusicIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={4.5}>
    <path d="M18 36V10l22-5v26" />
    <circle cx="12" cy="36" r="6" fill="currentColor" />
    <circle cx="34" cy="31" r="6" fill="currentColor" />
  </svg>
);

export const QuestionIcon = (p: IconProps) => (
  <svg {...base(p)} strokeWidth={7}>
    <path d="M15 17a9 9 0 1 1 13 8c-3 1.8-4 3.5-4 7M24 41v.5" />
  </svg>
);
