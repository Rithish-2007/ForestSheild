import {
  Crosshair,
  Eye,
  MagnifyingGlass,
  Play,
  Polygon as PolygonIcon,
  SlidersHorizontal,
  Stack,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, resolveAssetUrl } from '../lib/api';
import type {
  AnalysisJob,
  MLResult,
  NDVIResult,
  Region,
  SatelliteImage,
  UserRole,
} from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';
import { MotionButton } from './MotionButton';

interface MapWorkspaceViewProps {
  regions: Region[];
  selectedRegionId: string | null;
  onSelectRegion: (regionId: string) => void;
  onRegionsChanged: () => Promise<void>;
  onJobStarted: (job: AnalysisJob) => void;
  activeJob: AnalysisJob | null;
  userRole: UserRole;
}

const PRESET_COORDS = [
  {
    label: 'Amazonia Tapajós',
    bbox: [-55.12, -3.28, -54.96, -3.14] as [number, number, number, number],
  },
  {
    label: 'Western Ghats',
    bbox: [76.52, 11.42, 76.68, 11.56] as [number, number, number, number],
  },
  {
    label: 'Congo Basin',
    bbox: [18.2, 0.85, 18.36, 0.99] as [number, number, number, number],
  },
];

export function MapWorkspaceView({
  regions,
  selectedRegionId,
  onSelectRegion,
  onRegionsChanged,
  onJobStarted,
  activeJob,
  userRole,
}: MapWorkspaceViewProps) {
  const canAuthor =
    userRole === 'ADMINISTRATOR' || userRole === 'FOREST_RESEARCHER';

  const selectedRegion = useMemo(
    () =>
      regions.find((r) => r.region_id === selectedRegionId) ??
      regions[0] ??
      null,
    [regions, selectedRegionId],
  );

  // Map layers & basemap state
  const [basemap, setBasemap] = useState<'dark' | 'satellite'>('satellite');
  const [showNdviLayer, setShowNdviLayer] = useState(true);
  const [showChangeLayer, setShowChangeLayer] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [layerOpacity, setLayerOpacity] = useState(0.76);

  // Place search + drawing state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [drawingMode, setDrawingMode] = useState(false);
  const [drawnPoints, setDrawnPoints] = useState<Array<[number, number]>>([]);
  const [newRegionName, setNewRegionName] = useState('');
  const [newRegionDesc, setNewRegionDesc] = useState('');
  const [manualBbox, setManualBbox] = useState('-55.12, -3.28, -54.96, -3.14');
  const [regionBusy, setRegionBusy] = useState(false);
  const [regionFeedback, setRegionFeedback] = useState<string | null>(null);

  // Analysis job controls
  const [startDate, setStartDate] = useState('2026-08-01');
  const [endDate, setEndDate] = useState('2026-11-15');
  const [maxCloud, setMaxCloud] = useState(25);
  const [deltaThreshold, setDeltaThreshold] = useState(-0.18);
  const [allowNetwork, setAllowNetwork] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  // Selected region historical data
  const [ndviResults, setNdviResults] = useState<NDVIResult[]>([]);
  const [mlResult, setMlResult] = useState<MLResult | null>(null);
  const [scenes, setScenes] = useState<SatelliteImage[]>([]);
  const [obsIndex, setObsIndex] = useState(0);
  const [compareBaselineIdx, setCompareBaselineIdx] = useState(0);

  // Imperative Leaflet refs for clean zero-flicker layer management
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const drawGroupRef = useRef<L.LayerGroup | null>(null);
  const drawingModeRef = useRef(drawingMode);
  drawingModeRef.current = drawingMode;

  async function refreshRegionDetails(regionId: string) {
    try {
      const history = await api.getRegionHistory(regionId);
      setNdviResults(history.ndvi_results);
      setScenes(history.scenes);
      const latestMl = history.ml_results[0] ?? null;
      setMlResult(latestMl);
      if (history.ndvi_results.length > 0) {
        setObsIndex(history.ndvi_results.length - 1);
        setCompareBaselineIdx(0);
      }
    } catch {
      // keep previous state cleanly
    }
  }

  useEffect(() => {
    if (selectedRegion) {
      void refreshRegionDetails(selectedRegion.region_id);
    }
  }, [selectedRegion?.region_id, activeJob?.status]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [-3.21, -55.04],
      zoom: 11,
    });
    const overlayGroup = L.layerGroup().addTo(map);
    const drawGroup = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (drawingModeRef.current) {
        setDrawnPoints((prev) => [
          ...prev,
          [Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))],
        ]);
      }
    });

    mapRef.current = map;
    overlayGroupRef.current = overlayGroup;
    drawGroupRef.current = drawGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      overlayGroupRef.current = null;
      drawGroupRef.current = null;
    };
  }, []);

  // Sync basemap tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }
    const tileUrl =
      basemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
    const attribution =
      basemap === 'satellite' ? 'Imagery &copy; Esri' : '&copy; CARTO';
    baseLayerRef.current = L.tileLayer(tileUrl, { attribution }).addTo(map);
  }, [basemap]);

  // Sync viewport to selected region
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedRegion) return;
    const [west, south, east, north] = selectedRegion.bbox;
    map.fitBounds(
      [
        [south, west],
        [north, east],
      ],
      { padding: [32, 32], maxZoom: 13 },
    );
  }, [selectedRegion?.region_id]);

  const activeObs = ndviResults[obsIndex] ?? null;
  const baselineObs = ndviResults[compareBaselineIdx] ?? null;

  // Sync region polygon, NDVI overlay, loss mask, and candidate GeoJSON patches
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (selectedRegion) {
      const ring = selectedRegion.geometry.coordinates[0] || [];
      const latLngs = ring.map(([lon, lat]) => [lat, lon] as [number, number]);
      if (latLngs.length > 0) {
        L.polygon(latLngs, {
          color: '#10B981',
          weight: 2,
          fillOpacity: 0.06,
        }).addTo(group);
      }
    }

    const bbox = activeObs?.bbox ?? selectedRegion?.bbox;
    if (bbox) {
      const [west, south, east, north] = bbox;
      const bounds: L.LatLngBoundsExpression = [
        [south, west],
        [north, east],
      ];

      if (showNdviLayer && activeObs) {
        L.imageOverlay(resolveAssetUrl(activeObs.preview_url), bounds, {
          opacity: layerOpacity,
        }).addTo(group);
      }

      if (showChangeLayer && mlResult) {
        L.imageOverlay(resolveAssetUrl(mlResult.change_overlay_url), bounds, {
          opacity: Math.min(1, layerOpacity + 0.12),
        }).addTo(group);
      }
    }

    if (showPolygons && mlResult?.geojson_payload?.features?.length) {
      L.geoJSON(mlResult.geojson_payload as never, {
        style: {
          color: '#F43F5E',
          weight: 2,
          fillColor: '#F43F5E',
          fillOpacity: 0.18,
        },
        onEachFeature: (feature, layer) => {
          const p = (feature.properties || {}) as Record<string, unknown>;
          layer.bindPopup(
            `<div style="font-family:sans-serif;font-size:12px;">
              <strong>${String(p.patch_id ?? 'Candidate')}</strong><br/>
              Area: ${String(p.area_ha ?? 0)} ha<br/>
              Mean ΔNDVI: ${String(p.mean_delta_ndvi ?? 0)}<br/>
              Score: ${String(p.change_score ?? 0)} (${String(p.severity ?? '')})<br/>
              <em>Potential Change — Unverified</em>
            </div>`,
          );
        },
      }).addTo(group);
    }
  }, [
    selectedRegion,
    activeObs,
    mlResult,
    showNdviLayer,
    showChangeLayer,
    showPolygons,
    layerOpacity,
  ]);

  // Sync interactive drawn polygon preview
  useEffect(() => {
    const drawGroup = drawGroupRef.current;
    if (!drawGroup) return;
    drawGroup.clearLayers();
    if (drawnPoints.length > 0) {
      L.polyline(drawnPoints, {
        color: '#F3F6F1',
        dashArray: '6 4',
        weight: 2,
      }).addTo(drawGroup);
      if (drawnPoints.length >= 3) {
        L.polygon(drawnPoints, {
          color: '#10B981',
          fillColor: '#10B981',
          fillOpacity: 0.2,
        }).addTo(drawGroup);
      }
    }
  }, [drawnPoints]);

  async function handlePlaceSearch(e: FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchMsg(null);
    const coordMatch = searchQuery
      .trim()
      .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      const lat = Number(coordMatch[1]);
      const lon = Number(coordMatch[2]);
      const bbox: [number, number, number, number] = [
        Number((lon - 0.08).toFixed(4)),
        Number((lat - 0.07).toFixed(4)),
        Number((lon + 0.08).toFixed(4)),
        Number((lat + 0.07).toFixed(4)),
      ];
      setManualBbox(bbox.join(', '));
      mapRef.current?.setView([lat, lon], 11);
      setSearchMsg(`Centered coordinate window around ${lat}, ${lon}`);
      return;
    }

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          searchQuery,
        )}`,
      );
      const list = (await res.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
      }>;
      if (list.length > 0) {
        const hit = list[0];
        const lat = Number(hit.lat);
        const lon = Number(hit.lon);
        setManualBbox(
          `${(lon - 0.08).toFixed(4)}, ${(lat - 0.07).toFixed(4)}, ${(lon + 0.08).toFixed(4)}, ${(lat + 0.07).toFixed(4)}`,
        );
        mapRef.current?.setView([lat, lon], 11);
        setSearchMsg(`Located: ${hit.display_name.slice(0, 64)}`);
      } else {
        setSearchMsg('Place not found. Try lat, lon coordinates.');
      }
    } catch {
      setSearchMsg(
        'Geocoder offline; enter lat, lon or draw directly on the map.',
      );
    }
  }

  async function handleSaveRegion(e: FormEvent) {
    e.preventDefault();
    setRegionFeedback(null);
    setRegionBusy(true);
    try {
      let created: Region;
      if (drawnPoints.length >= 3) {
        const ring = [...drawnPoints, drawnPoints[0]].map(([lat, lon]) => [
          lon,
          lat,
        ]);
        created = await api.createRegion({
          name: newRegionName || `Drawn Sector ${regions.length + 1}`,
          description: newRegionDesc,
          geometry: { type: 'Polygon', coordinates: [ring] },
        });
      } else {
        const nums = manualBbox.split(',').map((s) => Number(s.trim()));
        if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n))) {
          throw new Error(
            'Bounding box must be 4 numbers: west, south, east, north',
          );
        }
        created = await api.createRegion({
          name: newRegionName || `Monitored Sector ${regions.length + 1}`,
          description: newRegionDesc,
          bbox: nums as [number, number, number, number],
        });
      }
      setDrawnPoints([]);
      setDrawingMode(false);
      setNewRegionName('');
      setNewRegionDesc('');
      await onRegionsChanged();
      onSelectRegion(created.region_id);
      setRegionFeedback(`Saved "${created.name}" (${created.area} ha)`);
    } catch (err) {
      setRegionFeedback(
        err instanceof Error ? err.message : 'Failed to save region',
      );
    } finally {
      setRegionBusy(false);
    }
  }

  async function handleLaunchAnalysis(e: FormEvent) {
    e.preventDefault();
    if (!selectedRegion) return;
    setLaunchError(null);
    try {
      const job = await api.startAnalysisJob({
        region_id: selectedRegion.region_id,
        start_date: startDate,
        end_date: endDate,
        max_cloud_cover: maxCloud,
        delta_threshold: deltaThreshold,
        allow_network: allowNetwork,
      });
      onJobStarted(job);
    } catch (err) {
      setLaunchError(
        err instanceof Error ? err.message : 'Failed to start analysis job',
      );
    }
  }

  const elbowData = mlResult?.cluster_config?.elbow_curve ?? [];
  const clusterSummary = mlResult?.cluster_config?.cluster_summary ?? [];
  const ndviChartData = ndviResults.map((r) => ({
    date: r.observation_date,
    mean: Number(r.summary_stats.mean_ndvi.toFixed(3)),
    dense: Number(r.summary_stats.dense_forest_pct.toFixed(1)),
    sparse: Number(r.summary_stats.sparse_or_bare_pct.toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Control Rail */}
        <div className="xl:col-span-4 space-y-5">
          <DoubleBezelCard innerClassName="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F3F6F1]">
                1. Region &amp; Monitoring Period
              </h2>
              <span className="font-mono text-[10px] text-[#10B981]">
                EPSG:4326
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#F3F6F1]/70">
                Active Monitored Region
              </label>
              <select
                value={selectedRegion?.region_id ?? ''}
                onChange={(e) => onSelectRegion(e.target.value)}
                className="w-full rounded-xl bg-[#0B1410] px-3 py-2.5 text-sm text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              >
                {regions.map((r) => (
                  <option key={r.region_id} value={r.region_id}>
                    {r.name} ({Math.round(r.area)} ha)
                  </option>
                ))}
              </select>
            </div>

            {canAuthor && (
              <form onSubmit={handleLaunchAnalysis} className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#F3F6F1]/65 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl bg-[#0B1410] px-2.5 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#F3F6F1]/65 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-xl bg-[#0B1410] px-2.5 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#F3F6F1]/65 mb-1">
                      Max Cloud ({maxCloud}%)
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      value={maxCloud}
                      onChange={(e) => setMaxCloud(Number(e.target.value))}
                      className="w-full accent-[#10B981]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#F3F6F1]/65 mb-1">
                      ΔNDVI Threshold ({deltaThreshold})
                    </label>
                    <input
                      type="range"
                      min={-0.4}
                      max={-0.08}
                      step={0.02}
                      value={deltaThreshold}
                      onChange={(e) => setDeltaThreshold(Number(e.target.value))}
                      className="w-full accent-[#10B981]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#F3F6F1]/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNetwork}
                    onChange={(e) => setAllowNetwork(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                  <span>Query live Copernicus Earth Search STAC API</span>
                </label>

                {launchError && (
                  <div className="rounded-xl bg-rose-500/10 p-2.5 text-xs text-rose-300 ring-1 ring-rose-400/25">
                    {launchError}
                  </div>
                )}

                <MotionButton
                  type="submit"
                  disabled={!selectedRegion}
                  className="w-full"
                >
                  <span className="inline-flex items-center gap-2">
                    <Play size={14} weight="fill" />
                    <span>Run NDVI &amp; K-Means Pipeline</span>
                  </span>
                </MotionButton>
              </form>
            )}

            {activeJob && (
              <div className="rounded-xl bg-[#0B1410] p-3 ring-1 ring-[#10B981]/30 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#10B981]">{activeJob.status}</span>
                  <span className="text-[#F3F6F1]/75">{activeJob.progress}%</span>
                </div>
                <div className="text-xs text-[#F3F6F1]/75">
                  {activeJob.current_stage}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3F6F1]/10">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-300"
                    style={{ width: `${activeJob.progress}%` }}
                  />
                </div>
              </div>
            )}
          </DoubleBezelCard>

          {canAuthor && (
            <DoubleBezelCard innerClassName="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F3F6F1]">
                  2. Define New Forest Boundary
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setDrawingMode((v) => !v);
                    setDrawnPoints([]);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                    drawingMode
                      ? 'bg-[#10B981] text-[#0B1410]'
                      : 'bg-[#F3F6F1]/10 text-[#F3F6F1]'
                  }`}
                >
                  <PolygonIcon size={13} />
                  <span>{drawingMode ? 'Drawing Active' : 'Draw on Map'}</span>
                </button>
              </div>

              <form onSubmit={handlePlaceSearch} className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search place or lat, lon..."
                  className="flex-1 rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 placeholder:text-[#F3F6F1]/40"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#F3F6F1]/10 px-3 py-2 text-[#F3F6F1] hover:bg-[#10B981] hover:text-[#0B1410] transition-colors cursor-pointer"
                  aria-label="Search location"
                >
                  <MagnifyingGlass size={15} />
                </button>
              </form>
              {searchMsg && (
                <div className="text-[11px] text-[#10B981]">{searchMsg}</div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {PRESET_COORDS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setManualBbox(p.bbox.join(', '))}
                    className="rounded-full bg-[#0B1410] px-2.5 py-1 text-[10px] font-mono text-[#F3F6F1]/75 ring-1 ring-[#F3F6F1]/10 hover:ring-[#10B981]/50 cursor-pointer"
                  >
                    <Crosshair size={10} className="inline mr-1 text-[#10B981]" />
                    {p.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSaveRegion} className="space-y-3">
                <input
                  type="text"
                  required
                  value={newRegionName}
                  onChange={(e) => setNewRegionName(e.target.value)}
                  placeholder="Region name (e.g. Acre Corridor North)"
                  className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
                />
                <input
                  type="text"
                  value={newRegionDesc}
                  onChange={(e) => setNewRegionDesc(e.target.value)}
                  placeholder="Notes or biome description"
                  className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
                />
                {drawnPoints.length > 0 ? (
                  <div className="flex items-center justify-between rounded-xl bg-[#10B981]/10 px-3 py-2 text-xs text-[#10B981]">
                    <span>{drawnPoints.length} vertices captured on map</span>
                    <button
                      type="button"
                      onClick={() => setDrawnPoints([])}
                      className="inline-flex items-center gap-1 text-[#F3F6F1]/70 hover:text-[#F3F6F1] cursor-pointer"
                    >
                      <Trash size={12} /> Clear
                    </button>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] text-[#F3F6F1]/60 mb-1">
                      Bounding Box [west, south, east, north]
                    </label>
                    <input
                      type="text"
                      value={manualBbox}
                      onChange={(e) => setManualBbox(e.target.value)}
                      className="w-full rounded-xl bg-[#0B1410] px-3 py-2 font-mono text-[11px] text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
                    />
                  </div>
                )}

                {regionFeedback && (
                  <div className="rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#10B981] ring-1 ring-[#10B981]/30">
                    {regionFeedback}
                  </div>
                )}

                <MotionButton
                  type="submit"
                  variant="secondary"
                  disabled={regionBusy}
                  className="w-full"
                >
                  {regionBusy ? 'Validating Geometry...' : 'Save Monitored Region'}
                </MotionButton>
              </form>
            </DoubleBezelCard>
          )}
        </div>

        {/* Right: Interactive Geospatial Map + Layer Controls */}
        <div className="xl:col-span-8 space-y-5">
          <DoubleBezelCard innerClassName="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setBasemap((b) => (b === 'satellite' ? 'dark' : 'satellite'))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1410] px-3 py-1.5 text-xs font-medium text-[#F3F6F1] ring-1 ring-[#F3F6F1]/15 cursor-pointer"
                >
                  <Stack size={14} className="text-[#10B981]" />
                  <span>
                    Basemap: {basemap === 'satellite' ? 'Satellite' : 'Dark Vector'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNdviLayer((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer ring-1 ${
                    showNdviLayer
                      ? 'bg-[#10B981]/15 text-[#10B981] ring-[#10B981]/40'
                      : 'bg-[#0B1410] text-[#F3F6F1]/65 ring-[#F3F6F1]/12'
                  }`}
                >
                  <Eye size={14} />
                  <span>NDVI Raster</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowChangeLayer((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer ring-1 ${
                    showChangeLayer
                      ? 'bg-[#10B981]/15 text-[#10B981] ring-[#10B981]/40'
                      : 'bg-[#0B1410] text-[#F3F6F1]/65 ring-[#F3F6F1]/12'
                  }`}
                >
                  <WarningCircle size={14} />
                  <span>Loss Mask</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPolygons((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer ring-1 ${
                    showPolygons
                      ? 'bg-[#10B981]/15 text-[#10B981] ring-[#10B981]/40'
                      : 'bg-[#0B1410] text-[#F3F6F1]/65 ring-[#F3F6F1]/12'
                  }`}
                >
                  <PolygonIcon size={14} />
                  <span>Candidate Patches</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#F3F6F1]/70">
                <SlidersHorizontal size={14} className="text-[#10B981]" />
                <span>Opacity</span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={layerOpacity}
                  onChange={(e) => setLayerOpacity(Number(e.target.value))}
                  className="w-20 accent-[#10B981]"
                />
              </div>
            </div>

            {drawingMode && (
              <div className="rounded-xl bg-[#10B981]/12 px-3.5 py-2 text-xs text-[#10B981] ring-1 ring-[#10B981]/35">
                Click at least 3 points on the map to outline your forest boundary, then click Save Monitored Region.
              </div>
            )}

            <div
              ref={mapContainerRef}
              className="h-[460px] w-full overflow-hidden rounded-xl ring-1 ring-[#F3F6F1]/12"
            />

            {ndviResults.length > 0 && (
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#0B1410]/85 p-3.5 ring-1 ring-[#F3F6F1]/10 md:grid-cols-12 md:items-center">
                <div className="md:col-span-7 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#10B981]">
                      ACTIVE LAYER: {activeObs?.observation_date}
                    </span>
                    <span className="font-mono text-[#F3F6F1]/60">
                      Mean NDVI {activeObs?.summary_stats.mean_ndvi.toFixed(3)} · Cloud Masked{' '}
                      {activeObs?.summary_stats.cloud_masked_pct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, ndviResults.length - 1)}
                    value={obsIndex}
                    onChange={(e) => setObsIndex(Number(e.target.value))}
                    className="w-full accent-[#10B981]"
                  />
                </div>
                <div className="md:col-span-5 flex items-center justify-between gap-3 border-t border-[#F3F6F1]/10 pt-2 md:border-t-0 md:border-l md:pt-0 md:pl-4">
                  <div>
                    <div className="font-mono text-[10px] text-[#F3F6F1]/55">
                      BASELINE ({baselineObs?.observation_date})
                    </div>
                    <div className="text-sm font-semibold text-[#F3F6F1]">
                      {baselineObs?.summary_stats.mean_ndvi.toFixed(3)} NDVI
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[10px] text-[#F3F6F1]/55">
                      TEMPORAL DELTA
                    </div>
                    <div className="text-sm font-bold text-[#10B981]">
                      {mlResult
                        ? `${mlResult.cluster_config.mean_delta_ndvi > 0 ? '+' : ''}${mlResult.cluster_config.mean_delta_ndvi}`
                        : '—'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </DoubleBezelCard>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <DoubleBezelCard innerClassName="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F6F1]">
                    K-Means Elbow Validation
                  </h3>
                  <p className="text-xs text-[#F3F6F1]/55">
                    Automatic cluster count selection (WCSS inertia)
                  </p>
                </div>
                {mlResult && (
                  <span className="rounded-full bg-[#10B981]/15 px-2.5 py-1 font-mono text-[11px] text-[#10B981]">
                    Optimal k={mlResult.cluster_config.optimal_k}
                  </span>
                )}
              </div>
              <div className="h-52">
                {elbowData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={elbowData}>
                      <CartesianGrid
                        stroke="rgba(243,246,241,0.08)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="k"
                        stroke="rgba(243,246,241,0.5)"
                        tick={{ fontSize: 11, fill: '#F3F6F1' }}
                      />
                      <YAxis
                        stroke="rgba(243,246,241,0.5)"
                        tick={{ fontSize: 11, fill: '#F3F6F1' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1410',
                          borderColor: 'rgba(243,246,241,0.16)',
                          borderRadius: 10,
                          color: '#F3F6F1',
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="inertia"
                        name="WCSS Inertia"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#10B981' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#F3F6F1]/50">
                    Run an analysis to inspect K-means Elbow curve.
                  </div>
                )}
              </div>
            </DoubleBezelCard>

            <DoubleBezelCard innerClassName="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F6F1]">
                    Canopy Density Distribution (%)
                  </h3>
                  <p className="text-xs text-[#F3F6F1]/55">
                    Dense canopy vs. sparse/cleared area across observations
                  </p>
                </div>
                {mlResult && (
                  <span className="rounded-full bg-[#F3F6F1]/10 px-2.5 py-1 font-mono text-[11px] text-[#F3F6F1]">
                    Loss: {mlResult.loss_area_ha} ha
                  </span>
                )}
              </div>
              <div className="h-52">
                {ndviChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ndviChartData}>
                      <CartesianGrid
                        stroke="rgba(243,246,241,0.08)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="date"
                        stroke="rgba(243,246,241,0.5)"
                        tick={{ fontSize: 10, fill: '#F3F6F1' }}
                      />
                      <YAxis
                        stroke="rgba(243,246,241,0.5)"
                        tick={{ fontSize: 11, fill: '#F3F6F1' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1410',
                          borderColor: 'rgba(243,246,241,0.16)',
                          borderRadius: 10,
                          color: '#F3F6F1',
                          fontSize: 12,
                        }}
                      />
                      <Bar
                        dataKey="dense"
                        name="Dense Forest %"
                        fill="#10B981"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="sparse"
                        name="Sparse / Cleared %"
                        fill="#F43F5E"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#F3F6F1]/50">
                    No observations yet.
                  </div>
                )}
              </div>
            </DoubleBezelCard>
          </div>

          {mlResult && (
            <DoubleBezelCard innerClassName="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F6F1]">
                    ML Clustering &amp; Sentinel-2 Provenance
                  </h3>
                  <p className="text-xs text-[#F3F6F1]/60">
                    Verification label:{' '}
                    <span className="font-mono text-[#10B981]">
                      {mlResult.verification_status}
                    </span>{' '}
                    · Model {mlResult.model_version}
                  </p>
                </div>
                <span className="rounded-full bg-[#10B981]/15 px-3 py-1 font-mono text-xs text-[#10B981]">
                  Score {mlResult.change_score}/100 ({mlResult.severity})
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F3F6F1]/10 font-mono text-[10px] uppercase tracking-wider text-[#F3F6F1]/55">
                      <th className="py-2 pr-4">Cluster</th>
                      <th className="py-2 pr-4">Classification</th>
                      <th className="py-2 pr-4">Share</th>
                      <th className="py-2 pr-4">Mean T1</th>
                      <th className="py-2 pr-4">Mean T2</th>
                      <th className="py-2">Mean ΔNDVI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F6F1]/8">
                    {clusterSummary.map((c) => (
                      <tr key={c.cluster_id}>
                        <td className="py-2 pr-4 font-mono">C{c.cluster_id}</td>
                        <td className="py-2 pr-4 font-medium text-[#F3F6F1]">
                          {c.classification}
                        </td>
                        <td className="py-2 pr-4 font-mono">{c.pixel_pct}%</td>
                        <td className="py-2 pr-4 font-mono">{c.mean_ndvi_t1}</td>
                        <td className="py-2 pr-4 font-mono">{c.mean_ndvi_t2}</td>
                        <td
                          className={`py-2 font-mono ${
                            c.mean_delta_ndvi < -0.15
                              ? 'text-rose-400'
                              : 'text-[#10B981]'
                          }`}
                        >
                          {c.mean_delta_ndvi}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {scenes.length > 0 && (
                <div className="border-t border-[#F3F6F1]/10 pt-3 flex flex-wrap gap-2">
                  {scenes.map((sc) => (
                    <span
                      key={sc.image_id}
                      className="rounded-lg bg-[#0B1410] px-2.5 py-1 font-mono text-[10px] text-[#F3F6F1]/70 ring-1 ring-[#F3F6F1]/10"
                    >
                      {sc.capture_date} · {sc.product_id.slice(0, 22)}… ·{' '}
                      {sc.cloud_cover}% cloud
                    </span>
                  ))}
                </div>
              )}
            </DoubleBezelCard>
          )}
        </div>
      </div>
    </div>
  );
}
