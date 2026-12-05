import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('ForestShield API (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let researcherToken: string;
  let officerToken: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_SEED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@forestshield.org', password: 'ForestAdmin!2026' })
      .expect(201);
    adminToken = adminLogin.body.access_token;

    const researcherLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'researcher@forestshield.org',
        password: 'ForestResearch!2026',
      })
      .expect(201);
    researcherToken = researcherLogin.body.access_token;

    const officerLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'officer@forestshield.org', password: 'ForestOfficer!2026' })
      .expect(201);
    officerToken = officerLogin.body.access_token;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('enforces RBAC across Admin, Researcher, and Officer roles', async () => {
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${researcherToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/regions')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        name: 'Forbidden Region',
        bbox: [-55.0, -3.0, -54.9, -2.9],
      })
      .expect(403);
  });

  it('creates a valid region, retrieves seeded history, and downloads a PDF report', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/regions')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({
        name: 'Borneo Peatland Test Sector',
        bbox: [113.8, -2.4, 113.92, -2.28],
      })
      .expect(201);

    expect(createRes.body.region_id).toBeDefined();
    expect(createRes.body.area).toBeGreaterThan(1000);

    const jobsRes = await request(app.getHttpServer())
      .get('/api/analysis/jobs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const completedJob = jobsRes.body.find(
      (j: { status: string }) => j.status === 'COMPLETED',
    );
    expect(completedJob).toBeDefined();

    const reportRes = await request(app.getHttpServer())
      .post('/api/reports')
      .set('Authorization', `Bearer ${researcherToken}`)
      .send({ job_id: completedJob.job_id })
      .expect(201);

    const pdfRes = await request(app.getHttpServer())
      .get(`/api/reports/${reportRes.body.report_id}/download`)
      .set('Authorization', `Bearer ${officerToken}`)
      .expect(200);

    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.length).toBeGreaterThan(5000);
  }, 60_000);
});
