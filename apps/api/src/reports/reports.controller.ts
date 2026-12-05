import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Request,
  Res,
  UseGuards,
} from '@nestjs/common';
import { IsEmail, IsOptional, IsUUID } from 'class-validator';
import { Response } from 'express';
import * as fs from 'fs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../common/roles.enum';
import { ReportsService } from './reports.service';

class GenerateReportDto {
  @IsUUID()
  job_id!: string;

  @IsOptional()
  @IsEmail()
  email_to?: string;
}

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  listReports(@Query('regionId') regionId?: string) {
    return this.reportsService.listReports(regionId);
  }

  @Post()
  @Roles(UserRole.ADMINISTRATOR, UserRole.FOREST_RESEARCHER)
  generateReport(
    @Body() dto: GenerateReportDto,
    @Request() req: { user: { email: string } },
  ) {
    return this.reportsService.generateReport(dto, req.user.email);
  }

  @Get(':id/download')
  async downloadReport(@Param('id') id: string, @Res() res: Response) {
    const report = await this.reportsService.getReport(id);
    if (!fs.existsSync(report.local_path)) {
      throw new NotFoundException('PDF artifact missing on disk');
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="forestshield-report-${report.report_id.slice(0, 8)}.pdf"`,
    );
    return res.sendFile(report.local_path);
  }
}
