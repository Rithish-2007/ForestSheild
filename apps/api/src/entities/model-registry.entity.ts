import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'model_registry' })
export class ModelRegistryEntity {
  @PrimaryColumn({ length: 64 })
  model_version!: string;

  @Column({ length: 120 })
  algorithm!: string;

  @Column({ type: 'simple-json' })
  parameters!: Record<string, unknown>;

  @Column({ type: 'simple-json' })
  metrics!: Record<string, unknown>;

  @Column({ length: 32, default: 'ACTIVE' })
  status!: string;

  @CreateDateColumn()
  created_at!: Date;
}
