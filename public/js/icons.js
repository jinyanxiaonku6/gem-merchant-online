'use strict';

export const GEM_COLORS = ['white', 'blue', 'green', 'red', 'black'];
export const ALL_COLORS = ['white', 'blue', 'green', 'red', 'black', 'gold'];

export const GEM_META = {
  white: { id: 'white', name: '钻石', short: '白', hex: '#f4f6fb', deep: '#aeb8cf' },
  blue:  { id: 'blue',  name: '蓝宝石', short: '蓝', hex: '#3b82f6', deep: '#1d4ed8' },
  green: { id: 'green', name: '翡翠', short: '绿', hex: '#10b981', deep: '#047857' },
  red:   { id: 'red',   name: '红宝石', short: '红', hex: '#ef4444', deep: '#991b1b' },
  black: { id: 'black', name: '黑玛瑙', short: '黑', hex: '#475569', deep: '#0f172a' },
  gold:  { id: 'gold',  name: '黄金', short: '金', hex: '#fbbf24', deep: '#b45309' },
};

export function gemSvg(color, size = 24) {
  switch (color) {
    case 'white': // 钻石 - 多面明亮切工
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" class="gem-svg gem-white" aria-hidden="true">
        <defs>
          <linearGradient id="gw" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="55%" stop-color="#dce4f2"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </linearGradient>
        </defs>
        <polygon points="8,5 24,5 29,12 16,28 3,12" fill="url(#gw)" stroke="#64748b" stroke-width="1.4" stroke-linejoin="round"/>
        <polygon points="8,5 16,12 24,5" fill="#ffffff" opacity="0.9"/>
        <polygon points="3,12 16,12 16,28" fill="#cbd5e1" opacity="0.55"/>
        <polygon points="16,12 29,12 16,28" fill="#94a3b8" opacity="0.4"/>
        <polyline points="8,5 16,12 24,5 M3,12 29,12 M16,12 16,28" fill="none" stroke="#ffffff" stroke-width="0.9" opacity="0.8"/>
      </svg>`;
    case 'blue': // 蓝宝石 - 八角祖母绿切工
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" class="gem-svg gem-blue" aria-hidden="true">
        <defs>
          <linearGradient id="gb" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#60a5fa"/>
            <stop offset="50%" stop-color="#2563eb"/>
            <stop offset="100%" stop-color="#1e3a8a"/>
          </linearGradient>
        </defs>
        <polygon points="10,4 22,4 28,10 28,22 22,28 10,28 4,22 4,10" fill="url(#gb)" stroke="#93c5fd" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="12,8 20,8 24,12 24,20 20,24 12,24 8,20 8,12" fill="#3b82f6" stroke="#bfdbfe" stroke-width="0.8" opacity="0.85"/>
        <polygon points="12,8 20,8 16,14 8,12" fill="#93c5fd" opacity="0.55"/>
      </svg>`;
    case 'green': // 翡翠 - 竖长切角矩形
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" class="gem-svg gem-green" aria-hidden="true">
        <defs>
          <linearGradient id="gg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6ee7b7"/>
            <stop offset="48%" stop-color="#10b981"/>
            <stop offset="100%" stop-color="#065f46"/>
          </linearGradient>
        </defs>
        <polygon points="10,3 22,3 26,8 26,24 22,29 10,29 6,24 6,8" fill="url(#gg)" stroke="#a7f3d0" stroke-width="1.3" stroke-linejoin="round"/>
        <rect x="10" y="7" width="12" height="18" rx="1.5" fill="#059669" stroke="#a7f3d0" stroke-width="0.9" opacity="0.8"/>
        <polygon points="10,7 22,7 16,15" fill="#6ee7b7" opacity="0.5"/>
      </svg>`;
    case 'red': // 红宝石 - 梨形/菱面红宝
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" class="gem-svg gem-red" aria-hidden="true">
        <defs>
          <linearGradient id="gr" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fca5a5"/>
            <stop offset="45%" stop-color="#ef4444"/>
            <stop offset="100%" stop-color="#7f1d1d"/>
          </linearGradient>
        </defs>
        <polygon points="16,3 27,13 22,28 10,28 5,13" fill="url(#gr)" stroke="#fecaca" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="16,7 22,14 19,23 13,23 10,14" fill="#dc2626" opacity="0.85"/>
        <polygon points="16,3 22,14 16,16 10,14" fill="#fecaca" opacity="0.5"/>
      </svg>`;
    case 'black': // 黑玛瑙 - 曜石盾形
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" class="gem-svg gem-black" aria-hidden="true">
        <defs>
          <linearGradient id="gk" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#64748b"/>
            <stop offset="45%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#020617"/>
          </linearGradient>
        </defs>
        <polygon points="16,3 27,16 16,29 5,16" fill="url(#gk)" stroke="#94a3b8" stroke-width="1.4" stroke-linejoin="round"/>
        <polygon points="16,8 22,16 16,24 10,16" fill="#0f172a" stroke="#64748b" stroke-width="0.9"/>
        <polygon points="16,3 22,16 16,14 10,16" fill="#94a3b8" opacity="0.45"/>
      </svg>`;
    case 'gold': // 黄金 - 金币/皇冠纹
    default:
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" class="gem-svg gem-gold" aria-hidden="true">
        <defs>
          <linearGradient id="gy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="45%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#92400e"/>
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="13" fill="url(#gy)" stroke="#fef3c7" stroke-width="1.6"/>
        <circle cx="16" cy="16" r="9.5" fill="none" stroke="#b45309" stroke-width="1" stroke-dasharray="2 2"/>
        <path d="M10,20 L11,12 L16,16 L21,12 L22,20 Z" fill="#fef9c3" stroke="#92400e" stroke-width="0.9" stroke-linejoin="round"/>
      </svg>`;
  }
}

export function crownSvg(size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 18L4.5 7L9.5 12L12 5L14.5 12L19.5 7L21 18H3Z" fill="#f5c962" stroke="#8f6517" stroke-width="1.3" stroke-linejoin="round"/>
    <rect x="3" y="18" width="18" height="2.4" rx="1" fill="#d4af5f"/>
  </svg>`;
}

// 统一「永久折扣卡牌」迷你符号（圆角矩形=卡，圆形=筹码，帮新手一眼区分）
export function cardChipSvg(color, size = 16) {
  const fills = {
    white: ['#f8fafc', '#475569'],
    blue:  ['#3b82f6', '#bfdbfe'],
    green: ['#10b981', '#a7f3d0'],
    red:   ['#ef4444', '#fecaca'],
    black: ['#334155', '#cbd5e1'],
  };
  const [fill, stroke] = fills[color] || fills.white;
  const w = Math.round(size * 0.8);
  return `<svg width="${w}" height="${size}" viewBox="0 0 14 18" class="mini-card-svg" aria-hidden="true">
    <rect x="1" y="1" width="12" height="16" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
    <rect x="2.8" y="3" width="8.4" height="3.2" rx="1" fill="rgba(255,255,255,0.45)"/>
  </svg>`;
}
