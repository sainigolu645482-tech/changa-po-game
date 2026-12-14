import React from 'react';

export const PAWN_PALETTES = [
  {
    // Player 0: Red (Royal Lion)
    light: '#FCA5A5',
    main: '#DC2626',
    mid: '#B91C1C',
    dark: '#7F1D1D',
    stroke: '#450A0A',
  },
  {
    // Player 1: Green (Royal Tiger)
    light: '#86EFAC',
    main: '#16A34A',
    mid: '#15803D',
    dark: '#14532D',
    stroke: '#052E16',
  },
  {
    // Player 2: Yellow (White Horse)
    light: '#FEF08A',
    main: '#EAB308',
    mid: '#CA8A04',
    dark: '#854D0E',
    stroke: '#422006',
  },
  {
    // Player 3: Blue (Elephant)
    light: '#93C5FD',
    main: '#2563EB',
    mid: '#1D4ED8',
    dark: '#1E3A8A',
    stroke: '#0F172A',
  },
] as const;

export const AnimalArtworkDefs: React.FC<{ idPrefix?: string }> = ({ idPrefix = '' }) => (
  <>
    <linearGradient id={`${idPrefix}trophyGoldGrad`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFBEB" />
      <stop offset="40%" stopColor="#FACC15" />
      <stop offset="100%" stopColor="#B45309" />
    </linearGradient>

    <linearGradient id={`${idPrefix}pawnGlossGrad`} x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
      <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.2" />
      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
    </linearGradient>

    <linearGradient id={`${idPrefix}pawnPlinthShade`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
      <stop offset="42%" stopColor="rgba(0,0,0,0)" />
      <stop offset="100%" stopColor="rgba(0,0,0,0.42)" />
    </linearGradient>

    {PAWN_PALETTES.map((pal, pIdx) => (
      <React.Fragment key={pIdx}>
        <linearGradient
          id={`${idPrefix}pawnGrad-${pIdx}`}
          x1="0.15"
          y1="0"
          x2="0.9"
          y2="1"
        >
          <stop offset="0%" stopColor={pal.light} />
          <stop offset="35%" stopColor={pal.main} />
          <stop offset="78%" stopColor={pal.mid} />
          <stop offset="100%" stopColor={pal.dark} />
        </linearGradient>

        <radialGradient
          id={`${idPrefix}pawnBaseTopGrad-${pIdx}`}
          cx="34%"
          cy="28%"
          r="72%"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="22%" stopColor={pal.light} />
          <stop offset="62%" stopColor={pal.main} />
          <stop offset="100%" stopColor={pal.dark} />
        </radialGradient>

        <linearGradient
          id={`${idPrefix}pawnBaseSideGrad-${pIdx}`}
          x1="0"
          y1="0"
          x2="1"
          y2="0"
        >
          <stop offset="0%" stopColor={pal.mid} />
          <stop offset="22%" stopColor={pal.light} />
          <stop offset="52%" stopColor={pal.main} />
          <stop offset="84%" stopColor={pal.dark} />
          <stop offset="100%" stopColor={pal.stroke} />
        </linearGradient>

        <linearGradient
          id={`${idPrefix}pawnRimGrad-${pIdx}`}
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="45%" stopColor={pal.light} />
          <stop offset="100%" stopColor={pal.dark} />
        </linearGradient>
      </React.Fragment>
    ))}

    <radialGradient id={`${idPrefix}lionFurGrad`} cx="36%" cy="30%" r="72%">
      <stop offset="0%" stopColor="#FEF9C3" />
      <stop offset="32%" stopColor="#FBBF24" />
      <stop offset="75%" stopColor="#D97706" />
      <stop offset="100%" stopColor="#92400E" />
    </radialGradient>
    <radialGradient id={`${idPrefix}lionManeGrad`} cx="35%" cy="28%" r="74%">
      <stop offset="0%" stopColor="#F59E0B" />
      <stop offset="42%" stopColor="#B45309" />
      <stop offset="82%" stopColor="#78350F" />
      <stop offset="100%" stopColor="#451A03" />
    </radialGradient>
    <linearGradient id={`${idPrefix}lionCrownGrad`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFBEB" />
      <stop offset="40%" stopColor="#FACC15" />
      <stop offset="100%" stopColor="#92400E" />
    </linearGradient>
    <radialGradient id={`${idPrefix}tigerFurGrad`} cx="35%" cy="28%" r="72%">
      <stop offset="0%" stopColor="#FFEDD5" />
      <stop offset="34%" stopColor="#FB923C" />
      <stop offset="76%" stopColor="#EA580C" />
      <stop offset="100%" stopColor="#7C2D12" />
    </radialGradient>
    <radialGradient id={`${idPrefix}horseWhiteGrad`} cx="34%" cy="26%" r="74%">
      <stop offset="0%" stopColor="#FFFFFF" />
      <stop offset="48%" stopColor="#F8FAFC" />
      <stop offset="82%" stopColor="#CBD5E1" />
      <stop offset="100%" stopColor="#94A3B8" />
    </radialGradient>
    <linearGradient id={`${idPrefix}horseGoldManeGrad`} x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stopColor="#FEF08A" />
      <stop offset="48%" stopColor="#EAB308" />
      <stop offset="100%" stopColor="#854D0E" />
    </linearGradient>
    <radialGradient id={`${idPrefix}elephantSkinGrad`} cx="36%" cy="28%" r="74%">
      <stop offset="0%" stopColor="#F1F5F9" />
      <stop offset="38%" stopColor="#CBD5E1" />
      <stop offset="75%" stopColor="#64748B" />
      <stop offset="100%" stopColor="#334155" />
    </radialGradient>
  </>
);

export const AnimalFigurine: React.FC<{ playerIndex: number; idPrefix?: string }> = React.memo(
  ({ playerIndex, idPrefix = '' }) => {
    const pal = PAWN_PALETTES[playerIndex] ?? PAWN_PALETTES[0];

    const basePlinth = (
      <>
        {/* Ground contact ambient occlusion rim */}
        <ellipse
          cx="0"
          cy="11.1"
          rx="14.5"
          ry="5.4"
          fill="rgba(2, 6, 23, 0.34)"
        />
        {/* 3D Extruded cylindrical plinth skirt */}
        <path
          d="M-13.9 7.8 L-14.2 10.1 A14.2 5.4 0 0 0 14.2 10.1 L13.9 7.8 Z"
          fill={`url(#${idPrefix}pawnBaseSideGrad-${playerIndex})`}
          stroke={pal.stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Lower bevel rim */}
        <ellipse
          cx="0"
          cy="10.2"
          rx="14"
          ry="5.1"
          fill="none"
          stroke={pal.stroke}
          strokeWidth="1.25"
        />
        {/* Glossy 3D radially-lit top collar */}
        <ellipse
          cx="0"
          cy="7.6"
          rx="13.2"
          ry="4.8"
          fill={`url(#${idPrefix}pawnBaseTopGrad-${playerIndex})`}
          stroke={`url(#${idPrefix}pawnRimGrad-${playerIndex})`}
          strokeWidth="1.25"
        />
        {/* Crisp outer collar contour */}
        <ellipse
          cx="0"
          cy="7.6"
          rx="13.4"
          ry="4.9"
          fill="none"
          stroke={pal.stroke}
          strokeWidth="0.9"
          opacity="0.82"
        />
        {/* Sculpted inner step ring on pedestal top */}
        <ellipse
          cx="0"
          cy="7.5"
          rx="9.4"
          ry="3.1"
          fill="none"
          stroke="rgba(255,255,255,0.34)"
          strokeWidth="0.85"
        />
        {/* Glossy specular arc along top-left pedestal bevel */}
        <path
          d="M-10.2 6.5 Q-1.8 3.2 8.2 5.2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.65"
          opacity="0.72"
          strokeLinecap="round"
        />
        {/* Contact shadow directly under figurine feet */}
        <ellipse
          cx="0.6"
          cy="7.9"
          rx="7.6"
          ry="2.5"
          fill="rgba(2, 6, 23, 0.34)"
        />
      </>
    );

    // Red (0): Royal Lion Figurine
    if (playerIndex === 0) {
      return (
        <g>
          {basePlinth}
          <path
            d="M7 4.2 C13.8 2.4 15.2 -6.2 11.2 -9.4"
            fill="none"
            stroke="#D97706"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M7 4.2 C13.8 2.4 15.2 -6.2 11.2 -9.4"
            fill="none"
            stroke="#451A03"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.35"
          />
          <ellipse cx="11.2" cy="-9.6" rx="2.5" ry="2" fill="#78350F" stroke="#451A03" strokeWidth="1" />
          <path
            d="M-7.5 7.5 C-8.4 -0.8 -5.4 -6.8 0 -6.8 C5.4 -6.8 8.4 -0.8 7.5 7.5 C4.2 9.4 -4.2 9.4 -7.5 7.5 Z"
            fill={`url(#${idPrefix}lionFurGrad)`}
            stroke="#451A03"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <ellipse cx="0" cy="1.8" rx="4.2" ry="4.8" fill="#FEF3C7" opacity="0.9" />
          <ellipse cx="-2.4" cy="0.2" rx="1.5" ry="3.2" transform="rotate(-12 -2.4 0.2)" fill={`url(#${idPrefix}pawnGlossGrad)`} />
          <ellipse cx="-4.2" cy="7.1" rx="2.8" ry="1.9" fill="#FDE68A" stroke="#451A03" strokeWidth="1.2" />
          <ellipse cx="4.2" cy="7.1" rx="2.8" ry="1.9" fill="#FDE68A" stroke="#451A03" strokeWidth="1.2" />
          <path
            d="M0 -27.2 C2.8 -27.2 4.8 -25.4 6.8 -25 C9.2 -24.5 10.6 -22.2 10.6 -19.8 C12 -18 11.8 -15.2 10.6 -13.2 C10.6 -10.4 8.6 -8.2 6 -7.6 C4 -6.4 1.8 -6 0 -6 C-1.8 -6 -4 -6.4 -6 -7.6 C-8.6 -8.2 -10.6 -10.4 -10.6 -13.2 C-11.8 -15.2 -12 -18 -10.6 -19.8 C-10.6 -22.2 -9.2 -24.5 -6.8 -25 C-4.8 -25.4 -2.8 -27.2 0 -27.2 Z"
            fill={`url(#${idPrefix}lionManeGrad)`}
            stroke="#451A03"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M-8.8 -20.5 Q-4 -26.2 2.4 -24.8"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="1.15"
            strokeLinecap="round"
            opacity="0.45"
          />
          <circle cx="-7.8" cy="-23.8" r="2.7" fill="#F59E0B" stroke="#451A03" strokeWidth="1.2" />
          <circle cx="-7.8" cy="-23.8" r="1.2" fill="#FEF3C7" />
          <circle cx="7.8" cy="-23.8" r="2.7" fill="#F59E0B" stroke="#451A03" strokeWidth="1.2" />
          <circle cx="7.8" cy="-23.8" r="1.2" fill="#FEF3C7" />
          <ellipse
            cx="0"
            cy="-16.2"
            rx="7.4"
            ry="6.7"
            fill={`url(#${idPrefix}lionFurGrad)`}
            stroke="#78350F"
            strokeWidth="1.15"
          />
          <ellipse cx="-1.9" cy="-13.6" rx="2.4" ry="1.9" fill="#FFFBEB" />
          <ellipse cx="1.9" cy="-13.6" rx="2.4" ry="1.9" fill="#FFFBEB" />
          <path d="M-2 -12.6 Q0 -11.3 2 -12.6" fill="none" stroke="#451A03" strokeWidth="1.1" strokeLinecap="round" />
          <polygon points="-1.7,-15 1.7,-15 0,-13.4" fill="#7C2D12" />
          <circle cx="-3" cy="-17.6" r="1.55" fill="#1E1B18" />
          <circle cx="3" cy="-17.6" r="1.55" fill="#1E1B18" />
          <circle cx="-3.5" cy="-18.2" r="0.62" fill="#FFFFFF" />
          <circle cx="2.5" cy="-18.2" r="0.62" fill="#FFFFFF" />
          <path
            d="M-4.6 -24.4 L-5.6 -29.2 L-2.1 -26.7 L0 -30.5 L2.1 -26.7 L5.6 -29.2 L4.6 -24.4 Z"
            fill={`url(#${idPrefix}lionCrownGrad)`}
            stroke="#78350F"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <ellipse cx="-2.8" cy="-20.6" rx="2.5" ry="1.35" transform="rotate(-22 -2.8 -20.6)" fill="#FFFFFF" opacity="0.78" />
        </g>
      );
    }

    // Green (1): Royal Tiger Figurine
    if (playerIndex === 1) {
      return (
        <g>
          {basePlinth}
          <path
            d="M6.8 4.6 C13.5 3 14.8 -5.8 10.6 -9.4"
            fill="none"
            stroke="#EA580C"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="10.6" cy="-9.4" r="1.5" fill="#431407" />
          <circle cx="13" cy="-3.5" r="1.15" fill="#431407" />
          <path
            d="M-7.6 7.5 C-8.4 -0.6 -5.4 -6.8 0 -6.8 C5.4 -6.8 8.4 -0.6 7.6 7.5 C4.2 9.4 -4.2 9.4 -7.6 7.5 Z"
            fill={`url(#${idPrefix}tigerFurGrad)`}
            stroke="#431407"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <ellipse cx="0" cy="1.8" rx="4.2" ry="4.9" fill="#FFFBEB" />
          <ellipse cx="-2.4" cy="0.2" rx="1.4" ry="3.1" transform="rotate(-10 -2.4 0.2)" fill={`url(#${idPrefix}pawnGlossGrad)`} />
          <path d="M-7.2 -1.2 L-4.1 -0.2 M-7.6 2.2 L-4.4 2.8" stroke="#431407" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M7.2 -1.2 L4.1 -0.2 M7.6 2.2 L4.4 2.8" stroke="#431407" strokeWidth="1.6" strokeLinecap="round" />
          <ellipse cx="-4.2" cy="7.1" rx="2.8" ry="1.9" fill="#FED7AA" stroke="#431407" strokeWidth="1.2" />
          <ellipse cx="4.2" cy="7.1" rx="2.8" ry="1.9" fill="#FED7AA" stroke="#431407" strokeWidth="1.2" />
          <circle cx="-7.2" cy="-23.6" r="2.8" fill="#431407" stroke="#290D04" strokeWidth="1.1" />
          <circle cx="-7.2" cy="-23.6" r="1.4" fill="#FDBA74" />
          <circle cx="7.2" cy="-23.6" r="2.8" fill="#431407" stroke="#290D04" strokeWidth="1.1" />
          <circle cx="7.2" cy="-23.6" r="1.4" fill="#FDBA74" />
          <path
            d="M-8.5 -16.5 C-8.8 -21.8 -4.8 -25 0 -25 C4.8 -25 8.8 -21.8 8.5 -16.5 C9.8 -14.8 9.2 -12 7 -11.2 C5.2 -9.3 2.8 -8.6 0 -8.6 C-2.8 -8.6 -5.2 -9.3 -7 -11.2 C-9.2 -12 -9.8 -14.8 -8.5 -16.5 Z"
            fill={`url(#${idPrefix}tigerFurGrad)`}
            stroke="#431407"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M-2.6 -22.8 L0 -20.2 L2.6 -22.8 M0 -24 L0 -19.8"
            fill="none"
            stroke="#431407"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M-8.4 -15.6 L-5.6 -15 M-8 -13.2 L-5.2 -13.2" stroke="#431407" strokeWidth="1.45" strokeLinecap="round" />
          <path d="M8.4 -15.6 L5.6 -15 M8 -13.2 L5.2 -13.2" stroke="#431407" strokeWidth="1.45" strokeLinecap="round" />
          <ellipse cx="-2" cy="-13.1" rx="2.5" ry="1.9" fill="#FFFBEB" />
          <ellipse cx="2" cy="-13.1" rx="2.5" ry="1.9" fill="#FFFBEB" />
          <path d="M-2 -11.8 Q0 -10.5 2 -11.8" fill="none" stroke="#431407" strokeWidth="1.1" strokeLinecap="round" />
          <polygon points="-1.7,-14.6 1.7,-14.6 0,-13" fill="#9D174D" />
          <circle cx="-3.3" cy="-17.2" r="1.55" fill="#1E1B18" />
          <circle cx="3.3" cy="-17.2" r="1.55" fill="#1E1B18" />
          <circle cx="-3.8" cy="-17.8" r="0.62" fill="#FFFFFF" />
          <circle cx="2.8" cy="-17.8" r="0.62" fill="#FFFFFF" />
          <ellipse cx="-3.4" cy="-20.8" rx="2.6" ry="1.35" transform="rotate(-24 -3.4 -20.8)" fill="#FFFFFF" opacity="0.74" />
        </g>
      );
    }

    // Yellow (2): White Horse Figurine
    if (playerIndex === 2) {
      return (
        <g>
          {basePlinth}
          <path
            d="M-7.4 0.5 C-14 -0.5 -15 6.8 -11.5 9.2 C-9.2 9.4 -8.4 6.4 -8 4.2 Z"
            fill={`url(#${idPrefix}horseGoldManeGrad)`}
            stroke="#78350F"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path
            d="M-6.4 2 L-7.2 7.5 L-4.5 7.5 L-3.8 2.5 Z"
            fill="#E2E8F0"
            stroke="#334155"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <rect x="-7.4" y="6" width="3.1" height="2" rx="0.8" fill="#334155" />
          <path
            d="M-8 0.5 C-8.6 -4 -5.2 -6.8 0 -6.6 C0.8 -11.8 0.4 -16.8 -1.2 -20.4 C0.4 -23.4 4 -24 6.2 -22.2 L10.6 -17.4 C11.4 -16.2 10.6 -14.2 8.6 -13.8 L4.4 -13.8 C4.6 -10.8 5.2 -7.6 6.4 -5.4 C8.2 -4.2 8.6 -1 7.8 2.4 C4.6 3.8 -4.8 3.8 -8 0.5 Z"
            fill={`url(#${idPrefix}horseWhiteGrad)`}
            stroke="#334155"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M-1.5 -21.2 C-4.8 -19.8 -6 -15.8 -4.6 -13.5 C-6.2 -12 -5.8 -8.2 -3 -6.8 C-1 -9.5 -0.8 -14.6 -1.5 -21.2 Z"
            fill={`url(#${idPrefix}horseGoldManeGrad)`}
            stroke="#78350F"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M3.2 1.2 L3.4 7.6 L6.2 7.6 L6.1 1.2 Z"
            fill={`url(#${idPrefix}horseWhiteGrad)`}
            stroke="#334155"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <rect x="3.2" y="6" width="3.2" height="2.1" rx="0.8" fill="#334155" />
          <path
            d="M-4.6 1.6 L-4.2 7.8 L-1.4 7.8 L-1.8 1.8 Z"
            fill={`url(#${idPrefix}horseWhiteGrad)`}
            stroke="#334155"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <rect x="-4.3" y="6.1" width="3.1" height="2.1" rx="0.8" fill="#334155" />
          <path
            d="M-1 -21.6 L-2.4 -27.2 L1.4 -23.2 Z"
            fill="#FFFFFF"
            stroke="#334155"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M2.4 -22.2 L3.6 -27.6 L5.6 -22.5 Z"
            fill="#FFFFFF"
            stroke="#334155"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <ellipse cx="9.2" cy="-15.4" rx="2.2" ry="1.7" fill="#F1F5F9" />
          <circle cx="9.6" cy="-15.7" r="0.7" fill="#475569" />
          <circle cx="4.1" cy="-19.1" r="1.45" fill="#1E293B" />
          <circle cx="3.7" cy="-19.6" r="0.6" fill="#FFFFFF" />
          <ellipse cx="-2.2" cy="-2.2" rx="3.8" ry="1.45" transform="rotate(-8 -2.2 -2.2)" fill="#FFFFFF" opacity="0.96" />
          <ellipse cx="2.6" cy="-13.6" rx="1.2" ry="3.2" transform="rotate(-8 2.6 -13.6)" fill={`url(#${idPrefix}pawnGlossGrad)`} />
        </g>
      );
    }

    // Blue (3): Royal Elephant Figurine
    return (
      <g>
        {basePlinth}
        <path
          d="M-7.8 2.8 C-12 3.8 -12.6 7.5 -10.6 9"
          fill="none"
          stroke="#475569"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="-10.6" cy="9.1" r="1.25" fill="#1E293B" />
        <ellipse
          cx="-10.6"
          cy="-15.5"
          rx="5.2"
          ry="7.4"
          transform="rotate(-10 -10.6 -15.5)"
          fill={`url(#${idPrefix}elephantSkinGrad)`}
          stroke="#1E293B"
          strokeWidth="1.4"
        />
        <ellipse
          cx="-10.4"
          cy="-15.2"
          rx="2.9"
          ry="4.8"
          transform="rotate(-10 -10.4 -15.2)"
          fill="#FBCFE8"
          opacity="0.88"
        />
        <ellipse
          cx="10.6"
          cy="-15.5"
          rx="5.2"
          ry="7.4"
          transform="rotate(10 10.6 -15.5)"
          fill={`url(#${idPrefix}elephantSkinGrad)`}
          stroke="#1E293B"
          strokeWidth="1.4"
        />
        <ellipse
          cx="10.4"
          cy="-15.2"
          rx="2.9"
          ry="4.8"
          transform="rotate(10 10.4 -15.2)"
          fill="#FBCFE8"
          opacity="0.88"
        />
        <path
          d="M-8.5 7.4 C-9.6 -1.5 -6.2 -8.2 0 -8.2 C6.2 -8.2 9.6 -1.5 8.5 7.4 C6.8 8.8 4.4 8.8 3.2 7.6 L2.6 4.8 L-2.6 4.8 L-3.2 7.6 C-4.4 8.8 -6.8 8.8 -8.5 7.4 Z"
          fill={`url(#${idPrefix}elephantSkinGrad)`}
          stroke="#1E293B"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <ellipse cx="-3.1" cy="-1.2" rx="1.6" ry="3.2" transform="rotate(-10 -3.1 -1.2)" fill={`url(#${idPrefix}pawnGlossGrad)`} />
        <circle cx="-6.6" cy="7.5" r="0.95" fill="#F8FAFC" />
        <circle cx="-4.6" cy="7.6" r="0.95" fill="#F8FAFC" />
        <circle cx="4.6" cy="7.6" r="0.95" fill="#F8FAFC" />
        <circle cx="6.6" cy="7.5" r="0.95" fill="#F8FAFC" />
        <ellipse
          cx="0"
          cy="-16.5"
          rx="8.3"
          ry="7.7"
          fill={`url(#${idPrefix}elephantSkinGrad)`}
          stroke="#1E293B"
          strokeWidth="1.4"
        />
        <path
          d="M-3.8 -12 C-6.4 -10.8 -6.8 -8 -4.6 -7.2 C-3.2 -8.4 -2.8 -10.2 -3 -11.8 Z"
          fill="#FFFBEB"
          stroke="#78350F"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path
          d="M3.8 -12 C6.4 -10.8 6.8 -8 4.6 -7.2 C3.2 -8.4 2.8 -10.2 3 -11.8 Z"
          fill="#FFFBEB"
          stroke="#78350F"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path
          d="M-2.2 -13.6 C-2.4 -8.2 0.2 -4.8 4.8 -5.4 C8.2 -5.8 9.6 -9 8.2 -11.4 C7.2 -12.6 5.4 -11.6 5.8 -10.2 C6.2 -9 5 -8.2 3.8 -8.5 C2.2 -8.8 1.6 -10.8 1.8 -13.6 Z"
          fill={`url(#${idPrefix}elephantSkinGrad)`}
          stroke="#1E293B"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <circle cx="0" cy="-21.4" r="1.45" fill="#FACC15" stroke="#92400E" strokeWidth="0.9" />
        <circle cx="-3.6" cy="-17.6" r="1.5" fill="#0F172A" />
        <circle cx="3.6" cy="-17.6" r="1.5" fill="#0F172A" />
        <circle cx="-4.1" cy="-18.2" r="0.6" fill="#FFFFFF" />
        <circle cx="3.1" cy="-18.2" r="0.6" fill="#FFFFFF" />
        <ellipse cx="-2.8" cy="-21.2" rx="2.6" ry="1.35" transform="rotate(-22 -2.8 -21.2)" fill="#FFFFFF" opacity="0.72" />
      </g>
    );
  }
);

export const ChangaPoMiniLogo: React.FC<{ size?: number }> = React.memo(({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]"
    aria-hidden="true"
  >
    <rect x="1" y="1" width="22" height="22" rx="5" fill="#46220D" stroke="#FBBF24" strokeWidth="1.8" />
    <rect x="4" y="4" width="16" height="16" rx="2.5" fill="#FAF0D7" />
    <rect x="4" y="9.5" width="5" height="5" fill="#DC2626" />
    <rect x="9.5" y="4" width="5" height="5" fill="#16A34A" />
    <rect x="15" y="9.5" width="5" height="5" fill="#EAB308" />
    <rect x="9.5" y="15" width="5" height="5" fill="#2563EB" />
    <rect x="9.5" y="9.5" width="5" height="5" fill="#F59E0B" />
    <line x1="10.4" y1="10.4" x2="13.6" y2="13.6" stroke="#451A03" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="13.6" y1="10.4" x2="10.4" y2="13.6" stroke="#451A03" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
));
