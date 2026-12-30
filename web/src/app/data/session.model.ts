/** The signed-in customer as `GET /api/me` returns it. */
export interface Me {
  id: number;
  name: string;
  first_name: string;
  initials: string;
  email: string;
  email_verified: boolean;
  phone: string | null;
  city: string | null;
  address: string | null;
  company: string | null;
  eik: string | null;
}

export interface RegisterDto {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export interface ProfileDto {
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  address: string | null;
  company: string | null;
  eik: string | null;
}

export interface PasswordChangeDto {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export interface ResetPasswordDto {
  token: string;
  email: string;
  password: string;
  password_confirmation: string;
}
