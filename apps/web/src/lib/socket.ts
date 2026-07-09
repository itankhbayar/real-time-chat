import { io, type Socket } from "socket.io-client";
import {
  SocketEvent,
  type MessageDto,
  type SocketAck,
  type SocketPresenceBroadcast,
  type SocketTypingBroadcast,
} from "@chat/shared";
import { SOCKET_URL } from "./config";

export type SocketStatus = "disconnected" | "connecting" | "connected";

type MessageNewHandler = (message: MessageDto) => void;
type TypingHandler = (payload: SocketTypingBroadcast) => void;
type PresenceHandler = (payload: SocketPresenceBroadcast) => void;
type StatusHandler = (status: SocketStatus) => void;

/**
 * Singleton Socket.io client with auto-reconnect (library default + explicit options).
 * Event handlers are registered once; consumers subscribe via on*.
 */
class SocketClient {
  private socket: Socket | null = null;
  private token: string | null = null;
  private status: SocketStatus = "disconnected";

  private readonly messageHandlers = new Set<MessageNewHandler>();
  private readonly typingStartHandlers = new Set<TypingHandler>();
  private readonly typingStopHandlers = new Set<TypingHandler>();
  private readonly onlineHandlers = new Set<PresenceHandler>();
  private readonly offlineHandlers = new Set<PresenceHandler>();
  private readonly statusHandlers = new Set<StatusHandler>();

  connect(accessToken: string): void {
    if (this.socket?.connected && this.token === accessToken) {
      return;
    }

    this.token = accessToken;
    this.disconnect();

    this.setStatus("connecting");

    this.socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      transports: ["websocket", "polling"],
    });

    this.socket.on("connect", () => this.setStatus("connected"));
    this.socket.on("disconnect", () => this.setStatus("disconnected"));
    this.socket.on("connect_error", () => {
      // Stay "connecting" while reconnection attempts continue.
      if (!this.socket?.connected) {
        this.setStatus("connecting");
      }
    });

    this.socket.on(SocketEvent.MESSAGE_NEW, (message: MessageDto) => {
      for (const handler of this.messageHandlers) handler(message);
    });

    this.socket.on(
      SocketEvent.TYPING_START_BROADCAST,
      (payload: SocketTypingBroadcast) => {
        for (const handler of this.typingStartHandlers) handler(payload);
      },
    );

    this.socket.on(
      SocketEvent.TYPING_STOP_BROADCAST,
      (payload: SocketTypingBroadcast) => {
        for (const handler of this.typingStopHandlers) handler(payload);
      },
    );

    this.socket.on(
      SocketEvent.USER_ONLINE,
      (payload: SocketPresenceBroadcast) => {
        for (const handler of this.onlineHandlers) handler(payload);
      },
    );

    this.socket.on(
      SocketEvent.USER_OFFLINE,
      (payload: SocketPresenceBroadcast) => {
        for (const handler of this.offlineHandlers) handler(payload);
      },
    );
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.setStatus("disconnected");
  }

  getStatus(): SocketStatus {
    return this.status;
  }

  onStatus(handler: StatusHandler): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  onMessageNew(handler: MessageNewHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onTypingStart(handler: TypingHandler): () => void {
    this.typingStartHandlers.add(handler);
    return () => this.typingStartHandlers.delete(handler);
  }

  onTypingStop(handler: TypingHandler): () => void {
    this.typingStopHandlers.add(handler);
    return () => this.typingStopHandlers.delete(handler);
  }

  onUserOnline(handler: PresenceHandler): () => void {
    this.onlineHandlers.add(handler);
    return () => this.onlineHandlers.delete(handler);
  }

  onUserOffline(handler: PresenceHandler): () => void {
    this.offlineHandlers.add(handler);
    return () => this.offlineHandlers.delete(handler);
  }

  sendMessage(
    payload: { conversationId: string; content: string },
  ): Promise<MessageDto> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error("Socket is not connected"));
        return;
      }

      this.socket.emit(
        SocketEvent.MESSAGE_SEND,
        payload,
        (ack: SocketAck<{ message: MessageDto }>) => {
          if (ack.success) {
            resolve(ack.data.message);
          } else {
            reject(new Error(ack.message || "Failed to send message"));
          }
        },
      );
    });
  }

  startTyping(conversationId: string): void {
    this.socket?.emit(SocketEvent.TYPING_START, { conversationId });
  }

  stopTyping(conversationId: string): void {
    this.socket?.emit(SocketEvent.TYPING_STOP, { conversationId });
  }

  joinConversation(conversationId: string): void {
    this.socket?.emit(SocketEvent.CONVERSATION_JOIN, { conversationId });
  }

  leaveConversation(conversationId: string): void {
    this.socket?.emit(SocketEvent.CONVERSATION_LEAVE, { conversationId });
  }

  private setStatus(status: SocketStatus): void {
    this.status = status;
    for (const handler of this.statusHandlers) handler(status);
  }
}

export const socketClient = new SocketClient();
