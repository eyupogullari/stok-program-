import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { buildZipBuffer, crc32 } from './zipBuilder';

test('crc32 bilinen değer için doğru sağlama toplamı üretir', () => {
  assert.equal(crc32(Buffer.from('123456789', 'utf8')), 0xcbf43926);
});

test('buildZipBuffer geçerli PKZIP başlığı ve açılabilir UTF-8 içerik üretir', () => {
  const payload = Buffer.from('EYÜPOĞULLARI KURULUM TEST İÇERİĞİ', 'utf8');
  const zip = buildZipBuffer([
    { name: 'Eyupogullari-Kurulum/test.txt', data: payload },
  ]);

  // Local file header signature PK\x03\x04
  assert.equal(zip.readUInt32LE(0), 0x04034b50);

  // End of central directory signature PK\x05\x06 at tail
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), 1);

  const nameLen = zip.readUInt16LE(26);
  const compSize = zip.readUInt32LE(18);
  const name = zip.subarray(30, 30 + nameLen).toString('utf8');
  assert.equal(name, 'Eyupogullari-Kurulum/test.txt');

  const compressedSlice = zip.subarray(30 + nameLen, 30 + nameLen + compSize);
  const restored = zlib.inflateRawSync(compressedSlice);
  assert.equal(restored.toString('utf8'), payload.toString('utf8'));
});
