import React from "react";

/**
 * Original polygonal SVG artwork & brand marks for TRAMÉA and Miterline.
 * Strictly solid colours — ZERO linear/radial gradients, zero blur filters.
 */

export function TrameaIcon({
  className = "h-8 w-8",
  inverse = false,
}: {
  className?: string;
  inverse?: boolean;
}) {
  const primary = inverse ? "#F7F4EF" : "#161311";
  const accent = inverse ? "#C44D36" : "#A83823";
  const brass = inverse ? "#B6935B" : "#8E6E3F";
  const cutout = inverse ? "#161311" : "#F7F4EF";
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="TRAMÉA">
      <polygon points="32,3 59,20 32,61 5,20" fill="none" stroke={brass} strokeWidth="1.5" />
      <polygon points="10,16 32,12 32,23 18,23" fill={primary} />
      <polygon points="32,12 54,16 46,23 32,23" fill={accent} />
      <polygon points="32,17 39,24 32,31 25,24" fill={brass} />
      <polygon points="24,25 32,33 32,57 24,46" fill={primary} />
      <polygon points="32,33 40,25 40,46 32,57" fill={accent} />
      <polygon points="32,21 35,24 32,27 29,24" fill={cutout} />
    </svg>
  );
}

export function MiterlineIcon({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Miterline">
      <polygon
        points="12,4 52,4 60,12 60,52 52,60 12,60 4,52 4,12"
        fill="#161311"
        stroke="#8E6E3F"
        strokeWidth="1.5"
      />
      <polygon points="14,50 48,16 50,18 16,52" fill="#8E6E3F" />
      <polygon points="14,14 38,14 32,22 22,22 22,32 14,38" fill="#F7F4EF" />
      <polygon points="50,50 26,50 32,42 42,42 42,32 50,26" fill="#C44D36" />
    </svg>
  );
}

export function FacetDivider({
  topColor = "#F7F4EF",
  bottomColor = "#EDE8DF",
  accent = false,
}: {
  topColor?: string;
  bottomColor?: string;
  accent?: boolean;
}) {
  return (
    <div className="w-full overflow-hidden leading-none" style={{ backgroundColor: topColor }} aria-hidden="true">
      <svg viewBox="0 0 1440 44" preserveAspectRatio="none" className="block h-7 w-full md:h-11">
        <polygon points="0,44 0,18 420,40 960,4 1440,28 1440,44" fill={bottomColor} />
        {accent && <polygon points="420,40 960,4 960,9 420,44" fill="#8E6E3F" />}
      </svg>
    </div>
  );
}

export function EditorialFacetBackdrop({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 400"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <polygon points="0,0 260,0 140,400 0,400" fill="#211D1A" />
      <polygon points="480,0 600,0 600,400 390,400" fill="#211D1A" />
      <polygon points="520,0 600,0 600,190" fill="#A83823" />
      <polygon points="140,400 260,0 274,0 154,400" fill="#8E6E3F" opacity="0.5" />
      <polygon
        points="310,60 440,200 310,340 180,200"
        fill="none"
        stroke="#8E6E3F"
        strokeWidth="1"
        opacity="0.45"
      />
    </svg>
  );
}

export function EmptyBagArtwork({ className = "h-36 w-36" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
      <polygon points="80,10 148,80 80,150 12,80" fill="#EDE8DF" stroke="#D6CEC2" strokeWidth="1.5" />
      <polygon points="46,56 114,56 122,126 38,126" fill="#F7F4EF" stroke="#161311" strokeWidth="1.5" />
      <polygon points="46,56 80,56 68,126 38,126" fill="#EDE8DF" />
      <polygon points="62,56 62,38 80,28 98,38 98,56" fill="none" stroke="#161311" strokeWidth="2" />
      <polygon points="80,74 94,88 80,102 66,88" fill="#A83823" />
      <polygon points="80,81 87,88 80,95 73,88" fill="#F7F4EF" />
    </svg>
  );
}

export function EmptyWishlistArtwork({ className = "h-36 w-36" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" className={className} aria-hidden="true">
      <polygon points="80,14 146,54 126,136 34,136 14,54" fill="#EDE8DF" stroke="#D6CEC2" strokeWidth="1.5" />
      <polygon points="80,118 40,76 54,48 80,64 106,48 120,76" fill="#F7F4EF" stroke="#161311" strokeWidth="1.5" />
      <polygon points="80,118 80,64 106,48 120,76" fill="#A83823" />
      <polygon points="80,64 80,118 40,76" fill="#EDE8DF" />
    </svg>
  );
}

export function OrderConfirmedArtwork({ className = "h-28 w-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" className={className} aria-hidden="true">
      <polygon points="70,8 132,44 132,96 70,132 8,96 8,44" fill="#EFEAE1" stroke="#2B241D" strokeWidth="1.5" />
      <polygon points="70,24 114,50 114,90 70,116 26,90 26,50" fill="#161311" />
      <polygon points="70,24 114,50 70,70 26,50" fill="#2A2521" />
      <polygon points="70,70 114,50 114,90 70,116" fill="#A83823" />
      <polyline points="50,70 64,84 94,54" fill="none" stroke="#F7F4EF" strokeWidth="5" strokeLinecap="square" />
    </svg>
  );
}

export function MiterPanelPattern({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 120" className={className} preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <polygon points="180,0 320,0 320,120 130,120" fill="#211D1A" />
      <polygon points="240,0 320,0 320,80" fill="#A83823" />
      <polygon points="180,0 192,0 142,120 130,120" fill="#8E6E3F" />
    </svg>
  );
}
