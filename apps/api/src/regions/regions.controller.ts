import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../common/roles.enum';
import { RegionsService } from './regions.service';
import { GeoJsonPolygon } from './regions.validator';

class CreateRegionDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsObject()
  geometry?: GeoJsonPolygon;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  bbox?: [number, number, number, number];

  @IsOptional()
  @IsString()
  crs?: string;
}

@Controller('regions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RegionsController {
  constructor(private readonly regionsService: RegionsService) {}

  @Get()
  listRegions() {
    return this.regionsService.listRegions();
  }

  @Get(':id')
  getRegion(@Param('id') id: string) {
    return this.regionsService.getRegion(id);
  }

  @Post()
  @Roles(UserRole.ADMINISTRATOR, UserRole.FOREST_RESEARCHER)
  createRegion(
    @Body() dto: CreateRegionDto,
    @Request() req: { user: { email: string } },
  ) {
    return this.regionsService.createRegion(dto, req.user.email);
  }

  @Delete(':id')
  @Roles(UserRole.ADMINISTRATOR)
  deleteRegion(@Param('id') id: string) {
    return this.regionsService.deleteRegion(id);
  }
}
