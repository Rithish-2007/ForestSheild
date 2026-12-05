import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'reports' })
export class ReportEntity {
  @PrimaryGeneratedColumn('uuid')
  report_id!: string;

  @Column()
  region_id!: string;

  @Column({ length: 140 })
  region_name!: string;

  @Column()
  job_id!: string;

  @Column({ length: 80 })
  report_period!: string;

  @Column({ length: 320 })
  s3_uri!: string;

  @Column({ length: 320 })
  local_path!: string;

  @Column({ length: 64 })
  model_version!: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  email_sent_to!: string | null;

  @Column({ length: 120 })
  generated_by!: string;

  @CreateDateColumn()
  generated_at!: Date;
}
