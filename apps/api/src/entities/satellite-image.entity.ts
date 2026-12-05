import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'satellite_images' })
export class SatelliteImageEntity {
  @PrimaryGeneratedColumn('uuid')
  image_id!: string;

  @Column()
  region_id!: string;

  @Column()
  job_id!: string;

  @Column({ length: 180 })
  product_id!: string;

  @Column({ length: 32 })
  capture_date!: string;

  @Column({ type: 'float' })
  cloud_cover!: number;

  @Column({ length: 32, default: 'L2A' })
  processing_level!: string;

  @Column({ length: 180 })
  source!: string;

  @Column({ length: 320 })
  s3_uri!: string;

  @CreateDateColumn()
  created_at!: Date;
}
