import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPerformOneTimeInitialPatronSetup,
  formatRecoveryKeyFromChars,
  normalizeRecoveryKey,
} from './recovery';

test('normalizeRecoveryKey büyük/küçük harf, boşluk ve tireleri temizler', () => {
  assert.equal(normalizeRecoveryKey('eyup-ab34-cd56-ef78'), 'EYUPAB34CD56EF78');
  assert.equal(normalizeRecoveryKey(' EYUP AB34 CD56 EF78 '), 'EYUPAB34CD56EF78');
});

test('formatRecoveryKeyFromChars 12 karakteri okunaklı EYUP-XXXX-XXXX-XXXX biçimine çevirir', () => {
  assert.equal(formatRecoveryKeyFromChars('ab34cd56ef78'), 'EYUP-AB34-CD56-EF78');
  assert.equal(formatRecoveryKeyFromChars('EYUPab34cd56ef78'), 'EYUP-AB34-CD56-EF78');
});

test('canPerformOneTimeInitialPatronSetup yalnızca ilk kurulum öncesi anahtarsız hesapta bir kez izin verir', () => {
  assert.equal(
    canPerformOneTimeInitialPatronSetup({
      patronExists: true,
      hasRecoveryKey: false,
      oneTimeSetupCompleted: false,
      setupLockedByInstall: false,
    }),
    true
  );

  assert.equal(
    canPerformOneTimeInitialPatronSetup({
      patronExists: true,
      hasRecoveryKey: true,
      oneTimeSetupCompleted: false,
      setupLockedByInstall: false,
    }),
    false
  );

  assert.equal(
    canPerformOneTimeInitialPatronSetup({
      patronExists: true,
      hasRecoveryKey: false,
      oneTimeSetupCompleted: true,
      setupLockedByInstall: false,
    }),
    false
  );

  assert.equal(
    canPerformOneTimeInitialPatronSetup({
      patronExists: true,
      hasRecoveryKey: false,
      oneTimeSetupCompleted: false,
      setupLockedByInstall: true,
    }),
    false
  );
});
