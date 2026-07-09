"use client";

import { useEffect, useState } from "react";
import { socketClient, type SocketStatus } from "@/lib/socket";

export function useSocketStatus(): SocketStatus {
  const [status, setStatus] = useState<SocketStatus>(socketClient.getStatus());

  useEffect(() => socketClient.onStatus(setStatus), []);

  return status;
}
