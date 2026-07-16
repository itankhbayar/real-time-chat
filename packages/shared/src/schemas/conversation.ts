import { z } from "zod";

export const createDirectConversationSchema = z.object({
  /** The other participant (current user is implied from the access token). */
  userId: z.string().min(1, "userId is required"),
});

export const createGroupConversationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Group name is required")
    .max(100, "Group name must be at most 100 characters"),
  /**
   * Other members to invite. Current user is always added as a member.
   * Max 49 others → 50 total including the creator (reasonable Phase 2 cap).
   */
  memberIds: z
    .array(z.string().min(1))
    .min(1, "At least one other member is required")
    .max(49, "A group may have at most 50 members including you"),
});

export const conversationIdParamSchema = z.object({
  id: z.string().min(1, "Conversation id is required"),
});

/**
 * Mark conversation as read up to "now" (or optional ISO timestamp).
 * Server only advances lastReadAt forward.
 */
export const markConversationReadSchema = z
  .object({
    readAt: z.string().datetime().optional(),
  })
  .default({});

export const socketConversationReadSchema = z.object({
  conversationId: z.string().min(1, "conversationId is required"),
});

export type CreateDirectConversationInput = z.infer<
  typeof createDirectConversationSchema
>;
export type CreateGroupConversationInput = z.infer<
  typeof createGroupConversationSchema
>;
export type MarkConversationReadInput = z.infer<
  typeof markConversationReadSchema
>;
