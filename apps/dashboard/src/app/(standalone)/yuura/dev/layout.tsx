import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getDeployment } from "@/lib/deployment";

export const dynamic = "force-dynamic";

/** 羽浦开发调试路由统一布局：公网部署时自动返回 404，避免暴露调试工具。 */
export default async function YuuraDevLayout({ children }: { children: ReactNode }) {
  const { publicDeployment } = await getDeployment();
  if (publicDeployment) {
    notFound();
  }
  return children;
}
