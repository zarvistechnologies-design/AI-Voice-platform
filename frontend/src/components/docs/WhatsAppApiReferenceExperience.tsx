"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

type ParameterDef = {
  name: string;
  in: "path" | "query" | "header" | "body";
  type: string;
  required: boolean;
  defaultValue?: string;
  description: string;
  example?: string;
};

type ResponseExample = {
  status: number;
  label: string;
  description: string;
  payload: unknown;
};

type WhatsAppEndpoint = {
  id: string;
  section: string;
  title: string;
  method: HttpMethod;
  path: string;
  channelBadge: string;
  summary: string;
  description: string;
  preflightChecks?: string[];
  parameters: ParameterDef[];
  requestBodyExample?: Record<string, unknown>;
  responses: ResponseExample[];
  troubleshooting?: { error: string; cause: string; fix: string }[];
};

const WHATSAPP_API_BASE = "https://api.vozon.ai/api/v1/whatsapp";

const WHATSAPP_ENDPOINTS: WhatsAppEndpoint[] = [
  {
    id: "wa-overview",
    section: "Getting Started",
    title: "Overview & How It Works",
    method: "GET",
    path: "/leads",
    channelBadge: "Bearer avp_... | Push + Pull",
    summary: "Two ways to sync WhatsApp leads to your CRM: Real-Time Push Webhooks OR Pull REST APIs with your avp_... API Key.",
    description:
      "Your generated Developer API Key (`Authorization: Bearer avp_...` from Dashboard → Developers → API Keys) now works directly on `/api/v1/whatsapp/...`! Use Pull Endpoints (`GET /leads`, `GET /leads/{conversationId}`, `GET /form-submissions`) with a `read` API key to fetch WhatsApp leads, queries, Meta Ad Source IDs, and form answers on demand — OR register a dedicated WhatsApp CRM Push Webhook (`POST /crm-webhooks` or Dashboard → WhatsApp → CRM Webhook) to push real-time signed events automatically.",
    preflightChecks: [
      "Generate an API Key (avp_...) under Dashboard → Developers → API Keys (use 'read' for pulling leads, 'full-access' for managing webhooks).",
      "Connect your WhatsApp Business number under Dashboard → WhatsApp → Connect WhatsApp.",
      "To pull leads on schedule/CRM sync: call GET https://api.vozon.ai/api/v1/whatsapp/leads with Authorization: Bearer avp_...",
      "To receive instant real-time pushes: register your CRM URL in Dashboard → WhatsApp → CRM Webhook (or POST /api/v1/whatsapp/crm-webhooks).",
    ],
    parameters: [
      {
        name: "channel",
        in: "body",
        type: "string",
        required: true,
        defaultValue: "whatsapp",
        description: "Channel identifier separating WhatsApp CRM webhooks ('whatsapp') from Voice Call webhooks ('voice').",
        example: "whatsapp",
      },
      {
        name: "events",
        in: "body",
        type: "array<string>",
        required: true,
        defaultValue: "[\"whatsapp.message.received\",\"whatsapp.form.submitted\",\"whatsapp.lead.analyzed\"]",
        description: "Supported real-time WhatsApp CRM events you can subscribe to.",
      },
      {
        name: "customFields",
        in: "body",
        type: "object",
        required: false,
        defaultValue: "{\"source_system\":\"vozon_whatsapp\",\"crm_pipeline\":\"Meta Ads Inbound\"}",
        description: "Optional key-value CRM fields (up to 25 keys) automatically merged into every webhook delivery under data.webhookCustomFields and data.customData.",
      },
    ],
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "WhatsApp CRM channel status and supported event catalog.",
        payload: {
          channel: "whatsapp",
          eventCatalog: [
            "whatsapp.message.received",
            "whatsapp.form.submitted",
            "whatsapp.lead.analyzed",
          ],
          webhooks: [],
          deliveries: [],
        },
      },
    ],
  },
  {
    id: "wa-leads-list",
    section: "Pull Leads via API Key (avp_...)",
    title: "Pull WhatsApp Leads",
    method: "GET",
    path: "/leads",
    channelBadge: "Scope: read",
    summary: "Fetch paginated WhatsApp leads, queries, Meta Ad Source IDs, and Lead Analyzer scores using your API Key.",
    description:
      "Authenticate with `Authorization: Bearer avp_...` (`read` or `full-access` scope) to pull WhatsApp leads directly into your CRM. Supports filtering by Meta Click-to-WhatsApp Ad `sourceId`, `temperature` (`hot`, `warm`, `cold`), `since` ISO timestamp, and `search` query/phone.",
    parameters: [
      {
        name: "sourceId",
        in: "query",
        type: "string",
        required: false,
        defaultValue: "",
        description: "Filter by Meta Ad Source ID (e.g. 120250651013230724) or Flow ID.",
      },
      {
        name: "temperature",
        in: "query",
        type: "string",
        required: false,
        defaultValue: "",
        description: "Filter by Lead Analyzer temperature: hot, warm, or cold.",
      },
      {
        name: "search",
        in: "query",
        type: "string",
        required: false,
        defaultValue: "",
        description: "Search across customer phone, name, or last message.",
      },
      {
        name: "since",
        in: "query",
        type: "string",
        required: false,
        defaultValue: "",
        description: "ISO-8601 date filter for leads updated on or after this timestamp.",
      },
      {
        name: "limit",
        in: "query",
        type: "integer",
        required: false,
        defaultValue: "50",
        description: "Items per page (1-100, default 50).",
      },
      {
        name: "page",
        in: "query",
        type: "integer",
        required: false,
        defaultValue: "1",
        description: "1-based page number.",
      },
    ],
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "Paginated WhatsApp CRM leads.",
        payload: {
          channel: "whatsapp",
          leads: [
            {
              id: "6800112233445566778899aa",
              conversationId: "6800112233445566778899aa",
              channel: "whatsapp",
              contactPhone: "+919876543210",
              phone10: "9876543210",
              name: "Aarav Sharma",
              lastQuery: "Hi, I want pricing & 3 days free milk trial",
              source: "ctwa_ad",
              sourceId: "120250651013230724",
              sourceUrl: "https://www.instagram.com/p/DhMvEmXs__z/",
              adHeadline: "Fresh Milk Only In Raipur",
              adVideoUrl: "https://video.xx.fbcdn.net/example.mp4",
              referral: { source_id: "120250651013230724", source_type: "ad" },
              leadAnalysis: { temperature: "hot", score: 92 },
              customData: { city: "Raipur", adSourceId: "120250651013230724" },
            },
          ],
          pagination: { page: 1, limit: 50, total: 1, pages: 1 },
        },
      },
    ],
  },
  {
    id: "wa-lead-detail",
    section: "Pull Leads via API Key (avp_...)",
    title: "Get WhatsApp Lead & Messages",
    method: "GET",
    path: "/leads/{conversationId}",
    channelBadge: "Scope: read",
    summary: "Fetch full WhatsApp message thread, Meta Ad referral attribution, and form submissions for one lead.",
    description:
      "Retrieve the full conversation history (`messages`), normalized CRM `lead` object, and submitted `formSubmissions` using your API Key (`Bearer avp_...`).",
    parameters: [
      {
        name: "conversationId",
        in: "path",
        type: "string",
        required: true,
        defaultValue: "6800112233445566778899aa",
        description: "Conversation ID from GET /leads or webhook payload.",
      },
      {
        name: "messageLimit",
        in: "query",
        type: "integer",
        required: false,
        defaultValue: "50",
        description: "Max recent messages to return (1-200).",
      },
    ],
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "Detailed lead object + messages + form submissions.",
        payload: {
          channel: "whatsapp",
          lead: {
            id: "6800112233445566778899aa",
            contactPhone: "+919876543210",
            name: "Aarav Sharma",
            source: "ctwa_ad",
            sourceId: "120250651013230724",
          },
          messages: [
            {
              _id: "6800112233445566778899bb",
              direction: "inbound",
              type: "text",
              text: "Hi, I want pricing & 3 days free milk trial",
              timestamp: "2026-12-29T10:30:00.000Z",
            },
          ],
          formSubmissions: [],
        },
      },
    ],
  },
  {
    id: "wa-form-submissions",
    section: "Pull Leads via API Key (avp_...)",
    title: "Pull Form Submissions",
    method: "GET",
    path: "/form-submissions",
    channelBadge: "Scope: read",
    summary: "Fetch submitted Meta WhatsApp Forms (nfm_reply) and Flow Maker form answers using your API Key.",
    description:
      "Retrieve structured WhatsApp form responses (`formFields`) alongside customer phone and Meta Ad `sourceId` using `Authorization: Bearer avp_...`.",
    parameters: [
      {
        name: "sourceId",
        in: "query",
        type: "string",
        required: false,
        defaultValue: "",
        description: "Optional Meta Ad Source ID filter.",
      },
      {
        name: "limit",
        in: "query",
        type: "integer",
        required: false,
        defaultValue: "50",
        description: "Items per page (1-100).",
      },
    ],
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "Paginated WhatsApp form submissions.",
        payload: {
          channel: "whatsapp",
          submissions: [
            {
              id: "6800112233445566778899cc",
              formName: "Milk Trial Order Form",
              contactPhone: "+919876543210",
              name: "Aarav Sharma",
              source: "ctwa_ad",
              sourceId: "120250651013230724",
              formFields: { customer_name: "Aarav Sharma", customer_phone: "9876543210", city: "Raipur" },
            },
          ],
          pagination: { page: 1, limit: 50, total: 1, pages: 1 },
        },
      },
    ],
  },
  {
    id: "wa-crm-list",
    section: "CRM Webhook Endpoints",
    title: "List WhatsApp CRM Webhooks",
    method: "GET",
    path: "/crm-webhooks",
    channelBadge: "read | full-access",
    summary: "Retrieve all WhatsApp-channel webhook endpoints and recent WhatsApp delivery attempts.",
    description:
      "Lists every webhook registered for WhatsApp CRM sync (`channel: \"whatsapp\"`) along with the 50 latest WhatsApp delivery logs (`status`, `responseStatus`, `durationMs`, `errorMessage`) and the WhatsApp event catalog. Accepts Developer API Key (`Authorization: Bearer avp_...`) or Dashboard session.",
    parameters: [
      {
        name: "Authorization",
        in: "header",
        type: "string",
        required: true,
        defaultValue: "Bearer avp_live_your_api_key_here",
        description: "Developer API Key (`avp_...` with `read` or `full-access` scope) or Dashboard session.",
      },
    ],
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "Configured WhatsApp CRM webhooks and delivery history.",
        payload: {
          channel: "whatsapp",
          webhooks: [
            {
              _id: "6800aa11bb22cc33dd44ee55",
              name: "CRM WhatsApp Leads",
              url: "https://crm.yourdomain.com/webhooks/whatsapp-leads",
              channel: "whatsapp",
              events: [
                "whatsapp.message.received",
                "whatsapp.form.submitted",
                "whatsapp.lead.analyzed",
              ],
              enabled: true,
              customFields: {
                source_system: "vozon_whatsapp",
                crm_pipeline: "Meta Ads Inbound",
                source_id: "CRM_SRC_01",
              },
            },
          ],
          deliveries: [
            {
              _id: "6800bb11cc22dd33ee44ff66",
              event: "whatsapp.message.received",
              status: "delivered",
              responseStatus: 200,
              durationMs: 124,
              attempts: 1,
            },
          ],
          eventCatalog: [
            "whatsapp.message.received",
            "whatsapp.form.submitted",
            "whatsapp.lead.analyzed",
          ],
        },
      },
    ],
  },
  {
    id: "wa-crm-create",
    section: "CRM Webhook Endpoints",
    title: "Create WhatsApp CRM Webhook",
    method: "POST",
    path: "/crm-webhooks",
    channelBadge: "owner | admin",
    summary: "Create a WhatsApp CRM webhook with customFields and get your HMAC secret.",
    description:
      "Registers a new CRM destination URL strictly for WhatsApp events. Returns the generated signing secret (`whsec_...`) once. Any `customFields` passed here (such as `source_id`, `crm_pipeline`, `source_system`, `campaign_tag`) are automatically attached to every webhook payload.",
    parameters: [
      {
        name: "name",
        in: "body",
        type: "string",
        required: true,
        defaultValue: "CRM WhatsApp Leads",
        description: "Display name for this CRM destination (max 80 chars).",
        example: "CRM WhatsApp Leads",
      },
      {
        name: "url",
        in: "body",
        type: "string",
        required: true,
        defaultValue: "https://crm.yourdomain.com/webhooks/whatsapp-leads",
        description: "Public HTTP or HTTPS endpoint on your CRM or automation workflow.",
        example: "https://crm.yourdomain.com/webhooks/whatsapp-leads",
      },
      {
        name: "events",
        in: "body",
        type: "array",
        required: true,
        defaultValue: "[\"whatsapp.message.received\",\"whatsapp.form.submitted\",\"whatsapp.lead.analyzed\"]",
        description: "WhatsApp lifecycle events to push in real time.",
      },
      {
        name: "customFields",
        in: "body",
        type: "object",
        required: false,
        defaultValue: "{\"source_system\":\"vozon_whatsapp\",\"crm_pipeline\":\"Meta Ads\",\"source_id\":\"FALLBACK_SRC_01\"}",
        description: "Static key-value CRM fields included in every delivery. Never overwrites live customer or Meta Ad values.",
      },
    ],
    requestBodyExample: {
      name: "CRM WhatsApp Leads",
      url: "https://crm.yourdomain.com/webhooks/whatsapp-leads",
      events: ["whatsapp.message.received", "whatsapp.form.submitted", "whatsapp.lead.analyzed"],
      customFields: {
        source_system: "vozon_whatsapp",
        crm_pipeline: "Meta Ads",
        source_id: "FALLBACK_SRC_01",
      },
    },
    responses: [
      {
        status: 201,
        label: "201 Created",
        description: "WhatsApp webhook created with one-time signing secret.",
        payload: {
          channel: "whatsapp",
          secret: "whsec_live_copy_this_once_...",
          webhook: {
            _id: "6800aa11bb22cc33dd44ee55",
            name: "CRM WhatsApp Leads",
            url: "https://crm.yourdomain.com/webhooks/whatsapp-leads",
            channel: "whatsapp",
            events: ["whatsapp.message.received", "whatsapp.form.submitted", "whatsapp.lead.analyzed"],
            enabled: true,
            customFields: {
              source_system: "vozon_whatsapp",
              crm_pipeline: "Meta Ads",
              source_id: "FALLBACK_SRC_01",
            },
          },
        },
      },
    ],
  },
  {
    id: "wa-crm-update",
    section: "CRM Webhook Endpoints",
    title: "Update WhatsApp CRM Webhook",
    method: "PATCH",
    path: "/crm-webhooks/{webhookId}",
    channelBadge: "owner | admin",
    summary: "Update destination URL, events, customFields, or pause/resume delivery.",
    description:
      "Modifies any subset of `name`, `url`, `events`, `customFields`, or `enabled` for an existing WhatsApp CRM webhook.",
    parameters: [
      {
        name: "webhookId",
        in: "path",
        type: "string",
        required: true,
        defaultValue: "6800aa11bb22cc33dd44ee55",
        description: "Unique ID of the WhatsApp webhook endpoint.",
      },
      {
        name: "enabled",
        in: "body",
        type: "boolean",
        required: false,
        defaultValue: "true",
        description: "Pause (`false`) or resume (`true`) real-time deliveries.",
      },
      {
        name: "customFields",
        in: "body",
        type: "object",
        required: false,
        defaultValue: "{\"crm_pipeline\":\"Priority Sales\"}",
        description: "Updated key-value CRM metadata map.",
      },
    ],
    requestBodyExample: {
      enabled: true,
      customFields: {
        source_system: "vozon_whatsapp",
        crm_pipeline: "Priority Sales",
      },
    },
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "Updated WhatsApp webhook configuration.",
        payload: {
          channel: "whatsapp",
          webhook: {
            _id: "6800aa11bb22cc33dd44ee55",
            channel: "whatsapp",
            enabled: true,
            customFields: {
              source_system: "vozon_whatsapp",
              crm_pipeline: "Priority Sales",
            },
          },
        },
      },
    ],
  },
  {
    id: "wa-crm-test",
    section: "CRM Webhook Endpoints",
    title: "Send Test WhatsApp Webhook",
    method: "POST",
    path: "/crm-webhooks/{webhookId}/test",
    channelBadge: "owner | admin",
    summary: "Send a signed sample WhatsApp lead payload (with Meta Ad referral data) to verify your CRM.",
    description:
      "Immediately dispatches a signed test webhook POST request carrying realistic customer contact fields, query text, Instagram/Facebook Meta Ad referral attributes, and your configured `customFields`.",
    parameters: [
      {
        name: "webhookId",
        in: "path",
        type: "string",
        required: true,
        defaultValue: "6800aa11bb22cc33dd44ee55",
        description: "Unique ID of the WhatsApp webhook endpoint.",
      },
      {
        name: "event",
        in: "body",
        type: "string",
        required: false,
        defaultValue: "whatsapp.message.received",
        description: "Event type to simulate: whatsapp.message.received, whatsapp.form.submitted, or whatsapp.lead.analyzed.",
      },
    ],
    requestBodyExample: { event: "whatsapp.message.received" },
    responses: [
      {
        status: 200,
        label: "200 OK",
        description: "Test delivery completed with HTTP status and round-trip duration.",
        payload: {
          channel: "whatsapp",
          delivery: {
            _id: "6800cc11dd22ee33ff440011",
            event: "whatsapp.message.received",
            status: "delivered",
            responseStatus: 200,
            durationMs: 138,
            attempts: 1,
          },
        },
      },
    ],
  },
  {
    id: "wa-crm-delete",
    section: "CRM Webhook Endpoints",
    title: "Delete WhatsApp CRM Webhook",
    method: "DELETE",
    path: "/crm-webhooks/{webhookId}",
    channelBadge: "owner | admin",
    summary: "Delete a WhatsApp CRM webhook endpoint and its delivery logs.",
    description:
      "Permanently deletes the WhatsApp CRM webhook endpoint and stops all pending retries.",
    parameters: [
      {
        name: "webhookId",
        in: "path",
        type: "string",
        required: true,
        defaultValue: "6800aa11bb22cc33dd44ee55",
        description: "Unique ID of the WhatsApp webhook endpoint.",
      },
    ],
    responses: [
      {
        status: 204,
        label: "204 No Content",
        description: "Webhook endpoint deleted cleanly.",
        payload: { deleted: true },
      },
    ],
  },
  {
    id: "wa-event-message",
    section: "Webhook Payloads & Verification",
    title: "Event: whatsapp.message.received",
    method: "POST",
    path: "https://your-crm.com/webhooks/whatsapp-leads",
    channelBadge: "Outbound Push",
    summary: "Real-time payload pushed for every inbound WhatsApp query and Click-to-WhatsApp Ad click.",
    description:
      "Fired immediately when a customer sends a text message, interactive button/list reply, media, location pin, or clicks a Facebook/Instagram Click-to-WhatsApp Ad. Includes normalized phone variants (`contactPhone`, `e164Phone`, `phone10`), `name`, `query`, Meta Ad Referral (`sourceId`, `sourceType`, `sourceUrl`, `adHeadline`, `adBody`, `adVideoUrl`, `ctwaClid`, `referral.*`), `flowId`/`flowName`, `formFields`, `location`, `customData`, and HMAC signature headers. Meta Ad attribution is persisted across follow-up messages so Source ID is never lost.",
    parameters: [
      {
        name: "X-AI-Voice-Signature",
        in: "header",
        type: "string",
        required: true,
        defaultValue: "v1=a1b2c3d4...",
        description: "HMAC SHA-256 signature computed over the raw JSON body using your whsec_... secret.",
      },
      {
        name: "X-AI-Voice-Event",
        in: "header",
        type: "string",
        required: true,
        defaultValue: "whatsapp.message.received",
        description: "Identifies the WhatsApp webhook event type.",
      },
      {
        name: "data.contactPhone / data.phone10",
        in: "body",
        type: "string",
        required: true,
        defaultValue: "+919876543210 / 9876543210",
        description: "Customer WhatsApp phone number in E.164 and 10-digit formats.",
      },
      {
        name: "data.name & data.query",
        in: "body",
        type: "string",
        required: true,
        defaultValue: "Aarav Sharma — Hi, I want pricing & 3 days trial",
        description: "Customer name and exact inbound query text.",
      },
      {
        name: "data.source / data.sourceId / data.adSourceId",
        in: "body",
        type: "string",
        required: false,
        defaultValue: "ctwa_ad / 120250651013230724",
        description: "Lead attribution source ('ctwa_ad', 'whatsapp_form', 'whatsapp_flow', 'whatsapp_inbound') and Ad/Form/Flow ID.",
      },
      {
        name: "data.referral.*",
        in: "body",
        type: "object",
        required: false,
        defaultValue: "{\"source_id\":\"120250651013230724\",\"source_type\":\"ad\"}",
        description: "Full Click-to-WhatsApp Ad Referral object: source_id, source_type, source_url, headline, body, video_url, image_url, ctwa_clid.",
      },
      {
        name: "data.customData / data.webhookCustomFields",
        in: "body",
        type: "object",
        required: false,
        defaultValue: "{\"source_system\":\"vozon_whatsapp\"}",
        description: "Your fixed endpoint customFields merged with live form fields, ad data, and contact attributes.",
      },
    ],
    responses: [
      {
        status: 200,
        label: "CTWA Ad Referral Payload",
        description: "Example delivery from an Instagram/Facebook Click-to-WhatsApp Ad lead.",
        payload: {
          id: "whatsapp.message.received:wamid.HBgMOTE5ODc2NTQzMjEwFQ==",
          event: "whatsapp.message.received",
          createdAt: "2026-12-29T10:30:00.000Z",
          data: {
            channel: "whatsapp",
            eventType: "whatsapp.message.received",
            messageId: "wamid.HBgMOTE5ODc2NTQzMjEwFQ==",
            conversationId: "6800112233445566778899aa",
            phoneNumberId: "10555999000111",
            displayPhoneNumber: "+919116226528",
            contactPhone: "+919876543210",
            e164Phone: "+919876543210",
            phone10: "9876543210",
            customerPhone: "+919876543210",
            name: "Aarav Sharma",
            contactName: "Aarav Sharma",
            query: "Hi, I want 3 days free milk trial pack",
            message: "Hi, I want 3 days free milk trial pack",
            messageType: "text",
            source: "ctwa_ad",
            sourceId: "120250651013230724",
            sourceType: "ad",
            sourceUrl: "https://www.instagram.com/p/DhMvEmXs__z/",
            adSourceId: "120250651013230724",
            adHeadline: "Fresh Milk Only In Raipur",
            adBody: "Only in Raipur. Enjoy 3 days free milk with 4 days paid trial pack.",
            adVideoUrl: "https://video.xx.fbcdn.net/example.mp4",
            adMediaType: "video",
            ctwaClid: "ctwa_ig_120250651013230724",
            referral: {
              source_id: "120250651013230724",
              source_type: "ad",
              source_url: "https://www.instagram.com/p/DhMvEmXs__z/",
              headline: "Fresh Milk Only In Raipur",
              body: "Only in Raipur. Enjoy 3 days free milk with 4 days paid trial pack.",
              video_url: "https://video.xx.fbcdn.net/example.mp4",
              media_type: "video",
              ctwa_clid: "ctwa_ig_120250651013230724",
            },
            flowId: "6800112233445566778899bb",
            flowName: "Milk Trial Flow",
            formFields: { customer_name: "Aarav Sharma", city: "Raipur" },
            tags: ["Inbound", "Ad Lead"],
            webhookCustomFields: { source_system: "vozon_whatsapp", crm_pipeline: "Meta Ads" },
            customData: {
              source_system: "vozon_whatsapp",
              crm_pipeline: "Meta Ads",
              adSourceId: "120250651013230724",
              customer_name: "Aarav Sharma",
              city: "Raipur",
            },
            timestamp: "2026-12-29T10:30:00.000Z",
          },
        },
      },
    ],
    troubleshooting: [
      {
        error: "Signature verification failed (HTTP 401)",
        cause: "Hashing parsed JSON instead of raw unmodified bytes, or forgetting to strip the 'v1=' prefix.",
        fix: "In Express use express.raw({ type: 'application/json' }) before JSON.parse and compare against signature.replace(/^v1=/, '').",
      },
      {
        error: "Deliveries retrying or marked failed",
        cause: "Endpoint took more than 10 seconds to respond or returned non-2xx status.",
        fix: "Acknowledge immediately with HTTP 200 and process CRM API writes asynchronously. Vozon retries at 1m, 5m, 30m, 2h, and 12h.",
      },
    ],
  },
  {
    id: "wa-event-form",
    section: "Webhook Payloads & Verification",
    title: "Event: whatsapp.form.submitted",
    method: "POST",
    path: "https://your-crm.com/webhooks/whatsapp-leads",
    channelBadge: "Outbound Push",
    summary: "Pushed when a customer submits a Meta WhatsApp Flow (nfm_reply) or Flow Maker form step.",
    description:
      "Delivers every parsed form answer inside `data.formFields` (such as customer_name, customer_phone, city, quantity, delivery_date) along with Flow ID, Form Name, Meta Ad referral attribution, and endpoint `customFields`.",
    parameters: [
      {
        name: "data.formId / data.formName",
        in: "body",
        type: "string",
        required: true,
        defaultValue: "Order Form v2",
        description: "Submitted Meta Flow or Flow Maker form identifier and title.",
      },
      {
        name: "data.formFields",
        in: "body",
        type: "object",
        required: true,
        defaultValue: "{\"customer_name\":\"Aarav Sharma\",\"customer_phone\":\"9876543210\",\"city\":\"Raipur\"}",
        description: "All parsed fields submitted by the customer.",
      },
    ],
    responses: [
      {
        status: 200,
        label: "Form Submission Payload",
        description: "Sent immediately upon form completion.",
        payload: {
          id: "whatsapp.form.submitted:wamid.HBgMOTE5ODc2NTQzMjEw:form",
          event: "whatsapp.form.submitted",
          createdAt: "2026-12-29T10:32:10.000Z",
          data: {
            channel: "whatsapp",
            eventType: "whatsapp.form.submitted",
            contactPhone: "+919876543210",
            phone10: "9876543210",
            name: "Aarav Sharma",
            source: "ctwa_ad",
            sourceId: "120250651013230724",
            formId: "1878306916697144",
            formName: "Order Form v2",
            formFields: {
              customer_name: "Aarav Sharma",
              customer_phone: "9876543210",
              city: "Raipur",
              pack: "7 Days Milk Trial",
            },
            customData: {
              source_system: "vozon_whatsapp",
              customer_name: "Aarav Sharma",
              customer_phone: "9876543210",
              city: "Raipur",
            },
          },
        },
      },
    ],
  },
  {
    id: "wa-event-lead",
    section: "Webhook Payloads & Verification",
    title: "Event: whatsapp.lead.analyzed",
    method: "POST",
    path: "https://your-crm.com/webhooks/whatsapp-leads",
    channelBadge: "Outbound Push",
    summary: "Pushed when Vozon AI Lead Analyzer classifies a WhatsApp lead as Hot, Warm, or Cold.",
    description:
      "Automatically sent after Lead Analyzer completes evaluation of the WhatsApp conversation, appointments, forms, and ad referral context.",
    parameters: [
      {
        name: "data.leadAnalysis",
        in: "body",
        type: "object",
        required: true,
        defaultValue: "{\"temperature\":\"hot\",\"score\":92}",
        description: "Contains temperature ('hot' | 'warm' | 'cold'), numeric score (0-100), summary, reason, and extractedDetails.",
      },
    ],
    responses: [
      {
        status: 200,
        label: "Lead Analyzed Payload",
        description: "AI lead temperature, score, summary & extracted lead entities.",
        payload: {
          id: "whatsapp.lead.analyzed:6800112233445566778899aa:1798537981",
          event: "whatsapp.lead.analyzed",
          createdAt: "2026-12-29T10:33:05.000Z",
          data: {
            channel: "whatsapp",
            eventType: "whatsapp.lead.analyzed",
            conversationId: "6800112233445566778899aa",
            contactPhone: "+919876543210",
            phone10: "9876543210",
            name: "Aarav Sharma",
            source: "ctwa_ad",
            sourceId: "120250651013230724",
            leadAnalysis: {
              temperature: "hot",
              score: 92,
              summary: "Customer clicked Instagram trial ad and submitted order form with phone & city.",
              reason: "Explicit purchase/trial form submission on WhatsApp.",
              extractedDetails: {
                caller_name: "Aarav Sharma",
                intent: "Milk Trial Order",
                city: "Raipur",
              },
            },
            customData: { source_system: "vozon_whatsapp", adSourceId: "120250651013230724" },
          },
        },
      },
    ],
  },
];

type CodeLanguage = "curl" | "node" | "python" | "go" | "php";

function parseBodyParameter(param: ParameterDef, value: string): unknown {
  if (["array", "object", "integer", "number", "boolean"].includes(param.type)) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function generateWhatsAppSnippet(
  endpoint: WhatsAppEndpoint,
  language: CodeLanguage,
  apiKey: string,
  customParams: Record<string, string>,
): string {
  const token = apiKey.trim() || "avp_live_your_api_key_here";
  // Inbound CRM webhook receiver examples for wa-event-* endpoints
  if (endpoint.section === "Webhook Payloads & Verification") {
    const sampleEvent = endpoint.id === "wa-event-form"
      ? "whatsapp.form.submitted"
      : endpoint.id === "wa-event-lead"
        ? "whatsapp.lead.analyzed"
        : "whatsapp.message.received";

    switch (language) {
      case "node":
        return `import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";

const app = express();

// Handle ${sampleEvent} pushed by Vozon to your CRM
app.post("/webhooks/whatsapp-leads", express.raw({ type: "application/json" }), (req, res) => {
  const sig = String(req.headers["x-ai-voice-signature"] || "").replace(/^v1=/, "");
  const expected = createHmac("sha256", process.env.VOZON_WEBHOOK_SECRET)
    .update(req.body)
    .digest("hex");

  if (!sig || sig.length !== expected.length ||
      !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return res.status(401).send("Invalid webhook signature");
  }

  const { event, data } = JSON.parse(req.body.toString("utf8"));
  console.log({
    event,
    name: data.name,
    phone10: data.phone10,
    query: data.query,
    source: data.source,
    sourceId: data.sourceId,
    sourceUrl: data.sourceUrl,
    formFields: data.formFields,
    leadAnalysis: data.leadAnalysis,
    customData: data.customData,
  });

  return res.status(200).json({ ok: true });
});`;

      case "python":
        return `import hmac, hashlib, json
from flask import Flask, request, abort

app = Flask(__name__)
WEBHOOK_SECRET = "whsec_your_secret_here"

@app.post("/webhooks/whatsapp-leads")
def receive_whatsapp_crm_lead():
    raw_body = request.get_data()
    sig = request.headers.get("X-AI-Voice-Signature", "").removeprefix("v1=")
    expected = hmac.new(WEBHOOK_SECRET.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()

    if not hmac.compare_digest(sig, expected):
        abort(401)

    payload = json.loads(raw_body.decode("utf-8"))
    data = payload["data"]
    # Access: data["name"], data["phone10"], data["query"], data["sourceId"], data["customData"]
    print(payload["event"], data.get("name"), data.get("sourceId"))
    return {"ok": True}, 200`;

      case "curl":
        return `# Simulate a local test delivery to your CRM receiver
curl -X POST "https://your-crm.com/webhooks/whatsapp-leads" \\
  -H "Content-Type: application/json" \\
  -H "X-AI-Voice-Event: ${sampleEvent}" \\
  -H "X-AI-Voice-Signature: v1=computed_hmac_sha256_hex" \\
  -d '${JSON.stringify(endpoint.responses[0]?.payload ?? {}, null, 2)}'`;

      case "go":
        return `package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"strings"
)

func webhookHandler(w http.ResponseWriter, r *http.Request) {
	body, _ := io.ReadAll(r.Body)
	mac := hmac.New(sha256.New, []byte("whsec_your_secret_here"))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	received := strings.TrimPrefix(r.Header.Get("X-AI-Voice-Signature"), "v1=")
	if !hmac.Equal([]byte(expected), []byte(received)) {
		http.Error(w, "Invalid signature", http.StatusUnauthorized)
		return
	}
	w.WriteHeader(http.StatusOK)
}`;

      case "php":
        return `<?php
$rawBody = file_get_contents("php://input");
$sigHeader = str_replace("v1=", "", $_SERVER["HTTP_X_AI_VOICE_SIGNATURE"] ?? "");
$expected = hash_hmac("sha256", $rawBody, "whsec_your_secret_here");

if (!hash_equals($expected, $sigHeader)) {
    http_response_code(401);
    exit("Invalid signature");
}

$payload = json_decode($rawBody, true);
$data = $payload["data"];
http_response_code(200);
echo json_encode(["ok" => true]);
?>`;
    }
  }

  const rawUrl = `${WHATSAPP_API_BASE}${endpoint.path}`
    .replace("{conversationId}", customParams.conversationId || "6800112233445566778899aa")
    .replace("{webhookId}", customParams.webhookId || "6800aa11bb22cc33dd44ee55");
  const queryParams = endpoint.parameters.filter((p) => p.in === "query" && customParams[p.name]);
  const queryString = queryParams.length
    ? `?${queryParams.map((p) => `${p.name}=${encodeURIComponent(customParams[p.name])}`).join("&")}`
    : "";
  const fullUrl = `${rawUrl}${queryString}`;
  const bodyObj: Record<string, unknown> = {};
  if (endpoint.method === "POST" || endpoint.method === "PATCH") {
    endpoint.parameters
      .filter((p) => p.in === "body")
      .forEach((p) => {
        const val = customParams[p.name] ?? p.defaultValue ?? "";
        bodyObj[p.name] = parseBodyParameter(p, val);
      });
  }
  const bodyJson = JSON.stringify(
    Object.keys(bodyObj).length ? bodyObj : endpoint.requestBodyExample || {},
    null,
    2,
  );

  switch (language) {
    case "curl":
      if (endpoint.method === "POST" || endpoint.method === "PATCH") {
        return `curl -X ${endpoint.method} "${fullUrl}" \\
  -H "Authorization: Bearer ${token}" \\
  -H "Content-Type: application/json" \\
  -d '${bodyJson.replaceAll("\n", "\n  ")}'`;
      }
      return `curl -X ${endpoint.method} "${fullUrl}" \\
  -H "Authorization: Bearer ${token}"`;

    case "node":
      return `const response = await fetch("${fullUrl}", {
  method: "${endpoint.method}",
  headers: {
    "Authorization": "Bearer ${token}",${
      endpoint.method === "POST" || endpoint.method === "PATCH"
        ? `\n    "Content-Type": "application/json",`
        : ""
    }
  },${
    endpoint.method === "POST" || endpoint.method === "PATCH"
      ? `\n  body: JSON.stringify(${bodyJson.replaceAll("\n", "\n  ")}),`
      : ""
  }
});

if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
const data = response.status === 204 ? {} : await response.json();
console.log(data);`;

    case "python":
      return `import requests

url = "${fullUrl}"
headers = {"Authorization": "Bearer ${token}"}
${
  endpoint.method === "POST" || endpoint.method === "PATCH"
    ? `payload = ${bodyJson.replaceAll("true", "True").replaceAll("false", "False")}\nresp = requests.${endpoint.method.toLowerCase()}(url, json=payload, headers=headers, timeout=30)`
    : `resp = requests.${endpoint.method.toLowerCase()}(url, headers=headers, timeout=30)`
}
resp.raise_for_status()
print(resp.json() if resp.content else {"ok": True})`;

    case "go":
      return `req, _ := http.NewRequest("${endpoint.method}", "${fullUrl}", nil)
req.Header.Set("Authorization", "Bearer ${token}")
resp, err := http.DefaultClient.Do(req)
if err != nil { panic(err) }
defer resp.Body.Close()`;

    case "php":
      return `<?php
$ch = curl_init("${fullUrl}");
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "${endpoint.method}");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, ["Authorization: Bearer ${token}"]);
$response = curl_exec($ch);
curl_close($ch);
echo $response;
?>`;
  }
}

export function WhatsAppApiReferenceExperience() {
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>("wa-overview");
  const [activeLang, setActiveLang] = useState<CodeLanguage>("node");
  const [searchQuery, setSearchQuery] = useState("");
  const [userApiKey, setUserApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [selectedResponseIndex, setSelectedResponseIndex] = useState<number>(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedBaseUrl, setCopiedBaseUrl] = useState(false);
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [copiedWebhookSig, setCopiedWebhookSig] = useState(false);
  const [customParams, setCustomParams] = useState<Record<string, string>>({});
  const [isTestingSim, setIsTestingSim] = useState(false);
  const [simResponse, setSimResponse] = useState<string | null>(null);
  const [simStatus, setSimStatus] = useState<number | null>(null);
  const [checkedPreflight, setCheckedPreflight] = useState<Record<string, boolean>>({});

  // Webhook HMAC signature testing sandbox
  const [webhookSecretInput, setWebhookSecretInput] = useState("whsec_sample_whatsapp_secret_9012");
  const [webhookPayloadInput, setWebhookPayloadInput] = useState(
    JSON.stringify(
      {
        id: "whatsapp.message.received:wamid.HBgMOTE5ODc2NTQzMjEwFQ==",
        event: "whatsapp.message.received",
        data: {
          channel: "whatsapp",
          contactPhone: "+919876543210",
          name: "Aarav Sharma",
          query: "Hi, I want pricing & 3 days milk trial",
          source: "ctwa_ad",
          sourceId: "120250651013230724",
        },
      },
      null,
      2,
    ),
  );
  const [calculatedSignature, setCalculatedSignature] = useState("");
  const [testIncomingSignature, setTestIncomingSignature] = useState("");

  const selectedEndpoint = useMemo(() => {
    return WHATSAPP_ENDPOINTS.find((e) => e.id === selectedEndpointId) || WHATSAPP_ENDPOINTS[0];
  }, [selectedEndpointId]);

  const selectEndpoint = (endpointId: string) => {
    setSelectedEndpointId(endpointId);
    setSelectedResponseIndex(0);
    setSimResponse(null);
    setSimStatus(null);
  };

  const filteredEndpoints = useMemo(() => {
    if (!searchQuery.trim()) return WHATSAPP_ENDPOINTS;
    const q = searchQuery.toLowerCase();
    return WHATSAPP_ENDPOINTS.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.path.toLowerCase().includes(q) ||
        e.section.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const sections = useMemo(() => {
    return [...new Set(filteredEndpoints.map((e) => e.section))];
  }, [filteredEndpoints]);

  const currentSnippet = useMemo(() => {
    return generateWhatsAppSnippet(selectedEndpoint, activeLang, userApiKey, customParams);
  }, [selectedEndpoint, activeLang, userApiKey, customParams]);

  const copyToClipboard = async (
    text: string,
    type: "code" | "url" | "baseUrl" | "response" | "webhookSig",
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "code") {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } else if (type === "url") {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
      } else if (type === "baseUrl") {
        setCopiedBaseUrl(true);
        setTimeout(() => setCopiedBaseUrl(false), 2000);
      } else if (type === "response") {
        setCopiedResponse(true);
        setTimeout(() => setCopiedResponse(false), 2000);
      } else if (type === "webhookSig") {
        setCopiedWebhookSig(true);
        setTimeout(() => setCopiedWebhookSig(false), 2000);
      }
    } catch {
      // Clipboard blocked
    }
  };

  const togglePreflight = (idx: number) => {
    const key = `${selectedEndpoint.id}-${idx}`;
    setCheckedPreflight((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const preflightCompletion = useMemo(() => {
    if (!selectedEndpoint.preflightChecks?.length) return null;
    const total = selectedEndpoint.preflightChecks.length;
    let done = 0;
    for (let i = 0; i < total; i++) {
      if (checkedPreflight[`${selectedEndpoint.id}-${i}`]) done++;
    }
    return { done, total, allDone: done === total };
  }, [selectedEndpoint, checkedPreflight]);

  const isWebhookSignatureMatch = useMemo(() => {
    if (!testIncomingSignature.trim() || !calculatedSignature) return null;
    const cleanIncoming = testIncomingSignature.trim();
    return cleanIncoming === calculatedSignature || cleanIncoming === calculatedSignature.replace("v1=", "");
  }, [testIncomingSignature, calculatedSignature]);

  const simulateExampleResponse = async () => {
    setIsTestingSim(true);
    setSimResponse(null);
    if (userApiKey.trim() && !selectedEndpoint.path.startsWith("http")) {
      try {
        const rawUrl = `${WHATSAPP_API_BASE}${selectedEndpoint.path}`
          .replace("{conversationId}", customParams.conversationId || "6800112233445566778899aa")
          .replace("{webhookId}", customParams.webhookId || "6800aa11bb22cc33dd44ee55");
        const queryParams = selectedEndpoint.parameters.filter((p) => p.in === "query" && customParams[p.name]);
        const queryString = queryParams.length
          ? `?${queryParams.map((p) => `${p.name}=${encodeURIComponent(customParams[p.name])}`).join("&")}`
          : "";
        const headers: Record<string, string> = { Authorization: `Bearer ${userApiKey.trim()}` };
        let body: string | undefined;
        if (selectedEndpoint.method === "POST" || selectedEndpoint.method === "PATCH") {
          headers["Content-Type"] = "application/json";
          const bodyObj: Record<string, unknown> = {};
          selectedEndpoint.parameters
            .filter((p) => p.in === "body")
            .forEach((p) => {
              const val = customParams[p.name] ?? p.defaultValue ?? "";
              bodyObj[p.name] = parseBodyParameter(p, val);
            });
          body = JSON.stringify(Object.keys(bodyObj).length ? bodyObj : selectedEndpoint.requestBodyExample || {});
        }
        const res = await fetch(`${rawUrl}${queryString}`, {
          method: selectedEndpoint.method,
          headers,
          body,
        });
        setSimStatus(res.status);
        const text = await res.text();
        try {
          setSimResponse(JSON.stringify(JSON.parse(text), null, 2));
        } catch {
          setSimResponse(text);
        }
        setIsTestingSim(false);
        return;
      } catch (err) {
        setSimStatus(500);
        setSimResponse(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }, null, 2));
        setIsTestingSim(false);
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 320));
    const activeExample = selectedEndpoint.responses[selectedResponseIndex];
    setSimStatus(activeExample?.status ?? 200);
    setSimResponse(
      typeof activeExample?.payload === "string"
        ? activeExample.payload
        : JSON.stringify(activeExample?.payload ?? {}, null, 2),
    );
    setIsTestingSim(false);
  };

  useEffect(() => {
    async function calculateHmac() {
      try {
        if (!webhookSecretInput || !webhookPayloadInput) {
          setCalculatedSignature("");
          return;
        }
        const encoder = new TextEncoder();
        const cryptoKey = await window.crypto.subtle.importKey(
          "raw",
          encoder.encode(webhookSecretInput),
          { name: "HMAC", hash: { name: "SHA-256" } },
          false,
          ["sign"],
        );
        const signature = await window.crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(webhookPayloadInput));
        const hex = Array.from(new Uint8Array(signature))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        setCalculatedSignature(`v1=${hex}`);
      } catch {
        setCalculatedSignature("Error computing HMAC signature");
      }
    }
    void calculateHmac();
  }, [webhookSecretInput, webhookPayloadInput]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 selection:bg-teal-500/20 font-sans">
      {/* Header matching /docs/api */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-full max-w-[1720px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2.5">
              <BrandLogo compact showWebsiteLogo />
              <span className="hidden sm:inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                WhatsApp CRM API
              </span>
              <span className="hidden md:inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                v1.0.0 Stable
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-1 border-l border-slate-200 pl-4">
              <Link
                href="/docs"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Guides & Concepts
              </Link>
              <Link
                href="/docs/api"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Calls API Reference
              </Link>
              <Link
                href="/docs/whatsapp-api"
                className="rounded-lg bg-emerald-50 border border-emerald-200/90 px-3 py-1.5 text-xs font-bold text-emerald-800"
              >
                WhatsApp CRM Guide
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden xl:flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-mono text-slate-600">
              <span className="text-slate-400">Base:</span>
              <code className="font-bold text-slate-800">{WHATSAPP_API_BASE}</code>
              <button
                type="button"
                onClick={() => void copyToClipboard(WHATSAPP_API_BASE, "baseUrl")}
                className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#108D82] hover:bg-teal-50 transition cursor-pointer"
                title="Copy WhatsApp API Base URL"
              >
                {copiedBaseUrl ? "✓ Copied" : "Copy"}
              </button>
            </div>

            <div className="relative flex items-center">
              <input
                type={showKey ? "text" : "password"}
                value={userApiKey}
                onChange={(e) => setUserApiKey(e.target.value)}
                placeholder="API Key (avp_...)"
                className="w-36 sm:w-48 rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-12 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#108D82] focus:ring-2 focus:ring-teal-500/10 transition shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-1 rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] uppercase font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                {showKey ? "Hide" : "Show"}
              </button>
            </div>

            <Link
              href="/dashboard/whatsapp/campaigns"
              className="inline-flex items-center rounded-xl bg-[#108D82] hover:bg-[#0e756c] text-white px-3.5 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
            >
              WhatsApp Dashboard →
            </Link>
          </div>
        </div>
      </header>

      {/* Main 3-Column Layout (identical structure to /docs/api) */}
      <div className="mx-auto grid max-w-[1720px] lg:grid-cols-[280px_minmax(0,1fr)_440px] xl:grid-cols-[290px_minmax(0,1fr)_520px]">
        {/* Column 1: Navigation Sidebar */}
        <aside className="border-r border-slate-200/90 bg-white p-4 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-y-auto">
          <div className="relative mb-4">
            <input
              type="text"
              placeholder="Search WhatsApp endpoints..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#108D82] focus:ring-2 focus:ring-teal-500/10 transition shadow-xs"
            />
            <svg
              className="absolute left-3 top-2.5 size-3.5 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <nav className="grid gap-5">
            {sections.map((sec) => (
              <div key={sec}>
                <span className="px-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                  {sec}
                </span>
                <div className="grid gap-1">
                  {filteredEndpoints
                    .filter((e) => e.section === sec)
                    .map((e) => {
                      const active = e.id === selectedEndpointId;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => selectEndpoint(e.id)}
                          className={`group flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-all duration-150 cursor-pointer ${
                            active
                              ? "bg-teal-50/90 text-teal-950 font-bold border-l-[3px] border-[#108D82] shadow-xs"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
                          }`}
                        >
                          <span className="truncate pr-2">{e.title}</span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider ${
                              e.method === "POST"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : e.method === "GET"
                                ? "bg-sky-50 text-sky-700 border border-sky-200"
                                : e.method === "PATCH"
                                ? "bg-purple-50 text-purple-700 border border-purple-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {e.method}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs leading-5 text-slate-600 shadow-xs">
            <div className="flex items-center gap-2 mb-1">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              <strong className="text-emerald-950 font-bold text-xs">Dedicated WhatsApp Channel</strong>
            </div>
            Isolated from Voice Calls (`channel: &quot;whatsapp&quot;`). Receive queries, Meta Ad Source IDs, forms, and custom CRM fields in real time.
          </div>
        </aside>

        {/* Column 2: Main Documentation & Parameter Schema */}
        <main className="min-w-0 bg-white px-6 py-8 lg:px-10 lg:py-10 border-r border-slate-200/90">
          <div className="max-w-2xl xl:max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-mono font-black uppercase tracking-wider ${
                  selectedEndpoint.method === "POST"
                    ? "bg-emerald-100 border border-emerald-300 text-emerald-800"
                    : selectedEndpoint.method === "GET"
                    ? "bg-sky-100 border border-sky-300 text-sky-800"
                    : selectedEndpoint.method === "PATCH"
                    ? "bg-purple-100 border border-purple-300 text-purple-800"
                    : "bg-rose-100 border border-rose-300 text-rose-800"
                }`}
              >
                {selectedEndpoint.method}
              </span>
              <code className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-1 font-mono text-sm font-bold text-slate-800">
                {selectedEndpoint.path}
              </code>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(
                    selectedEndpoint.path.startsWith("http")
                      ? selectedEndpoint.path
                      : `${WHATSAPP_API_BASE}${selectedEndpoint.path}`,
                    "url",
                  )
                }
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  copiedUrl
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {copiedUrl ? "✓ Copied URL!" : "Copy URL"}
              </button>
              <span className="ml-auto rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                {selectedEndpoint.channelBadge}
              </span>
            </div>

            <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              {selectedEndpoint.title}
            </h1>
            <p className="mt-2.5 text-base leading-relaxed text-slate-600">{selectedEndpoint.description}</p>

            {/* Quick Interactive Checklist (on overview) */}
            {selectedEndpoint.preflightChecks && (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 text-xs leading-6 shadow-xs">
                <div className="flex items-center justify-between font-bold text-emerald-950 text-sm mb-1">
                  <span>Step-by-Step CRM Integration Checklist</span>
                  {preflightCompletion && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-mono font-bold ${
                        preflightCompletion.allDone
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-white text-emerald-900 border border-emerald-200"
                      }`}
                    >
                      {preflightCompletion.allDone
                        ? "Ready for live leads ✓"
                        : `${preflightCompletion.done}/${preflightCompletion.total} steps`}
                    </span>
                  )}
                </div>
                <div className="mt-3 grid gap-2">
                  {selectedEndpoint.preflightChecks.map((check, i) => {
                    const isDone = Boolean(checkedPreflight[`${selectedEndpoint.id}-${i}`]);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => togglePreflight(i)}
                        className={`flex items-start gap-2.5 rounded-xl p-2.5 text-left transition cursor-pointer ${
                          isDone
                            ? "bg-emerald-100/80 text-emerald-900 line-through opacity-80"
                            : "bg-white hover:bg-emerald-50 text-slate-700 border border-emerald-200/70"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border font-bold text-[10px] ${
                            isDone
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span className="leading-snug">{check}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Attribute / Parameter Cards */}
            <div className="mt-8">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-2.5">
                {selectedEndpoint.section === "Webhook Payloads & Verification"
                  ? "Delivered Headers & Payload Attributes"
                  : "Parameters & Request Schema"}
              </h2>

              <div className="divide-y divide-slate-100 mt-2">
                {selectedEndpoint.parameters.map((param) => (
                  <div key={param.name} className="py-4 hover:bg-slate-50/50 rounded-xl px-2 transition-colors">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">{param.name}</span>
                      <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md">
                        {param.type}
                      </span>
                      {param.required ? (
                        <span className="text-[10px] font-black uppercase text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                          required
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                          optional
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-slate-600 ml-auto bg-slate-100 px-2 py-0.5 rounded">
                        in {param.in}
                      </span>
                    </div>

                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{param.description}</p>

                    {param.example && (
                      <div className="mt-2 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 inline-block">
                        <span className="text-slate-600 mr-1.5">example:</span>
                        <span className="font-bold text-slate-900">{param.example}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Troubleshooting */}
            {selectedEndpoint.troubleshooting && (
              <div className="mt-10">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-2.5">
                  CRM Integration Troubleshooting
                </h2>
                <div className="mt-4 grid gap-3.5">
                  {selectedEndpoint.troubleshooting.map((t, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4.5 text-xs leading-6 shadow-xs"
                    >
                      <div className="font-mono font-bold text-rose-700 flex items-center gap-2 text-sm">
                        <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
                        {t.error}
                      </div>
                      <div className="mt-2 text-slate-700">
                        <strong className="text-slate-900 font-semibold">Root Cause:</strong> {t.cause}
                      </div>
                      <div className="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 font-medium">
                        <strong className="text-emerald-950 font-bold mr-1">Recommended Fix:</strong> {t.fix}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Webhook Signature Verifier Sandbox on Event pages */}
            {selectedEndpoint.section === "Webhook Payloads & Verification" && (
              <div className="mt-10 rounded-2xl border border-teal-200 bg-teal-50/40 p-6 shadow-xs">
                <h3 className="text-base font-bold text-teal-950">
                  🔐 WhatsApp Webhook Signature Verifier Sandbox
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Verify your HMAC SHA-256 signature calculation in real time using the browser&apos;s Web Crypto API before deploying to your CRM server.
                </p>

                <div className="mt-5 grid gap-4">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                      Endpoint Secret (whsec_...)
                    </label>
                    <input
                      type="text"
                      value={webhookSecretInput}
                      onChange={(e) => setWebhookSecretInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-mono text-slate-900 outline-none focus:border-[#108D82] focus:ring-2 focus:ring-teal-500/10 transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                      Raw JSON Payload Body
                    </label>
                    <textarea
                      rows={5}
                      value={webhookPayloadInput}
                      onChange={(e) => setWebhookPayloadInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-mono text-slate-900 outline-none focus:border-[#108D82] focus:ring-2 focus:ring-teal-500/10 transition"
                    />
                  </div>

                  <div className="rounded-xl border border-teal-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900">
                        Expected Header (X-AI-Voice-Signature):
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyToClipboard(calculatedSignature, "webhookSig")}
                        className="rounded px-2.5 py-1 text-xs font-bold text-[#108D82] hover:bg-teal-50 transition cursor-pointer"
                      >
                        {copiedWebhookSig ? "✓ Copied" : "Copy Signature"}
                      </button>
                    </div>
                    <code className="mt-2 block font-mono text-xs text-teal-900 break-all bg-slate-50 p-2.5 rounded-lg border border-slate-200 select-all font-bold">
                      {calculatedSignature || "Calculating..."}
                    </code>

                    <div className="mt-3.5 border-t border-slate-100 pt-3">
                      <label className="text-[11px] font-bold text-slate-700 block mb-1.5">
                        Test Incoming Signature from Your Server:
                      </label>
                      <input
                        type="text"
                        placeholder="Paste v1=... header here to verify match"
                        value={testIncomingSignature}
                        onChange={(e) => setTestIncomingSignature(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#108D82]"
                      />
                      {isWebhookSignatureMatch !== null && (
                        <div
                          className={`mt-2.5 flex items-center gap-2 text-xs font-bold p-2.5 rounded-lg border ${
                            isWebhookSignatureMatch
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-rose-300 bg-rose-50 text-rose-800"
                          }`}
                        >
                          <span>
                            {isWebhookSignatureMatch
                              ? "✓ MATCH: Signature is authentic and verified!"
                              : "✗ MISMATCH: Signature does not match computed HMAC."}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Column 3: Code Studio & Payload Preview */}
        <aside className="bg-[#f8fafc] p-5 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-y-auto">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="size-2.5 rounded-full bg-[#ff5f56]" />
                  <span className="size-2.5 rounded-full bg-[#ffbd2e]" />
                  <span className="size-2.5 rounded-full bg-[#27c93f]" />
                </div>
                <span className="truncate text-[11px] font-mono font-semibold text-slate-400">
                  {selectedEndpoint.method} {selectedEndpoint.path}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void copyToClipboard(currentSnippet, "code")}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                  copiedCode
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "text-[#108D82] hover:bg-teal-50"
                }`}
              >
                {copiedCode ? "✓ Copied Code!" : "Copy Code"}
              </button>
            </div>

            <div className="flex items-center gap-1 pt-2.5">
              {(["curl", "node", "python", "go", "php"] as CodeLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setActiveLang(lang)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-mono font-bold uppercase transition-all duration-150 cursor-pointer ${
                    activeLang === lang
                      ? "bg-[#108D82] text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3.5 overflow-hidden rounded-2xl border border-slate-800 bg-[#0f172a] shadow-lg">
            <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-6 text-[#75fff0]">
              <code>{currentSnippet}</code>
            </pre>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                Payload &amp; Response Explorer
              </span>
              <button
                type="button"
                onClick={() => void simulateExampleResponse()}
                disabled={isTestingSim}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#108D82] hover:bg-[#0e756c] text-white px-3.5 py-1.5 text-xs font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {isTestingSim ? "Simulating..." : "Preview Sample ▷"}
              </button>
            </div>

            {selectedEndpoint.parameters.some((p) => p.in === "path" || p.in === "body") && (
              <div className="mt-3.5 grid gap-2.5">
                {selectedEndpoint.parameters
                  .filter((p) => p.in === "path" || p.in === "body")
                  .slice(0, 4)
                  .map((param) => (
                    <div key={param.name}>
                      <label className="text-[10px] font-mono font-bold uppercase text-slate-600 block mb-1">
                        {param.name} ({param.in})
                      </label>
                      <input
                        type="text"
                        placeholder={param.defaultValue || param.example || ""}
                        value={customParams[param.name] ?? param.defaultValue ?? ""}
                        onChange={(e) =>
                          setCustomParams({
                            ...customParams,
                            [param.name]: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#108D82] focus:ring-2 focus:ring-teal-500/10 transition"
                      />
                    </div>
                  ))}
              </div>
            )}

            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-xs text-slate-600 mb-2.5">
                <span className="font-bold text-slate-900">
                  {selectedEndpoint.section === "Webhook Payloads & Verification"
                    ? "JSON Webhook Body Sent to CRM"
                    : "Response Preview"}
                </span>
                <div className="flex items-center gap-1.5">
                  {selectedEndpoint.responses.map((resp, i) => (
                    <button
                      key={`${resp.status}-${i}`}
                      type="button"
                      onClick={() => {
                        setSelectedResponseIndex(i);
                        setSimResponse(null);
                        setSimStatus(null);
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-mono font-bold transition cursor-pointer ${
                        selectedResponseIndex === i && simStatus === null
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                      }`}
                    >
                      {resp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] text-slate-500">
                  Status: {simStatus ?? selectedEndpoint.responses[selectedResponseIndex]?.status} (
                  {selectedEndpoint.responses[selectedResponseIndex]?.label})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const content =
                      simResponse !== null
                        ? simResponse
                        : JSON.stringify(selectedEndpoint.responses[selectedResponseIndex]?.payload ?? {}, null, 2);
                    void copyToClipboard(content, "response");
                  }}
                  className="text-[11px] font-bold text-[#108D82] hover:underline cursor-pointer"
                >
                  {copiedResponse ? "✓ Copied" : "Copy JSON"}
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0f172a]">
                <pre className="max-h-80 overflow-auto p-3.5 font-mono text-[11px] leading-5 text-[#a7f3d0]">
                  <code>
                    {simResponse !== null
                      ? simResponse
                      : JSON.stringify(selectedEndpoint.responses[selectedResponseIndex]?.payload ?? {}, null, 2)}
                  </code>
                </pre>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
