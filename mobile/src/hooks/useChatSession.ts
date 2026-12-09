import { useQuery } from "@tanstack/react-query";

import { fetchChatSession } from "@/api/chat/chatApi";
import { QUERY_KEYS } from "@/api/query-keys";
import { useSession } from "@/state/session";

export function useChatSession(sessionId: string | null) {
  const serverUrl = useSession((state) => state.serverUrl);
  return useQuery({
    queryKey: QUERY_KEYS.chatSession(serverUrl, sessionId),
    enabled: serverUrl !== null && sessionId !== null,
    queryFn: ({ signal }) => fetchChatSession(sessionId!, signal),
  });
}
