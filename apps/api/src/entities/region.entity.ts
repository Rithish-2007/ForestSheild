import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'regions' })
export class RegionEntity {
  @PrimaryGeneratedColumn('uuid')
  region_id!: string;

  @Column({ length: 140 })
  name!: string;

  @Column({ type: 'text', default: '' })
  description!: string;

  @Column({ type: 'simple-json' })
  geometry!: {
    type: 'Polygon';
    coordinates: number[][][];
  };

  @Column({ type: 'simple-json' })
  bbox!: [number, number, number, number];

  @Column({ type: 'float' })
  area!: number;

  @Column({ length: 32, default: 'EPSG:4326' })
  crs!: string;

  @Column({ length: 120 })
  created_by!: string;

  @CreateDateColumn()
  created_at!: Date;
}
