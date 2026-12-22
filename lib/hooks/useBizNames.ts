"use client";

import { useMemo } from "react";
import { useOffice } from "@/lib/store/office-store";
import { SLOT } from "@/lib/data/setup";

/** The owner's business names (from the setup wizard, or the companies as renamed in the dashboard). */
export function useBizNames() {
  const companies = useOffice((s) => s.companies);
  return useMemo(() => {
    const get = (id: string) => companies.find((c) => c.id === id);
    const shop = get(SLOT.shop), projects = get(SLOT.projects), services = get(SLOT.services);
    return {
      shop: shop?.name || "Your shop",
      projects: projects?.name || "Projects",
      services: services?.name || "Services",
      projectsOn: !!projects?.active,
      servicesOn: !!services?.active,
    };
  }, [companies]);
}
