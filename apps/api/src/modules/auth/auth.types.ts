import { z } from 'zod';
import {
  AccountStatusSchema,
  UserRoleSchema,
  type AccountStatus,
  type UserRole,
} from '@jobtrack/shared';

export const RegisterInputSchema = z.object({
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(120),
  role: UserRoleSchema.exclude(['admin']).default('job_seeker'),
  organizationName: z.string().trim().min(2).max(120).optional(),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

export const LoginInputSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
  totpCode: z.string().trim().optional(),
  deviceLabel: z.string().trim().max(100).optional(),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const RefreshTokenInputSchema = z.object({
  refreshToken: z.string().min(16),
});

export const PasswordResetRequestSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
});

export const PasswordResetConfirmSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8).max(128),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const CreateApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
  scopes: z.array(z.string().min(2)).min(1).max(20),
  expiresInDays: z.coerce.number().int().min(1).max(365).optional(),
});

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  organizationId: string | null;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  organizationId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  ipAddress: string;
  userAgent: string;
  deviceLabel: string | null;
  lastActiveAt: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  sessionId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface MfaDeviceRecord {
  id: string;
  userId: string;
  label: string;
  secretEncrypted: string;
  backupCodesHash: string[];
  verifiedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    mfaEnabled: user.mfaEnabled,
    organizationId: user.organizationId,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export const UpdateUserAdminSchema = z.object({
  role: UserRoleSchema.optional(),
  status: AccountStatusSchema.optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
});
