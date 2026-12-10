import { Volume2, X } from 'lucide-react';
import type { Move, PieceSymbol } from 'chess.js';
import type { Translations } from '../i18n/translations';

export type DockDrawerTab = 'pieces' | 'history' | null;

interface DockPanelModalProps {
  tab: DockDrawerTab;
  t: Translations;
  history: Move[];
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  onTriggerPieceDemo: (type: PieceSymbol) => void;
  onPlayAllDemo: () => void;
  onClose: () => void;
}

const PIECE_ORDER: Array<{ type: PieceSymbol; glyph: string }> = [
  { type: 'p', glyph: '♙' },
  { type: 'n', glyph: '♘' },
  { type: 'r', glyph: '♖' },
  { type: 'b', glyph: '♗' },
  { type: 'q', glyph: '♕' },
  { type: 'k', glyph: '♔' },
];

const CAPTURE_GLYPHS_WHITE: Record<PieceSymbol, string> = {
  p: '♟',
  n: '♞',
  b: '♝',
  r: '♜',
  q: '♛',
  k: '♚',
};

const CAPTURE_GLYPHS_BLACK: Record<PieceSymbol, string> = {
  p: '♙',
  n: '♘',
  b: '♗',
  r: '♖',
  q: '♕',
  k: '♔',
};

export function DockPanelModal({
  tab,
  t,
  history,
  capturedByWhite,
  capturedByBlack,
  onTriggerPieceDemo,
  onPlayAllDemo,
  onClose,
}: DockPanelModalProps) {
  if (!tab) return null;

  // Group move history into full-move pairs (1. e4 e5)
  const pairs: Array<{ num: number; white: string; black?: string }> = [];
  for (let i = 0; i < history.length; i += 2) {
    pairs.push({
      num: Math.floor(i / 2) + 1,
      white: history[i].san,
      black: history[i + 1]?.san,
    });
  }

  return (
    <div className="absolute top-3 lg:top-auto lg:bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(680px,94vw)] rounded-2xl bg-[#111622]/96 border border-[#d9b366]/25 shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <h3 className="font-display text-sm font-bold text-[#f4eee2] whitespace-nowrap">
            {tab === 'pieces' ? t.piecesGuide : t.history}
          </h3>
          {tab === 'pieces' && (
            <button
              type="button"
              onClick={onPlayAllDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#d9b366]/18 hover:bg-[#d9b366]/28 border border-[#d9b366]/35 text-xs font-medium text-[#f1d596] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t.testAllPieces}</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="p-1.5 rounded-lg text-[#9aa5b8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === 'pieces' ? (
        <div className="p-4 space-y-3">
          <p className="text-xs text-[#9ea8ba]">{t.testPieceHint}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {PIECE_ORDER.map(({ type, glyph }) => (
              <button
                key={type}
                type="button"
                onClick={() => onTriggerPieceDemo(type)}
                className="group text-left flex items-start gap-3 p-3 rounded-xl bg-[#181f2f] hover:bg-[#212b40] border border-white/8 hover:border-[#d9b366]/45 transition-colors cursor-pointer"
              >
                <span
                  className="text-2xl leading-none text-[#e5c57f] mt-0.5 shrink-0"
                  aria-hidden="true"
                >
                  {glyph}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-[#f4eee2] group-hover:text-[#f2d695]">
                    {t.pieces[type].name}
                  </span>
                  <span className="block text-[11px] text-[#9aa5b8] leading-snug mt-0.5">
                    {t.pieces[type].reaction}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-3">
          {/* Captured pieces summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#9ea8ba] pb-2 border-b border-white/8">
            <div className="flex items-center gap-2">
              <span>{t.capturedByWhite}:</span>
              <span className="text-base tracking-tight text-[#f4eee2]">
                {capturedByWhite.length > 0
                  ? capturedByWhite.map((p, i) => <span key={i}>{CAPTURE_GLYPHS_WHITE[p]}</span>)
                  : '—'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span>{t.capturedByBlack}:</span>
              <span className="text-base tracking-tight text-[#d9b366]">
                {capturedByBlack.length > 0
                  ? capturedByBlack.map((p, i) => <span key={i}>{CAPTURE_GLYPHS_BLACK[p]}</span>)
                  : '—'}
              </span>
            </div>
          </div>

          {/* Algebraic move list */}
          <div className="max-h-44 overflow-y-auto chess-scroll">
            {pairs.length === 0 ? (
              <p className="text-xs text-[#8f9bb0] py-4 text-center">{t.noMovesYet}</p>
            ) : (
              <table className="w-full text-xs font-mono-tabular">
                <thead>
                  <tr className="text-[#8a95aa] border-b border-white/8">
                    <th className="py-1.5 text-left font-medium w-12">#</th>
                    <th className="py-1.5 text-left font-medium">{t.whiteCol}</th>
                    <th className="py-1.5 text-left font-medium">{t.blackCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {pairs.map((row) => (
                    <tr key={row.num} className="border-b border-white/5 text-[#ebe6da]">
                      <td className="py-1.5 text-[#8a95aa]">{row.num}.</td>
                      <td className="py-1.5 font-medium">{row.white}</td>
                      <td className="py-1.5 font-medium text-[#d4dce8]">{row.black ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
