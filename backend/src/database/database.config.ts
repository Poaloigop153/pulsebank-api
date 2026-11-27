import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/** TypeORM connection settings, read from the .env file. */
export const databaseConfig = (config: ConfigService): TypeOrmModuleOptions => ({
  type: 'mysql',
  host: config.get<string>('DB_HOST', 'localhost'),
  port: Number(config.get('DB_PORT', 3306)),
  username: config.get<string>('DB_USERNAME', 'root'),
  password: config.get<string>('DB_PASSWORD', ''),
  database: config.get<string>('DB_DATABASE', 'pulsebank'),
  autoLoadEntities: true, // every entity registered with TypeOrmModule.forFeature()
  synchronize: config.get<string>('DB_SYNC') === 'true', // dev only: create tables from entities
  logging: config.get<string>('DB_LOGGING') === 'true',
});
