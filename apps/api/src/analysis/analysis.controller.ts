import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../common/roles.enum';
import { AnalysisService } from './analysis.service';

class CreateAnalysisJobDto {
  @IsUUID()
  region_id!: string;

  @IsDateString()
  start_date!: string;

  @IsDateString()
  end_date!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  max_cloud_cover?: number;

  @IsOptional()
  @IsNumber()
  @Min(-1)
  @Max(0)
  delta_threshold?: number;

  @IsOptional()
  @IsBoolean()
  allow_network?: boolean;
}

@Controller('analysis')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AnalysisController {
  constructor(private readonly analysisService: AnalysisService) {}

  @Post('jobs')
  @Roles(UserRole.ADMINISTRATOR, UserRole.FOREST_RESEARCHER)
  startJob(
    @Body() dto: CreateAnalysisJobDto,
    @Request() req: { user: { email: string } },
  ) {
    return this.analysisService.startJob(dto, req.user.email);
  }

  @Get('jobs')
  listJobs(@Query('regionId') regionId?: string) {
    return this.analysisService.listJobs(regionId);
  }

  @Get('jobs/:id')
  getJob(@Param('id') id: string) {
    return this.analysisService.getJob(id);
  }

  @Get('jobs/:id/results')
  getJobResults(@Param('id') id: string) {
    return this.analysisService.getJobResults(id);
  }

  @Get('regions/:regionId/history')
  getRegionHistory(@Param('regionId') regionId: string) {
    return this.analysisService.getRegionHistory(regionId);
  }

  @Get('models')
  listModels() {
    return this.analysisService.listModels();
  }
}
