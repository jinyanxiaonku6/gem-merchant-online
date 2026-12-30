'use strict';

const { TILE_COLORS, WALL_PATTERN, canPlaceOnLine, scorePlacedTile } = require('./azulEngine');

function chooseAzulAIAction(game, player) {
  if (game.phase !== 'drafting') return null;

  const sources = [];
  game.factories.forEach((f, idx) => {
    if (f.length === 0) return;
    const seen = new Set(f);
    for (const c of seen) {
      sources.push({ source: 'factory', factoryIndex: idx, color: c, count: f.filter((t) => t === c).length });
    }
  });
  if (game.center.length > 0) {
    const seen = new Set(game.center);
    for (const c of seen) {
      sources.push({ source: 'center', factoryIndex: -1, color: c, count: game.center.filter((t) => t === c).length });
    }
  }

  let best = null;
  let bestVal = -Infinity;

  for (const s of sources) {
    for (const row of [0, 1, 2, 3, 4, -1]) {
      if (!canPlaceOnLine(player, row, s.color)) continue;
      let val = 0;
      if (row === -1) {
        val = -s.count * 2.4 - (s.source === 'center' && game.centerHasFirstToken ? 1.2 : 0);
      } else {
        const line = player.lines[row];
        const space = line.capacity - line.count;
        const placed = Math.min(space, s.count);
        const overflow = Math.max(0, s.count - space);
        const col = WALL_PATTERN[row].indexOf(s.color);
        const adjScore = scorePlacedTile(player.wall, row, col);
        const completesLine = line.count + placed === line.capacity ? 1 : 0;
        const firstPenalty = s.source === 'center' && game.centerHasFirstToken ? -1 : 0;

        val =
          placed * 2.3 +
          completesLine * (3.2 + adjScore * 1.4) +
          (line.color === s.color ? 2.5 : 0) -
          overflow * 2.1 +
          firstPenalty +
          Math.random() * 0.6;
      }
      if (val > bestVal) {
        bestVal = val;
        best = { type: 'draft', source: s.source, factoryIndex: s.factoryIndex, color: s.color, targetRow: row };
      }
    }
  }

  return best;
}

module.exports = { chooseAzulAIAction };
