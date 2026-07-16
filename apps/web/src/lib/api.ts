import type {
  ApiResponse,
  AuthResult,
  ConversationDto,
  CreateMessageInput,
  MessageDto,
  MessageListDto,
  MessageSearchDto,
  PublicUser,
  UploadedFileDto,
} from "@chat/shared";
import { API_URL } from "./config";
import {
  clearStoredAuth,
  readCsrfToken,
  readStoredAuth,
  writeStoredAuth,
} from "./auth-storage";

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type RequestOptions = RequestInit & {
  token?: string | null;
  skipAuth?: boolean;
  /** Skip one-shot refresh retry (prevents loops). */
  skipRefreshRetry?: boolean;
  /** When true, do not set Content-Type (browser sets multipart boundary). */
  isFormData?: boolean;
};

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const csrf = readCsrfToken();
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body: JSON.stringify({}),
      });

      const body = (await response.json()) as ApiResponse<AuthResult>;
      if (!body.success || !body.data) {
        clearStoredAuth();
        return null;
      }

      writeStoredAuth({
        accessToken: body.data.tokens.accessToken,
        user: body.data.user,
      });
      return body.data.tokens.accessToken;
    } catch {
      clearStoredAuth();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    token,
    skipAuth,
    skipRefreshRetry,
    headers,
    isFormData,
    ...rest
  } = options;
  const accessToken =
    token ?? (!skipAuth ? readStoredAuth()?.accessToken : null);

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(headers ?? {}),
    },
  });

  let body: ApiResponse<T>;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError(
      "Invalid JSON response from server",
      "INVALID_RESPONSE",
      response.status,
    );
  }

  if (
    !body.success &&
    response.status === 401 &&
    !skipAuth &&
    !skipRefreshRetry &&
    path !== "/api/auth/refresh" &&
    path !== "/api/auth/login" &&
    path !== "/api/auth/register"
  ) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return request<T>(path, {
        ...options,
        token: nextToken,
        skipRefreshRetry: true,
      });
    }
    clearStoredAuth();
  }

  if (!body.success) {
    throw new ApiClientError(
      body.message || "Request failed",
      body.code || "UNKNOWN",
      response.status,
    );
  }

  return body.data;
}

export const api = {
  health: () =>
    request<{
      status: string;
      service: string;
      timestamp: string;
    }>("/api/health", { skipAuth: true }),

  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResult>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResult>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),

  logout: async () => {
    const csrf = readCsrfToken();
    try {
      await request<{ loggedOut: boolean }>("/api/auth/logout", {
        method: "POST",
        body: JSON.stringify({}),
        skipAuth: true,
        skipRefreshRetry: true,
        headers: csrf ? { "X-CSRF-Token": csrf } : {},
      });
    } catch {
      // still clear local session
    } finally {
      clearStoredAuth();
    }
  },

  me: () => request<{ user: PublicUser }>("/api/auth/me"),

  searchUsers: (q: string, limit = 20) => {
    // Normalize paste artifacts (zero-width chars, odd spaces) that break contains-match.
    const normalized = q
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
    const params = new URLSearchParams({
      q: normalized,
      limit: String(limit),
    });
    return request<{ users: PublicUser[] }>(
      `/api/users/search?${params.toString()}`,
    );
  },

  getUser: (id: string) =>
    request<{ user: PublicUser }>(`/api/users/${id}`),

  updateProfile: (payload: { name?: string; avatar?: string | null }) =>
    request<{ user: PublicUser }>("/api/users/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listConversations: () =>
    request<{ conversations: ConversationDto[] }>("/api/conversations"),

  getConversation: (id: string) =>
    request<{ conversation: ConversationDto }>(`/api/conversations/${id}`),

  createDirect: (userId: string) =>
    request<{ conversation: ConversationDto }>("/api/conversations/direct", {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),

  createGroup: (payload: { name: string; memberIds: string[] }) =>
    request<{ conversation: ConversationDto }>("/api/conversations/group", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  markConversationRead: (conversationId: string) =>
    request<{
      read: {
        conversationId: string;
        userId: string;
        lastReadAt: string;
      };
    }>(`/api/conversations/${conversationId}/read`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  listMessages: (
    conversationId: string,
    params?: { cursor?: string; limit?: number },
  ) => {
    const search = new URLSearchParams();
    if (params?.cursor) search.set("cursor", params.cursor);
    if (params?.limit) search.set("limit", String(params.limit));
    const qs = search.toString();
    return request<MessageListDto>(
      `/api/conversations/${conversationId}/messages${qs ? `?${qs}` : ""}`,
    );
  },

  searchMessagesInConversation: (
    conversationId: string,
    q: string,
    limit = 30,
  ) => {
    const params = new URLSearchParams({
      q: q.trim(),
      limit: String(limit),
    });
    return request<MessageSearchDto>(
      `/api/conversations/${conversationId}/messages/search?${params.toString()}`,
    );
  },

  searchMessages: (q: string, limit = 30) => {
    const params = new URLSearchParams({
      q: q.trim(),
      limit: String(limit),
    });
    return request<MessageSearchDto>(
      `/api/messages/search?${params.toString()}`,
    );
  },

  sendMessage: (payload: CreateMessageInput) =>
    request<{ message: MessageDto }>("/api/messages", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  editMessage: (messageId: string, content: string) =>
    request<{ message: MessageDto }>(`/api/messages/${messageId}`, {
      method: "PATCH",
      body: JSON.stringify({ content }),
    }),

  deleteMessage: (
    messageId: string,
    scope: "me" | "everyone" = "everyone",
  ) =>
    request<
      | { scope: "everyone"; message: MessageDto }
      | { scope: "me"; hidden: { id: string; conversationId: string; scope: "me" } }
    >(`/api/messages/${messageId}?scope=${scope}`, {
      method: "DELETE",
    }),

  uploadFile: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ file: UploadedFileDto }>("/api/uploads", {
      method: "POST",
      body: form,
      isFormData: true,
    });
  },
};

export function persistAuthResult(result: AuthResult): void {
  writeStoredAuth({
    accessToken: result.tokens.accessToken,
    user: result.user,
  });
}
