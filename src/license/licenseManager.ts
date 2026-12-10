const STORAGE_KEY = '3dchess_grosvalet_license_v1';
const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days free trial without CC

export type LicenseTier = 'trial' | 'expired' | 'personal' | 'vip';

export interface LicenseState {
  tier: LicenseTier;
  trialStartedAt: number;
  daysLeft: number;
  code?: string;
  email?: string;
}

interface StoredLicense {
  trialStartedAt: number;
  tier?: 'personal' | 'vip';
  code?: string;
  email?: string;
}

// Verified hash of the exclusive grosvalet.com VIP code
const VIP_CODE_HASH = 'C2500261';

function computeFnvHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function computeChecksum(partA: string): string {
  // Deterministic 4-char hex-like checksum derived from seed + grosvalet salt
  const salt = 'GROSVALET3DCHESS';
  let hash = 2166136261;
  const input = `${partA}-${salt}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

export function generatePersonalCode(seedEmail?: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let seed = Date.now() ^ Math.floor(Math.random() * 0xffffff);
  if (seedEmail) {
    for (let i = 0; i < seedEmail.length; i++) {
      seed = (seed * 31 + seedEmail.charCodeAt(i)) >>> 0;
    }
  }
  let partA = '';
  for (let i = 0; i < 4; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    partA += alphabet[seed % alphabet.length];
  }
  const checksum = computeChecksum(partA);
  return `3DC-${partA}-${checksum}`;
}

export function isValidPersonalCode(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase();
  const match = /^3DC-([A-Z0-9]{4})-([0-9A-F]{4})$/.exec(cleaned);
  if (!match) return false;
  const [, partA, partB] = match;
  return computeChecksum(partA) === partB;
}

export function isValidVipCode(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return false;
  return computeFnvHash(`${cleaned}-GROSVALET-VIP`) === VIP_CODE_HASH;
}

function readStorage(): StoredLicense {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredLicense;
      if (typeof parsed.trialStartedAt === 'number' && parsed.trialStartedAt > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
  const initial: StoredLicense = { trialStartedAt: Date.now() };
  saveStorage(initial);
  return initial;
}

function saveStorage(data: StoredLicense): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage write errors
  }
}

export function getLicenseState(): LicenseState {
  const stored = readStorage();
  if (stored.tier === 'vip' && stored.code) {
    return {
      tier: 'vip',
      trialStartedAt: stored.trialStartedAt,
      daysLeft: 0,
      code: stored.code,
      email: stored.email,
    };
  }
  if (stored.tier === 'personal' && stored.code) {
    return {
      tier: 'personal',
      trialStartedAt: stored.trialStartedAt,
      daysLeft: 0,
      code: stored.code,
      email: stored.email,
    };
  }

  const elapsed = Math.max(0, Date.now() - stored.trialStartedAt);
  const remainingMs = TRIAL_DURATION_MS - elapsed;
  if (remainingMs > 0) {
    const daysLeft = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
    return {
      tier: 'trial',
      trialStartedAt: stored.trialStartedAt,
      daysLeft,
    };
  }

  return {
    tier: 'expired',
    trialStartedAt: stored.trialStartedAt,
    daysLeft: 0,
  };
}

export function activateCode(rawCode: string): { ok: boolean; kind?: 'personal' | 'vip'; state: LicenseState } {
  const cleaned = rawCode.trim().toUpperCase();
  const stored = readStorage();

  if (isValidVipCode(cleaned)) {
    const updated: StoredLicense = {
      ...stored,
      tier: 'vip',
      code: cleaned,
    };
    saveStorage(updated);
    return { ok: true, kind: 'vip', state: getLicenseState() };
  }

  if (isValidPersonalCode(cleaned)) {
    const updated: StoredLicense = {
      ...stored,
      tier: 'personal',
      code: cleaned,
    };
    saveStorage(updated);
    return { ok: true, kind: 'personal', state: getLicenseState() };
  }

  return { ok: false, state: getLicenseState() };
}

export function completeOneTimePurchase(email: string): { code: string; state: LicenseState } {
  const code = generatePersonalCode(email);
  const stored = readStorage();
  saveStorage({
    ...stored,
    tier: 'personal',
    code,
    email: email.trim() || undefined,
  });
  return { code, state: getLicenseState() };
}
