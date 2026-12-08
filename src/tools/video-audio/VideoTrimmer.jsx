import { useState, useRef, useEffect } from 'react';
import { Download, Scissors, RotateCcw, AlertCircle, Play, Pause } from 'lucide-react';
import { formatDuration, formatFileSize } from '../../utils/formatters';
import { recordCanvasFromVideo } from '../../utils/videoProcessor';

export default function VideoTrimmer() {
  const [file, setFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [duration, setDuration] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputUrl, setOutputUrl] = useState(null);
  const [outputSize, setOutputSize] = useState(0);
  const [error, setError] = useState(null);

  const videoRef = useRef(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setFile(f);
    setOutputUrl(null);
    setError(null);
    setVideoUrl(URL.createObjectURL(f));
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = Number(videoRef.current.duration.toFixed(1));
      setDuration(dur);
      setStartTime(0);
      setEndTime(dur);
    }
  };

  const handleTrim = async () => {
    if (!videoRef.current || duration <= 0) return;
    if (startTime >= endTime) {
      setError('Start time must be less than end time.');
      return;
    }

    setProcessing(true);
    setProgress(0);
    setError(null);

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;

      const { blob } = await recordCanvasFromVideo({
        video,
        canvas,
        drawFrame: (ctx, vid, cvs) => ctx.drawImage(vid, 0, 0, cvs.width, cvs.height),
        startTime,
        endTime,
        fps: 30,
        includeAudio: true,
        onProgress: setProgress,
      });

      if (outputUrl) URL.revokeObjectURL(outputUrl);
      setOutputSize(blob.size);
      setOutputUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err.message || 'Failed to trim video.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setVideoUrl(null);
    setOutputUrl(null);
    setDuration(0);
    setStartTime(0);
    setEndTime(0);
    setProgress(0);
    setError(null);
  };

  return (
    <div className="tool-workspace">
      <div className="form-group">
        <label className="form-label">Upload Video File (MP4, WebM)</label>
        <input
          type="file"
          accept="video/mp4,video/webm,video/ogg"
          className="input-field"
          onChange={handleFile}
        />
      </div>

      {videoUrl && (
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-4)' }}>
          <video
            ref={videoRef}
            src={videoUrl}
            onLoadedMetadata={handleLoadedMetadata}
            controls
            style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 'var(--radius-md)' }}
          />
        </div>
      )}

      {duration > 0 && (
        <div className="card" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
          <p style={{ marginBottom: 'var(--space-3)' }}>
            <strong>Total Video Length:</strong> {formatDuration(duration * 1000)}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Start Time: {startTime}s ({formatDuration(startTime * 1000)})</label>
              <input
                type="range"
                min="0"
                max={Math.max(0, endTime - 1)}
                value={startTime}
                onChange={(e) => setStartTime(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">End Time: {endTime}s ({formatDuration(endTime * 1000)})</label>
              <input
                type="range"
                min={startTime + 1}
                max={duration}
                value={endTime}
                onChange={(e) => setEndTime(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
          </div>
          <p className="form-hint" style={{ marginTop: 'var(--space-2)' }}>
            Selected Clip Duration: {formatDuration((endTime - startTime) * 1000)}
          </p>
        </div>
      )}

      {error && (
        <div style={{ display: 'flex', gap: 'var(--space-2)', color: 'var(--color-error)', marginBottom: 'var(--space-4)' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="tool-actions">
        <button className="btn btn-primary" onClick={handleTrim} disabled={!videoUrl || processing}>
          <Scissors size={16} /> {processing ? `Trimming... ${progress}%` : 'Trim Video'}
        </button>
        <button className="btn btn-ghost" onClick={handleReset} disabled={processing}>
          <RotateCcw size={16} /> Reset
        </button>
      </div>

      {processing && (
        <div style={{ margin: 'var(--space-4) 0' }}>
          <div style={{ height: 8, background: 'var(--color-border)', borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${progress}%`,
                background: 'var(--color-primary)',
                transition: 'width 0.2s linear',
              }}
            />
          </div>
        </div>
      )}

      {outputUrl && (
        <div className="tool-result">
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 'var(--space-3)' }}>Trimmed Video Result</h3>
          <p className="form-hint" style={{ marginBottom: 'var(--space-3)' }}>
            Clip Size: {formatFileSize(outputSize)} | Length: {formatDuration((endTime - startTime) * 1000)}
          </p>
          <div style={{ textAlign: 'center', marginBottom: 'var(--space-4)' }}>
            <video src={outputUrl} controls style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 'var(--radius-md)' }} />
          </div>
          <a
            href={outputUrl}
            download={`${file ? file.name.replace(/\.[^/.]+$/, '') : 'video'}-trimmed.webm`}
            className="btn btn-primary"
          >
            <Download size={16} /> Download Trimmed Video
          </a>
        </div>
      )}
    </div>
  );
}
