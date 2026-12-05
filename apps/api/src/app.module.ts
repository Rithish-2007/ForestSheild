import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { AlertsModule } from './alerts/alerts.module';
import { AnalysisModule } from './analysis/analysis.module';
import { AuthModule } from './auth/auth.module';
import { AlertEntity } from './entities/alert.entity';
import { JobEntity } from './entities/job.entity';
import { MLResultEntity } from './entities/ml-result.entity';
import { ModelRegistryEntity } from './entities/model-registry.entity';
import { NDVIResultEntity } from './entities/ndvi-result.entity';
import { RegionEntity } from './entities/region.entity';
import { ReportEntity } from './entities/report.entity';
import { SatelliteImageEntity } from './entities/satellite-image.entity';
import { UserEntity } from './entities/user.entity';
import { HealthController } from './health.controller';
import { RegionsModule } from './regions/regions.module';
import { ReportsModule } from './reports/reports.module';
import { SeedService } from './seed.service';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

const dbDir = path.resolve(process.cwd(), '..', '..', 'storage', 'db');
fs.mkdirSync(dbDir, { recursive: true });

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqljs',
      location:
        process.env.NODE_ENV === 'test'
          ? undefined
          : path.join(dbDir, 'forestshield.sqlite'),
      autoSave: process.env.NODE_ENV !== 'test',
      synchronize: true,
      entities: [
        UserEntity,
        RegionEntity,
        SatelliteImageEntity,
        NDVIResultEntity,
        MLResultEntity,
        JobEntity,
        AlertEntity,
        ReportEntity,
        ModelRegistryEntity,
      ],
    }),
    TypeOrmModule.forFeature([UserEntity, RegionEntity, ModelRegistryEntity]),
    StorageModule,
    AuthModule,
    UsersModule,
    RegionsModule,
    AlertsModule,
    AnalysisModule,
    ReportsModule,
  ],
  controllers: [HealthController],
  providers: [SeedService],
})
export class AppModule {}
