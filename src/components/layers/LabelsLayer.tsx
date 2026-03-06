/**
 * LabelsLayer — country & city name labels rendered directly in the Cesium
 * 3D scene via LabelCollection.  Works regardless of globe.show state, so
 * it overlays cleanly on Google Photorealistic 3D Tiles.
 *
 * Visibility is controlled with DistanceDisplayCondition + NearFarScalar:
 *   • Country names  — visible 800 km → 20 000 km (globe-level)
 *   • City names     — visible  80 km →  3 000 km (regional zoom)
 */
import { useEffect, useRef } from 'react';
import { useCesium } from 'resium';
import {
  LabelCollection,
  Cartesian3,
  Color,
  LabelStyle,
  VerticalOrigin,
  HorizontalOrigin,
  DistanceDisplayCondition,
  NearFarScalar,
} from 'cesium';

/* ─── Data ───────────────────────────────────────────────────────────── */

const COUNTRIES: [string, number, number][] = [
  ['UNITED STATES',     38.0, -97.0],
  ['CANADA',            60.0, -96.0],
  ['MEXICO',            23.0,-102.0],
  ['BRAZIL',           -10.0, -53.0],
  ['ARGENTINA',        -34.0, -64.0],
  ['COLOMBIA',           4.0, -74.0],
  ['PERU',              -9.0, -75.0],
  ['CHILE',            -35.0, -71.0],
  ['VENEZUELA',          8.0, -66.0],
  ['UNITED KINGDOM',    54.0,  -2.0],
  ['FRANCE',            46.0,   2.0],
  ['GERMANY',           51.0,  10.0],
  ['SPAIN',             40.0,  -4.0],
  ['ITALY',             42.0,  12.0],
  ['UKRAINE',           49.0,  32.0],
  ['POLAND',            52.0,  20.0],
  ['SWEDEN',            62.0,  15.0],
  ['NORWAY',            65.0,  13.0],
  ['FINLAND',           64.0,  26.0],
  ['TURKEY',            39.0,  35.0],
  ['RUSSIA',            62.0,  95.0],
  ['KAZAKHSTAN',        48.0,  68.0],
  ['IRAN',              32.0,  53.0],
  ['IRAQ',              33.0,  44.0],
  ['SAUDI ARABIA',      24.0,  45.0],
  ['YEMEN',             16.0,  48.0],
  ['OMAN',              22.0,  57.0],
  ['UAE',               24.0,  54.0],
  ['PAKISTAN',          30.0,  69.0],
  ['AFGHANISTAN',       33.0,  65.0],
  ['INDIA',             20.0,  77.0],
  ['SRI LANKA',          7.0,  81.0],
  ['BANGLADESH',        24.0,  90.0],
  ['MYANMAR',           18.0,  97.0],
  ['THAILAND',          15.0, 101.0],
  ['VIETNAM',           16.0, 108.0],
  ['CAMBODIA',          12.0, 105.0],
  ['MALAYSIA',           3.0, 110.0],
  ['INDONESIA',         -5.0, 120.0],
  ['PHILIPPINES',       13.0, 122.0],
  ['CHINA',             36.0, 104.0],
  ['MONGOLIA',          46.0, 105.0],
  ['NORTH KOREA',       40.0, 127.0],
  ['SOUTH KOREA',       36.0, 128.0],
  ['JAPAN',             36.0, 138.0],
  ['TAIWAN',            23.5, 121.0],
  ['AUSTRALIA',        -27.0, 133.0],
  ['NEW ZEALAND',      -42.0, 174.0],
  ['EGYPT',             26.0,  29.0],
  ['ETHIOPIA',           9.0,  40.0],
  ['NIGERIA',           10.0,   8.0],
  ['KENYA',              0.0,  38.0],
  ['SOUTH AFRICA',     -29.0,  25.0],
  ['TANZANIA',          -6.0,  35.0],
  ['SUDAN',             14.0,  30.0],
  ['CONGO',             -4.0,  24.0],
  ['ANGOLA',           -12.0,  18.0],
  ['MOZAMBIQUE',       -18.0,  35.0],
  ['MADAGASCAR',       -20.0,  47.0],
  ['MOROCCO',           32.0,  -5.0],
  ['ALGERIA',           28.0,   2.0],
  ['LIBYA',             27.0,  17.0],
  ['SOMALIA',            6.0,  46.0],
  ['GREENLAND',         72.0, -40.0],
];

const CITIES: [string, number, number][] = [
  // Americas
  ['NEW YORK',         40.71, -74.01],
  ['LOS ANGELES',      34.05,-118.24],
  ['CHICAGO',          41.88, -87.63],
  ['HOUSTON',          29.76, -95.37],
  ['MIAMI',            25.77, -80.19],
  ['TORONTO',          43.65, -79.38],
  ['MEXICO CITY',      19.43, -99.13],
  ['SÃO PAULO',       -23.55, -46.63],
  ['RIO DE JANEIRO',  -22.91, -43.17],
  ['BUENOS AIRES',    -34.60, -58.38],
  ['BOGOTÁ',            4.71, -74.07],
  ['LIMA',              -12.05, -77.04],
  ['SANTIAGO',         -33.45, -70.67],
  ['CARACAS',           10.49, -66.88],
  // Europe
  ['LONDON',           51.51,  -0.13],
  ['PARIS',            48.86,   2.35],
  ['BERLIN',           52.52,  13.40],
  ['MADRID',           40.42,  -3.70],
  ['ROME',             41.90,  12.50],
  ['AMSTERDAM',        52.37,   4.89],
  ['VIENNA',           48.21,  16.37],
  ['WARSAW',           52.23,  21.01],
  ['STOCKHOLM',        59.33,  18.07],
  ['OSLO',             59.91,  10.75],
  ['HELSINKI',         60.17,  24.94],
  ['ISTANBUL',         41.01,  28.95],
  ['ATHENS',           37.98,  23.73],
  ['KYIV',             50.45,  30.52],
  ['MOSCOW',           55.75,  37.62],
  ['ST PETERSBURG',    59.93,  30.32],
  // Middle East & Africa
  ['CAIRO',            30.04,  31.24],
  ['RIYADH',           24.69,  46.72],
  ['DUBAI',            25.20,  55.27],
  ['TEHRAN',           35.69,  51.39],
  ['BAGHDAD',          33.34,  44.40],
  ['TEL AVIV',         32.08,  34.78],
  ['NAIROBI',          -1.29,  36.82],
  ['LAGOS',             6.52,   3.38],
  ['JOHANNESBURG',    -26.20,  28.05],
  ['CAPE TOWN',       -33.93,  18.42],
  ['ADDIS ABABA',       9.03,  38.74],
  ['CASABLANCA',       33.59,  -7.62],
  ['KHARTOUM',         15.55,  32.53],
  // Asia
  ['BEIJING',          39.91, 116.39],
  ['SHANGHAI',         31.23, 121.47],
  ['HONG KONG',        22.32, 114.17],
  ['TOKYO',            35.69, 139.69],
  ['SEOUL',            37.57, 126.98],
  ['TAIPEI',           25.05, 121.53],
  ['BANGKOK',          13.75, 100.52],
  ['SINGAPORE',         1.35, 103.82],
  ['JAKARTA',          -6.21, 106.85],
  ['MANILA',           14.60, 120.98],
  ['KUALA LUMPUR',      3.14, 101.69],
  ['HO CHI MINH CITY', 10.82, 106.63],
  ['MUMBAI',           19.07,  72.88],
  ['DELHI',            28.61,  77.21],
  ['KARACHI',          24.86,  67.01],
  ['DHAKA',            23.72,  90.41],
  ['YANGON',           16.87,  96.19],
  ['COLOMBO',           6.93,  79.85],
  ['KABUL',            34.53,  69.17],
  ['ISLAMABAD',        33.72,  73.06],
  ['TASHKENT',         41.30,  69.24],
  ['ALMATY',           43.25,  76.95],
  // Oceania
  ['SYDNEY',          -33.87, 151.21],
  ['MELBOURNE',       -37.81, 144.96],
  ['PERTH',           -31.95, 115.86],
  ['AUCKLAND',        -36.86, 174.77],
];

/* ─── Component ─────────────────────────────────────────────────────── */

export default function LabelsLayer({ visible }: { visible: boolean }) {
  const { viewer } = useCesium();
  const collectionRef = useRef<LabelCollection | null>(null);

  useEffect(() => {
    if (!viewer || viewer.isDestroyed()) return;

    // Create collection
    const collection = new LabelCollection();

    // Country labels — visible 800 km to 20 000 km
    for (const [name, lat, lon] of COUNTRIES) {
      collection.add({
        position: Cartesian3.fromDegrees(lon, lat, 0),
        text: name,
        font: 'bold 13px "Courier New", monospace',
        style: LabelStyle.FILL_AND_OUTLINE,
        fillColor: Color.fromCssColorString('rgba(255,255,255,0.9)'),
        outlineColor: Color.fromCssColorString('rgba(0,0,0,0.8)'),
        outlineWidth: 3,
        verticalOrigin: VerticalOrigin.CENTER,
        horizontalOrigin: HorizontalOrigin.CENTER,
        distanceDisplayCondition: new DistanceDisplayCondition(800_000, 20_000_000),
        scaleByDistance: new NearFarScalar(800_000, 1.0, 20_000_000, 0.4),
        translucencyByDistance: new NearFarScalar(800_000, 1.0, 20_000_000, 0.6),
        disableDepthTestDistance: 5_000_000,
        show: visible,
      });
    }

    // City labels — visible 80 km to 3 000 km
    for (const [name, lat, lon] of CITIES) {
      collection.add({
        position: Cartesian3.fromDegrees(lon, lat, 0),
        text: name,
        font: '11px "Courier New", monospace',
        style: LabelStyle.FILL_AND_OUTLINE,
        fillColor: Color.fromCssColorString('rgba(0,220,255,0.95)'),
        outlineColor: Color.fromCssColorString('rgba(0,0,0,0.9)'),
        outlineWidth: 2,
        verticalOrigin: VerticalOrigin.CENTER,
        horizontalOrigin: HorizontalOrigin.CENTER,
        distanceDisplayCondition: new DistanceDisplayCondition(80_000, 3_000_000),
        scaleByDistance: new NearFarScalar(80_000, 1.0, 3_000_000, 0.4),
        translucencyByDistance: new NearFarScalar(80_000, 1.0, 3_000_000, 0.7),
        disableDepthTestDistance: 1_000_000,
        show: visible,
      });
    }

    viewer.scene.primitives.add(collection);
    collectionRef.current = collection;

    return () => {
      if (collectionRef.current && viewer && !viewer.isDestroyed()) {
        try { viewer.scene.primitives.remove(collectionRef.current); } catch { /* ignore */ }
        collectionRef.current = null;
      }
    };
  }, [viewer]);

  // Toggle visibility without recreating the collection
  useEffect(() => {
    if (!collectionRef.current) return;
    for (let i = 0; i < collectionRef.current.length; i++) {
      collectionRef.current.get(i).show = visible;
    }
  }, [visible]);

  return null;
}
