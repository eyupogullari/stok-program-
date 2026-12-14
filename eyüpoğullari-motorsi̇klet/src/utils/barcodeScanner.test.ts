import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCameraCapability,
  mapCameraErrorToTurkish,
  normalizeScannedBarcode,
} from './barcodeScanner';

test('normalizeScannedBarcode kontrol karakterlerini ve boşlukları temizler', () => {
  assert.equal(normalizeScannedBarcode('  8691234567890\r\n '), '8691234567890');
  assert.equal(normalizeScannedBarcode('\u200B8690001122334\t'), '8690001122334');
});

test('detectCameraCapability HTTPS veya localhost üzerinde canlı kamera modunu seçer', () => {
  const httpsCap = detectCameraCapability({
    isSecureContext: true,
    hasMediaDevices: true,
    hasGetUserMedia: true,
    protocol: 'https:',
    hostname: 'servis.eyupogullari.com',
  });
  assert.equal(httpsCap.mode, 'live');
  assert.equal(httpsCap.reason, 'supported');

  const localhostCap = detectCameraCapability({
    isSecureContext: true,
    hasMediaDevices: true,
    hasGetUserMedia: true,
    protocol: 'http:',
    hostname: 'localhost',
  });
  assert.equal(localhostCap.mode, 'live');
});

test('detectCameraCapability telefonun http://192.168.x.x:3000 LAN bağlantısında fotoğraf yakalama moduna geçer', () => {
  const lanCap = detectCameraCapability({
    isSecureContext: false,
    hasMediaDevices: false,
    hasGetUserMedia: false,
    protocol: 'http:',
    hostname: '192.168.1.45',
  });
  assert.equal(lanCap.mode, 'capture-only');
  assert.equal(lanCap.reason, 'insecure-lan-http');
  assert.match(lanCap.description, /http:\/\//);
});

test('mapCameraErrorToTurkish izin reddinde anlaşılır Türkçe yönlendirme üretir', () => {
  const denied = mapCameraErrorToTurkish('NotAllowedError', true);
  assert.match(denied, /izni|izin/i);
  assert.match(denied, /Çek & Oku/i);

  const notFound = mapCameraErrorToTurkish('NotFoundError', true);
  assert.match(notFound, /kamera bulunamadı/i);

  const insecure = mapCameraErrorToTurkish('SecurityError', false);
  assert.match(insecure, /HTTPS/i);
});
