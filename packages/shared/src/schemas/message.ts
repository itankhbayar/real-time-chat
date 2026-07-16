import { z } from "zod";

const attachmentFields = {
  attachmentUrl: z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .optional()
    .nullable(),
  attachmentName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .optional()
    .nullable(),
  attachmentMime: z
    .string()
    .trim()
    .min(1)
    .max(127)
    .optional()
    .nullable(),
  attachmentSize: z.coerce.number().int().positive().max(50_000_000).optional().nullable(),
};

export const createMessageSchema = z
  .object({
    conversationId: z.string().min(1, "conversationId is required"),
    content: z
      .string()
      .trim()
      .max(4000, "Message must be at most 4000 characters")
      .optional()
      .default(""),
    type: z.enum(["TEXT", "IMAGE", "FILE"]).optional().default("TEXT"),
    ...attachmentFields,
  })
  .superRefine((value, ctx) => {
    const hasText = value.content.trim().length > 0;
    const hasAttachment = Boolean(value.attachmentUrl?.trim());

    if (!hasText && !hasAttachment) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Message must include text or an attachment",
        path: ["content"],
      });
    }

    if (hasAttachment) {
      if (!value.attachmentName?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "attachmentName is required with an attachment",
          path: ["attachmentName"],
        });
      }
      if (!value.attachmentMime?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "attachmentMime is required with an attachment",
          path: ["attachmentMime"],
        });
      }
      if (value.attachmentSize == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "attachmentSize is required with an attachment",
          path: ["attachmentSize"],
        });
      }
      if (value.type === "TEXT") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "type must be IMAGE or FILE when an attachment is present",
          path: ["type"],
        });
      }
    } else if (value.type !== "TEXT") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "type must be TEXT when no attachment is present",
        path: ["type"],
      });
    }
  });

export const listMessagesQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

/** Search messages in one conversation (or globally when conversationId omitted). */
export const searchMessagesQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Search query is required")
    .max(100, "Search query must be at most 100 characters"),
  conversationId: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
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

export const messageIdParamSchema = z.object({
  id: z.string().min(1, "Message id is required"),
});

/** Edit message text/caption (attachments stay as-is). */
export const updateMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message content is required")
    .max(4000, "Message must be at most 4000 characters"),
});

export const socketMessageEditSchema = z.object({
  messageId: z.string().min(1, "messageId is required"),
  content: z
    .string()
    .trim()
    .min(1, "Message content is required")
    .max(4000, "Message must be at most 4000 characters"),
});

export const deleteMessageScopeSchema = z.enum(["me", "everyone"]);

export const deleteMessageQuerySchema = z.object({
  scope: deleteMessageScopeSchema.default("everyone"),
});

export const socketMessageDeleteSchema = z.object({
  messageId: z.string().min(1, "messageId is required"),
  scope: deleteMessageScopeSchema.default("everyone"),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
export type SearchMessagesQuery = z.infer<typeof searchMessagesQuerySchema>;
export type UpdateMessageInput = z.infer<typeof updateMessageSchema>;
export type DeleteMessageScope = z.infer<typeof deleteMessageScopeSchema>;
export type SocketMessageEditInput = z.infer<typeof socketMessageEditSchema>;
export type SocketMessageDeleteInput = z.infer<
  typeof socketMessageDeleteSchema
>;
