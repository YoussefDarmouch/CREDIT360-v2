export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: 'conseiller' | 'analyste' | 'responsable' | 'administrateur';
  permissions: string[];
  mustChangePassword?: boolean;
  firstName?: string | null;
  lastName?: string | null;
  professionalRegistration?: string | null;
  professionalPhone?: string | null;
  professionalFunction?: string | null;
  profilePhotoReference?: string | null;
  lastLoginAt?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
}

export interface AuthSession extends AuthResponse {
  expiresAt: number;
}
