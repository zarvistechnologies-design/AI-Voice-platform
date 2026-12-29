import type { Metadata } from "next";

import { WhatsAppApiReferenceExperience } from "@/components/docs/WhatsAppApiReferenceExperience";

export const metadata: Metadata = {
  title: "WhatsApp CRM API & Webhook Guide | Vozon",
  description:
    "Interactive WhatsApp CRM webhook guide and API explorer. Sync WhatsApp queries, Meta Ad referral Source IDs, forms, and Lead Analyzer scores to any CRM.",
  alternates: { canonical: "/docs/whatsapp-api" },
};

export default function WhatsAppApiDocsPage() {
  return <WhatsAppApiReferenceExperience />;
}
