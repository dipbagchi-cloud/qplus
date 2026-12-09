import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  deleteChatSession,
  fetchChatSessions,
  renameChatSession,
} from "@/api/chat/chatApi";
import { QUERY_KEYS } from "@/api/query-keys";
import { useSession } from "@/state/session";

export function useChatSessions(projectId?: number | null) {
  const serverUrl = useSession((state) => state.serverUrl);
  return useQuery({
    queryKey: QUERY_KEYS.chatSessions(serverUrl, projectId),
    enabled: serverUrl !== null,
    queryFn: ({ signal }) =>
      fetchChatSessions({
        projectId,
        onlyNonProjectChats: false,
        signal,
      }),
  });
}

export function useDeleteChatSession() {
  const queryClient = useQueryClient();
  const serverUrl = useSession((state) => state.serverUrl);
  return useMutation({
    mutationFn: (sessionId: string) => deleteChatSession(sessionId),
    onSuccess: (_data, sessionId) => {
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.chatSessions(serverUrl),
      });
      queryClient.removeQueries({
        queryKey: QUERY_KEYS.chatSession(serverUrl, sessionId),
      });
    },
  });
}

export function useRenameChatSession() {
  const queryClient = useQueryClient();
  const serverUrl = useSession((state) => state.serverUrl);
  return useMutation({
    mutationFn: (vars: { sessionId: string; name: string }) =>
      renameChatSession(vars.sessionId, vars.name),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.chatSessions(serverUrl),
      });
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.chatSession(serverUrl, vars.sessionId),
      });
    },
  });
}
