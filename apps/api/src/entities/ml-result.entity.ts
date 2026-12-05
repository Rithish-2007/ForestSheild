import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'ml_results' })
export class MLResultEntity {
  @PrimaryGeneratedColumn('uuid')
  result_id!: string;

  @Column()
  region_id!: string;

  @Column()
  job_id!: string;

  @Column({ length: 64 })
  model_version!: string;

  @Column({ type: 'simple-json' })
  cluster_config!: Record<string, unknown>;

  @Column({ type: 'float' })
  change_score!: number;

  @Column({ length: 24 })
  severity!: string;

  @Column({ type: 'float', default: 0 })
  loss_area_ha!: number;

  @Column({ length: 64, default: 'POTENTIAL_CHANGE_UNVERIFIED' })
  verification_status!: string;

  @Column({ length: 320 })
  geometry_uri!: string;

  @Column({ type: 'simple-json' })
  geojson_payload!: Record<string, unknown>;

  @Column({ length: 320 })
  change_overlay_url!: string;

  @CreateDateColumn()
  created_at!: Date;
}
