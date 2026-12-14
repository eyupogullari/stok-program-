export const RECOVERY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function normalizeRecoveryKey(input: string): string {
  return String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function formatRecoveryKeyFromChars(raw12Chars: string): string {
  const clean = normalizeRecoveryKey(raw12Chars).replace(/^EYUP/, '').slice(0, 12);
  if (clean.length < 12) {
    return clean;
  }
  return `EYUP-${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
}

export function canPerformOneTimeInitialPatronSetup(params: {
  patronExists: boolean;
  hasRecoveryKey: boolean;
  oneTimeSetupCompleted: boolean;
  setupLockedByInstall: boolean;
}): boolean {
  return (
    params.patronExists &&
    !params.hasRecoveryKey &&
    !params.oneTimeSetupCompleted &&
    !params.setupLockedByInstall
  );
}
