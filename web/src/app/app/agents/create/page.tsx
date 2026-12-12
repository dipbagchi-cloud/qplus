import { Suspense } from "react";
import AgentEditorPage from "@/views/AgentEditorPage/page";
import AgentEditorLoading from "@/views/AgentEditorPage/loading";

// The editor reads `?template=` with useSearchParams, which needs a Suspense boundary.
export default function Page() {
  return (
    <Suspense fallback={<AgentEditorLoading />}>
      <AgentEditorPage />
    </Suspense>
  );
}
