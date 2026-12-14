import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBarcodeBars, getLabelDimensions } from './barcode';

test('Etiket boyutları seçilen boyuta göre otomatik ölçeklenir', () => {
  const small = getLabelDimensions('40x20');
  const standard = getLabelDimensions('50x30');
  const large = getLabelDimensions('80x50');

  assert.equal(standard.widthMm, 50);
  assert.equal(standard.heightMm, 30);
  assert.ok(small.barcodeHeightPx < standard.barcodeHeightPx);
  assert.ok(standard.barcodeHeightPx < large.barcodeHeightPx);
});

test('Barkod üretici geçerli ve deterministik çubuk deseni döndürür', () => {
  const a = generateBarcodeBars('8691234567890');
  const b = generateBarcodeBars('8691234567890');
  assert.deepEqual(a, b);
  assert.ok(a.bars.length > 20);
  assert.ok(a.totalWidth > 50);
});
