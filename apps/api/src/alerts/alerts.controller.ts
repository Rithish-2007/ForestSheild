import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../common/roles.enum';
import { AlertsService } from './alerts.service';

class UpdateAlertStatusDto {
  @IsIn(['OPEN', 'ACKNOWLEDGED', 'FIELD_VERIFIED', 'FALSE_POSITIVE', 'RESOLVED'])
  status!: string;
}

class UpdateAlertRulesDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  min_change_score?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  min_loss_area_ha?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  max_cloud_cover?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  suppression_window_hours?: number;

  @IsOptional()
  @IsBoolean()
  email_notifications_enabled?: boolean;

  @IsOptional()
  @IsArray()
  notification_recipients?: string[];
}

@Controller('alerts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  listAlerts(
    @Query('regionId') regionId?: string,
    @Query('status') status?: string,
  ) {
    return this.alertsService.listAlerts({ regionId, status });
  }

  @Get('rules')
  getRules() {
    return this.alertsService.getRuleConfig();
  }

  @Put('rules')
  @Roles(UserRole.ADMINISTRATOR)
  updateRules(@Body() dto: UpdateAlertRulesDto) {
    return this.alertsService.updateRuleConfig(dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMINISTRATOR, UserRole.MONITORING_OFFICER)
  updateAlertStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAlertStatusDto,
    @Request() req: { user: { email: string } },
  ) {
    return this.alertsService.updateStatus(id, dto.status, req.user.email);
  }
}
