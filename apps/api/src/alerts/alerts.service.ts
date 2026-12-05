import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { AlertEntity } from '../entities/alert.entity';
import { AnalysisGateway } from '../analysis/analysis.gateway';
import { StorageService } from '../storage/storage.service';

export interface AlertRuleConfig {
  min_change_score: number;
  min_loss_area_ha: number;
  max_cloud_cover: number;
  suppression_window_hours: number;
  email_notifications_enabled: boolean;
  notification_recipients: string[];
}

@Injectable()
export class AlertsService {
  private ruleConfig: AlertRuleConfig = {
    min_change_score: 25,
    min_loss_area_ha: 1.5,
    max_cloud_cover: 35,
    suppression_window_hours: 24,
    email_notifications_enabled: true,
    notification_recipients: [
      'officer@forestshield.org',
      'researcher@forestshield.org',
    ],
  };

  constructor(
    @InjectRepository(AlertEntity)
    private readonly alertsRepo: Repository<AlertEntity>,
    private readonly gateway: AnalysisGateway,
    private readonly storageService: StorageService,
  ) {}

  getRuleConfig(): AlertRuleConfig {
    return { ...this.ruleConfig };
  }

  updateRuleConfig(partial: Partial<AlertRuleConfig>): AlertRuleConfig {
    this.ruleConfig = { ...this.ruleConfig, ...partial };
    return this.getRuleConfig();
  }

  async listAlerts(filters?: { regionId?: string; status?: string }) {
    const where: Record<string, string> = {};
    if (filters?.regionId) where.region_id = filters.regionId;
    if (filters?.status) where.status = filters.status;
    return this.alertsRepo.find({
      where,
      order: { detected_at: 'DESC' },
    });
  }

  async evaluateAndCreateAlert(input: {
    region_id: string;
    region_name: string;
    job_id: string;
    change_score: number;
    severity: string;
    loss_area_ha: number;
    avg_cloud_cover: number;
    observation_start: string;
    observation_end: string;
    evidence_ref: string;
  }): Promise<{ created: boolean; suppressed: boolean; alert?: AlertEntity }> {
    if (
      input.change_score < this.ruleConfig.min_change_score ||
      input.loss_area_ha < this.ruleConfig.min_loss_area_ha ||
      input.avg_cloud_cover > this.ruleConfig.max_cloud_cover
    ) {
      return { created: false, suppressed: false };
    }

    const cutoff = new Date(
      Date.now() - this.ruleConfig.suppression_window_hours * 3600 * 1000,
    );
    const recentSimilar = await this.alertsRepo.findOne({
      where: {
        region_id: input.region_id,
        status: 'OPEN',
        detected_at: MoreThan(cutoff),
      },
      order: { detected_at: 'DESC' },
    });

    if (recentSimilar) {
      recentSimilar.suppressed_duplicates += 1;
      recentSimilar.change_score = Math.max(
        recentSimilar.change_score,
        input.change_score,
      );
      recentSimilar.loss_area_ha = Math.max(
        recentSimilar.loss_area_ha,
        input.loss_area_ha,
      );
      await this.alertsRepo.save(recentSimilar);
      return { created: false, suppressed: true, alert: recentSimilar };
    }

    const alert = await this.alertsRepo.save(
      this.alertsRepo.create({
        region_id: input.region_id,
        region_name: input.region_name,
        job_id: input.job_id,
        severity: input.severity,
        status: 'OPEN',
        title: `Potential canopy loss in ${input.region_name}`,
        summary: `K-means temporal detection identified ${input.loss_area_ha} ha of candidate vegetation loss (change score ${input.change_score}/100) between ${input.observation_start} and ${input.observation_end}. Pending field verification.`,
        change_score: input.change_score,
        loss_area_ha: input.loss_area_ha,
        observation_start: input.observation_start,
        observation_end: input.observation_end,
        evidence_ref: input.evidence_ref,
        suppressed_duplicates: 0,
      }),
    );

    if (this.ruleConfig.email_notifications_enabled) {
      this.storageService.putJson(`notifications/sns_alert_${alert.alert_id}.json`, {
        channel: 'SNS_EMAIL_DISPATCH',
        recipients: this.ruleConfig.notification_recipients,
        subject: `[ForestShield ${alert.severity}] ${alert.title}`,
        body: alert.summary,
        dispatched_at: new Date().toISOString(),
      });
    }

    this.gateway.emitAlertCreated(alert);
    return { created: true, suppressed: false, alert };
  }

  async updateStatus(alertId: string, status: string, updatedBy: string) {
    const alert = await this.alertsRepo.findOne({ where: { alert_id: alertId } });
    if (!alert) {
      throw new NotFoundException('Alert not found');
    }
    alert.status = status;
    alert.updated_by = updatedBy;
    return this.alertsRepo.save(alert);
  }
}
