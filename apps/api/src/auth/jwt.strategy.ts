import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '../common/roles.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

export const JWT_SECRET =
  process.env.JWT_SECRET || 'forestshield-dev-secret-change-in-prod';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: JWT_SECRET,
    });
  }

  async validate(payload: JwtPayload) {
    return {
      user_id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  }
}
