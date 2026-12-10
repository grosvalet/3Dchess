export type Language = 'fr' | 'en';
export type GameMode = 'ai' | 'pvp';
export type Difficulty = 1 | 2 | 3;
export type BoardTheme = 'walnut' | 'marble' | 'emerald';
export type CameraPreset = 'white' | 'black' | 'top' | 'cinema';

export interface Translations {
  appName: string;
  brandUrl: string;
  // Status
  whiteTurn: string;
  blackTurn: string;
  aiThinking: string;
  check: string;
  checkmateWhiteWins: string;
  checkmateBlackWins: string;
  stalemate: string;
  draw: string;
  moveLabel: string;
  // Controls
  modeAi: string;
  modePvp: string;
  diffEasy: string;
  diffMedium: string;
  diffHard: string;
  camWhite: string;
  camBlack: string;
  camTop: string;
  camCinema: string;
  themeWalnut: string;
  themeMarble: string;
  themeEmerald: string;
  undo: string;
  newGame: string;
  history: string;
  piecesGuide: string;
  soundOn: string;
  soundOff: string;
  hideControls: string;
  showControls: string;
  autoFlip: string;
  // Piece names & reactions
  pieces: {
    p: { name: string; reaction: string };
    n: { name: string; reaction: string };
    r: { name: string; reaction: string };
    b: { name: string; reaction: string };
    q: { name: string; reaction: string };
    k: { name: string; reaction: string };
  };
  testPieceHint: string;
  testAllPieces: string;
  noMovesYet: string;
  whiteCol: string;
  blackCol: string;
  capturedByWhite: string;
  capturedByBlack: string;
  // Promotion
  promotionTitle: string;
  promotionSubtitle: string;
  // License & Trial
  trialBadge: (days: number) => string;
  trialBadgeShort: (days: number) => string;
  trialExpiredBadge: string;
  licensedBadge: string;
  licensedBadgeShort: string;
  vipBadge: string;
  licenseModalTitle: string;
  licenseModalSubtitle: string;
  trialActiveTitle: (days: number) => string;
  trialActiveDesc: string;
  trialExpiredTitle: string;
  trialExpiredDesc: string;
  licenseActiveTitle: string;
  licenseActiveDesc: (code: string) => string;
  vipActiveTitle: string;
  vipActiveDesc: (code: string) => string;
  buyOnceTitle: string;
  buyOncePrice: string;
  buyOnceDesc: string;
  buyOnceCta: string;
  buyOnceEmailLabel: string;
  buyOnceEmailPlaceholder: string;
  buyOnceSuccess: string;
  personalCodeTitle: string;
  personalCodePlaceholder: string;
  personalCodeCta: string;
  vipCodeTitle: string;
  vipCodePlaceholder: string;
  vipCodeCta: string;
  codeInvalid: string;
  codeActivated: string;
  vipActivated: string;
  vipThemeLocked: string;
  close: string;
  copyCode: string;
  copied: string;
  continueTrial: string;
  cloudflareReady: string;
  // Game over
  playAgain: string;
  reviewBoard: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  fr: {
    appName: '3Dchess',
    brandUrl: 'grosvalet.com',
    whiteTurn: 'Trait aux Blancs',
    blackTurn: 'Trait aux Noirs',
    aiThinking: "L'ordinateur réfléchit…",
    check: 'Échec',
    checkmateWhiteWins: 'Échec et mat · Victoire des Blancs',
    checkmateBlackWins: 'Échec et mat · Victoire des Noirs',
    stalemate: 'Pat · Partie nulle',
    draw: 'Partie nulle',
    moveLabel: 'Coup',
    modeAi: 'Contre IA',
    modePvp: '2 Joueurs',
    diffEasy: 'Facile',
    diffMedium: 'Moyen',
    diffHard: 'Difficile',
    camWhite: 'Blancs',
    camBlack: 'Noirs',
    camTop: 'Dessus',
    camCinema: 'Libre',
    themeWalnut: 'Noyer',
    themeMarble: 'Marbre',
    themeEmerald: 'Émeraude',
    undo: 'Annuler',
    newGame: 'Nouvelle',
    history: 'Coups',
    piecesGuide: 'Pièces & Sons',
    soundOn: 'Son activé',
    soundOff: 'Son coupé',
    hideControls: 'Masquer les contrôles',
    showControls: 'Afficher les contrôles',
    autoFlip: 'Pivoter',
    pieces: {
      p: {
        name: 'Pion',
        reaction: 'Pas net et soldatesque au garde-à-vous',
      },
      n: {
        name: 'Cavalier',
        reaction: 'Se cabre avec panache et hennit',
      },
      r: {
        name: 'Tour',
        reaction: 'Grondement de pierre, briques qui bougent et se replacent',
      },
      b: {
        name: 'Fou',
        reaction: 'Rire idiot en se tapant la tête',
      },
      q: {
        name: 'Reine',
        reaction: 'Soupir sensuel, sa robe ondule dans le vent',
      },
      k: {
        name: 'Roi',
        reaction: 'Grognement sourd et couronne en mouvement',
      },
    },
    testPieceHint: 'Touchez une pièce sur le plateau ou ci-dessous pour la voir et l’entendre réagir.',
    testAllPieces: 'Démo sonore',
    noMovesYet: 'Aucun coup joué. Touchez une pièce blanche pour commencer.',
    whiteCol: 'Blancs',
    blackCol: 'Noirs',
    capturedByWhite: 'Prises Blancs',
    capturedByBlack: 'Prises Noirs',
    promotionTitle: 'Promotion du pion',
    promotionSubtitle: 'Choisissez la pièce qui remplace votre pion.',
    trialBadge: (days) => `Essai gratuit · ${days}j`,
    trialBadgeShort: (days) => `Essai ${days}j`,
    trialExpiredBadge: 'Expiré',
    licensedBadge: 'Licence complète',
    licensedBadgeShort: 'Licence',
    vipBadge: 'VIP',
    licenseModalTitle: 'Licence 3Dchess',
    licenseModalSubtitle: 'Édité par grosvalet.com · Compatible Cloudflare Pages',
    trialActiveTitle: (days) => `Essai gratuit actif — ${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}`,
    trialActiveDesc: '7 jours complets sans carte bancaire. Profitez de tous les niveaux IA et des réactions 3D.',
    trialExpiredTitle: 'Votre essai gratuit de 7 jours est terminé',
    trialExpiredDesc: 'Débloquez 3Dchess à vie avec un paiement unique ou saisissez votre code personnel / VIP.',
    licenseActiveTitle: 'Licence personnelle active à vie',
    licenseActiveDesc: (code) => `Code enregistré : ${code}. Merci pour votre soutien à grosvalet.com.`,
    vipActiveTitle: 'Statut VIP illimité activé',
    vipActiveDesc: (code) => `Code VIP : ${code}. Accès complet à vie + plateau royal Émeraude débloqué.`,
    buyOnceTitle: 'Paiement unique à vie',
    buyOncePrice: '9 € / 9 $',
    buyOnceDesc: 'Sans abonnement. Recevez immédiatement votre code personnel 3Dchess.',
    buyOnceCta: 'Obtenir mon code — 9 €',
    buyOnceEmailLabel: 'Votre e-mail pour générer le reçu & code personnel',
    buyOnceEmailPlaceholder: 'vous@exemple.fr',
    buyOnceSuccess: 'Paiement validé ! Votre code personnel a été activé et sauvegardé.',
    personalCodeTitle: 'Activer un code personnel',
    personalCodePlaceholder: 'Ex: 3DC-7F4A-9B2E',
    personalCodeCta: 'Valider le code',
    vipCodeTitle: 'Accès Code VIP',
    vipCodePlaceholder: 'Saisir votre code VIP',
    vipCodeCta: 'Activer VIP',
    codeInvalid: 'Code non reconnu. Vérifiez le format (ex. 3DC-XXXX-XXXX) ou votre code VIP.',
    codeActivated: 'Licence personnelle activée à vie.',
    vipActivated: 'Accès VIP activé ! Tous les plateaux et modes sont débloqués.',
    vipThemeLocked: 'Débloqué avec la licence complète ou un code VIP',
    close: 'Fermer',
    copyCode: 'Copier le code',
    copied: 'Copié',
    continueTrial: 'Continuer l’essai gratuit',
    cloudflareReady: 'Application 100 % autonome, rapide et compatible Cloudflare Pages.',
    playAgain: 'Rejouer',
    reviewBoard: 'Observer le plateau',
  },
  en: {
    appName: '3Dchess',
    brandUrl: 'grosvalet.com',
    whiteTurn: 'White to move',
    blackTurn: 'Black to move',
    aiThinking: 'Computer is thinking…',
    check: 'Check',
    checkmateWhiteWins: 'Checkmate · White wins',
    checkmateBlackWins: 'Checkmate · Black wins',
    stalemate: 'Stalemate · Draw',
    draw: 'Draw',
    moveLabel: 'Move',
    modeAi: 'vs AI',
    modePvp: '2 Players',
    diffEasy: 'Easy',
    diffMedium: 'Medium',
    diffHard: 'Hard',
    camWhite: 'White',
    camBlack: 'Black',
    camTop: 'Top',
    camCinema: 'Free',
    themeWalnut: 'Walnut',
    themeMarble: 'Marble',
    themeEmerald: 'Emerald',
    undo: 'Undo',
    newGame: 'New Game',
    history: 'Moves',
    piecesGuide: 'Pieces & Audio',
    soundOn: 'Sound on',
    soundOff: 'Sound muted',
    hideControls: 'Hide controls',
    showControls: 'Show controls',
    autoFlip: 'Auto-flip',
    pieces: {
      p: {
        name: 'Pawn',
        reaction: 'Crisp, soldierly marching footsteps',
      },
      n: {
        name: 'Knight',
        reaction: 'Rears up proudly and neighs',
      },
      r: {
        name: 'Rook',
        reaction: 'Stone rumble with bricks shifting and snapping back',
      },
      b: {
        name: 'Bishop',
        reaction: 'Goofy laugh while slapping its own head',
      },
      q: {
        name: 'Queen',
        reaction: 'Sensual sigh as her gown ripples in the wind',
      },
      k: {
        name: 'King',
        reaction: 'Deep muffled growl while his crown shifts',
      },
    },
    testPieceHint: 'Tap any piece on the board or below to trigger its 3D animation and sound.',
    testAllPieces: 'Audio demo',
    noMovesYet: 'No moves yet. Tap a white piece to begin.',
    whiteCol: 'White',
    blackCol: 'Black',
    capturedByWhite: 'White captures',
    capturedByBlack: 'Black captures',
    promotionTitle: 'Pawn Promotion',
    promotionSubtitle: 'Choose the piece to promote your pawn.',
    trialBadge: (days) => `Free trial · ${days}d`,
    trialBadgeShort: (days) => `Trial ${days}d`,
    trialExpiredBadge: 'Expired',
    licensedBadge: 'Full License',
    licensedBadgeShort: 'Pro',
    vipBadge: 'VIP',
    licenseModalTitle: '3Dchess License',
    licenseModalSubtitle: 'Published by grosvalet.com · Cloudflare Pages Ready',
    trialActiveTitle: (days) => `Free trial active — ${days} day${days > 1 ? 's' : ''} left`,
    trialActiveDesc: 'Full 7-day trial with no credit card required. Enjoy all AI levels and 3D reactions.',
    trialExpiredTitle: 'Your 7-day free trial has ended',
    trialExpiredDesc: 'Unlock 3Dchess forever with a single payment or enter your personal / VIP code.',
    licenseActiveTitle: 'Lifetime Personal License Active',
    licenseActiveDesc: (code) => `Registered code: ${code}. Thank you for supporting grosvalet.com.`,
    vipActiveTitle: 'Unlimited VIP Access Active',
    vipActiveDesc: (code) => `VIP code: ${code}. Full lifetime access + Royal Emerald board unlocked.`,
    buyOnceTitle: 'One-Time Lifetime Payment',
    buyOncePrice: '$9 / €9',
    buyOnceDesc: 'No subscription. Receive your personal 3Dchess unlock code immediately.',
    buyOnceCta: 'Get my code — $9',
    buyOnceEmailLabel: 'Your email to issue your receipt & personal code',
    buyOnceEmailPlaceholder: 'you@example.com',
    buyOnceSuccess: 'Payment confirmed! Your personal code has been activated and saved.',
    personalCodeTitle: 'Activate Personal Code',
    personalCodePlaceholder: 'e.g. 3DC-7F4A-9B2E',
    personalCodeCta: 'Activate code',
    vipCodeTitle: 'VIP Code Access',
    vipCodePlaceholder: 'Enter your VIP code',
    vipCodeCta: 'Activate VIP',
    codeInvalid: 'Unrecognized code. Check the format (e.g. 3DC-XXXX-XXXX) or your VIP code.',
    codeActivated: 'Personal lifetime license activated.',
    vipActivated: 'VIP access activated! All boards and modes are unlocked.',
    vipThemeLocked: 'Unlocked with Full License or VIP code',
    close: 'Close',
    copyCode: 'Copy code',
    copied: 'Copied',
    continueTrial: 'Continue free trial',
    cloudflareReady: '100% client-side static build, optimized for Cloudflare Pages.',
    playAgain: 'Play Again',
    reviewBoard: 'Inspect Board',
  },
};
