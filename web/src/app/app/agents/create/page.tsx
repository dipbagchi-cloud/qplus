import { Suspense } from "react";
import AgentEditorPage from "@/refresh-pages/AgentEditorPage";

export default async function Page() {
  return (
    <Suspense fallback={null}>
      <AgentEditorPage />
    </Suspense>
  );
}
