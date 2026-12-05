import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalysisGateway } from '../analysis/analysis.gateway';
import { AlertEntity } from '../entities/alert.entity';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';

@Module({
  imports: [TypeOrmModule.forFeature([AlertEntity])],
  providers: [AlertsService, AnalysisGateway],
  controllers: [AlertsController],
  exports: [AlertsService, AnalysisGateway],
})
export class AlertsModule {}
