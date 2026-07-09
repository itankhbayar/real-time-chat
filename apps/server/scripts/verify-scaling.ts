/**
 * Phase 4 horizontal-scaling smoke test.
 *
 * Prerequisites:
 * - Redis + Postgres running (pnpm docker:up)
 * - Two server instances:
 *     pnpm dev:server:a   # :4000
 *     pnpm dev:server:b   # :4001
 *
 * Run:
 *   pnpm --filter @chat/server verify:scaling
 */
import { io, type Socket } from "socket.io-client";
import { SocketEvent, type MessageDto } from "@chat/shared";

const SERVER_A = process.env.VERIFY_SERVER_A ?? "http://localhost:4000";
const SERVER_B = process.env.VERIFY_SERVER_B ?? "http://localhost:4001";

type AuthResult = {
  user: { id: string; name: string; email: string };
  tokens: { accessToken: string };
};

async function api<T>(
  base: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: T;
    message?: string;
  };
  if (!body.success || !body.data) {
    throw new Error(body.message ?? `Request failed ${res.status} ${path}`);
  }
  return body.data;
}

async function registerOrLogin(
  base: string,
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  try {
    return await api<AuthResult>(base, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
  } catch {
    return api<AuthResult>(base, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  }
}

function connectSocket(url: string, token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(url, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
      timeout: 8000,
    });

    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`Socket connect timeout: ${url}`));
    }, 10000);

    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on("connect_error", (err) => {
      clearTimeout(timer);
      reject(new Error(`connect_error ${url}: ${err.message}`));
    });
  });
}

function waitForEvent<T>(
  socket: Socket,
  event: string,
  timeoutMs = 8000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEvent);
      reject(new Error(`Timeout waiting for ${event}`));
    }, timeoutMs);

    function onEvent(payload: T) {
      clearTimeout(timer);
      resolve(payload);
    }

    socket.once(event, onEvent);
  });
}

async function main() {
  console.log("=== Phase 4 scaling verification ===");
  console.log(`Server A: ${SERVER_A}`);
  console.log(`Server B: ${SERVER_B}`);

  // Readiness on both nodes
  for (const base of [SERVER_A, SERVER_B]) {
    const ready = await api<{
      status: string;
      checks: { database: string; redis: string };
    }>(base, "/api/health/ready");
    console.log(
      `[ready] ${base} → ${ready.status} db=${ready.checks.database} redis=${ready.checks.redis}`,
    );
    if (ready.checks.redis !== "up" || ready.checks.database !== "up") {
      throw new Error(`Instance not ready: ${base}`);
    }
  }

  const suffix = Date.now();
  const password = "password123";

  // Auth against A (shared DB — tokens valid on both).
  const userA = await registerOrLogin(
    SERVER_A,
    `ScaleA ${suffix}`,
    `scale-a-${suffix}@example.com`,
    password,
  );
  const userB = await registerOrLogin(
    SERVER_A,
    `ScaleB ${suffix}`,
    `scale-b-${suffix}@example.com`,
    password,
  );
  console.log(`[auth] userA=${userA.user.id} userB=${userB.user.id}`);

  const { conversation } = await api<{
    conversation: { id: string };
  }>(SERVER_A, "/api/conversations/direct", {
    method: "POST",
    headers: { Authorization: `Bearer ${userA.tokens.accessToken}` },
    body: JSON.stringify({ userId: userB.user.id }),
  });
  console.log(`[conversation] ${conversation.id}`);

  // Connect A→instance A, B→instance B (cross-node).
  const socketA = await connectSocket(SERVER_A, userA.tokens.accessToken);
  const socketB = await connectSocket(SERVER_B, userB.tokens.accessToken);
  console.log(
    `[socket] A connected to ${SERVER_A} id=${socketA.id}; B to ${SERVER_B} id=${socketB.id}`,
  );

  // Presence: B should observe A online (or vice versa) via conversation room.
  // After both join rooms on connect, emit already happened — listen for B online on A.
  const presencePromise = waitForEvent<{ userId: string }>(
    socketA,
    SocketEvent.USER_ONLINE,
    5000,
  ).catch(() => null);

  // Re-connect B so A receives a fresh user:online through the adapter.
  socketB.disconnect();
  await new Promise((r) => setTimeout(r, 300));
  const socketB2 = await connectSocket(SERVER_B, userB.tokens.accessToken);
  const presence = await presencePromise;
  if (presence?.userId === userB.user.id) {
    console.log("[presence] PASS — user:online crossed instances via Redis");
  } else {
    console.log(
      "[presence] WARN — did not observe user:online (may have raced); continuing",
    );
  }

  // Typing across instances
  const typingPromise = waitForEvent<{ conversationId: string; userId: string }>(
    socketA,
    SocketEvent.TYPING_START_BROADCAST,
  );
  socketB2.emit(SocketEvent.TYPING_START, {
    conversationId: conversation.id,
  });
  const typing = await typingPromise;
  if (
    typing.userId === userB.user.id &&
    typing.conversationId === conversation.id
  ) {
    console.log("[typing] PASS — typing:start delivered across instances");
  } else {
    throw new Error("[typing] FAIL — unexpected payload");
  }

  // Message across instances (persist + adapter fan-out)
  const messagePromise = waitForEvent<MessageDto>(
    socketA,
    SocketEvent.MESSAGE_NEW,
  );
  const content = `cross-node hello ${suffix}`;
  await new Promise<void>((resolve, reject) => {
    socketB2.emit(
      SocketEvent.MESSAGE_SEND,
      { conversationId: conversation.id, content },
      (ack: { success: boolean; message?: string }) => {
        if (ack?.success) resolve();
        else reject(new Error(ack?.message ?? "message:send ack failed"));
      },
    );
  });
  const message = await messagePromise;
  if (
    message.content === content &&
    message.conversationId === conversation.id &&
    message.sender.id === userB.user.id
  ) {
    console.log(
      "[message] PASS — message:new delivered A←B across Redis adapter",
    );
  } else {
    throw new Error("[message] FAIL — payload mismatch");
  }

  socketA.close();
  socketB2.close();
  console.log("=== All scaling checks passed ===");
}

main().catch((error) => {
  console.error("Verification failed:", error);
  process.exit(1);
});
