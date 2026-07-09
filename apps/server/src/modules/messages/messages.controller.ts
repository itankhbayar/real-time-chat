import type { Request, Response } from "express";
import type { CreateMessageInput, ListMessagesQuery } from "@chat/shared";
import { sendSuccess } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { emitNewMessage } from "../../socket/emitters";
import { messagesService } from "./messages.service";

export class MessagesController {
  async create(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const body = req.body as CreateMessageInput;
    const message = await messagesService.send(userId, body);

    // Realtime fan-out after successful persistence (same path as sockets).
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
}

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw AppError.unauthorized();
  }
  return userId;
}

export const messagesController = new MessagesController();
