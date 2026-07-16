"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { socketClient } from "@/lib/socket";
import { useUiStore } from "@/stores/ui-store";

export function useConversations() {
  return useQuery({
    queryKey: queryKeys.conversations,
    queryFn: () => api.listConversations(),
  });
}

export function useCreateDirectConversation() {
  const queryClient = useQueryClient();
  const setSelected = useUiStore((s) => s.setSelectedConversationId);
  const setNewDmOpen = useUiStore((s) => s.setNewDmOpen);

  return useMutation({
    mutationFn: (userId: string) => api.createDirect(userId),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      socketClient.joinConversation(data.conversation.id);
      setSelected(data.conversation.id);
      setNewDmOpen(false);
    },
  });
}

export function useCreateGroupConversation() {
  const queryClient = useQueryClient();
  const setSelected = useUiStore((s) => s.setSelectedConversationId);
  const setNewGroupOpen = useUiStore((s) => s.setNewGroupOpen);

  return useMutation({
    mutationFn: (payload: { name: string; memberIds: string[] }) =>
      api.createGroup(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      socketClient.joinConversation(data.conversation.id);
      setSelected(data.conversation.id);
      setNewGroupOpen(false);
    },
  });
}
