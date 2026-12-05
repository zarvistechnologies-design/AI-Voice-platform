import { CampaignResultsView } from "@/components/dashboard/CampaignResultsView";

import "./campaign-results.css";

type CampaignResultsPageProps = {
  params: Promise<{
    campaignId: string;
  }>;
};

export default async function CampaignResultsPage({
  params,
}: CampaignResultsPageProps) {
  const { campaignId } = await params;
  return <CampaignResultsView campaignId={campaignId} />;
}
