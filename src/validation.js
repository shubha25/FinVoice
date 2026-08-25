import { z } from 'zod';
import { AppError } from './errors.js';

const accountNumber = z.string().trim().regex(/^\d{3,20}$/);
const sessionToken = z.string().trim().min(1);

export const authenticateSchema = z.object({
  accountNumber,
  pin: z.string().regex(/^\d{4,8}$/)
});

export const balanceSchema = z.object({ sessionToken });
export const blockCardSchema = z.object({
  sessionToken,
  lastFour: z.string().trim().regex(/^\d{4}$/),
  reason: z.string().trim().min(3).max(255),
  idempotencyKey: z.string().trim().min(8).max(100).optional()
});
export const smsSchema = z.object({
  sessionToken,
  ticketNumber: z.string().trim().min(1).max(50),
  message: z.string().trim().min(1).max(480)
});

export const parseBody = (schema, body) => {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(400, 'INVALID_REQUEST', 'The request fields are invalid.');
  }
  return result.data;
};
