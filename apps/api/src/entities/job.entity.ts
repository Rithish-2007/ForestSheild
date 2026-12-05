import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'jobs' })
export class JobEntity {
  @PrimaryGeneratedColumn('uuid')
  job_id!: string;

  @Column()
  region_id!: string;

  @Column({ length: 120 })
  created_by!: string;

  @Column({ length: 32 })
  start_date!: string;

  @Column({ length: 32 })
  end_date!: string;

  @Column({ type: 'float', default: 25 })
  max_cloud_cover!: number;

  @Column({ length: 32, default: 'QUEUED' })
  status!: string;

  @Column({ type: 'int', default: 0 })
  progress!: number;

  @Column({ length: 160, default: 'Queued for satellite discovery' })
  current_stage!: string;

  @CreateDateColumn()
  started_at!: Date;

  @Column({ type: 'datetime', nullable: true })
  completed_at!: Date | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  error_code!: string | null;

  @Column({ type: 'text', nullable: true })
  error_message!: string | null;
}
