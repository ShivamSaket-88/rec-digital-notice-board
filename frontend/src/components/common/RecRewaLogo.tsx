import React, { useState } from 'react';
import collegeLogoImg from '../../assets/images/regenerated_image_1791733784987.png';

interface RecRewaLogoProps {
  className?: string;
  size?: number;
  useSvgDirect?: boolean;
}

export const RecRewaLogo: React.FC<RecRewaLogoProps> = ({ 
  className = '', 
  size = 72,
  useSvgDirect = false
}) => {
  const [currentSrc, setCurrentSrc] = useState<string>(collegeLogoImg);
  const [failedCount, setFailedCount] = useState<number>(0);

  const handleError = () => {
    if (failedCount === 0) {
      setCurrentSrc('/rec-logo.svg');
      setFailedCount(1);
    } else {
      setFailedCount(2);
    }
  };

  // Render official college logo image element
  if (!useSvgDirect && failedCount < 2) {
    return (
      <img
        src={currentSrc}
        alt="Rewa Engineering College Official Emblem"
        title="Rewa Engineering College, Rewa (M.P.) – Estd. 1964"
        width={size}
        height={size}
        onError={handleError}
        className={`shrink-0 object-contain drop-shadow-sm select-none transition-transform duration-200 hover:scale-105 ${className}`}
        style={{ width: `${size}px`, height: `${size}px` }}
        loading="eager"
      />
    );
  }

  // Crisp High-Fidelity Vector Collegiate Emblem Fallback
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 500 500"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-md select-none ${className}`}
      aria-label="Official Emblem of Government Engineering College Rewa"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      <defs>
        <radialGradient id="recGoldGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFEAA7" />
          <stop offset="45%" stopColor="#E5A910" />
          <stop offset="85%" stopColor="#B87D05" />
          <stop offset="100%" stopColor="#784B02" />
        </radialGradient>

        <linearGradient id="recNavyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="50%" stopColor="#172554" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>

        <linearGradient id="recFlameGrad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#B91C1C" />
          <stop offset="35%" stopColor="#EA580C" />
          <stop offset="70%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>

        <linearGradient id="recRibbonGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="60%" stopColor="#991B1B" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>

        <path id="recTextTop" d="M 68,250 A 182,182 0 1,1 432,250" fill="none" />
        <path id="recTextBottom" d="M 432,250 A 182,182 0 0,1 68,250" fill="none" />
      </defs>

      {/* 1. Outermost Gold Medallion Rim */}
      <circle cx="250" cy="250" r="242" fill="url(#recGoldGrad)" stroke="#784B02" strokeWidth="3" />
      <circle cx="250" cy="250" r="236" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.8" />

      {/* 2. Concentric Deep Navy Blue Typography Ring */}
      <circle cx="250" cy="250" r="230" fill="#0F172A" />
      <circle cx="250" cy="250" r="226" fill="url(#recNavyGrad)" stroke="url(#recGoldGrad)" strokeWidth="4" />

      {/* Gold Inner Separator Ring */}
      <circle cx="250" cy="250" r="138" fill="#FFFFFF" stroke="url(#recGoldGrad)" strokeWidth="4.5" />
      <circle cx="250" cy="250" r="132" fill="none" stroke="#1E3A8A" strokeWidth="1.5" />

      {/* 3. Circular Lettering: GOVERNMENT ENGINEERING COLLEGE */}
      <text
        fontFamily="'Times New Roman', 'Georgia', serif"
        fontWeight="bold"
        fontSize="24"
        fill="#FFFFFF"
        letterSpacing="2.8"
      >
        <textPath href="#recTextTop" startOffset="50%" textAnchor="middle">
          GOVERNMENT ENGINEERING COLLEGE
        </textPath>
      </text>

      {/* Embellishment Stars */}
      <g transform="translate(68, 250)">
        <polygon points="0,-7 2,-2 7,-2 3,1 5,6 0,3 -5,6 -3,1 -7,-2 -2,-2" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="0.5" />
      </g>
      <g transform="translate(432, 250)">
        <polygon points="0,-7 2,-2 7,-2 3,1 5,6 0,3 -5,6 -3,1 -7,-2 -2,-2" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="0.5" />
      </g>

      {/* Circular Lettering: REWA (M.P.) */}
      <text
        fontFamily="'Times New Roman', 'Georgia', serif"
        fontWeight="bold"
        fontSize="25"
        fill="#FDE047"
        letterSpacing="4.5"
      >
        <textPath href="#recTextBottom" startOffset="50%" textAnchor="middle">
          REWA (M.P.)
        </textPath>
      </text>

      {/* 4. Center Crest: Shield, Flame, Book, and Gear */}
      <circle cx="250" cy="250" r="130" fill="#F8FAFC" />

      {/* Technical Gear In Center Background */}
      <g transform="translate(250, 230)" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5">
        <path d="
          M -12,-82 L 12,-82 L 10,-68 L -10,-68 Z
          M 35,-74 L 54,-55 L 43,-45 L 26,-63 Z
          M 68,-35 L 82,-12 L 68,-10 L 56,-29 Z
          M 82,12 L 68,35 L 56,29 L 68,10 Z
          M 54,55 L 35,74 L 26,63 L 43,45 Z
          M 12,82 L -12,82 L -10,68 L 10,68 Z
          M -35,74 L -54,55 L -43,45 L -26,63 Z
          M -68,35 L -82,12 L -68,10 L -56,29 Z
          M -82,-12 L -68,-35 L -56,-29 L -68,-10 Z
          M -54,-55 L -35,-74 L -26,-63 L -43,-45 Z
        " fill="#CBD5E1" />
        <circle cx="0" cy="0" r="70" fill="#FFFFFF" stroke="#64748B" strokeWidth="2" />
      </g>

      {/* Outer Academic Shield */}
      <path
        d="M 250,150 
           C 298,150 318,172 318,212
           C 318,266 250,302 250,302
           C 250,302 182,266 182,212
           C 182,172 202,150 250,150 Z"
        fill="#1E3A8A"
        stroke="#E5A910"
        strokeWidth="3.2"
      />

      {/* Inner Shield */}
      <path
        d="M 250,156 
           C 292,156 310,176 310,212
           C 310,259 250,293 250,293
           C 250,293 190,259 190,212
           C 190,176 208,156 250,156 Z"
        fill="#0F172A"
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />

      {/* Sacred Flame of Wisdom / Knowledge Torch */}
      <path
        d="M 250,165 
           C 256,177 266,186 266,198 
           C 266,210 258,218 250,218 
           C 242,218 234,210 234,198 
           C 234,186 244,177 250,165 Z"
        fill="url(#recFlameGrad)"
        stroke="#FEF08A"
        strokeWidth="1"
      />
      <path
        d="M 250,178 
           C 253,186 258,192 258,200 
           C 258,206 254,211 250,211 
           C 246,211 242,206 242,200 
           C 242,192 247,186 250,178 Z"
        fill="#FFFBEB"
      />
      <path d="M 238,218 L 262,218 L 257,226 L 243,226 Z" fill="#E5A910" stroke="#78350F" strokeWidth="0.8" />
      <circle cx="250" cy="226" r="3" fill="#DC2626" />

      {/* Open Technical Learning Book */}
      <g transform="translate(250, 252)">
        <path
          d="M 0,6 
             C -18,-2 -36,-2 -50,3 
             L -50,26 
             C -36,21 -18,21 0,27 
             C 18,21 36,21 50,26 
             L 50,3 
             C 36,-2 18,-2 0,6 Z"
          fill="#FFFFFF"
          stroke="#E5A910"
          strokeWidth="2"
        />
        <line x1="0" y1="6" x2="0" y2="27" stroke="#1E3A8A" strokeWidth="2.5" />
        <path d="M -44,8 C -32,5 -16,5 -4,11" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
        <path d="M -44,14 C -32,11 -16,11 -4,17" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
        <path d="M -44,20 C -32,17 -16,17 -4,23" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
        <path d="M 4,11 C 16,5 32,5 44,8" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
        <path d="M 4,17 C 16,11 32,11 44,14" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
        <path d="M 4,23 C 16,17 32,17 44,20" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
      </g>

      {/* Crimson Gold ESTD. 1964 Ribbon Banner */}
      <g transform="translate(250, 310)">
        <polygon points="-78,14 -94,6 -90,24 -74,20" fill="#7F1D1D" />
        <polygon points="78,14 94,6 90,24 74,20" fill="#7F1D1D" />
        <rect x="-74" y="0" width="148" height="24" rx="4" fill="url(#recRibbonGrad)" stroke="url(#recGoldGrad)" strokeWidth="2" />
        <rect x="-71" y="2.5" width="142" height="19" rx="2.5" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.6" />
        <text
          x="0"
          y="16.5"
          textAnchor="middle"
          fontFamily="'Arial Black', Impact, sans-serif"
          fontWeight="900"
          fontSize="12.5"
          fill="#FFFFFF"
          letterSpacing="2"
        >
          ESTD. 1964
        </text>
      </g>
    </svg>
  );
};
