import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { CameraFeed, CameraApiResponse, CameraCountry, CameraSource } from '../types/camera';
import type { IntelFeedItem } from '../components/ui/IntelFeed';

const POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes
const RETRY_BASE = 30_000;
const RETRY_CAP = 120_000;

const COUNTRY_META: Record<string, { name: string; flag: string }> = {
  GB: { name: 'United Kingdom', flag: '🇬🇧' },
  US: { name: 'United States', flag: '🇺🇸' },
  AU: { name: 'Australia', flag: '🇦🇺' },
  JP: { name: 'Japan', flag: '🇯🇵' },
  KR: { name: 'South Korea', flag: '🇰🇷' },
  SE: { name: 'Sweden', flag: '🇸🇪' },
};

const SOURCE_LABELS: Partial<Record<CameraSource, string>> = {
  tfl: 'TfL',
  austin: 'Austin',
  tfnsw: 'Transport NSW',
};

export function useCameras(enabled: boolean, countryFilter: string = 'ALL', regionFilter: string = 'ALL') {
  const [cameras, setCameras] = useState<CameraFeed[]>([]);
  const [feedItems, setFeedItems] = useState<IntelFeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const previousMetaRef = useRef<{ onlineCameras: number; totalCameras: number } | null>(null);

  const fetchCameras = useCallback(async () => {
    if (!enabled) return;

    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (countryFilter !== 'ALL') params.set('country', countryFilter);

      const res = await fetch(`/api/cctv?${params}`);
      if (!res.ok) throw new Error(`CCTV API HTTP ${res.status}`);

      const data: CameraApiResponse = await res.json();
      setCameras(data.cameras);
      setRetryCount(0);

      const time = new Date().toISOString().slice(11, 19);
      const sourceSummary = data.meta.sources
        .map((source) => SOURCE_LABELS[source as CameraSource] || source.toUpperCase())
        .join(', ');

      const previousMeta = previousMetaRef.current;
      const shouldEmitFeed = !previousMeta
        || previousMeta.onlineCameras !== data.meta.onlineCameras
        || previousMeta.totalCameras !== data.meta.totalCameras;

      if (shouldEmitFeed) {
        setFeedItems([
          {
            id: `cctv-status-${Date.now()}`,
            time,
            type: 'cctv',
            message: `${data.meta.onlineCameras}/${data.meta.totalCameras} cameras online • sources: ${sourceSummary || 'unknown'}`,
          },
        ]);
        previousMetaRef.current = {
          onlineCameras: data.meta.onlineCameras,
          totalCameras: data.meta.totalCameras,
        };
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown CCTV fetch error';
      console.error('[CCTV] Fetch error:', message);
      setError(message);
      setRetryCount((c) => c + 1);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, countryFilter]);

  // Poll on interval with exponential backoff on error
  useEffect(() => {
    if (!enabled) {
      setCameras([]);
      setFeedItems([]);
      setError(null);
      previousMetaRef.current = null;
      return;
    }

    fetchCameras();

    const interval = retryCount > 0
      ? Math.min(RETRY_BASE * Math.pow(2, retryCount - 1), RETRY_CAP)
      : POLL_INTERVAL;

    const timer = setInterval(fetchCameras, interval);
    return () => clearInterval(timer);
  }, [fetchCameras, enabled, retryCount]);

  // Derived: country breakdown (from all cameras, before region filter)
  const availableCountries = useMemo<CameraCountry[]>(() => {
    const counts: Record<string, number> = {};
    for (const cam of cameras) {
      counts[cam.country] = (counts[cam.country] || 0) + 1;
    }
    return Object.entries(counts).map(([code, count]) => ({
      code,
      name: COUNTRY_META[code]?.name || code,
      flag: COUNTRY_META[code]?.flag || '🌍',
      count,
    }));
  }, [cameras]);

  // Derived: available regions (for the selected country filter)
  const availableRegions = useMemo<string[]>(() => {
    const src = countryFilter === 'ALL' ? cameras : cameras.filter(c => c.country === countryFilter);
    const regions = [...new Set(src.map(c => c.region).filter(Boolean))].sort();
    return regions;
  }, [cameras, countryFilter]);

  // Apply region filter client-side
  const filteredCameras = useMemo(() => {
    if (regionFilter === 'ALL') return cameras;
    return cameras.filter(c => c.region === regionFilter);
  }, [cameras, regionFilter]);

  const totalOnline = useMemo(() => filteredCameras.filter((c) => c.available !== false).length, [filteredCameras]);

  return {
    cameras: filteredCameras,
    feedItems,
    isLoading,
    error,
    totalOnline,
    totalCameras: filteredCameras.length,
    availableCountries,
    availableRegions,
    refetch: fetchCameras,
  };
}
