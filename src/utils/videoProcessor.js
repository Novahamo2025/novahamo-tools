// Shared browser video processing helpers for MediaRecorder & Canvas pipelines

const audioSourceCache = new WeakMap();

export function seekVideo(video, targetTime, timeoutMs = 4000) {
  return new Promise((resolve) => {
    if (!video) {
      resolve();
      return;
    }
    const clamped = Math.max(0, Math.min(targetTime, isFinite(video.duration) ? video.duration : targetTime));
    if (Math.abs(video.currentTime - clamped) < 0.01 && video.readyState >= 2) {
      requestAnimationFrame(() => resolve());
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', finish);
      clearTimeout(timer);
      requestAnimationFrame(() => resolve());
    };
    const timer = setTimeout(finish, timeoutMs);
    video.addEventListener('seeked', finish, { once: true });
    video.currentTime = clamped;
  });
}

export function getSupportedVideoMimeType(preferred = 'webm') {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates =
    preferred === 'mp4'
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm', 'video/mp4'];

  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // ignore invalid codec check
    }
  }
  return 'video/webm';
}

export function attachMediaAudioToStream(mediaElement, stream) {
  if (!mediaElement || !stream) return;
  try {
    let entry = audioSourceCache.get(mediaElement);
    if (!entry) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(mediaElement);
      const dest = ctx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(ctx.destination);
      entry = { ctx, source, dest };
      audioSourceCache.set(mediaElement, entry);
    }
    if (entry.ctx.state === 'suspended') {
      entry.ctx.resume().catch(() => {});
    }
    const tracks = entry.dest.stream.getAudioTracks();
    if (tracks.length > 0) {
      stream.addTrack(tracks[0]);
    }
  } catch {
    // Audio capture optional if media has no audio or browser restricts it
  }
}

export async function recordCanvasFromVideo({
  video,
  canvas,
  drawFrame,
  startTime = 0,
  endTime,
  fps = 30,
  playbackRate = 1,
  includeAudio = true,
  audioElement = null,
  preferredFormat = 'webm',
  videoBitsPerSecond,
  onProgress,
}) {
  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    throw new Error('Video recording APIs (MediaRecorder / captureStream) are not supported in this browser.');
  }

  const totalDuration = isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  const targetEnd = endTime !== undefined ? Math.min(endTime, totalDuration || endTime) : totalDuration;
  if (targetEnd <= startTime) {
    throw new Error('Invalid video time range.');
  }

  const mimeType = getSupportedVideoMimeType(preferredFormat);
  const stream = canvas.captureStream(fps);

  if (includeAudio) {
    attachMediaAudioToStream(audioElement || video, stream);
  }

  const recorderOptions = { mimeType };
  if (videoBitsPerSecond) {
    recorderOptions.videoBitsPerSecond = videoBitsPerSecond;
  }

  const chunks = [];
  const recorder = new MediaRecorder(stream, recorderOptions);
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise((resolve, reject) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = (err) => {
      stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      reject(err?.error || new Error('MediaRecorder error'));
    };
  });

  const ctx = canvas.getContext('2d');
  video.playbackRate = playbackRate;
  await seekVideo(video, startTime);
  if (audioElement) {
    await seekVideo(audioElement, 0);
  }

  // Draw initial frame before starting recorder so first frame is never blank
  drawFrame(ctx, video, canvas);

  recorder.start(100);
  await video.play();
  if (audioElement) {
    try { await audioElement.play(); } catch {}
  }

  const segmentLength = Math.max(0.01, targetEnd - startTime);

  await new Promise((resolve) => {
    let rafId = null;
    const step = () => {
      if (video.currentTime >= targetEnd - 0.02 || video.ended || video.paused) {
        drawFrame(ctx, video, canvas);
        if (onProgress) onProgress(100);
        if (rafId) cancelAnimationFrame(rafId);
        resolve();
        return;
      }
      drawFrame(ctx, video, canvas);
      if (onProgress) {
        const pct = Math.min(99, Math.max(0, Math.round(((video.currentTime - startTime) / segmentLength) * 100)));
        onProgress(pct);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  });

  video.pause();
  video.playbackRate = 1.0;
  if (audioElement) audioElement.pause();

  if (recorder.state === 'recording') {
    recorder.stop();
  }

  const blob = await stopPromise;
  return { blob, mimeType };
}
