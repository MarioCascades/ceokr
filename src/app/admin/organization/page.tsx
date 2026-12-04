import OrganizationPage from "@/components/admin/organization/organizationpage";
import { requirePlatformSuperAdmin } from "@/lib/auth/authorization";

export default async function Page() {
  await requirePlatformSuperAdmin();

  return <OrganizationPage canProvisionCustomTables />;
}
