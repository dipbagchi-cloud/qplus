import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createProject, fetchProjects } from "@/api/projects/projectsApi";
import { QUERY_KEYS } from "@/api/query-keys";
import { useSession } from "@/state/session";

export function useProjects() {
  const serverUrl = useSession((state) => state.serverUrl);
  return useQuery({
    queryKey: QUERY_KEYS.projects(serverUrl),
    enabled: serverUrl !== null,
    queryFn: ({ signal }) => fetchProjects(signal),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  const serverUrl = useSession((state) => state.serverUrl);
  return useMutation({
    mutationFn: (name: string) => createProject(name),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.projects(serverUrl),
      });
    },
  });
}
