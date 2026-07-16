import { Router } from "express";
import {
  conversationIdParamSchema,
  conversationMessagesParamsSchema,
  createDirectConversationSchema,
  createGroupConversationSchema,
  listMessagesQuerySchema,
  markConversationReadSchema,
  searchMessagesQuerySchema,
} from "@chat/shared";
import { requireAuth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { messagesController } from "../messages/messages.controller";
import { conversationsController } from "./conversations.controller";

export const conversationsRouter = Router();

conversationsRouter.use(requireAuth);

/**
 * POST /api/conversations/direct
 * Body: { userId } — idempotent if a DIRECT thread already exists.
 */
conversationsRouter.post(
  "/direct",
  validate(createDirectConversationSchema),
  asyncHandler((req, res) => conversationsController.createDirect(req, res)),
);

/**
 * POST /api/conversations/group
 * Body: { name, memberIds[] }
 */
conversationsRouter.post(
  "/group",
  validate(createGroupConversationSchema),
  asyncHandler((req, res) => conversationsController.createGroup(req, res)),
);

/**
 * GET /api/conversations
 * Lists conversations the current user belongs to.
 */
conversationsRouter.get(
  "/",
  asyncHandler((req, res) => conversationsController.list(req, res)),
);

/**
 * GET /api/conversations/:id/messages/search?q=&limit=
 * Must be registered before /:id/messages.
 */
conversationsRouter.get(
  "/:id/messages/search",
  validate(conversationMessagesParamsSchema, "params"),
  validate(searchMessagesQuerySchema, "query"),
  asyncHandler((req, res) =>
    messagesController.searchInConversation(req, res),
  ),
);

/**
 * GET /api/conversations/:id/messages?cursor=&limit=
 * Cursor pagination, newest first. Registered before /:id.
 */
conversationsRouter.get(
  "/:id/messages",
  validate(conversationMessagesParamsSchema, "params"),
  validate(listMessagesQuerySchema, "query"),
  asyncHandler((req, res) => messagesController.listByConversation(req, res)),
);

/**
 * POST /api/conversations/:id/read
 * Marks the conversation read for the current user (advances lastReadAt).
 */
conversationsRouter.post(
  "/:id/read",
  validate(conversationIdParamSchema, "params"),
  validate(markConversationReadSchema),
  asyncHandler((req, res) => conversationsController.markRead(req, res)),
);

/**
 * GET /api/conversations/:id
 * Membership required.
 */
conversationsRouter.get(
  "/:id",
  validate(conversationIdParamSchema, "params"),
  asyncHandler((req, res) => conversationsController.getById(req, res)),
);
