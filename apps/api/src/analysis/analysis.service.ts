import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { Repository } from 'typeorm';
import { AlertsService } from '../alerts/alerts.service';
import { JobEntity } from '../entities/job.entity';
import { MLResultEntity } from '../entities/ml-result.entity';
import { ModelRegistryEntity } from '../entities/model-registry.entity';
import { NDVIResultEntity } from '../entities/ndvi-result.entity';
import { RegionEntity } from '../entities/region.entity';
import { SatelliteImageEntity } from '../entities/satellite-image.entity';
import { RegionsService } from '../regions/regions.service';
import { StorageService } from '../storage/storage.service';
import { AnalysisGateway } from './analysis.gateway';

const execFileAsync = promisify(execFile);

export interface StartJobInput {
  region_id: string;
  start_date: string;
  end_date: string;
  max_cloud_cover?: number;
  delta_threshold?: number;
  deforestation_intensity?: number;
  allow_network?: boolean;
}

@Injectable()
export class AnalysisService {
  private readonly logger = new Logger(AnalysisService.name);
  private readonly geospatialRoot = path.resolve(
    process.cwd(),
    '..',
    '..',
    'services',
    'geospatial',
  );

  constructor(
    @InjectRepository(JobEntity)
    private readonly jobsRepo: Repository<JobEntity>,
    @InjectRepository(SatelliteImageEntity)
    private readonly imagesRepo: Repository<SatelliteImageEntity>,
    @InjectRepository(NDVIResultEntity)
    private readonly ndviRepo: Repository<NDVIResultEntity>,
    @InjectRepository(MLResultEntity)
    private readonly mlRepo: Repository<MLResultEntity>,
    @InjectRepository(ModelRegistryEntity)
    private readonly modelRepo: Repository<ModelRegistryEntity>,
    private readonly regionsService: RegionsService,
    private readonly storageService: StorageService,
    private readonly alertsService: AlertsService,
    private readonly gateway: AnalysisGateway,
  ) {}

  async startJob(input: StartJobInput, createdBy: string): Promise<JobEntity> {
    if (new Date(input.end_date) <= new Date(input.start_date)) {
      throw new BadRequestException('end_date must be after start_date');
    }
    const region = await this.regionsService.getRegion(input.region_id);

    const job = await this.jobsRepo.save(
      this.jobsRepo.create({
        region_id: region.region_id,
        created_by: createdBy,
        start_date: input.start_date,
        end_date: input.end_date,
        max_cloud_cover: input.max_cloud_cover ?? 25,
        status: 'QUEUED',
        progress: 5,
        current_stage: 'Queued for satellite discovery',
      }),
    );

    this.gateway.emitJobUpdate({
      job_id: job.job_id,
      region_id: region.region_id,
      status: job.status,
      progress: job.progress,
      current_stage: job.current_stage,
    });

    // Trigger asynchronous background processing (mirrors Step Functions workflow)
    void this.executePipelineWithRetry(job, region, input);
    return job;
  }

  async executePipelineSynchronously(
    input: StartJobInput,
    createdBy: string,
  ): Promise<JobEntity> {
    const region = await this.regionsService.getRegion(input.region_id);
    const job = await this.jobsRepo.save(
      this.jobsRepo.create({
        region_id: region.region_id,
        created_by: createdBy,
        start_date: input.start_date,
        end_date: input.end_date,
        max_cloud_cover: input.max_cloud_cover ?? 25,
        status: 'QUEUED',
        progress: 5,
        current_stage: 'Queued for satellite discovery',
      }),
    );
    await this.executePipelineWithRetry(job, region, input);
    return this.getJob(job.job_id);
  }

  private async updateJobProgress(
    job: JobEntity,
    status: string,
    progress: number,
    stage: string,
    extra?: Partial<JobEntity>,
  ) {
    job.status = status;
    job.progress = progress;
    job.current_stage = stage;
    if (extra) {
      Object.assign(job, extra);
    }
    await this.jobsRepo.save(job);
    this.gateway.emitJobUpdate({
      job_id: job.job_id,
      region_id: job.region_id,
      status: job.status,
      progress: job.progress,
      current_stage: job.current_stage,
      error_message: job.error_message,
    });
  }

  private async executePipelineWithRetry(
    job: JobEntity,
    region: RegionEntity,
    input: StartJobInput,
  ) {
    const maxAttempts = 2;
    let lastErr: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await this.runPipelineStage(job, region, input);
        return;
      } catch (err) {
        lastErr = err;
        this.logger.warn(
          `Job ${job.job_id} attempt ${attempt} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    await this.updateJobProgress(
      job,
      'FAILED',
      100,
      'Workflow failed after retry limit',
      {
        completed_at: new Date(),
        error_code: 'GEOSPATIAL_PIPELINE_ERROR',
        error_message:
          lastErr instanceof Error ? lastErr.message : String(lastErr),
      },
    );
  }

  private async runPipelineStage(
    job: JobEntity,
    region: RegionEntity,
    input: StartJobInput,
  ) {
    await this.updateJobProgress(
      job,
      'DISCOVERING',
      20,
      'Discovering Copernicus Sentinel-2 L2A scenes',
    );

    const workDir = this.storageService.getObjectPath(
      `jobs/${job.job_id}`,
    );
    fs.mkdirSync(workDir, { recursive: true });
    const inputPath = path.join(workDir, 'input.json');
    const resultPath = path.join(workDir, 'result.json');

    fs.writeFileSync(
      inputPath,
      JSON.stringify(
        {
          bbox: region.bbox,
          start_date: input.start_date,
          end_date: input.end_date,
          max_cloud_cover: input.max_cloud_cover ?? 25,
          delta_threshold: input.delta_threshold ?? -0.18,
          deforestation_intensity: input.deforestation_intensity ?? 0.22,
          output_dir: workDir,
          allow_network: input.allow_network ?? false,
        },
        null,
        2,
      ),
      'utf-8',
    );

    await this.updateJobProgress(
      job,
      'PROCESSING_NDVI',
      50,
      'Masking clouds and computing Red/NIR NDVI layers',
    );

    const pythonCmd = process.env.PYTHON_BIN || 'python';
    await execFileAsync(
      pythonCmd,
      [
        '-m',
        'forestshield_geo.cli',
        'analyze',
        '--input-json',
        inputPath,
        '--result-json',
        resultPath,
      ],
      {
        env: {
          ...process.env,
          PYTHONPATH: this.geospatialRoot,
        },
        timeout: 120_000,
      },
    );

    await this.updateJobProgress(
      job,
      'CLUSTERING',
      80,
      'Running K-means clustering and temporal change comparison',
    );

    const parsed = JSON.parse(fs.readFileSync(resultPath, 'utf-8'));

    // Persist satellite imagery metadata
    let cloudSum = 0;
    for (const sc of parsed.scenes || []) {
      cloudSum += Number(sc.cloud_cover || 0);
      const metaKey = `scenes/${job.job_id}/${sc.product_id}.json`;
      const s3Uri = this.storageService.putJson(metaKey, sc);
      await this.imagesRepo.save(
        this.imagesRepo.create({
          region_id: region.region_id,
          job_id: job.job_id,
          product_id: sc.product_id,
          capture_date: sc.capture_date,
          cloud_cover: sc.cloud_cover,
          processing_level: sc.processing_level || 'L2A',
          source: sc.source || 'Copernicus Sentinel-2',
          s3_uri: s3Uri,
        }),
      );
    }

    // Persist NDVI observations
    for (const obs of parsed.observations || []) {
      const pngName = path.basename(obs.ndvi_png_path);
      const assetKey = `jobs/${job.job_id}/${pngName}`;
      await this.ndviRepo.save(
        this.ndviRepo.create({
          region_id: region.region_id,
          job_id: job.job_id,
          observation_date: obs.observation_date,
          summary_stats: obs.summary_stats,
          raster_uri: this.storageService.toS3Uri(assetKey),
          preview_url: this.storageService.toPublicAssetUrl(assetKey),
          bbox: region.bbox,
        }),
      );
    }

    // Persist ML result
    const ml = parsed.ml_result;
    const geojsonKey = `jobs/${job.job_id}/candidate_changes.geojson`;
    const changeImgKey = `jobs/${job.job_id}/change_mask.png`;
    const savedMl = await this.mlRepo.save(
      this.mlRepo.create({
        region_id: region.region_id,
        job_id: job.job_id,
        model_version: ml.model_version,
        cluster_config: {
          optimal_k: ml.optimal_k,
          elbow_curve: ml.elbow_curve,
          cluster_summary: ml.cluster_summary,
          mean_delta_ndvi: ml.mean_delta_ndvi,
          loss_pixel_pct: ml.loss_pixel_pct,
        },
        change_score: ml.change_score,
        severity: ml.severity,
        loss_area_ha: ml.loss_area_ha,
        verification_status: ml.verification_status,
        geometry_uri: this.storageService.toS3Uri(geojsonKey),
        geojson_payload: ml.geojson,
        change_overlay_url: this.storageService.toPublicAssetUrl(changeImgKey),
      }),
    );

    const avgCloud =
      parsed.scenes?.length > 0 ? cloudSum / parsed.scenes.length : 0;

    await this.alertsService.evaluateAndCreateAlert({
      region_id: region.region_id,
      region_name: region.name,
      job_id: job.job_id,
      change_score: savedMl.change_score,
      severity: savedMl.severity,
      loss_area_ha: savedMl.loss_area_ha,
      avg_cloud_cover: avgCloud,
      observation_start: input.start_date,
      observation_end: input.end_date,
      evidence_ref: savedMl.geometry_uri,
    });

    await this.updateJobProgress(
      job,
      'COMPLETED',
      100,
      'Analysis complete and persisted',
      { completed_at: new Date() },
    );
  }

  async listJobs(regionId?: string) {
    const where = regionId ? { region_id: regionId } : {};
    return this.jobsRepo.find({ where, order: { started_at: 'DESC' } });
  }

  async getJob(jobId: string) {
    const job = await this.jobsRepo.findOne({ where: { job_id: jobId } });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async getRegionHistory(regionId: string) {
    const region = await this.regionsService.getRegion(regionId);
    const [jobs, scenes, ndviResults, mlResults] = await Promise.all([
      this.jobsRepo.find({ where: { region_id: regionId }, order: { started_at: 'DESC' } }),
      this.imagesRepo.find({ where: { region_id: regionId }, order: { capture_date: 'ASC' } }),
      this.ndviRepo.find({ where: { region_id: regionId }, order: { observation_date: 'ASC' } }),
      this.mlRepo.find({ where: { region_id: regionId }, order: { created_at: 'DESC' } }),
    ]);

    return {
      region,
      jobs,
      scenes,
      ndvi_results: ndviResults,
      ml_results: mlResults,
    };
  }

  async getJobResults(jobId: string) {
    const job = await this.getJob(jobId);
    const [scenes, ndviResults, mlResult] = await Promise.all([
      this.imagesRepo.find({ where: { job_id: jobId }, order: { capture_date: 'ASC' } }),
      this.ndviRepo.find({ where: { job_id: jobId }, order: { observation_date: 'ASC' } }),
      this.mlRepo.findOne({ where: { job_id: jobId } }),
    ]);
    return {
      job,
      scenes,
      ndvi_results: ndviResults,
      ml_result: mlResult,
    };
  }

  async listModels() {
    return this.modelRepo.find({ order: { created_at: 'DESC' } });
  }
}
