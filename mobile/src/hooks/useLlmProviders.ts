import { useQuery } from "@tanstack/react-query";

import { fetchLlmProviders } from "@/api/llm/llmApi";
import { QUERY_KEYS } from "@/api/query-keys";
import { useSession } from "@/state/session";

export function useLlmProviders() {
  const serverUrl = useSession((state) => state.serverUrl);
  return useQuery({
    queryKey: QUERY_KEYS.llmProviders(serverUrl),
    enabled: serverUrl !== null,
    queryFn: ({ signal }) => fetchLlmProviders(signal),
  });
}
