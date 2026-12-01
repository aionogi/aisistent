import type { Metadata } from "next";
import AssistantCallView from "../../../../../../../components/workspace/views/AssistantCallView";
import { assistantConfig } from "../../../../../../../lib/assistant/config.ts";
import { voiceConfig } from "../../../../../../../lib/voice/config.ts";
import { startTestCallAction } from "./actions.ts";

export const metadata: Metadata = { title: "Probni poziv — aisistent" };

/** The organization layout has already confirmed membership; the action re-checks role, MFA, limits and budget. */
export default async function AssistantCallPage({ params }: PageProps<"/org/[organizationId]/assistant/call">) {
  const { organizationId } = await params;
  return <AssistantCallView enabled={voiceConfig() !== null && assistantConfig() !== null} start={startTestCallAction.bind(null, organizationId)} />;
}
