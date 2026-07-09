import { z } from "zod";

export const createMessageSchema = z.object({
  conversationId: z.string().min(1, "conversationId is required"),
  content: z
    .string()
    .trim()
    .min(1, "Message content is required")
    .max(4000, "Message must be at most 4000 characters"),
});

export const listMessagesQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const conversationMessagesParamsSchema = z.object({
  id: z.string().min(1, "Conversation id is required"),
});

/** Socket / REST shared payload for sending a message. */
export const socketMessageSendSchema = createMessageSchema;

export const socketConversationSchema = z.object({
  conversationId: z.string().min(1, "conversationId is required"),
});

export const socketTypingSchema = z.object({
  conversationId: z.string().min(1, "conversationId is required"),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
