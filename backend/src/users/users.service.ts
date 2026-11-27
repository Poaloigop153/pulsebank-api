import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Like, Repository } from 'typeorm';
import { paginate } from '../common/dto/pagination-query.dto';
import { Role } from '../common/enums';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './user.entity';

export const BCRYPT_SALT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findAll(query: QueryUsersDto) {
    const { page, limit, role, search } = query;
    const base = role ? { role } : {};
    const where = search
      ? [
          { ...base, fullName: Like(`%${search}%`) },
          { ...base, email: Like(`%${search}%`) },
        ]
      : base;

    const [users, total] = await this.usersRepository.findAndCount({
      where,
      order: { id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return paginate(users, total, page, limit);
  }

  async findOne(id: number): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  /** Used by the login flow. This and findByIdWithPassword are the only places the hash is loaded. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.toLowerCase() })
      .getOne();
  }

  async findByIdWithPassword(id: number): Promise<User> {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id })
      .getOne();
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  async create(dto: CreateUserDto): Promise<User> {
    const email = dto.email.toLowerCase();
    if (await this.usersRepository.exists({ where: { email } })) {
      throw new ConflictException('Email is already registered');
    }

    // Never store plain-text passwords: hash with bcrypt (salted, 10 rounds)
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);
    const user = this.usersRepository.create({
      fullName: dto.fullName,
      email,
      phone: dto.phone ?? null,
      role: dto.role ?? Role.CUSTOMER,
      passwordHash,
    });
    const saved = await this.usersRepository.save(user);
    return this.findOne(saved.id); // re-read so the hash is not part of the response
  }

  async update(id: number, dto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);
    if (dto.email) {
      dto.email = dto.email.toLowerCase();
      if (dto.email !== user.email && (await this.usersRepository.exists({ where: { email: dto.email } }))) {
        throw new ConflictException('Email is already registered');
      }
    }
    Object.assign(user, dto);
    await this.usersRepository.save(user);
    return this.findOne(id);
  }

  async changePassword(id: number, newPassword: string): Promise<void> {
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    await this.usersRepository.update(id, { passwordHash });
  }

  /**
   * Hard delete is only allowed for users without banking records.
   * Users with accounts or loans should be deactivated (isActive=false) instead,
   * because financial history must be kept.
   */
  async remove(id: number): Promise<void> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { accounts: true, loans: true },
    });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    if (user.accounts.length > 0 || user.loans.length > 0) {
      throw new ConflictException(
        `User #${id} has ${user.accounts.length} account(s) and ${user.loans.length} loan(s). Deactivate the user instead (PATCH isActive=false).`,
      );
    }
    await this.usersRepository.delete(id);
  }
}
