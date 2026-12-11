import { z } from 'zod';
import {
  ACCOUNT_CREATION_METHODS,
  ACCOUNT_STATUSES,
  AUTH_ROLES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../constants/index.js';

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`)
  .max(PASSWORD_MAX_LENGTH, `Password cannot exceed ${PASSWORD_MAX_LENGTH} characters.`)
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please enter a valid email address.')
  .max(255, 'Email cannot exceed 255 characters.');

const tagListSchema = z
  .array(z.string().trim().min(1, 'Tag cannot be empty.').max(40, 'Tag is too long.'))
  .max(20, 'Maximum of 20 tags allowed.')
  .default([]);

export const registerSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name cannot exceed 100 characters.'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    department: z
      .string()
      .trim()
      .min(2, 'Department must be at least 2 characters.')
      .max(100, 'Department cannot exceed 100 characters.'),
    yearOfStudy: z.coerce
      .number()
      .int('Year of study must be a whole number.')
      .min(1, 'Year of study must be between 1 and 5.')
      .max(5, 'Year of study must be between 1 and 5.'),
    bio: z.string().trim().max(500, 'Bio cannot exceed 500 characters.').optional().default(''),
    skills: tagListSchema,
    interests: tagListSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.').max(PASSWORD_MAX_LENGTH),
});

export const forgotPasswordSchema = z.strictObject({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .strictObject({
    token: z.string().trim().min(20, 'Invalid password reset token.'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, 'Current password is required.').max(PASSWORD_MAX_LENGTH),
    newPassword: passwordSchema,
    confirmNewPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match.',
    path: ['confirmNewPassword'],
  });

export const authRoleSchema = z.enum(AUTH_ROLES);
export const accountStatusSchema = z.enum(ACCOUNT_STATUSES);
export const accountCreationMethodSchema = z.enum(ACCOUNT_CREATION_METHODS);
