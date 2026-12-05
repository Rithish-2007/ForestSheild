import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'ndvi_results' })
export class NDVIResultEntity {
  @PrimaryGeneratedColumn('uuid')
  result_id!: string;

  @Column()
  region_id!: string;

  @Column()
  job_id!: string;

  @Column({ length: 32 })
  observation_date!: string;

  @Column({ type: 'simple-json' })
  summary_stats!: Record<string, number>;

  @Column({ length: 320 })
  raster_uri!: string;

  @Column({ length: 320 })
  preview_url!: string;

  @Column({ type: 'simple-json' })
  bbox!: [number, number, number, number];

  @CreateDateColumn()
  created_at!: Date;
}
