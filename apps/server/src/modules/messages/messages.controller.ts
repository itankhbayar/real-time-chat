import type { Request, Response } from "express";
import type {
  CreateMessageInput,
  DeleteMessageScope,
  ListMessagesQuery,
  SearchMessagesQuery,
  UpdateMessageInput,
} from "@chat/shared";
import { sendSuccess } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import {
  emitMessageDeleted,
  emitMessageUpdated,
  emitNewMessage,
} from "../../socket/emitters";
import { messagesService } from "./messages.service";

export class MessagesController {
  async create(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const body = req.body as CreateMessageInput;
    const message = await messagesService.send(userId, body);

    emitNewMessage(message);

    sendSuccess(res, { message }, 201);
  }

  async listByConversation(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { id: conversationId } = req.params as { id: string };
    const query = req.query as unknown as ListMessagesQuery;

    const result = await messagesService.listForConversation(
      conversationId,
      userId,
      query,
    );

    sendSuccess(res, result);
  }

  async searchInConversation(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { id: conversationId } = req.params as { id: string };
    const query = req.query as unknown as SearchMessagesQuery;

    const result = await messagesService.search(userId, {
      ...query,
      conversationId,
    });

    sendSuccess(res, result);
  }

  async searchAll(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const query = req.query as unknown as SearchMessagesQuery;
    const result = await messagesService.search(userId, query);
    sendSuccess(res, result);
  }

  async update(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { id } = req.params as { id: string };
    const body = req.body as UpdateMessageInput;
    const message = await messagesService.edit(userId, id, body);
    emitMessageUpdated(message);
    sendSuccess(res, { message });
  }

  async remove(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { id } = req.params as { id: string };
    const scope = ((req.query.scope as string) || "everyone") as DeleteMessageScope;

    const result = await messagesService.delete(userId, id, scope);

    if (result.scope === "everyone") {
      emitMessageDeleted(result.message);
      sendSuccess(res, { scope: "everyone", message: result.message });
      return;
    }

    // Delete for me — only this client should drop the message.
    sendSuccess(res, { scope: "me", hidden: result.hidden });
  }
}

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw AppError.unauthorized();
  }
  return userId;
}

export const messagesController = new MessagesController();
