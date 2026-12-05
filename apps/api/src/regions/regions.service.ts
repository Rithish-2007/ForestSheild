import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RegionEntity } from '../entities/region.entity';
import {
  bboxToPolygon,
  GeoJsonPolygon,
  validateAndMeasureRegion,
} from './regions.validator';

@Injectable()
export class RegionsService {
  constructor(
    @InjectRepository(RegionEntity)
    private readonly regionsRepo: Repository<RegionEntity>,
  ) {}

  async listRegions() {
    return this.regionsRepo.find({ order: { created_at: 'DESC' } });
  }

  async getRegion(regionId: string) {
    const region = await this.regionsRepo.findOne({ where: { region_id: regionId } });
    if (!region) {
      throw new NotFoundException('Monitored region not found');
    }
    return region;
  }

  async createRegion(
    input: {
      name: string;
      description?: string;
      geometry?: GeoJsonPolygon;
      bbox?: [number, number, number, number];
      crs?: string;
    },
    createdBy: string,
  ) {
    const geom =
      input.geometry ??
      (input.bbox ? bboxToPolygon(input.bbox) : undefined);

    const { bbox, areaHa, normalizedGeometry } = validateAndMeasureRegion(
      geom as GeoJsonPolygon,
      input.crs || 'EPSG:4326',
    );

    const entity = this.regionsRepo.create({
      name: input.name.trim(),
      description: (input.description || '').trim(),
      geometry: normalizedGeometry,
      bbox,
      area: areaHa,
      crs: 'EPSG:4326',
      created_by: createdBy,
    });
    return this.regionsRepo.save(entity);
  }

  async deleteRegion(regionId: string) {
    const region = await this.getRegion(regionId);
    await this.regionsRepo.remove(region);
    return { deleted: true, region_id: regionId };
  }
}
