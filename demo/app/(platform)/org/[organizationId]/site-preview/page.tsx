import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SitePreview from "../../../../../components/site-chat/SitePreview";
import { assistantConfig } from "../../../../../lib/assistant/config.ts";
import { getCurrentAccount } from "../../../../../lib/auth/account.ts";
import { ForbiddenError, withOrganization } from "../../../../../lib/db/context.ts";
import { getPool } from "../../../../../lib/db/pool.ts";
import { getSiteChatSettings } from "../../../../../lib/db/site-chat.ts";

export const metadata: Metadata = { title: "Probna stranica — aisistent" };

/**
 * An invented website with the firm's own details and its real website chat,
 * so members see and try the chat before the firm puts the code on its site.
 * The organization layout has confirmed membership; the chat page allows this
 * site to frame it (proxy.ts).
 */
export default async function SitePreviewPage({ params }: PageProps<"/org/[organizationId]/site-preview">) {
  const { organizationId } = await params;
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) redirect("/account/");
  let settings;
  try {
    settings = await withOrganization(pool, { userId: account.userId, organizationId }, (client) => getSiteChatSettings(client));
  } catch (error) {
    if (error instanceof ForbiddenError) notFound();
    throw error;
  }
  return (
    <SitePreview
      chat={settings ? { publicId: settings.publicId, enabled: settings.enabled } : null}
      assistantEnabled={assistantConfig() !== null}
      channelsHref={`/org/${organizationId}/channels/`}
    />
  );
}
