import { Chess, type Move, type PieceSymbol, type Color } from 'chess.js';
import type { Difficulty } from '../i18n/translations';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 12, 22, 32, 32, 22, 12, 12,
  6, 6, 12, 27, 27, 12, 6, 6,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -22, -22, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -30, 5, 12, 16, 16, 12, 5, -30,
  -30, 5, 16, 22, 22, 16, 5, -30,
  -30, 0, 16, 22, 22, 16, 0, -30,
  -30, 5, 12, 16, 16, 12, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 8, 14, 14, 8, 6, -10,
  -10, 0, 12, 14, 14, 12, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 8, 0, 0, 0, 0, 8, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  6, 12, 12, 12, 12, 12, 12, 6,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 4, 8, 8, 4, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 6, 6, 6, 6, 0, -10,
  -5, 0, 6, 8, 8, 6, 0, -5,
  0, 0, 6, 8, 8, 6, 0, -5,
  -10, 5, 6, 6, 6, 6, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 32, 12, 0, 0, 12, 32, 20,
];

const PST: Record<PieceSymbol, number[]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_MID_PST,
};

function evaluateBoard(game: Chess, aiColor: Color): number {
  if (game.isCheckmate()) {
    return game.turn() === aiColor ? -99999 : 99999;
  }
  if (game.isDraw() || game.isStalemate()) {
    return 0;
  }

  const board = game.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = PIECE_VALUES[piece.type];
      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      const positional = PST[piece.type][idx];
      const val = base + positional;
      score += piece.color === aiColor ? val : -val;
    }
  }

  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    let scoreA = 0;
    let scoreB = 0;
    if (a.captured) {
      scoreA += 10 * PIECE_VALUES[a.captured] - PIECE_VALUES[a.piece];
    }
    if (b.captured) {
      scoreB += 10 * PIECE_VALUES[b.captured] - PIECE_VALUES[b.piece];
    }
    if (a.promotion) scoreA += PIECE_VALUES[a.promotion];
    if (b.promotion) scoreB += PIECE_VALUES[b.promotion];
    if (a.san.includes('+')) scoreA += 45;
    if (b.san.includes('+')) scoreB += 45;
    return scoreB - scoreA;
  });
}

function alphabeta(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiColor: Color,
  nodes: { count: number; limit: number }
): number {
  nodes.count++;
  if (depth === 0 || game.isGameOver() || nodes.count >= nodes.limit) {
    return evaluateBoard(game, aiColor);
  }

  const moves = orderMoves(game.moves({ verbose: true }));

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      game.move(move);
      const val = alphabeta(game, depth - 1, alpha, beta, false, aiColor, nodes);
      game.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      game.move(move);
      const val = alphabeta(game, depth - 1, alpha, beta, true, aiColor, nodes);
      game.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function computeBestMove(fen: string, difficulty: Difficulty): Move | null {
  const game = new Chess(fen);
  const aiColor = game.turn();
  const legalMoves = orderMoves(game.moves({ verbose: true }));
  if (legalMoves.length === 0) return null;

  // Level 1 (Easy): Depth 1 with playful human-like noise so beginners can win
  if (difficulty === 1) {
    const scored = legalMoves.map((move) => {
      game.move(move);
      const val = evaluateBoard(game, aiColor) + (Math.random() * 140 - 70);
      game.undo();
      return { move, val };
    });
    scored.sort((a, b) => b.val - a.val);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }

  // Level 2 (Medium): Depth 2 alpha-beta with tiny variety
  // Level 3 (Hard): Depth 3 alpha-beta with strict tactical accuracy
  const depth = difficulty === 2 ? 2 : 3;
  const nodeLimit = difficulty === 2 ? 6000 : 18000;
  const jitter = difficulty === 2 ? 18 : 4;

  const nodes = { count: 0, limit: nodeLimit };
  let bestMove = legalMoves[0];
  let bestVal = -Infinity;

  for (const move of legalMoves) {
    game.move(move);
    let val: number;
    if (game.isCheckmate()) {
      game.undo();
      return move;
    }
    val = alphabeta(game, depth - 1, -Infinity, Infinity, false, aiColor, nodes);
    game.undo();

    const adjusted = val + (Math.random() * jitter - jitter / 2);
    if (adjusted > bestVal) {
      bestVal = adjusted;
      bestMove = move;
    }
  }

  return bestMove;
}
