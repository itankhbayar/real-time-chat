import { z } from "zod";

export const userSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Search query is required")
    .max(100, "Search query must be at most 100 characters"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/**
 * Profile updates. Avatar is a URL/key string only — binary upload is later.
 * At least one field must be provided.
 */
export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(100, "Name must be at most 100 characters")
      .optional(),
    avatar: z
      .string()
      .trim()
      .max(2048, "Avatar must be at most 2048 characters")
      .nullable()
      .optional(),
  })
  .refine(
    (value) => value.name !== undefined || value.avatar !== undefined,
    { message: "At least one of name or avatar must be provided" },
  );

export const userIdParamSchema = z.object({
  id: z.string().min(1, "User id is required"),
});

export type UserSearchQuery = z.infer<typeof userSearchQuerySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
