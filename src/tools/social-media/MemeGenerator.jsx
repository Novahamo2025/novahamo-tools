import { useState, useRef } from 'react';
import { Download, RotateCcw } from 'lucide-react';

export default function MemeGenerator() {
  const [file, setFile] = useState(null);
  const [topText, setTopText] = useState('ONE DOES NOT SIMPLY');
  const [bottomText, setBottomText] = useState('BUILD A FULL-STACK TOOLKIT IN ONE DAY');
  const [fontSize, setFontSize] = useState(48);
  const [resultUrl, setResultUrl] = useState(null);
  const canvasRef = useRef(null);

  const wrapLines = (ctx, text, maxWidth) => {
    const words = text.toUpperCase().split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const generateMeme = async () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => { URL.revokeObjectURL(url); res(i); };
      i.onerror = (err) => { URL.revokeObjectURL(url); rej(err); };
      i.src = url;
    });

    const canvas = canvasRef.current;
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(img, 0, 0);

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(3, fontSize / 10);
    ctx.font = `900 ${fontSize}px Impact, sans-serif`;
    ctx.textAlign = 'center';

    const maxW = canvas.width * 0.92;
    const lineH = fontSize * 1.15;

    if (topText.trim()) {
      const topLines = wrapLines(ctx, topText, maxW);
      topLines.forEach((line, idx) => {
        const y = fontSize + 20 + idx * lineH;
        ctx.strokeText(line, canvas.width / 2, y);
        ctx.fillText(line, canvas.width / 2, y);
      });
    }

    if (bottomText.trim()) {
      const btmLines = wrapLines(ctx, bottomText, maxW);
      btmLines.forEach((line, idx) => {
        const y = canvas.height - 25 - (btmLines.length - 1 - idx) * lineH;
        ctx.strokeText(line, canvas.width / 2, y);
        ctx.fillText(line, canvas.width / 2, y);
      });
    }

    setResultUrl(canvas.toDataURL('image/jpeg', 0.95));
  };

  return (
    <div className="tool-workspace">
      <div className="form-group">
        <label className="form-label">Upload Meme Template / Image</label>
        <input type="file" accept="image/*" className="input-field" onChange={e => { setFile(e.target.files?.[0]); setResultUrl(null); }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-4)' }}>
        <div className="form-group">
          <label className="form-label">Top Text</label>
          <input type="text" className="input-field" value={topText} onChange={e => setTopText(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Bottom Text</label>
          <input type="text" className="input-field" value={bottomText} onChange={e => setBottomText(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Font Size: {fontSize}px</label>
          <input type="range" min={20} max={100} value={fontSize} onChange={e => setFontSize(Number(e.target.value))} style={{ width: '100%' }} />
        </div>
      </div>

      <div className="tool-actions">
        <button className="btn btn-primary" onClick={generateMeme} disabled={!file}>Generate Meme</button>
        <button className="btn btn-ghost" onClick={() => { setFile(null); setResultUrl(null); }}><RotateCcw size={16} /> Reset</button>
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {resultUrl && (
        <div className="tool-result" style={{ textAlign: 'center' }}>
          <img src={resultUrl} alt="Meme Result" style={{ maxWidth: '100%', maxHeight: 450, borderRadius: 'var(--radius-md)' }} />
          <div style={{ marginTop: 'var(--space-4)' }}>
            <button className="btn btn-primary" onClick={() => {
              const a = document.createElement('a');
              a.href = resultUrl;
              a.download = 'meme.jpg';
              a.click();
            }}><Download size={16} /> Download Meme</button>
          </div>
        </div>
      )}
    </div>
  );
}
