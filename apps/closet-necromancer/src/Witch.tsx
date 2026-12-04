import type { ReactNode } from "react";

export const FIGURE = { w: 300, h: 500 };

/** An original "lantern witch" drawn for the demo. Its shapes line up with the fixture's part regions. */
export function Witch({ dim = false, viewBox, children }: { dim?: boolean; viewBox?: string; children?: ReactNode }) {
  return (
    <svg className="figure" viewBox={viewBox ?? `0 0 ${FIGURE.w} ${FIGURE.h}`} role="img" aria-label="Lantern witch reference picture">
      <g opacity={dim ? 0.35 : 1}>
        <rect width={FIGURE.w} height={FIGURE.h} fill="#241d16" rx="12" />
        <circle cx="250" cy="60" r="28" fill="#e9dcae" opacity="0.5" />
        {/* broom */}
        <line x1="62" y1="104" x2="54" y2="410" stroke="#7a5a35" strokeWidth="7" strokeLinecap="round" />
        <path d="M54 400 L34 476 L46 474 L54 480 L62 474 L76 478 L66 400 Z" fill="#c9a25a" />
        <path d="M44 412 H66" stroke="#7a5a35" strokeWidth="5" />
        {/* cape behind */}
        <path d="M110 128 Q60 260 80 385 L120 372 L140 386 L162 372 L182 388 L204 372 L222 384 Q240 260 190 128 Z" fill="#141018" />
        {/* skirt */}
        <path d="M110 232 L192 232 L206 404 L188 396 L174 410 L158 398 L142 410 L126 396 L110 408 L96 400 Z" fill="#3b2a3f" />
        {/* boots */}
        <path d="M118 420 h26 v50 h10 v18 h-40 Z" fill="#2a1d14" />
        <path d="M156 420 h26 v50 h10 v18 h-40 Z" fill="#2a1d14" transform="translate(4 0)" />
        <rect x="120" y="452" width="22" height="6" fill="#c9a25a" />
        <rect x="162" y="452" width="22" height="6" fill="#c9a25a" />
        <path d="M120 404 h24 v18 h-24 Z M160 404 h24 v18 h-24 Z" fill="#3a3330" />
        {/* blouse and arms */}
        <path d="M112 138 Q150 126 188 138 L194 236 L106 236 Z" fill="#1d1a22" />
        <path d="M112 140 Q86 190 70 226 L82 232 Q104 196 120 168 Z" fill="#1d1a22" />
        <path d="M188 140 Q212 186 214 222 L200 226 Q192 190 182 168 Z" fill="#1d1a22" />
        <circle cx="76" cy="230" r="8" fill="#8fb879" />
        <circle cx="208" cy="226" r="8" fill="#8fb879" />
        {/* lantern */}
        <path d="M208 226 V214" stroke="#9a9a9a" strokeWidth="3" />
        <rect x="206" y="232" width="32" height="42" rx="6" fill="#f2b544" opacity="0.9" />
        <rect x="206" y="232" width="32" height="42" rx="6" fill="none" stroke="#6b5a3a" strokeWidth="3" />
        <circle cx="222" cy="253" r="26" fill="#f2b544" opacity="0.15" />
        {/* wig */}
        <path d="M116 84 Q110 140 118 150 L130 112 Z M184 84 Q190 140 182 150 L170 112 Z" fill="#b8b2a8" />
        {/* face */}
        <ellipse cx="150" cy="92" rx="22" ry="27" fill="#8fb879" />
        <circle cx="142" cy="88" r="3" fill="#1c1712" />
        <circle cx="158" cy="88" r="3" fill="#1c1712" />
        <path d="M140 104 Q150 110 160 104" stroke="#1c1712" strokeWidth="2" fill="none" />
        <path d="M150 90 L156 100 L148 100" stroke="#5f7d4f" strokeWidth="2" fill="none" />
        <path d="M122 70 Q150 52 178 70 L184 92 Q150 66 116 92 Z" fill="#cfc9be" />
        {/* hat */}
        <path d="M100 66 Q150 52 200 66 Q150 76 100 66 Z" fill="#141018" />
        <path d="M124 64 L162 2 L170 14 L176 64 Z" fill="#141018" />
        <rect x="127" y="54" width="47" height="8" fill="#6b3f78" />
        <rect x="145" y="53" width="10" height="10" fill="none" stroke="#c9a25a" strokeWidth="2" />
      </g>
      {children}
    </svg>
  );
}

export interface Photo {
  url: string;
  width: number;
  height: number;
  credit?: string;
}

export interface Size {
  w: number;
  h: number;
}

export const sizeOf = (photo?: Photo): Size => (photo ? { w: photo.width, h: photo.height } : FIGURE);

export const regionBox = (r: { x: number; y: number; w: number; h: number }, size: Size = FIGURE) => ({
  x: r.x * size.w,
  y: r.y * size.h,
  w: r.w * size.w,
  h: r.h * size.h,
});

/**
 * The picture a reading came from: an uploaded or sample photo, or the drawn lantern witch. Children draw on top.
 * `viewBox` crops to part of the picture, in the picture's own pixels.
 */
export function Stage({ photo, dim = false, viewBox, children }: { photo?: Photo; dim?: boolean; viewBox?: string; children?: ReactNode }) {
  if (!photo) return <Witch dim={dim} viewBox={viewBox}>{children}</Witch>;
  return (
    <svg className="figure" viewBox={viewBox ?? `0 0 ${photo.width} ${photo.height}`} role="img" aria-label="Costume reference photo">
      <image href={photo.url} width={photo.width} height={photo.height} opacity={dim ? 0.45 : 1} />
      {children}
    </svg>
  );
}
