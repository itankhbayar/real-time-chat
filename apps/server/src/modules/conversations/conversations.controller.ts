import type { Request, Response } from "express";
import type {
  ConversationDto,
  CreateDirectConversationInput,
  CreateGroupConversationInput,
  MarkConversationReadInput,
} from "@chat/shared";
import { sendSuccess } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { emitConversationReadUpdate } from "../../socket/emitters";
import { syncMembersIntoConversationRoom } from "../../socket/room-sync";
import { conversationsService } from "./conversations.service";

export class ConversationsController {
  async createDirect(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const body = req.body as CreateDirectConversationInput;
    const conversation = await conversationsService.createDirect(userId, body);
    await syncConversationSockets(conversation);
    sendSuccess(res, { conversation }, 201);
  }

  async createGroup(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const body = req.body as CreateGroupConversationInput;
    const conversation = await conversationsService.createGroup(userId, body);
    await syncConversationSockets(conversation);
    sendSuccess(res, { conversation }, 201);
  }

  async list(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const conversations = await conversationsService.listForUser(userId);
    sendSuccess(res, { conversations });
  }

  async getById(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { id } = req.params as { id: string };
    const conversation = await conversationsService.getByIdForUser(id, userId);
    sendSuccess(res, { conversation });
  }

  async markRead(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as MarkConversationReadInput;
    const result = await conversationsService.markRead(id, userId, body);
    emitConversationReadUpdate(result);
    sendSuccess(res, { read: result });
  }
}

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw AppError.unauthorized();
  }
  return userId;
}

async function syncConversationSockets(
  conversation: ConversationDto,
): Promise<void> {
  await syncMembersIntoConversationRoom(
    conversation.id,
    conversation.members.map((member) => member.userId),
  );
}

export const conversationsController = new ConversationsController();
