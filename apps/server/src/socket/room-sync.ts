import { tryGetSocketServer } from "./io";
import { conversationRoom } from "./rooms";

/**
 * When a conversation is created while users are already connected,
 * put their active sockets into the new room so message:new is received
 * without requiring reconnect or an explicit conversation:join.
 */
export async function syncMembersIntoConversationRoom(
  conversationId: string,
  memberUserIds: string[],
): Promise<void> {
  const io = tryGetSocketServer();
  if (!io) {
    return;
  }

  const memberSet = new Set(memberUserIds);
  const room = conversationRoom(conversationId);
  const sockets = await io.fetchSockets();

  for (const remote of sockets) {
    const userId = remote.data?.user?.id as string | undefined;
    if (userId && memberSet.has(userId)) {
      await remote.join(room);
    }
  }
}
