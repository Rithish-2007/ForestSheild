import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'alerts' })
export class AlertEntity {
  @PrimaryGeneratedColumn('uuid')
  alert_id!: string;

  @Column()
  region_id!: string;

  @Column({ length: 140 })
  region_name!: string;

  @Column()
  job_id!: string;

  @Column({ length: 24 })
  severity!: string;

  @Column({ length: 32, default: 'OPEN' })
  status!: string;

  @Column({ length: 200 })
  title!: string;

  @Column({ type: 'text' })
  summary!: string;

  @Column({ type: 'float' })
  change_score!: number;

  @Column({ type: 'float', default: 0 })
  loss_area_ha!: number;

  @Column({ length: 32 })
  observation_start!: string;

  @Column({ length: 32 })
  observation_end!: string;

  @CreateDateColumn()
  detected_at!: Date;

  @Column({ length: 320 })
  evidence_ref!: string;

  @Column({ type: 'int', default: 0 })
  suppressed_duplicates!: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  updated_by!: string | null;
}
