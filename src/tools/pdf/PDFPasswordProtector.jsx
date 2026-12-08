import { useState, useEffect } from 'react';
import { Lock, Download, RotateCcw, Info } from 'lucide-react';
import { jsPDF } from 'jspdf';
import pdfjsLib from '../../utils/pdfWorker';

export default function PDFPasswordProtector() {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const protectPDF = async () => {
    setError('');
    if (!file || !password) return;
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify both inputs.');
      return;
    }

    setLoading(true);
    setProgress(0);

    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const totalPages = pdf.numPages;

      const userPermissions = [];
      if (allowPrint) userPermissions.push('print');
      if (allowCopy) userPermissions.push('copy');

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
            encryption: {
              userPassword: password,
              ownerPassword: password,
              userPermissions,
            },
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
      setError(`Encryption error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tool-workspace">
      <div className="notification notification-info" style={{ marginBottom: 'var(--space-4)' }}>
        <Info size={18} style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.8125rem' }}>
          <strong>Client-Side Encryption:</strong> Encrypts your PDF locally in your browser using standard PDF password protection. Pages are rendered at high resolution so your document stays 100% private and never leaves your device.
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Upload PDF Document</label>
        <input
          type="file"
          accept="application/pdf"
          className="input-field"
          onChange={e => { setFile(e.target.files?.[0]); setResultUrl(null); setError(''); }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
        <div className="form-group">
          <label className="form-label">Set Document Password</label>
          <input
            type="password"
            className="input-field"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter strong password..."
          />
        </div>
        <div className="form-group">
          <label className="form-label">Confirm Password</label>
          <input
            type="password"
            className="input-field"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Re-type password..."
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-5)', flexWrap: 'wrap', marginBottom: 'var(--space-4)', fontSize: '0.875rem' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
          <input type="checkbox" checked={allowPrint} onChange={e => setAllowPrint(e.target.checked)} />
          Allow Printing
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
          <input type="checkbox" checked={allowCopy} onChange={e => setAllowCopy(e.target.checked)} />
          Allow Copying Content
        </label>
      </div>

      <div className="tool-actions">
        <button className="btn btn-primary" onClick={protectPDF} disabled={!file || !password || loading}>
          <Lock size={16} /> {loading ? `Encrypting PDF (${progress}%)...` : 'Protect PDF with Password'}
        </button>
        <button className="btn btn-ghost" onClick={() => { setFile(null); setPassword(''); setConfirmPassword(''); setResultUrl(null); setError(''); }}>
          <RotateCcw size={16} /> Reset
        </button>
      </div>

      {error && <div className="notification notification-error" style={{ marginTop: 'var(--space-4)' }}>{error}</div>}

      {resultUrl && (
        <div className="tool-result" style={{ textAlign: 'center' }}>
          <div className="notification notification-success" style={{ marginBottom: 'var(--space-4)', display: 'inline-flex' }}>
            PDF encrypted and password-protected!
          </div>
          <div>
            <button className="btn btn-primary" onClick={() => {
              const a = document.createElement('a');
              a.href = resultUrl;
              a.download = 'protected_' + (file?.name || 'document.pdf');
              a.click();
            }}>
              <Download size={16} /> Download Protected PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
