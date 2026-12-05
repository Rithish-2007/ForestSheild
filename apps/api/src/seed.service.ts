import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { AnalysisService } from './analysis/analysis.service';
import { UserRole, UserStatus } from './common/roles.enum';
import { ModelRegistryEntity } from './entities/model-registry.entity';
import { RegionEntity } from './entities/region.entity';
import { UserEntity } from './entities/user.entity';
import { RegionsService } from './regions/regions.service';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
    @InjectRepository(RegionEntity)
    private readonly regionsRepo: Repository<RegionEntity>,
    @InjectRepository(ModelRegistryEntity)
    private readonly modelRepo: Repository<ModelRegistryEntity>,
    private readonly regionsService: RegionsService,
    private readonly analysisService: AnalysisService,
  ) {}

  async onModuleInit() {
    if (process.env.SKIP_SEED === 'true') return;

    await this.seedUsers();
    await this.seedModelRegistry();
    await this.seedInitialRegionsAndAnalysis();
  }

  private async seedUsers() {
    const defaults = [
      {
        name: 'Elena Vance (Admin)',
        email: 'admin@forestshield.org',
        pass: 'ForestAdmin!2026',
        role: UserRole.ADMINISTRATOR,
      },
      {
        name: 'Dr. Aris Thorne (Researcher)',
        email: 'researcher@forestshield.org',
        pass: 'ForestResearch!2026',
        role: UserRole.FOREST_RESEARCHER,
      },
      {
        name: 'Marcus Silva (Field Officer)',
        email: 'officer@forestshield.org',
        pass: 'ForestOfficer!2026',
        role: UserRole.MONITORING_OFFICER,
      },
    ];

    for (const u of defaults) {
      const exists = await this.usersRepo.findOne({ where: { email: u.email } });
      if (!exists) {
        const password_hash = await bcrypt.hash(u.pass, 10);
        await this.usersRepo.save(
          this.usersRepo.create({
            name: u.name,
            email: u.email,
            password_hash,
            role: u.role,
            status: UserStatus.ACTIVE,
          }),
        );
      }
    }
  }

  private async seedModelRegistry() {
    const existing = await this.modelRepo.findOne({
      where: { model_version: 'fs-kmeans-v1.2.0' },
    });
    if (!existing) {
      await this.modelRepo.save(
        this.modelRepo.create({
          model_version: 'fs-kmeans-v1.2.0',
          algorithm: 'K-Means Spatial-Temporal Clustering (Elbow k-Selection)',
          parameters: {
            k_range: [2, 6],
            features: [
              'ndvi_t1',
              'ndvi_t2',
              'delta_ndvi',
              'red_t2',
              'nir_t2',
              'spatial_gradient',
            ],
            delta_threshold: -0.18,
            min_baseline_ndvi: 0.42,
          },
          metrics: {
            avg_silhouette_score: 0.64,
            baseline_f1_proxy: 0.87,
            supported_sensor: 'Copernicus Sentinel-2 L2A',
          },
          status: 'ACTIVE',
        }),
      );
    }
  }

  private async seedInitialRegionsAndAnalysis() {
    const count = await this.regionsRepo.count();
    if (count > 0) return;

    const alpha = await this.regionsService.createRegion(
      {
        name: 'Tapajós Canopy Reserve — Sector Alpha',
        description:
          'Primary tropical lowland monitoring corridor bordering logging road spurs.',
        bbox: [-55.12, -3.28, -54.96, -3.14],
      },
      'admin@forestshield.org',
    );

    await this.regionsService.createRegion(
      {
        name: 'Nilgiri Biosphere — North Shola Buffer',
        description:
          'Montane evergreen and moist deciduous boundary under quarterly Sentinel-2 watch.',
        bbox: [76.52, 11.42, 76.68, 11.56],
      },
      'researcher@forestshield.org',
    );

    try {
      await this.analysisService.executePipelineSynchronously(
        {
          region_id: alpha.region_id,
          start_date: '2026-08-01',
          end_date: '2026-11-15',
          max_cloud_cover: 25,
          delta_threshold: -0.18,
          deforestation_intensity: 0.24,
          allow_network: false,
        },
        'admin@forestshield.org',
      );
      this.logger.log('Seeded initial regions and baseline analysis job');
    } catch (err) {
      this.logger.warn(
        `Initial seed analysis skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
