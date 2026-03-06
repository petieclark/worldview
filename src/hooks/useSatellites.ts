import { useState, useEffect, useCallback, useRef } from 'react';
import {
  twoline2satrec,
  propagate,
  eciToGeodetic,
  gstime,
  degreesLong,
  degreesLat,
} from 'satellite.js';
import type { IntelFeedItem } from '../components/ui/IntelFeed';

type Satrec = ReturnType<typeof twoline2satrec>;

export interface SatellitePosition {
  name: string;
  noradId: number;
  latitude: number;
  longitude: number;
  altitude: number; // km
  orbitPath: { latitude: number; longitude: number; altitude: number }[];
  satrec: Satrec; // satellite.js TLE record for real-time frame-by-frame propagation
}

// Fetch via our backend proxy to avoid CelesTrak 403 on direct browser requests
const SATELLITES_BASE_URL = '/api/satellites?group=';
const POLL_INTERVAL = 2 * 60 * 60 * 1000; // 2 hours
const POSITION_INTERVAL = 2000;  // Update positions every 2 seconds
const ORBIT_INTERVAL = 30_000;   // Recompute orbit paths every 30 seconds
const ORBIT_POINTS = 30;         // 30 points × 2 min = 60 minutes ahead (was 90)
const ORBIT_STEP_MS = 2 * 60 * 1000; // 2 minutes per step
const TLE_FETCH_RETRIES = 2;
const TLE_RETRY_DELAY = 3000;
const MAX_SATRECS = 500;

/**
 * Parse CelesTrak 3-line TLE text into arrays of { name, line1, line2 }.
 * Format: name (line 0), TLE line 1, TLE line 2 — repeating.
 */
function parseTLEText(text: string): { name: string; line1: string; line2: string }[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const results: { name: string; line1: string; line2: string }[] = [];
  for (let i = 0; i + 2 < lines.length; i += 3) {
    const name = lines[i];
    const line1 = lines[i + 1];
    const line2 = lines[i + 2];
    // Basic validation: line 1 starts with "1 ", line 2 starts with "2 "
    if (line1.startsWith('1 ') && line2.startsWith('2 ')) {
      results.push({ name, line1, line2 });
    }
  }
  return results;
}

export function useSatellites(enabled: boolean, groups: string[] = ['visual']) {
  const [positions, setPositions] = useState<SatellitePosition[]>([]);
  const [feedItems, setFeedItems] = useState<IntelFeedItem[]>([]);
  const satrecsRef = useRef<{ name: string; noradId: number; satrec: ReturnType<typeof twoline2satrec> }[]>([]);
  const orbitCacheRef = useRef<Map<number, { latitude: number; longitude: number; altitude: number }[]>>(new Map());
  // Reactive trigger: increments when TLEs are loaded so effects re-run
  const [tleGeneration, setTleGeneration] = useState(0);
  // Gate: only start position propagation once orbits have been computed
  const [orbitsReady, setOrbitsReady] = useState(false);

  // Stable groups key for dependency tracking
  const groupsKey = groups.slice().sort().join(',');

  // Fetch TLE data for all groups with retry
  const fetchTLEs = useCallback(async () => {
    if (!enabled || groups.length === 0) return;

    const allSatrecs: { name: string; noradId: number; satrec: ReturnType<typeof twoline2satrec> }[] = [];
    const seen = new Set<number>();

    for (const group of groups) {
      for (let attempt = 0; attempt <= TLE_FETCH_RETRIES; attempt++) {
        try {
          const res = await fetch(`${SATELLITES_BASE_URL}${encodeURIComponent(group)}`);
          if (!res.ok) throw new Error(`Satellite proxy HTTP ${res.status} for group ${group}`);
          const text = await res.text();
          const tleEntries = parseTLEText(text);
          if (tleEntries.length === 0) throw new Error(`No valid TLEs parsed for group ${group}`);

          for (const { name, line1, line2 } of tleEntries) {
            const satrec = twoline2satrec(line1, line2);
            const noradId = Number(satrec.satnum);
            if (!seen.has(noradId)) {
              seen.add(noradId);
              allSatrecs.push({ name: name.trim(), noradId, satrec });
            }
          }

          console.info(`[SAT] Loaded ${tleEntries.length} TLEs for group '${group}' (attempt ${attempt + 1})`);
          break; // success — exit retry loop for this group
        } catch (err) {
          console.warn(`[SAT] Fetch attempt ${attempt + 1} failed for group '${group}':`, err);
          if (attempt < TLE_FETCH_RETRIES) {
            await new Promise((r) => setTimeout(r, TLE_RETRY_DELAY));
          } else {
            console.error(`[SAT] All TLE fetch attempts exhausted for group '${group}'`);
          }
        }
      }
    }

    // Cap at MAX_SATRECS
    const capped = allSatrecs.slice(0, MAX_SATRECS);
    satrecsRef.current = capped;

    // Bump generation to trigger propagation effects
    setTleGeneration((g) => g + 1);

    setFeedItems([
      {
        id: `sat-load-${Date.now()}`,
        time: new Date().toISOString().slice(11, 19),
        type: 'satellite',
        message: `${capped.length} satellites tracked (${groups.join(', ')})${allSatrecs.length > MAX_SATRECS ? ` [capped from ${allSatrecs.length}]` : ''}`,
      },
    ]);

    console.info(`[SAT] Total: ${capped.length} satrecs across ${groups.length} group(s)${allSatrecs.length > MAX_SATRECS ? ` (capped from ${allSatrecs.length})` : ''}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, groupsKey]);

  // Compute orbit paths — expensive, so run infrequently
  useEffect(() => {
    if (!enabled || tleGeneration === 0) return;

    // Chunked async orbit computation — yields to browser between batches
    // so it never blocks the main thread (no more 2-5s freeze on load)
    const CHUNK_SIZE = 10;
    let cancelled = false;

    const computeOrbitsAsync = async () => {
      if (cancelled) return;
      const now = new Date();
      const cache = new Map<number, { latitude: number; longitude: number; altitude: number }[]>();
      const satrecs = satrecsRef.current;

      for (let start = 0; start < satrecs.length; start += CHUNK_SIZE) {
        if (cancelled) return;
        const chunk = satrecs.slice(start, start + CHUNK_SIZE);
        for (const { noradId, satrec } of chunk) {
          const orbitPath: { latitude: number; longitude: number; altitude: number }[] = [];
          for (let i = 0; i < ORBIT_POINTS; i++) {
            const futureTime = new Date(now.getTime() + i * ORBIT_STEP_MS);
            const futureGmst = gstime(futureTime);
            try {
              const pv = propagate(satrec, futureTime);
              if (!pv || typeof pv.position === 'boolean' || !pv.position) continue;
              const geo = eciToGeodetic(pv.position, futureGmst);
              orbitPath.push({
                latitude: degreesLat(geo.latitude),
                longitude: degreesLong(geo.longitude),
                altitude: geo.height,
              });
            } catch { /* skip bad propagation point */ }
          }
          cache.set(noradId, orbitPath);
        }
        // Yield to browser between chunks
        await new Promise<void>((r) => setTimeout(r, 0));
      }

      if (!cancelled) {
        orbitCacheRef.current = cache;
        console.info(`[SAT] Computed orbit paths for ${cache.size} satellites`);
      }
    };

    // Defer first computation by 2s so globe renders before we start heavy work
    const initial = setTimeout(() => {
      computeOrbitsAsync().then(() => { if (!cancelled) setOrbitsReady(true); });
    }, 2000);

    const timer = setInterval(() => computeOrbitsAsync(), ORBIT_INTERVAL);
    return () => {
      cancelled = true;
      clearTimeout(initial);
      clearInterval(timer);
      setOrbitsReady(false);
    };
  }, [enabled, tleGeneration]);

  // Propagate current positions — lightweight, runs frequently
  // Only starts after orbits are ready so orbit paths are always populated
  useEffect(() => {
    if (!enabled || !orbitsReady) return;

    const propagatePositions = () => {
      const now = new Date();
      const gmst = gstime(now);

      const newPositions: SatellitePosition[] = [];
      for (const { name, noradId, satrec } of satrecsRef.current) {
        try {
          const posVel = propagate(satrec, now);
          if (!posVel || typeof posVel.position === 'boolean' || !posVel.position) continue;
          const geo = eciToGeodetic(posVel.position, gmst);

          newPositions.push({
            name,
            noradId,
            latitude: degreesLat(geo.latitude),
            longitude: degreesLong(geo.longitude),
            altitude: geo.height,
            orbitPath: orbitCacheRef.current.get(noradId) ?? [],
            satrec,
          });
        } catch {
          // Skip satellites with propagation errors
        }
      }
      setPositions(newPositions);
    };

    propagatePositions();
    const timer = setInterval(propagatePositions, POSITION_INTERVAL);
    return () => clearInterval(timer);
  }, [enabled, orbitsReady, tleGeneration]);

  // Fetch TLEs on mount and on interval
  useEffect(() => {
    fetchTLEs();
    if (!enabled) return;
    const timer = setInterval(fetchTLEs, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [fetchTLEs, enabled]);

  return { satellites: positions, feedItems };
}
