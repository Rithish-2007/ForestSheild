import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { Repository } from 'typeorm';
import { AnalysisService } from '../analysis/analysis.service';
import { ReportEntity } from '../entities/report.entity';
import { RegionsService } from '../regions/regions.service';
import { StorageService } from '../storage/storage.service';

const execFileAsync = promisify(execFile);

@Injectable()
export class ReportsService {
  private readonly geospatialRoot = path.resolve(
    process.cwd(),
    '..',
    '..',
    'services',
    'geospatial',
  );

  constructor(
    @InjectRepository(ReportEntity)
    private readonly reportsRepo: Repository<ReportEntity>,
    private readonly regionsService: RegionsService,
    private readonly analysisService: AnalysisService,
    private readonly storageService: StorageService,
  ) {}

  async listReports(regionId?: string) {
    const where = regionId ? { region_id: regionId } : {};
    return this.reportsRepo.find({ where, order: { generated_at: 'DESC' } });
  }

  async getReport(reportId: string) {
    const report = await this.reportsRepo.findOne({
      where: { report_id: reportId },
    });
    if (!report) throw new NotFoundException('Report not found');
    return report;
  }

  async generateReport(
    input: { job_id: string; email_to?: string },
    generatedBy: string,
  ) {
    const jobResults = await this.analysisService.getJobResults(input.job_id);
    if (jobResults.job.status !== 'COMPLETED' || !jobResults.ml_result) {
      throw new BadRequestException(
        'A completed analysis job is required to generate a PDF report.',
      );
    }
    const region = await this.regionsService.getRegion(jobResults.job.region_id);

    const reportKey = `reports/${region.region_id}/forestshield_${input.job_id}.pdf`;
    const pdfPath = this.storageService.getObjectPath(reportKey);
    const payloadPath = this.storageService.getObjectPath(
      `reports/${region.region_id}/payload_${input.job_id}.json`,
    );

    const jobDir = this.storageService.getObjectPath(`jobs/${input.job_id}`);
    const latestObs =
      jobResults.ndvi_results[jobResults.ndvi_results.length - 1];
    const latestNdviPng = latestObs
      ? path.join(jobDir, path.basename(latestObs.preview_url))
      : undefined;
    const changePng = path.join(jobDir, 'change_mask.png');

    const ml = jobResults.ml_result;
    const payload = {
      region: {
        name: region.name,
        area_ha: region.area,
        crs: region.crs,
      },
      start_date: jobResults.job.start_date,
      end_date: jobResults.job.end_date,
      scenes: jobResults.scenes,
      observations: jobResults.ndvi_results.map((o) => ({
        observation_date: o.observation_date,
        summary_stats: o.summary_stats,
      })),
      ml_result: {
        model_version: ml.model_version,
        optimal_k: (ml.cluster_config as Record<string, unknown>)?.optimal_k ?? 4,
        elbow_curve: (ml.cluster_config as Record<string, unknown>)?.elbow_curve ?? [],
        change_score: ml.change_score,
        severity: ml.severity,
        loss_area_ha: ml.loss_area_ha,
        loss_pixel_pct: (ml.cluster_config as Record<string, unknown>)?.loss_pixel_pct ?? 0,
        mean_delta_ndvi: (ml.cluster_config as Record<string, unknown>)?.mean_delta_ndvi ?? 0,
        verification_status: ml.verification_status,
        geojson: ml.geojson_payload,
      },
      ndvi_png_path: latestNdviPng,
      change_png_path: changePng,
    };

    fs.writeFileSync(payloadPath, JSON.stringify(payload, null, 2), 'utf-8');

    const pythonCmd = process.env.PYTHON_BIN || 'python';
    await execFileAsync(
      pythonCmd,
      [
        '-m',
        'forestshield_geo.cli',
        'report',
        '--input-json',
        payloadPath,
        '--output-pdf',
        pdfPath,
      ],
      {
        env: { ...process.env, PYTHONPATH: this.geospatialRoot },
        timeout: 60_000,
      },
    );

    if (input.email_to) {
      this.storageService.putJson(
        `notifications/report_email_${input.job_id}.json`,
        {
          to: input.email_to,
          subject: `ForestShield PDF Report: ${region.name}`,
          attachment_s3_uri: this.storageService.toS3Uri(reportKey),
          dispatched_at: new Date().toISOString(),
        },
      );
    }

    return this.reportsRepo.save(
      this.reportsRepo.create({
        region_id: region.region_id,
        region_name: region.name,
        job_id: jobResults.job.job_id,
        report_period: `${jobResults.job.start_date} to ${jobResults.job.end_date}`,
        s3_uri: this.storageService.toS3Uri(reportKey),
        local_path: pdfPath,
        model_version: ml.model_version,
        email_sent_to: input.email_to ?? null,
        generated_by: generatedBy,
      }),
    );
  }
}
