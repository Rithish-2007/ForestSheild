import { BadRequestException } from '@nestjs/common';

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export const MIN_AREA_HA = 5;
export const MAX_AREA_HA = 500_000;

export function bboxToPolygon(bbox: [number, number, number, number]): GeoJsonPolygon {
  const [west, south, east, north] = bbox;
  return {
    type: 'Polygon',
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  };
}

export function validateAndMeasureRegion(
  geometry: GeoJsonPolygon,
  crs = 'EPSG:4326',
): {
  bbox: [number, number, number, number];
  areaHa: number;
  normalizedGeometry: GeoJsonPolygon;
} {
  if (crs.toUpperCase() !== 'EPSG:4326') {
    throw new BadRequestException(
      `Unsupported CRS "${crs}". ForestShield requires WGS84 (EPSG:4326).`,
    );
  }

  if (!geometry || geometry.type !== 'Polygon' || !Array.isArray(geometry.coordinates)) {
    throw new BadRequestException('Geometry must be a valid GeoJSON Polygon');
  }

  const ring = geometry.coordinates[0];
  if (!Array.isArray(ring) || ring.length < 4) {
    throw new BadRequestException(
      'Polygon outer ring must contain at least 4 coordinate pairs',
    );
  }

  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const pt of ring) {
    if (!Array.isArray(pt) || pt.length < 2) {
      throw new BadRequestException('Invalid coordinate pair in polygon ring');
    }
    const [lon, lat] = pt;
    if (
      typeof lon !== 'number' ||
      typeof lat !== 'number' ||
      !Number.isFinite(lon) ||
      !Number.isFinite(lat) ||
      lon < -180 ||
      lon > 180 ||
      lat < -85 ||
      lat > 85
    ) {
      throw new BadRequestException(
        `Coordinates out of WGS84 bounds: [${lon}, ${lat}]`,
      );
    }
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }

  const closedRing = [...ring];
  const first = closedRing[0];
  const last = closedRing[closedRing.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    closedRing.push([first[0], first[1]]);
  }

  // Spherical excess / shoelace approximation in meters^2 -> hectares
  const R = 6378137;
  let areaRad = 0;
  for (let i = 0; i < closedRing.length - 1; i++) {
    const [lon1, lat1] = closedRing[i];
    const [lon2, lat2] = closedRing[i + 1];
    const radLon1 = (lon1 * Math.PI) / 180;
    const radLon2 = (lon2 * Math.PI) / 180;
    const radLat1 = (lat1 * Math.PI) / 180;
    const radLat2 = (lat2 * Math.PI) / 180;
    areaRad += (radLon2 - radLon1) * (2 + Math.sin(radLat1) + Math.sin(radLat2));
  }
  const areaSqMeters = Math.abs((areaRad * R * R) / 2);
  const areaHa = Math.round((areaSqMeters / 10_000) * 100) / 100;

  if (areaHa < MIN_AREA_HA || areaHa > MAX_AREA_HA) {
    throw new BadRequestException(
      `Region area (${areaHa} ha) is outside supported limits (${MIN_AREA_HA} ha – ${MAX_AREA_HA} ha).`,
    );
  }

  return {
    bbox: [
      Math.round(west * 1e6) / 1e6,
      Math.round(south * 1e6) / 1e6,
      Math.round(east * 1e6) / 1e6,
      Math.round(north * 1e6) / 1e6,
    ],
    areaHa,
    normalizedGeometry: {
      type: 'Polygon',
      coordinates: [closedRing],
    },
  };
}
