export type UserRole =
  | 'ADMINISTRATOR'
  | 'FOREST_RESEARCHER'
  | 'MONITORING_OFFICER';

export interface UserProfile {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'ACTIVE' | 'DISABLED';
  created_at?: string;
}

export interface Region {
  region_id: string;
  name: string;
  description: string;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
  bbox: [number, number, number, number];
  area: number;
  crs: string;
  created_by: string;
  created_at: string;
}

export interface AnalysisJob {
  job_id: string;
  region_id: string;
  created_by: string;
  start_date: string;
  end_date: string;
  max_cloud_cover: number;
  status:
    | 'QUEUED'
    | 'DISCOVERING'
    | 'PROCESSING_NDVI'
    | 'CLUSTERING'
    | 'COMPLETED'
    | 'FAILED';
  progress: number;
  current_stage: string;
  started_at: string;
  completed_at: string | null;
  error_code: string | null;
  error_message: string | null;
}

export interface SatelliteImage {
  image_id: string;
  region_id: string;
  job_id: string;
  product_id: string;
  capture_date: string;
  cloud_cover: number;
  processing_level: string;
  source: string;
  s3_uri: string;
}

export interface NDVIResult {
  result_id: string;
  region_id: string;
  job_id: string;
  observation_date: string;
  summary_stats: {
    mean_ndvi: number;
    median_ndvi: number;
    min_ndvi: number;
    max_ndvi: number;
    std_ndvi: number;
    valid_pixel_pct: number;
    cloud_masked_pct: number;
    dense_forest_pct: number;
    moderate_veg_pct: number;
    sparse_or_bare_pct: number;
    total_pixels: number;
  };
  raster_uri: string;
  preview_url: string;
  bbox: [number, number, number, number];
}

export interface ElbowPoint {
  k: number;
  inertia: number;
  silhouette: number;
}

export interface ClusterInfo {
  cluster_id: number;
  pixel_count: number;
  pixel_pct: number;
  mean_ndvi_t1: number;
  mean_ndvi_t2: number;
  mean_delta_ndvi: number;
  classification: string;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, unknown>;
    geometry: {
      type: 'Polygon';
      coordinates: number[][][];
    };
  }>;
}

export interface MLResult {
  result_id: string;
  region_id: string;
  job_id: string;
  model_version: string;
  cluster_config: {
    optimal_k: number;
    elbow_curve: ElbowPoint[];
    cluster_summary: ClusterInfo[];
    mean_delta_ndvi: number;
    loss_pixel_pct: number;
  };
  change_score: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  loss_area_ha: number;
  verification_status: string;
  geometry_uri: string;
  geojson_payload: GeoJsonFeatureCollection;
  change_overlay_url: string;
  created_at: string;
}

export interface AlertItem {
  alert_id: string;
  region_id: string;
  region_name: string;
  job_id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status:
    | 'OPEN'
    | 'ACKNOWLEDGED'
    | 'FIELD_VERIFIED'
    | 'FALSE_POSITIVE'
    | 'RESOLVED';
  title: string;
  summary: string;
  change_score: number;
  loss_area_ha: number;
  observation_start: string;
  observation_end: string;
  detected_at: string;
  evidence_ref: string;
  suppressed_duplicates: number;
  updated_by: string | null;
}

export interface AlertRuleConfig {
  min_change_score: number;
  min_loss_area_ha: number;
  max_cloud_cover: number;
  suppression_window_hours: number;
  email_notifications_enabled: boolean;
  notification_recipients: string[];
}

export interface ReportRecord {
  report_id: string;
  region_id: string;
  region_name: string;
  job_id: string;
  report_period: string;
  s3_uri: string;
  model_version: string;
  email_sent_to: string | null;
  generated_by: string;
  generated_at: string;
}

export interface ModelRegistryItem {
  model_version: string;
  algorithm: string;
  parameters: Record<string, unknown>;
  metrics: Record<string, unknown>;
  status: string;
  created_at: string;
}

export interface RegionHistoryResponse {
  region: Region;
  jobs: AnalysisJob[];
  scenes: SatelliteImage[];
  ndvi_results: NDVIResult[];
  ml_results: MLResult[];
}
