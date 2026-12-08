import { useState, useEffect } from 'react';
import { Unlock, Download, RotateCcw, AlertTriangle } from 'lucide-react';
import { jsPDF } from 'jspdf';
import pdfjsLib from '../../utils/pdfWorker';

export default function PDFUnlocker() {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const unlockPDF = async () => {
    setError('');
    if (!file || !password) return;
    setLoading(true);
    setProgress(0);

    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer, password }).promise;
      const totalPages = pdf.numPages;

      let doc = null;

      for (let i = 1; i <= totalPages; i++) {
        const page = await pdf.getPage(i);
        const origViewport = page.getViewport({ scale: 1 });
        const renderViewport = page.getViewport({ scale: 2 });

        const canvas = document.createElement('canvas');
        canvas.width = renderViewport.width;
        canvas.height = renderViewport.height;
        const ctx = canvas.getContext('2d');

        await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
        const imgData = canvas.toDataURL('image/jpeg', 0.92);

        const orientation = origViewport.width > origViewport.height ? 'landscape' : 'portrait';
        if (i === 1) {
          doc = new jsPDF({
            orientation,
            unit: 'pt',
            format: [origViewport.width, origViewport.height],
          });
        } else {
          doc.addPage([origViewport.width, origViewport.height], orientation);
        }

        doc.addImage(imgData, 'JPEG', 0, 0, origViewport.width, origViewport.height);
        setProgress(Math.round((i / totalPages) * 100));
      }

      const pdfBlob = doc.output('blob');
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResultUrl(URL.createObjectURL(pdfBlob));
    } catch (err) {
      if (err?.name === 'PasswordException') {
        setError('Incorrect password for this PDF. Please verify and try again.');
      } else {
        setError(`Failed to unlock PDF: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tool-workspace">
      <div className="notification notification-warning" style={{ marginBottom: 'var(--space-4)' }}>
        <AlertTriangle size={18} style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.8125rem' }}>
          <strong>Authorized Unlock Only:</strong> This tool decrypts password-protected PDFs by applying the authentic password you supply and saving an unprotected copy. We never bypass encryption or crack passwords without authorization.
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Upload Locked PDF</label>
        <input
          type="file"
          accept="application/pdf"
          className="input-field"
          onChange={e => { setFile(e.target.files?.[0]); setResultUrl(null); setError(''); }}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Known Password</label>
        <input
          type="password"
          className="input-field"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Enter the valid password for this PDF..."
        />
      </div>

      <div className="tool-actions">
        <button className="btn btn-primary" onClick={unlockPDF} disabled={!file || !password || loading}>
          <Unlock size={16} /> {loading ? `Decrypting (${progress}%)...` : 'Unlock & Remove Password'}
        </button>
        <button className="btn btn-ghost" onClick={() => { setFile(null); setPassword(''); setResultUrl(null); setError(''); }}>
          <RotateCcw size={16} /> Reset
        </button>
      </div>

      {error && <div className="notification notification-error" style={{ marginTop: 'var(--space-4)' }}>{error}</div>}

      {resultUrl && (
        <div className="tool-result" style={{ textAlign: 'center' }}>
          <div className="notification notification-success" style={{ marginBottom: 'var(--space-4)', display: 'inline-flex' }}>
            Password removed successfully!
          </div>
          <div>
            <button className="btn btn-primary" onClick={() => {
              const a = document.createElement('a');
              a.href = resultUrl;
              a.download = 'unlocked_' + (file?.name || 'document.pdf');
              a.click();
            }}>
              <Download size={16} /> Download Unlocked PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
