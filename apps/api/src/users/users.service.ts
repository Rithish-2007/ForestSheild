import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { UserRole, UserStatus } from '../common/roles.enum';
import { UserEntity } from '../entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
  ) {}

  async listUsers() {
    const users = await this.usersRepo.find({ order: { created_at: 'DESC' } });
    return users.map(({ password_hash: _, ...rest }) => rest);
  }

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }
    const password_hash = await bcrypt.hash(input.password, 10);
    const saved = await this.usersRepo.save(
      this.usersRepo.create({
        name: input.name.trim(),
        email,
        password_hash,
        role: input.role,
        status: UserStatus.ACTIVE,
      }),
    );
    const { password_hash: _, ...safe } = saved;
    return safe;
  }

  async updateUser(
    userId: string,
    updates: { role?: UserRole; status?: UserStatus; name?: string },
  ) {
    const user = await this.usersRepo.findOne({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (updates.role) user.role = updates.role;
    if (updates.status) user.status = updates.status;
    if (updates.name) user.name = updates.name.trim();
    const saved = await this.usersRepo.save(user);
    const { password_hash: _, ...safe } = saved;
    return safe;
  }
}
