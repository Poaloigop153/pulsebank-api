import { Role } from '../enums';

/** What the JWT strategy attaches to request.user after a token is verified. */
export interface AuthUser {
  id: number;
  email: string;
  role: Role;
}

/** Payload signed inside the JWT. "sub" (subject) is the user id. */
export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
}

export const isStaff = (user: AuthUser): boolean => user.role === Role.STAFF || user.role === Role.ADMIN;
