import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { UserRole, UserStatus } from '../common/roles.enum';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  user_id!: string;

  @Column({ length: 120 })
  name!: string;

  @Column({ unique: true, length: 180 })
  email!: string;

  @Column()
  password_hash!: string;

  @Column({ type: 'varchar', length: 32, default: UserRole.FOREST_RESEARCHER })
  role!: UserRole;

  @Column({ type: 'varchar', length: 24, default: UserStatus.ACTIVE })
  status!: UserStatus;

  @CreateDateColumn()
  created_at!: Date;
}
