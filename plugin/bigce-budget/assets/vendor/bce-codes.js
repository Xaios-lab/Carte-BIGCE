/* BIG CE Budget — solution de repli pour les navigateurs sans BarcodeDetector. */
'use strict';
importScripts('zxing-js.umd.js');
self.onmessage = ({ data: { width, height, data, formats } }) => {
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < gray.length; ++i, j += 4) {
    gray[i] = (77 * data[j] + 150 * data[j + 1] + 29 * data[j + 2]) >> 8;
  }
  const hints = new Map([
    [ZXing.DecodeHintType.TRY_HARDER, true],
    [ZXing.DecodeHintType.POSSIBLE_FORMATS, formats.map(f => ZXing.BarcodeFormat[f.toUpperCase()])]
  ]);
  function read(pixels, w, h) {
    const source = new ZXing.RGBLuminanceSource(pixels, w, h);
    const bitmap = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source));
    try {
      const result = new ZXing.MultiFormatReader().decode(bitmap, hints);
      const value = result.getText();
      if (value) return { format: ZXing.BarcodeFormat[result.getBarcodeFormat()].toLowerCase(), value };
    } catch (_) { /* Un cadre sans code est fréquent. */ }
    return null;
  }
  let result = read(gray, width, height);
  if (!result) {
    // Certains codes 1D sont imprimés à la verticale sur le ticket.
    const rotated = new Uint8ClampedArray(gray.length);
    for (let y = 0, i = 0; y < height; ++y) {
      for (let x = 0; x < width; ++x) rotated[x * height + height - 1 - y] = gray[i++];
    }
    result = read(rotated, height, width);
  }
  self.postMessage(result ? [result] : []);
};
