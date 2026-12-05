import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertsModule } from '../alerts/alerts.module';
import { JobEntity } from '../entities/job.entity';
import { MLResultEntity } from '../entities/ml-result.entity';
import { ModelRegistryEntity } from '../entities/model-registry.entity';
import { NDVIResultEntity } from '../entities/ndvi-result.entity';
import { SatelliteImageEntity } from '../entities/satellite-image.entity';
import { RegionsModule } from '../regions/regions.module';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      JobEntity,
      SatelliteImageEntity,
      NDVIResultEntity,
      MLResultEntity,
      ModelRegistryEntity,
    ]),
    RegionsModule,
    AlertsModule,
  ],
  providers: [AnalysisService],
  controllers: [AnalysisController],
  exports: [AnalysisService],
})
export class AnalysisModule {}
