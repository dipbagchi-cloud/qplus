import { redirect } from "next/navigation";
import type { Route } from "next";

export default function EkgSimulationRedirectPage() {
  redirect("/app/simulation" as Route);
}
