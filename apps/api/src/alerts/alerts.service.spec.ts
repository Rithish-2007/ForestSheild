import { AlertsService } from './alerts.service';

describe('AlertsService suppression and threshold rules', () => {
  it('suppresses duplicate alerts within the configured cooldown window', async () => {
    const savedAlerts: Array<Record<string, unknown>> = [];
    const mockRepo = {
      find: jest.fn(async () => savedAlerts),
      findOne: jest.fn(async () => savedAlerts[0] || null),
      create: jest.fn((x) => ({ alert_id: 'alert-1', ...x })),
      save: jest.fn(async (entity) => {
        if (!savedAlerts.includes(entity)) savedAlerts.push(entity);
        return entity;
      }),
    };
    const mockGateway = { emitAlertCreated: jest.fn() };
    const mockStorage = { putJson: jest.fn() };

    const service = new AlertsService(
      mockRepo as never,
      mockGateway as never,
      mockStorage as never,
    );

    const first = await service.evaluateAndCreateAlert({
      region_id: 'r1',
      region_name: 'Sector Alpha',
      job_id: 'j1',
      change_score: 65,
      severity: 'HIGH',
      loss_area_ha: 12.4,
      avg_cloud_cover: 10,
      observation_start: '2026-01-01',
      observation_end: '2026-03-01',
      evidence_ref: 's3://forestshield-assets/j1/changes.geojson',
    });
    expect(first.created).toBe(true);
    expect(first.suppressed).toBe(false);

    const second = await service.evaluateAndCreateAlert({
      region_id: 'r1',
      region_name: 'Sector Alpha',
      job_id: 'j2',
      change_score: 72,
      severity: 'HIGH',
      loss_area_ha: 15.0,
      avg_cloud_cover: 8,
      observation_start: '2026-01-15',
      observation_end: '2026-03-15',
      evidence_ref: 's3://forestshield-assets/j2/changes.geojson',
    });
    expect(second.created).toBe(false);
    expect(second.suppressed).toBe(true);
    expect(second.alert?.suppressed_duplicates).toBe(1);
  });
});
