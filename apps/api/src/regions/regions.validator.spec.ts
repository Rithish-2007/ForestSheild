import { BadRequestException } from '@nestjs/common';
import { bboxToPolygon, validateAndMeasureRegion } from './regions.validator';

describe('validateAndMeasureRegion', () => {
  it('calculates bbox and geodesic area in hectares for valid EPSG:4326 polygon', () => {
    const polygon = bboxToPolygon([-55.12, -3.28, -54.96, -3.14]);
    const res = validateAndMeasureRegion(polygon, 'EPSG:4326');
    expect(res.bbox).toEqual([-55.12, -3.28, -54.96, -3.14]);
    expect(res.areaHa).toBeGreaterThan(20_000);
    expect(res.areaHa).toBeLessThan(35_000);
  });

  it('rejects unsupported coordinate reference systems', () => {
    const polygon = bboxToPolygon([-55.12, -3.28, -54.96, -3.14]);
    expect(() => validateAndMeasureRegion(polygon, 'EPSG:3857')).toThrow(
      BadRequestException,
    );
  });

  it('rejects regions exceeding area limit', () => {
    const huge = bboxToPolygon([-60, -10, -50, 0]);
    expect(() => validateAndMeasureRegion(huge, 'EPSG:4326')).toThrow(
      BadRequestException,
    );
  });
});
