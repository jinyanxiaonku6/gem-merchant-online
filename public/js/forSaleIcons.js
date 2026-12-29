'use strict';

export function houseSvg(tier = 1, size = 54) {
  switch (tier) {
    case 1: // 纸箱蜗居 / 简陋棚屋
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 56" aria-hidden="true">
        <rect x="14" y="24" width="36" height="24" rx="2" fill="#a87c4f" stroke="#5c3d22" stroke-width="2"/>
        <polygon points="10,26 32,12 54,26" fill="#7c5634" stroke="#4a311a" stroke-width="2" stroke-linejoin="round"/>
        <rect x="27" y="34" width="10" height="14" rx="1" fill="#4a311a"/>
        <path d="M18 30 L24 30 L24 36 L18 36 Z" fill="#fef3c7" stroke="#5c3d22" stroke-width="1.4"/>
        <line x1="38" y1="30" x2="45" y2="30" stroke="#5c3d22" stroke-width="1.5"/>
        <line x1="38" y1="34" x2="45" y2="34" stroke="#5c3d22" stroke-width="1.5"/>
      </svg>`;
    case 2: // 房车 / 乡间木屋
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 56" aria-hidden="true">
        <rect x="10" y="20" width="44" height="22" rx="6" fill="#d6c5a3" stroke="#5f5038" stroke-width="2"/>
        <rect x="10" y="32" width="44" height="5" fill="#d97706"/>
        <rect x="16" y="24" width="12" height="7" rx="1.5" fill="#93c5fd" stroke="#334155" stroke-width="1.4"/>
        <rect x="33" y="24" width="9" height="18" rx="1" fill="#78350f"/>
        <circle cx="20" cy="44" r="5" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
        <circle cx="44" cy="44" r="5" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
      </svg>`;
    case 3: // 街角小屋 / 湖畔平房
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 56" aria-hidden="true">
        <rect x="14" y="25" width="36" height="23" rx="2" fill="#f1e6d2" stroke="#64748b" stroke-width="2"/>
        <polygon points="8,26 32,9 56,26" fill="#b45309" stroke="#78350f" stroke-width="2" stroke-linejoin="round"/>
        <rect x="40" y="12" width="7" height="10" fill="#9a3412" stroke="#451a03" stroke-width="1.5"/>
        <rect x="27" y="34" width="10" height="14" rx="1" fill="#0f766e"/>
        <rect x="18" y="30" width="7" height="7" rx="1" fill="#bae6fd" stroke="#334155" stroke-width="1.2"/>
        <rect x="39" y="30" width="7" height="7" rx="1" fill="#bae6fd" stroke="#334155" stroke-width="1.2"/>
      </svg>`;
    case 4: // 河景联排 / 花园洋房
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 56" aria-hidden="true">
        <rect x="8" y="22" width="24" height="26" rx="1.5" fill="#e2e8f0" stroke="#334155" stroke-width="1.8"/>
        <rect x="32" y="15" width="24" height="33" rx="1.5" fill="#dbeafe" stroke="#1e3a8a" stroke-width="1.8"/>
        <polygon points="5,22 20,11 35,22" fill="#0f766e"/>
        <polygon points="29,15 44,5 59,15" fill="#1d4ed8"/>
        <rect x="13" y="28" width="5" height="6" fill="#38bdf8"/><rect x="22" y="28" width="5" height="6" fill="#38bdf8"/>
        <rect x="37" y="21" width="5" height="6" fill="#fde047"/><rect x="46" y="21" width="5" height="6" fill="#fde047"/>
        <rect x="37" y="31" width="5" height="6" fill="#38bdf8"/><rect x="46" y="31" width="5" height="6" fill="#38bdf8"/>
        <rect x="17" y="39" width="6" height="9" fill="#475569"/>
        <rect x="41" y="40" width="6" height="8" fill="#1e3a8a"/>
      </svg>`;
    case 5: // 庄园豪宅
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 56" aria-hidden="true">
        <rect x="16" y="18" width="32" height="30" rx="2" fill="#fef3c7" stroke="#92400e" stroke-width="1.8"/>
        <rect x="6" y="28" width="12" height="20" rx="1.5" fill="#fde68a" stroke="#92400e" stroke-width="1.6"/>
        <rect x="46" y="28" width="12" height="20" rx="1.5" fill="#fde68a" stroke="#92400e" stroke-width="1.6"/>
        <polygon points="12,18 32,6 52,18" fill="#991b1b" stroke="#450a0a" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="26" y="34" width="12" height="14" rx="5" fill="#78350f"/>
        <rect x="21" y="22" width="5" height="7" fill="#38bdf8"/><rect x="38" y="22" width="5" height="7" fill="#38bdf8"/>
        <rect x="30" y="22" width="4" height="7" fill="#fde047"/>
        <rect x="4" y="48" width="56" height="3" rx="1.5" fill="#10b981"/>
      </svg>`;
    case 6: // 古堡 / 星际摩天私邸
    default:
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 56" aria-hidden="true">
        <defs>
          <linearGradient id="palace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <rect x="18" y="18" width="28" height="30" fill="url(#palace)" stroke="#78350f" stroke-width="1.8"/>
        <rect x="8" y="24" width="12" height="24" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.6"/>
        <rect x="44" y="24" width="12" height="24" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.6"/>
        <polygon points="6,24 14,10 22,24" fill="#1d4ed8"/>
        <polygon points="42,24 50,10 58,24" fill="#1d4ed8"/>
        <polygon points="22,18 32,3 42,18" fill="#fbbf24" stroke="#78350f" stroke-width="1.4"/>
        <circle cx="32" cy="11" r="2.2" fill="#fff"/>
        <rect x="27" y="34" width="10" height="14" rx="4" fill="#1e3a8a"/>
        <rect x="23" y="23" width="5" height="6" fill="#0ea5e9"/><rect x="36" y="23" width="5" height="6" fill="#0ea5e9"/>
        <circle cx="52" cy="8" r="2" fill="#fef08a"/><circle cx="11" cy="7" r="1.5" fill="#fef08a"/>
      </svg>`;
  }
}

export function moneySvg(size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#fbbf24" stroke="#92400e" stroke-width="1.8"/>
    <text x="12" y="16" text-anchor="middle" font-size="12" font-weight="900" fill="#451a03">$</text>
  </svg>`;
}
