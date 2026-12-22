"use client";

import { use } from "react";
import MembersAndGroupsPage from "@/refresh-pages/admin/MembersAndGroupsPage";

export default function EeEditGroupAdminRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <MembersAndGroupsPage initialTab="groups" initialEditGroupId={id} />;
}
