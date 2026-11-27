import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators';
import { Role } from '../enums';
import { AuthUser } from '../interfaces/auth-user.interface';

/** Runs after JwtAuthGuard and compares request.user.role with the @Roles() metadata. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true; // any logged-in user

    const user: AuthUser | undefined = context.switchToHttp().getRequest().user;
    if (user && requiredRoles.includes(user.role)) return true;

    throw new ForbiddenException(`This action requires one of these roles: ${requiredRoles.join(', ')}`);
  }
}
