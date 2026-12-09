import { useQuery } from "@tanstack/react-query";

import { fetchPersonas } from "@/api/personas/personasApi";
import { QUERY_KEYS } from "@/api/query-keys";
import { useSession } from "@/state/session";

export function usePersonas() {
  const serverUrl = useSession((state) => state.serverUrl);
  return useQuery({
    queryKey: QUERY_KEYS.personas(serverUrl),
    enabled: serverUrl !== null,
    queryFn: ({ signal }) => fetchPersonas(signal),
  });
}
