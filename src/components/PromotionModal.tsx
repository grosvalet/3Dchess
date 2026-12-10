import type { Color, PieceSymbol } from 'chess.js';
import type { Translations } from '../i18n/translations';

interface PromotionModalProps {
  open: boolean;
  color: Color;
  t: Translations;
  onSelect: (piece: Exclude<PieceSymbol, 'p' | 'k'>) => void;
}

const OPTIONS: Array<{ type: Exclude<PieceSymbol, 'p' | 'k'>; whiteGlyph: string; blackGlyph: string }> = [
  { type: 'q', whiteGlyph: '♕', blackGlyph: '♛' },
  { type: 'r', whiteGlyph: '♖', blackGlyph: '♜' },
  { type: 'b', whiteGlyph: '♗', blackGlyph: '♝' },
  { type: 'n', whiteGlyph: '♘', blackGlyph: '♞' },
];

export function PromotionModal({ open, color, t, onSelect }: PromotionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#131824] border border-[#d9b366]/30 p-6 shadow-2xl space-y-4 text-center">
        <div>
          <h3 className="font-display text-lg font-bold text-[#f4eee2]">{t.promotionTitle}</h3>
          <p className="text-xs text-[#9ea8ba] mt-1">{t.promotionSubtitle}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {OPTIONS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onSelect(opt.type)}
              className="flex flex-col items-center justify-center gap-1.5 py-4 px-3 rounded-xl bg-[#1a2131] hover:bg-[#242e45] border border-white/10 hover:border-[#d9b366]/50 transition-colors cursor-pointer"
            >
              <span className="text-3xl leading-none text-[#f4eee2]" aria-hidden="true">
                {color === 'w' ? opt.whiteGlyph : opt.blackGlyph}
              </span>
              <span className="text-xs font-semibold text-[#e6d5b2]">
                {t.pieces[opt.type].name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
