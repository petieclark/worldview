import { useState, useEffect, useCallback } from 'react';
import type { CameraFeed } from '../../types/camera';

const IMAGE_PROXY = '/api/cctv/image';

function proxyUrl(url: string): string {
  return `${IMAGE_PROXY}?url=${encodeURIComponent(url)}`;
}

interface CCTVFeedModalProps {
  camera: CameraFeed;
  onClose: () => void;
  onFlyToCamera: (camera: CameraFeed) => void;
}

export default function CCTVFeedModal({ camera, onClose, onFlyToCamera }: CCTVFeedModalProps) {
  const [imgError, setImgError] = useState(false);
  const [imgKey, setImgKey] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // ESC key handler
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Auto-refresh image every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setImgKey((k) => k + 1);
      setImgError(false);
      setLastUpdated(new Date());
    }, 10_000);
    return () => clearInterval(timer);
  }, []);

  // Camera changes remount this modal in App, so local state resets naturally.

  const handleFlyTo = useCallback(() => {
    onFlyToCamera(camera);
  }, [onFlyToCamera, camera]);

  const timeStr = lastUpdated.toISOString().slice(11, 19) + 'Z';
  const latHemisphere = camera.latitude >= 0 ? 'N' : 'S';
  const lonHemisphere = camera.longitude >= 0 ? 'E' : 'W';

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl mx-4 panel-glass rounded-lg border border-wv-border overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-wv-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* LIVE badge */}
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-wv-green/20 border border-wv-green/40">
              <span className="w-2 h-2 rounded-full bg-wv-green animate-pulse" />
              <span className="text-[10px] text-wv-green font-bold tracking-widest">LIVE</span>
            </div>
            <div>
              <div className="text-[12px] text-wv-text font-bold tracking-wider font-mono">{camera.name}</div>
              <div className="text-[10px] text-wv-muted font-mono">
                {camera.region}, {camera.countryName} | {camera.source.toUpperCase()}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded flex items-center justify-center text-wv-muted hover:text-wv-text hover:bg-white/10 transition-colors min-h-[44px] min-w-[44px]"
          >
            <span className="text-lg font-bold">X</span>
          </button>
        </div>

        {/* Feed image */}
        <div className="relative aspect-video bg-black">
          {imgError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-wv-muted">
              <span className="text-[16px] font-bold tracking-wider font-mono">FEED UNAVAILABLE</span>
              <span className="text-[11px] mt-2 font-mono">CAMERA OFFLINE OR UNREACHABLE</span>
            </div>
          ) : (
            <img
              key={imgKey}
              src={proxyUrl(camera.imageUrl) + `&_t=${imgKey}`}
              alt={camera.name}
              onError={() => setImgError(true)}
              className="w-full h-full object-contain"
            />
          )}
          {/* Timestamp overlay */}
          <div className="absolute bottom-2 right-2 px-2 py-1 rounded bg-black/70 text-[9px] text-wv-green font-mono tracking-wider">
            {timeStr}
          </div>
          {/* LIVE indicator overlay */}
          <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded bg-black/70">
            <span className="w-1.5 h-1.5 rounded-full bg-wv-green animate-pulse" />
            <span className="text-[8px] text-wv-green font-bold tracking-widest font-mono">REC</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-wv-border flex items-center justify-between">
          <div className="text-[10px] text-wv-muted font-mono space-y-0.5">
            <div>{Math.abs(camera.latitude).toFixed(4)}{latHemisphere}, {Math.abs(camera.longitude).toFixed(4)}{lonHemisphere}</div>
            {camera.viewDirection && <div>VIEW: {camera.viewDirection}</div>}
            <div>UPDATED: {timeStr}</div>
          </div>
          <button
            onClick={handleFlyTo}
            className="px-4 py-2 rounded text-[11px] font-bold tracking-wider font-mono
              text-wv-cyan bg-wv-cyan/10 hover:bg-wv-cyan/20 border border-wv-cyan/30
              transition-all duration-200 flex items-center gap-2 min-h-[44px]"
          >
            <span>FLY TO</span>
          </button>
        </div>
      </div>
    </div>
  );
}
