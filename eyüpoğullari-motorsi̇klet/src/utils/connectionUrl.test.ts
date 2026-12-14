import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTechnicianInviteMessage,
  buildTechnicianWhatsAppInviteUrl,
  resolveShareableAppUrl,
} from './connectionUrl';

test('resolveShareableAppUrl yerel PC localhost üzerinden açıldığında LAN Wi-Fi adresini tercih eder', () => {
  const url = resolveShareableAppUrl('http://localhost:3000', {
    port: 3000,
    localUrls: ['http://192.168.1.45:3000'],
  });
  assert.equal(url, 'http://192.168.1.45:3000');
});

test('resolveShareableAppUrl uzak/bulut adresinden açıldığında mevcut adresi korur', () => {
  const url = resolveShareableAppUrl('https://servis.eyupogullari.com/', {
    port: 3000,
    localUrls: ['http://192.168.1.45:3000'],
  });
  assert.equal(url, 'https://servis.eyupogullari.com');
});

test('buildTechnicianWhatsAppInviteUrl kayıtlı numaraya bağlantı linki, kod ve şifreyi ekler', () => {
  const msg = buildTechnicianInviteMessage({
    name: 'Ahmet Usta',
    code: 'TEK01',
    password: '4321',
    appUrl: 'http://192.168.1.45:3000',
  });
  assert.match(msg, /http:\/\/192\.168\.1\.45:3000/);
  assert.match(msg, /TEK01/);
  assert.match(msg, /4321/);

  const waUrl = buildTechnicianWhatsAppInviteUrl('0532 111 22 33', {
    name: 'Ahmet Usta',
    code: 'TEK01',
    password: '4321',
    appUrl: 'http://192.168.1.45:3000',
  });
  assert.ok(waUrl.startsWith('https://wa.me/905321112233?text='));
  assert.ok(decodeURIComponent(waUrl).includes('http://192.168.1.45:3000'));
});
