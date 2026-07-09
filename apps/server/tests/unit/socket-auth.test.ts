import { describe, expect, it } from "vitest";
import type { Socket } from "socket.io";
import { socketAuthMiddleware } from "../../src/socket/auth";
import { signAccessToken } from "../../src/utils/jwt";

function mockSocket(auth?: Record<string, unknown>, headers?: Record<string, string>) {
  return {
    handshake: {
      auth: auth ?? {},
      headers: headers ?? {},
    },
    data: {},
  } as unknown as Socket;
}

describe("socketAuthMiddleware", () => {
  it("rejects missing token", async () => {
    const socket = mockSocket();
    const error = await new Promise<Error | undefined>((resolve) => {
      socketAuthMiddleware(socket, (err) => resolve(err));
    });
    expect(error?.message).toBe("UNAUTHORIZED");
  });

  it("accepts valid access token via handshake.auth.token", async () => {
    const token = signAccessToken({
      sub: "user_1",
      email: "ada@example.com",
    });
    const socket = mockSocket({ token });

    const error = await new Promise<Error | undefined>((resolve) => {
      socketAuthMiddleware(socket, (err) => resolve(err));
    });

    expect(error).toBeUndefined();
    expect(socket.data.user).toEqual({
      id: "user_1",
      email: "ada@example.com",
    });
  });

  it("rejects garbage token", async () => {
    const socket = mockSocket({ token: "not-a-jwt" });
    const error = await new Promise<Error | undefined>((resolve) => {
      socketAuthMiddleware(socket, (err) => resolve(err));
    });
    expect(error?.message).toBe("UNAUTHORIZED");
  });
});
