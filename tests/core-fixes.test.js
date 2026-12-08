import { describe, it, expect } from 'vitest';
import { encodeFramesToGif } from '../src/utils/gifEncoder.js';
import { audioBufferToWav } from '../src/utils/audioEncoder.js';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';

describe('NovaHamo Tools - Core Engines & Fixes Verification', () => {
  it('encodes RGBA frames into a valid GIF89a binary blob', async () => {
    const w = 16;
    const h = 16;
    const frame1 = { data: new Uint8ClampedArray(w * h * 4).fill(255) };
    const frame2 = { data: new Uint8ClampedArray(w * h * 4).fill(0) };
    const blob = encodeFramesToGif([frame1, frame2], w, h, 100);

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/gif');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const header = String.fromCharCode(...bytes.slice(0, 6));
    expect(header).toBe('GIF89a');
    expect(bytes[bytes.length - 1]).toBe(0x3b); // GIF trailer
  });

  it('encodes an AudioBuffer-like object to valid PCM WAV blob', async () => {
    const mockBuffer = {
      numberOfChannels: 1,
      sampleRate: 8000,
      getChannelData: () => new Float32Array([0, 0.5, -0.5, 0]),
    };
    const wav = audioBufferToWav(mockBuffer);
    expect(wav.type).toBe('audio/wav');
    const bytes = new Uint8Array(await wav.arrayBuffer());
    const riff = String.fromCharCode(...bytes.slice(0, 4));
    const wave = String.fromCharCode(...bytes.slice(8, 12));
    expect(riff).toBe('RIFF');
    expect(wave).toBe('WAVE');
  });

  it('generates real encrypted PDF via jsPDF', () => {
    const doc = new jsPDF({
      encryption: {
        userPassword: 'secret',
        ownerPassword: 'secret',
        userPermissions: ['print'],
      },
    });
    doc.text('Protected test', 10, 10);
    const out = Buffer.from(doc.output('arraybuffer')).toString('latin1');
    expect(out.includes('/Encrypt')).toBe(true);
  });

  it('generates real QR code SVG/DataURL without throwing', async () => {
    const url = await QRCode.toDataURL('https://novahamotechnologies.com');
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('verifies no raw alert() calls remain in src/tools JS handlers', () => {
    const toolsDir = path.resolve(__dirname, '../src/tools');
    const checkDir = (dir) => {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) checkDir(p);
        else if (f.endsWith('.jsx') && f !== 'HTMLPreview.jsx') {
          const content = fs.readFileSync(p, 'utf8');
          expect(/\balert\s*\(/.test(content), `Unexpected alert() in ${p}`).toBe(false);
        }
      }
    };
    checkDir(toolsDir);
  });

  it('verifies all pdfjs-dist tools use bundled local worker instead of external CDN', () => {
    const toolsDir = path.resolve(__dirname, '../src/tools');
    const checkDir = (dir) => {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) checkDir(p);
        else if (f.endsWith('.jsx')) {
          const content = fs.readFileSync(p, 'utf8');
          expect(content.includes('cdnjs.cloudflare.com/ajax/libs/pdf.js'), `External pdfjs CDN in ${p}`).toBe(false);
        }
      }
    };
    checkDir(toolsDir);
  });

  it('verifies no duplicate ref attributes in tool JSX', () => {
    const toolsDir = path.resolve(__dirname, '../src/tools');
    const checkDir = (dir) => {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) checkDir(p);
        else if (f.endsWith('.jsx')) {
          const content = fs.readFileSync(p, 'utf8');
          const refs = [...content.matchAll(/ref=\{([a-zA-Z0-9_]+)\}/g)].map(m => m[1]);
          const counts = {};
          for (const r of refs) counts[r] = (counts[r] || 0) + 1;
          const dupes = Object.entries(counts).filter(([, cnt]) => cnt > 1);
          expect(dupes, `Duplicate refs in ${p}`).toEqual([]);
        }
      }
    };
    checkDir(toolsDir);
  });

  it('verifies no unclickable div.upload-area without onClick remains', () => {
    const toolsDir = path.resolve(__dirname, '../src/tools');
    const checkDir = (dir) => {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) checkDir(p);
        else if (f.endsWith('.jsx')) {
          const content = fs.readFileSync(p, 'utf8');
          const hasDiv = /<div[^>]*className=["'][^"']*upload-area/.test(content);
          const hasOnClick = /<div[^>]*className=["'][^"']*upload-area[^>]*onClick/.test(content);
          expect(hasDiv && !hasOnClick, `Unclickable div.upload-area in ${p}`).toBe(false);
        }
      }
    };
    checkDir(toolsDir);
  });
});
