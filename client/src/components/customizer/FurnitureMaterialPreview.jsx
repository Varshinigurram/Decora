import React from 'react';

/**
 * FurnitureMaterialPreview
 *
 * Layered product-specific SVG representation for the 8 customizable products.
 * Applies `fabricColor` strictly to upholstered/fabric regions and `finishColor`
 * strictly to wood/frame regions while preserving architectural lighting,
 * shadows, and the warm ivory (#F6F3ED) background.
 */
export default function FurnitureMaterialPreview({
  productId,
  fabricColor = '#EAE5DB',
  fabricTexture = 'linen',
  finishColor = '#D8C8B5',
  sizeId = 'size-std',
}) {
  const patternId = `tex-${productId}-${fabricTexture}`;

  const renderTextureDefs = () => (
    <defs>
      <linearGradient id="studioWallBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F6F3ED" />
        <stop offset="100%" stopColor="#EBE4D6" />
      </linearGradient>
      <linearGradient id="cushionShade" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
        <stop offset="65%" stopColor="#000000" stopOpacity="0.0" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
      </linearGradient>
      <linearGradient id="woodShade" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
      </linearGradient>
      {fabricTexture === 'woven' && (
        <pattern id={patternId} width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.1" fill="#000000" fillOpacity="0.06" />
          <circle cx="8" cy="8" r="1.1" fill="#FFFFFF" fillOpacity="0.12" />
        </pattern>
      )}
      {fabricTexture === 'linen' && (
        <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse">
          <line x1="0" y1="4" x2="12" y2="4" stroke="#000000" strokeOpacity="0.04" strokeWidth="1" />
          <line x1="6" y1="0" x2="6" y2="12" stroke="#000000" strokeOpacity="0.03" strokeWidth="1" />
        </pattern>
      )}
      {fabricTexture === 'cotton' && (
        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
          <line x1="0" y1="4" x2="8" y2="4" stroke="#000000" strokeOpacity="0.03" strokeWidth="1" />
        </pattern>
      )}
      {fabricTexture === 'velvet' && (
        <linearGradient id={patternId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#000000" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
      )}
      {fabricTexture === 'leather' && (
        <linearGradient id={patternId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#000000" stopOpacity="0.0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
      )}
    </defs>
  );

  const upholsteryOverlay = (d, rx = 0) =>
    rx ? (
      <>
        <rect {...d} rx={rx} fill={fabricColor} />
        {(fabricTexture === 'woven' || fabricTexture === 'linen' || fabricTexture === 'cotton' || fabricTexture === 'velvet' || fabricTexture === 'leather') && (
          <rect {...d} rx={rx} fill={`url(#${patternId})`} />
        )}
        <rect {...d} rx={rx} fill="url(#cushionShade)" stroke="#292824" strokeOpacity="0.14" strokeWidth="1.5" />
      </>
    ) : null;

  const renderFurniture = () => {
    switch (productId) {
      case 'chair-komorebi':
        return (
          <g>
            {/* Floor Shadow */}
            <ellipse cx="400" cy="485" rx="190" ry="24" fill="#292824" fillOpacity="0.09" />
            {/* Wooden Frame & Legs (Finish Color) */}
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.18" strokeWidth="1.5">
              {/* Back Legs */}
              <polygon points="245,320 265,320 230,475 212,475" />
              <polygon points="535,320 555,320 588,475 570,475" />
              {/* Seat Rail */}
              <rect x="235" y="370" width="330" height="20" rx="4" />
              {/* Front Legs */}
              <rect x="242" y="290" width="22" height="192" rx="4" />
              <rect x="536" y="290" width="22" height="192" rx="4" />
              {/* Wide Armrests */}
              <rect x="215" y="275" width="70" height="18" rx="6" />
              <rect x="515" y="275" width="70" height="18" rx="6" />
            </g>
            {/* Upholstered Cushions (Fabric Color) */}
            {upholsteryOverlay({ x: 268, y: 150, width: 264, height: 170 }, 18)}
            {upholsteryOverlay({ x: 260, y: 312, width: 280, height: 62 }, 14)}
          </g>
        );

      case 'sofa-sylvan': {
        const is2Seater = sizeId === 'size-2seater';
        const is4Seater = sizeId === 'size-4seater';
        const isSectional = sizeId === 'size-sectional';
        const cushionCount = is2Seater ? 2 : is4Seater || isSectional ? 4 : 3;
        const sofaX = is2Seater ? 185 : is4Seater || isSectional ? 95 : 135;
        const sofaW = is2Seater ? 430 : is4Seater || isSectional ? 610 : 530;
        const innerW = sofaW - 56;
        const cushionW = (innerW - (cushionCount - 1) * 6) / cushionCount;

        return (
          <g>
            <ellipse cx="400" cy="485" rx={sofaW * 0.52} ry="24" fill="#292824" fillOpacity="0.09" />
            {/* Solid Wood Plinth Base (Finish Color) */}
            <rect
              x={sofaX + 16}
              y="428"
              width={sofaW - 32}
              height="24"
              rx="3"
              fill={finishColor}
              stroke="#292824"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <rect x={sofaX + 34} y="452" width="16" height="22" fill={finishColor} />
            <rect x={sofaX + sofaW - 50} y="452" width="16" height="22" fill={finishColor} />

            {/* Sofa Frame & Arms (Fabric Color) */}
            {upholsteryOverlay({ x: sofaX, y: 332, width: sofaW, height: 96 }, 8)}
            {upholsteryOverlay({ x: sofaX, y: 270, width: 32, height: 158 }, 8)}
            {upholsteryOverlay({ x: sofaX + sofaW - 32, y: 270, width: 32, height: 158 }, 8)}

            {/* Back Cushions */}
            {Array.from({ length: cushionCount }).map((_, idx) => {
              const cx = sofaX + 28 + idx * (cushionW + 6);
              return (
                <g key={idx}>
                  {upholsteryOverlay({ x: cx, y: 208, width: cushionW, height: 112 }, 10)}
                  {upholsteryOverlay({ x: cx, y: 316, width: cushionW, height: 48 }, 8)}
                </g>
              );
            })}

            {/* Sectional Chaise Extension */}
            {isSectional && (
              <g>
                <rect
                  x={sofaX + sofaW - 178}
                  y="452"
                  width="148"
                  height="22"
                  rx="3"
                  fill={finishColor}
                  stroke="#292824"
                  strokeOpacity="0.2"
                />
                {upholsteryOverlay(
                  { x: sofaX + sofaW - 182, y: 364, width: 156, height: 92 },
                  10
                )}
              </g>
            )}
          </g>
        );
      }

      case 'bed-linen-sanctuary':
        return (
          <g>
            <ellipse cx="400" cy="492" rx="280" ry="24" fill="#292824" fillOpacity="0.08" />
            {/* Upholstered Headboard & Side Rails (Fabric Color) */}
            {upholsteryOverlay({ x: 185, y: 145, width: 430, height: 225 }, 16)}
            <line x1="400" y1="150" x2="400" y2="365" stroke="#292824" strokeOpacity="0.12" strokeWidth="1.5" />
            {/* Solid Wood Plinth (Finish Color) */}
            <rect
              x="165"
              y="422"
              width="470"
              height="38"
              rx="4"
              fill={finishColor}
              stroke="#292824"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <rect x="195" y="460" width="24" height="24" fill={finishColor} />
            <rect x="581" y="460" width="24" height="24" fill={finishColor} />
            {/* Crisp White Linen Bedding (Preserved neutral) */}
            <rect x="185" y="340" width="430" height="84" rx="10" fill="#FAF8F4" stroke="#D8C8B5" strokeWidth="1.5" />
            <rect x="215" y="292" width="170" height="58" rx="10" fill="#FFFFFF" stroke="#D8C8B5" strokeWidth="1.5" />
            <rect x="415" y="292" width="170" height="58" rx="10" fill="#FFFFFF" stroke="#D8C8B5" strokeWidth="1.5" />
            {/* Upholstered Throw Accent */}
            {upholsteryOverlay({ x: 185, y: 378, width: 430, height: 42 }, 6)}
          </g>
        );

      case 'lounge-florence':
        return (
          <g>
            <ellipse cx="400" cy="485" rx="165" ry="22" fill="#292824" fillOpacity="0.09" />
            {/* Tapered Wood Legs with Brass Ferrules (Finish Color) */}
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.2">
              <polygon points="295,380 315,380 298,475 282,475" />
              <polygon points="485,380 505,380 518,475 502,475" />
              <polygon points="335,380 352,380 342,455 328,455" />
              <polygon points="448,380 465,380 472,455 458,455" />
            </g>
            <rect x="282" y="464" width="16" height="11" fill="#C5A059" />
            <rect x="502" y="464" width="16" height="11" fill="#C5A059" />
            {/* Curved Barrel Shell & Cushion (Fabric Color) */}
            {upholsteryOverlay({ x: 255, y: 175, width: 290, height: 195 }, 70)}
            {upholsteryOverlay({ x: 270, y: 318, width: 260, height: 70 }, 16)}
          </g>
        );

      case 'wardrobe-koto':
        return (
          <g>
            <ellipse cx="400" cy="505" rx="210" ry="18" fill="#292824" fillOpacity="0.08" />
            {/* Plinth & Frame (Finish Color) */}
            <rect x="235" y="480" width="330" height="18" rx="2" fill={finishColor} />
            <rect
              x="220"
              y="95"
              width="360"
              height="385"
              rx="4"
              fill={finishColor}
              stroke="#292824"
              strokeOpacity="0.22"
              strokeWidth="2"
            />
            {/* Slatted Wood Door (Left) */}
            {Array.from({ length: 10 }).map((_, i) => (
              <line
                key={i}
                x1={236 + i * 16}
                y1="108"
                x2={236 + i * 16}
                y2="468"
                stroke="#292824"
                strokeOpacity="0.22"
                strokeWidth="3"
              />
            ))}
            {/* Linen Panel Door (Right — Fabric Color) */}
            {upholsteryOverlay({ x: 408, y: 112, width: 156, height: 350 }, 4)}
            <rect x="392" y="265" width="8" height="44" rx="3" fill="#292824" fillOpacity="0.35" />
          </g>
        );

      case 'table-asahi':
        return (
          <g>
            <ellipse cx="400" cy="470" rx="275" ry="22" fill="#292824" fillOpacity="0.09" />
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.2" strokeWidth="1.5">
              {/* Trestle Legs */}
              <polygon points="210,275 238,275 202,462 175,462" />
              <polygon points="562,275 590,275 625,462 598,462" />
              <rect x="195" y="385" width="410" height="20" rx="3" />
              {/* Tabletop */}
              <rect x="130" y="248" width="540" height="30" rx="4" />
            </g>
            <rect x="130" y="248" width="540" height="30" rx="4" fill="url(#woodShade)" />
          </g>
        );

      case 'desk-atelier':
        return (
          <g>
            <ellipse cx="400" cy="475" rx="265" ry="22" fill="#292824" fillOpacity="0.09" />
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.2" strokeWidth="1.5">
              <polygon points="165,295 190,295 178,465 158,465" />
              <polygon points="610,295 635,295 642,465 622,465" />
              <rect x="145" y="238" width="510" height="62" rx="4" />
            </g>
            <rect x="145" y="238" width="510" height="62" rx="4" fill="url(#woodShade)" />
            {/* Drawer Dividers & Brass Pulls */}
            <line x1="315" y1="252" x2="315" y2="296" stroke="#292824" strokeOpacity="0.22" strokeWidth="1.5" />
            <line x1="485" y1="252" x2="485" y2="296" stroke="#292824" strokeOpacity="0.22" strokeWidth="1.5" />
            <rect x="212" y="264" width="36" height="5" rx="2" fill="#C5A059" />
            <rect x="382" y="264" width="36" height="5" rx="2" fill="#C5A059" />
            <rect x="552" y="264" width="36" height="5" rx="2" fill="#C5A059" />
          </g>
        );

      case 'chair-nordic-dining':
        return (
          <g>
            <ellipse cx="400" cy="485" rx="145" ry="18" fill="#292824" fillOpacity="0.09" />
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.2" strokeWidth="1.5">
              <polygon points="295,355 313,355 300,475 284,475" />
              <polygon points="487,355 505,355 516,475 500,475" />
              <polygon points="325,355 340,355 332,450 318,450" />
              <polygon points="460,355 475,355 482,450 468,450" />
              {/* Curved Wishbone Backrest */}
              <path
                d="M295,350 L295,220 C295,155 505,155 505,220 L505,350"
                fill="none"
                stroke={finishColor}
                strokeWidth="18"
                strokeLinecap="round"
              />
              <path d="M400,175 L400,260 L375,345 M400,260 L425,345" fill="none" stroke={finishColor} strokeWidth="12" strokeLinecap="round" />
            </g>
            {/* Paper Cord Seat (Preserved natural cord) */}
            <rect x="290" y="342" width="220" height="22" rx="6" fill="#DED3BE" stroke="#B7A88E" strokeWidth="1.5" />
          </g>
        );

      case 'table-kanso':
        return (
          <g>
            <ellipse cx="400" cy="472" rx="235" ry="28" fill="#292824" fillOpacity="0.09" />
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.22" strokeWidth="1.5">
              {/* Sculptural Pedestal Legs */}
              <path d="M245,335 C238,390 250,435 272,462 L322,462 C328,428 325,375 315,335 Z" />
              <path d="M485,335 C475,375 472,428 478,462 L528,462 C550,435 562,390 555,335 Z" />
              {/* Organic Pebble Tabletop */}
              <path d="M170,312 C166,262 266,232 410,232 C548,232 634,265 630,312 C626,358 536,382 396,382 C252,382 174,358 170,312 Z" />
            </g>
            <path
              d="M170,312 C166,262 266,232 410,232 C548,232 634,265 630,312 C626,358 536,382 396,382 C252,382 174,358 170,312 Z"
              fill="url(#woodShade)"
            />
          </g>
        );

      case 'credenza-nara':
        return (
          <g>
            <ellipse cx="400" cy="482" rx="275" ry="20" fill="#292824" fillOpacity="0.09" />
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.22" strokeWidth="1.5">
              <polygon points="168,382 192,382 182,468 164,468" />
              <polygon points="608,382 632,382 636,468 618,468" />
              <rect x="140" y="218" width="520" height="168" rx="5" />
            </g>
            {/* Slatted Tambour Doors */}
            {Array.from({ length: 18 }).map((_, i) => (
              <line
                key={i}
                x1={164 + i * 28}
                y1="230"
                x2={164 + i * 28}
                y2="374"
                stroke="#292824"
                strokeOpacity="0.22"
                strokeWidth="2.5"
              />
            ))}
          </g>
        );

      case 'nightstand-aura':
        return (
          <g>
            <ellipse cx="400" cy="442" rx="140" ry="16" fill="#292824" fillOpacity="0.08" />
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.22" strokeWidth="1.8">
              <rect x="255" y="185" width="290" height="205" rx="12" />
              <rect x="272" y="202" width="256" height="78" rx="6" fill="url(#woodShade)" />
            </g>
            <rect x="272" y="294" width="256" height="78" rx="6" fill="#EFEAE0" stroke="#292824" strokeOpacity="0.14" />
            <rect x="366" y="274" width="68" height="8" rx="3" fill="#292824" fillOpacity="0.28" />
          </g>
        );

      case 'bench-kyoto':
        return (
          <g>
            <ellipse cx="400" cy="472" rx="240" ry="20" fill="#292824" fillOpacity="0.09" />
            {/* Solid Wood Frame & Legs (Finish Color) */}
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.22" strokeWidth="1.5">
              <polygon points="190,340 214,340 198,462 178,462" />
              <polygon points="586,340 610,340 622,462 602,462" />
              <rect x="165" y="302" width="470" height="38" rx="8" />
            </g>
            {/* Cane Seat or Cushion Pad (Fabric Color) */}
            {upholsteryOverlay({ x: 184, y: 288, width: 432, height: 22 }, 8)}
          </g>
        );

      case 'bookshelf-linear':
        return (
          <g>
            <ellipse cx="400" cy="508" rx="195" ry="16" fill="#292824" fillOpacity="0.08" />
            {/* Matte Black Steel Vertical Frames (Preserved metal) */}
            <rect x="242" y="75" width="12" height="425" fill="#292824" />
            <rect x="546" y="75" width="12" height="425" fill="#292824" />
            {/* Solid Wood Shelves (Finish Color) */}
            <g fill={finishColor} stroke="#292824" strokeOpacity="0.2" strokeWidth="1.5">
              {[95, 175, 255, 335, 415, 480].map((yPos) => (
                <rect key={yPos} x="210" y={yPos} width="380" height="16" rx="2" />
              ))}
            </g>
            {/* Neutral Ceramic Vessels (Preserved) */}
            <rect x="285" y="132" width="26" height="43" rx="6" fill="#EFEAE0" stroke="#D8C8B5" />
            <rect x="460" y="210" width="38" height="45" rx="4" fill="#E3DDD1" stroke="#D8C8B5" />
          </g>
        );

      case 'lamp-kanso-stone':
        return (
          <g>
            {/* Oak Table Top (Preserved neutral) */}
            <rect x="180" y="425" width="440" height="32" rx="4" fill="#D8C8B5" stroke="#292824" strokeOpacity="0.18" />
            <rect x="210" y="457" width="22" height="68" fill="#C2AE95" />
            <rect x="568" y="457" width="22" height="68" fill="#C2AE95" />
            {/* Warm Glow Behind Shade */}
            <ellipse cx="400" cy="215" rx="180" ry="110" fill="#FFF4D2" fillOpacity="0.55" />
            {/* Travertine Stone Cylindrical Base (Finish Color) */}
            <rect
              x="342"
              y="280"
              width="116"
              height="145"
              rx="8"
              fill={finishColor}
              stroke="#292824"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <rect x="392" y="252" width="16" height="28" fill="#A58B70" />
            {/* Drum Lampshade (Fabric Color) */}
            {upholsteryOverlay({ x: 280, y: 112, width: 240, height: 146 }, 10)}
          </g>
        );

      case 'pendant-scandi-dome':
        return (
          <g>
            {/* Suspension Cord & Oak Finial (Preserved) */}
            <line x1="400" y1="0" x2="400" y2="178" stroke="#292824" strokeWidth="4" />
            <rect x="382" y="176" width="36" height="34" rx="5" fill="#B89B78" />
            {/* Warm Downward Light Cone */}
            <polygon points="220,335 580,335 660,515 140,515" fill="#FFF5D6" fillOpacity="0.4" />
            {/* Spun Aluminum Dome Shade (Finish Color) */}
            <path
              d="M210,335 C210,222 292,195 400,195 C508,195 590,222 590,335 Z"
              fill={finishColor}
              stroke="#292824"
              strokeOpacity="0.2"
              strokeWidth="1.8"
            />
            <ellipse cx="400" cy="335" rx="190" ry="22" fill="#EFEAE0" stroke="#292824" strokeOpacity="0.18" />
            <circle cx="400" cy="335" r="24" fill="#FFFDF6" />
          </g>
        );

      case 'mirror-arch-oslo':
        return (
          <g>
            <ellipse cx="400" cy="505" rx="135" ry="16" fill="#292824" fillOpacity="0.09" />
            {/* Arched Wood Frame (Finish Color) */}
            <path
              d="M275,495 L275,215 C275,115 525,115 525,215 L525,495 Z"
              fill={finishColor}
              stroke="#292824"
              strokeOpacity="0.25"
              strokeWidth="2"
            />
            {/* Clear Reflective Glass Area (Preserved — never recoloured) */}
            <path
              d="M295,480 L295,218 C295,136 505,136 505,218 L505,480 Z"
              fill="#F3F0EA"
              stroke="#D8C8B5"
              strokeWidth="1.5"
            />
            {/* Subtle Glass Diagonal Sheen */}
            <polygon points="315,440 445,165 478,180 348,455" fill="#FFFFFF" fillOpacity="0.45" />
          </g>
        );

      default:
        return null;
    }
  };

  return (
    <svg
      viewBox="0 0 800 560"
      className="w-full h-full object-contain"
      role="img"
      aria-label="Live material and finish preview"
    >
      {renderTextureDefs()}
      <rect width="800" height="560" fill="url(#studioWallBg)" />
      <rect x="0" y="455" width="800" height="105" fill="#E6DFD2" />
      {renderFurniture()}
    </svg>
  );
}
