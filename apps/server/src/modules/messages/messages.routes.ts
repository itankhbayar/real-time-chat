import { Router } from "express";
import {
  createMessageSchema,
  deleteMessageQuerySchema,
  messageIdParamSchema,
  searchMessagesQuerySchema,
  updateMessageSchema,
} from "@chat/shared";
import { requireAuth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { messagesController } from "./messages.controller";

/**
 * POST   /api/messages
 * GET    /api/messages/search?q=  (all conversations)
 * PATCH  /api/messages/:id
 * DELETE /api/messages/:id?scope=me|everyone
 */
export const messagesRouter = Router();

messagesRouter.use(requireAuth);

messagesRouter.get(
  "/search",
  validate(searchMessagesQuerySchema, "query"),
  asyncHandler((req, res) => messagesController.searchAll(req, res)),
);

messagesRouter.post(
  "/",
  validate(createMessageSchema),
  asyncHandler((req, res) => messagesController.create(req, res)),
);

messagesRouter.patch(
  "/:id",
  validate(messageIdParamSchema, "params"),
  validate(updateMessageSchema),
  asyncHandler((req, res) => messagesController.update(req, res)),
);

messagesRouter.delete(
  "/:id",
  validate(messageIdParamSchema, "params"),
  validate(deleteMessageQuerySchema, "query"),
  asyncHandler((req, res) => messagesController.remove(req, res)),
);
