// Pure-JS Animated GIF89a Encoder with 256-color quantization and LZW compression

function buildPalette() {
  // Standard 6x6x6 RGB web cube (216 colors) + 40 grayscale shades = 256 colors
  const palette = new Uint8Array(256 * 3);
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx++] = Math.round((r * 255) / 5);
        palette[idx++] = Math.round((g * 255) / 5);
        palette[idx++] = Math.round((b * 255) / 5);
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i * 255) / 39);
    palette[idx++] = v;
    palette[idx++] = v;
    palette[idx++] = v;
  }
  return palette;
}

const GLOBAL_PALETTE = buildPalette();

function quantizeRGBA(rgba, width, height) {
  const len = width * height;
  const indexed = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    const o = i * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    const ri = Math.round((r * 5) / 255);
    const gi = Math.round((g * 5) / 255);
    const bi = Math.round((b * 5) / 255);
    indexed[i] = ri * 36 + gi * 6 + bi;
  }
  return indexed;
}

function lzwEncode(minCodeSize, indexedPixels) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const out = [];

  let curByte = 0;
  let curBit = 0;
  const writeBits = (code, bitLen) => {
    curByte |= code << curBit;
    curBit += bitLen;
    while (curBit >= 8) {
      out.push(curByte & 0xff);
      curByte >>= 8;
      curBit -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map();

  const resetDict = () => {
    dict = new Map();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  writeBits(clearCode, codeSize);
  let prefix = indexedPixels[0];

  for (let i = 1; i < indexedPixels.length; i++) {
    const k = indexedPixels[i];
    const key = (prefix << 8) | k;
    const existing = dict.get(key);
    if (existing !== undefined) {
      prefix = existing;
    } else {
      writeBits(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) {
          codeSize++;
        }
      } else {
        writeBits(clearCode, codeSize);
        resetDict();
      }
      prefix = k;
    }
  }

  writeBits(prefix, codeSize);
  writeBits(eoiCode, codeSize);
  if (curBit > 0) out.push(curByte & 0xff);

  return out;
}

export function encodeFramesToGif(imageDataList, width, height, delayMs = 100) {
  if (!imageDataList || imageDataList.length === 0) {
    throw new Error('No frames provided to encode GIF.');
  }

  const bytes = [];
  const pushStr = (s) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header: GIF89a
  pushStr('GIF89a');

  // Logical Screen Descriptor
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7); // Global Color Table flag=1, color res=7, sort=0, size=7 (256 colors)
  bytes.push(0x00); // Background color index
  bytes.push(0x00); // Pixel aspect ratio

  // Global Color Table (256 * 3 = 768 bytes)
  for (let i = 0; i < GLOBAL_PALETTE.length; i++) {
    bytes.push(GLOBAL_PALETTE[i]);
  }

  // Netscape 2.0 Application Extension for infinite looping
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01);
  pushU16(0); // Loop forever
  bytes.push(0x00);

  const delayCs = Math.max(2, Math.round(delayMs / 10));

  for (const frameData of imageDataList) {
    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04);
    bytes.push(0x04); // Disposal method 1
    pushU16(delayCs);
    bytes.push(0x00); // Transparent color index (unused)
    bytes.push(0x00);

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00); // No local color table

    // LZW Minimum Code Size = 8
    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const indexed = quantizeRGBA(frameData.data, width, height);
    const compressed = lzwEncode(minCodeSize, indexed);

    // Write sub-blocks of up to 255 bytes
    for (let i = 0; i < compressed.length; i += 255) {
      const chunkLen = Math.min(255, compressed.length - i);
      bytes.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) {
        bytes.push(compressed[i + j]);
      }
    }
    bytes.push(0x00); // Block terminator
  }

  // GIF Trailer
  bytes.push(0x3b);

  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
