import type {
  EcommerceStoreSummary,
  WhatsAppFlow,
  WhatsAppFlowEdge,
  WhatsAppFlowListSection,
  WhatsAppFlowNode,
  WhatsAppFlowTriggerType,
} from "@/lib/whatsapp";

export type StudioBlockPreset = {
  key: string;
  group: "triggers" | "messaging" | "logic" | "ecommerce" | "integrations";
  nodeType: WhatsAppFlowNode["type"];
  actionKind?: WhatsAppFlowNode["actionKind"];
  conditionMode?: WhatsAppFlowNode["conditionMode"];
  messageMode?: WhatsAppFlowNode["messageMode"];
  triggerPreset?: WhatsAppFlowTriggerType;
  name: string;
  icon: string;
  detail: string;
  toneClass: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultButtons?: string[];
  defaultListButtonText?: string;
  defaultListSections?: WhatsAppFlowListSection[];
  defaultCtaLabel?: string;
  defaultCtaUrl?: string;
};

export const STUDIO_BLOCK_PRESETS: StudioBlockPreset[] = [
  {
    key: "trigger_keyword",
    group: "triggers",
    nodeType: "trigger",
    triggerPreset: "keyword",
    name: "Keyword / Store Trigger",
    icon: "⚡",
    detail: "Keyword, store order, cart, or webhook",
    toneClass: "wa-node-type-trigger",
    defaultTitle: "Customer Sends Keyword",
    defaultDescription: "Fires when a shopper or contact matches the configured trigger.",
  },
  {
    key: "trigger_ctwa",
    group: "triggers",
    nodeType: "trigger",
    triggerPreset: "ctwa_ad",
    name: "Click-to-WhatsApp Ad",
    icon: "📣",
    detail: "Capture Meta Ad referral & {{adHeadline}}",
    toneClass: "wa-node-type-trigger",
    defaultTitle: "CTWA Meta Ad Click",
    defaultDescription: "Fires when a prospect taps a Facebook/Instagram Click-to-WhatsApp Ad.",
  },
  {
    key: "msg_buttons",
    group: "messaging",
    nodeType: "message",
    messageMode: "buttons",
    name: "Quick Reply Menu",
    icon: "💬",
    detail: "Message with up to 3 WhatsApp buttons",
    toneClass: "wa-node-type-message",
    defaultTitle: "Interactive Menu",
    defaultDescription: "Hi {{name}}! 👋 How can we help you today?",
    defaultButtons: ["Browse Store", "Track Order", "Talk to Agent"],
  },
  {
    key: "msg_list",
    group: "messaging",
    nodeType: "message",
    messageMode: "list",
    name: "List Menu (10 Rows)",
    icon: "☰",
    detail: "Sectioned Meta dropdown menu (up to 10 items)",
    toneClass: "wa-node-type-message",
    defaultTitle: "Category List Menu",
    defaultDescription: "Tap below to explore our categories & instant options:",
    defaultListButtonText: "View Options",
    defaultListSections: [
      {
        title: "Popular Categories",
        rows: [
          { id: "opt_1", title: "Shop Best Sellers", description: "Explore trending in-stock picks" },
          { id: "opt_2", title: "Track My Order", description: "Check live dispatch & tracking" },
          { id: "opt_3", title: "Talk to Specialist", description: "Connect with live support" },
        ],
      },
    ],
  },
  {
    key: "msg_cta",
    group: "messaging",
    nodeType: "message",
    messageMode: "cta_url",
    name: "CTA URL Link Button",
    icon: "↗",
    detail: "Rich message with clickable website button",
    toneClass: "wa-node-type-message",
    defaultTitle: "Checkout / Tracking Button",
    defaultDescription: "Your link is ready, {{name}}! Tap the button below to open directly.",
    defaultCtaLabel: "Open Link",
    defaultCtaUrl: "https://store.example.com",
  },
  {
    key: "msg_template",
    group: "messaging",
    nodeType: "message",
    messageMode: "template",
    name: "Approved WABA Template",
    icon: "📄",
    detail: "Send pre-approved Meta utility/marketing template",
    toneClass: "wa-node-type-message",
    defaultTitle: "Meta Approved Template",
    defaultDescription: "Uses an approved Meta template outside 24h session window.",
  },
  {
    key: "msg_text",
    group: "messaging",
    nodeType: "message",
    messageMode: "text",
    name: "WhatsApp Text / Media",
    icon: "✉",
    detail: "Dynamic copy with variables, image, or PDF",
    toneClass: "wa-node-type-message",
    defaultTitle: "Send Message",
    defaultDescription: "Hello {{name}}, thanks for messaging us! Here are your details.",
  },
  {
    key: "form_collect",
    group: "messaging",
    nodeType: "form",
    name: "Validated Attribute Form",
    icon: "📝",
    detail: "Ask email/phone/number & save {{variable}}",
    toneClass: "wa-node-type-form",
    defaultTitle: "Capture Customer Field",
    defaultDescription: "Please share your email address so we can send your receipt & updates.",
  },
  {
    key: "cond_reply",
    group: "logic",
    nodeType: "condition",
    conditionMode: "reply",
    name: "Reply / List Router",
    icon: "⑂",
    detail: "Multi-branch routing on button/list/text",
    toneClass: "wa-node-type-condition",
    defaultTitle: "Route by Reply",
    defaultDescription: "Branches conversation based on customer selection.",
  },
  {
    key: "cond_var",
    group: "logic",
    nodeType: "condition",
    conditionMode: "variable",
    name: "Variable / API Branch",
    icon: "◈",
    detail: "Route by API status or captured {{variable}}",
    toneClass: "wa-node-type-condition",
    defaultTitle: "Check Variable / API",
    defaultDescription: "Branches automatically without waiting for user input.",
  },
  {
    key: "cond_order",
    group: "logic",
    nodeType: "condition",
    conditionMode: "order_status",
    name: "Order Status Branch",
    icon: "📦",
    detail: "Branch if order is fulfilled or pending",
    toneClass: "wa-node-type-condition",
    defaultTitle: "Check Order Fulfillment",
    defaultDescription: "Routes shipped vs processing orders automatically.",
  },
  {
    key: "delay_wait",
    group: "logic",
    nodeType: "delay",
    name: "Smart Wait / Drip Delay",
    icon: "⏳",
    detail: "Pause minutes/hours & wake on reply or timeout",
    toneClass: "wa-node-type-delay",
    defaultTitle: "Wait Before Follow-Up",
    defaultDescription: "Waits before sending follow-up nudge unless customer replies.",
  },
  {
    key: "ecom_catalog",
    group: "ecommerce",
    nodeType: "action",
    actionKind: "ecommerce_catalog",
    name: "Send Live Catalog",
    icon: "🛍️",
    detail: "Pull live products from Shopify / Woo / Store",
    toneClass: "wa-node-type-ecommerce",
    defaultTitle: "Send Live Store Catalog",
    defaultDescription: "Fetches in-stock products & pricing live from your connected store.",
  },
  {
    key: "ecom_order",
    group: "ecommerce",
    nodeType: "action",
    actionKind: "ecommerce_order_lookup",
    name: "Live Order Lookup",
    icon: "🚚",
    detail: "Fetch real order status & tracking URL",
    toneClass: "wa-node-type-ecommerce",
    defaultTitle: "Lookup Store Order",
    defaultDescription: "Queries Shopify, WooCommerce, or Custom Store by order # or phone.",
  },
  {
    key: "ecom_cart",
    group: "ecommerce",
    nodeType: "action",
    actionKind: "ecommerce_cart_recovery",
    name: "Cart Recovery Setup",
    icon: "🛒",
    detail: "Attach checkout link & discount code",
    toneClass: "wa-node-type-ecommerce",
    defaultTitle: "Prepare Cart & Coupon",
    defaultDescription: "Hydrates {{cartUrl}}, {{itemsSummary}}, and {{couponCode}} for checkout.",
  },
  {
    key: "ecom_cod",
    group: "ecommerce",
    nodeType: "action",
    actionKind: "ecommerce_cod_confirm",
    name: "Verify COD Order",
    icon: "✅",
    detail: "Confirm Cash-on-Delivery & log CRM",
    toneClass: "wa-node-type-ecommerce",
    defaultTitle: "Confirm COD Order",
    defaultDescription: "Marks COD verified for fulfillment dispatch.",
  },
  {
    key: "act_api_request",
    group: "integrations",
    nodeType: "api_request",
    name: "Two-Way API Request",
    icon: "🔌",
    detail: "Call external HTTPS JSON API & extract fields",
    toneClass: "wa-node-type-api",
    defaultTitle: "Call External REST API",
    defaultDescription: "Fetches JSON data into {{variables}} and routes success/error.",
  },
  {
    key: "act_payment",
    group: "integrations",
    nodeType: "action",
    actionKind: "razorpay",
    name: "Razorpay Link",
    icon: "₹",
    detail: "Generate live payment link & notify",
    toneClass: "wa-node-type-payment",
    defaultTitle: "Create Payment Link",
    defaultDescription: "Generates a Razorpay UPI/Card checkout link ({{paymentLink}}).",
  },
  {
    key: "act_calendar",
    group: "integrations",
    nodeType: "action",
    actionKind: "calendar",
    name: "Calendar Booking",
    icon: "📅",
    detail: "Send Google Calendar / Calendly slot",
    toneClass: "wa-node-type-action",
    defaultTitle: "Send Booking Link",
    defaultDescription: "Shares your connected calendar scheduling URL.",
  },
  {
    key: "act_case",
    group: "integrations",
    nodeType: "action",
    actionKind: "support_case",
    name: "Support Case SLA",
    icon: "🎫",
    detail: "Create, lookup, or escalate CASE ticket",
    toneClass: "wa-node-type-action",
    defaultTitle: "Open Support Case",
    defaultDescription: "Creates a tracked ticket and sends {{caseNumber}}.",
  },
  {
    key: "act_crm",
    group: "integrations",
    nodeType: "action",
    actionKind: "crm",
    name: "CRM & Sheet Sync",
    icon: "▥",
    detail: "Sync contact to HubSpot, Zoho, Sheets",
    toneClass: "wa-node-type-action",
    defaultTitle: "Sync Lead to CRM",
    defaultDescription: "Pushes contact & context to connected CRMs.",
  },
  {
    key: "act_tag",
    group: "integrations",
    nodeType: "action",
    actionKind: "tag_contact",
    name: "Tag Contact",
    icon: "🏷",
    detail: "Apply WhatsApp audience tag",
    toneClass: "wa-node-type-action",
    defaultTitle: "Tag Contact",
    defaultDescription: "Adds a segmentation tag to this contact.",
  },
  {
    key: "act_voice",
    group: "integrations",
    nodeType: "action",
    actionKind: "voice_call",
    name: "AI Voice Callback",
    icon: "☎",
    detail: "Place immediate AI Voice confirmation call",
    toneClass: "wa-node-type-action",
    defaultTitle: "Trigger AI Voice Call",
    defaultDescription: "Initiates an outbound voice call from your workspace AI agent.",
  },
  {
    key: "act_notify_whatsapp",
    group: "integrations",
    nodeType: "action",
    actionKind: "notify_whatsapp",
    name: "Notify Team WhatsApp",
    icon: "📲",
    detail: "Forward order, lead, and map pin to another number",
    toneClass: "wa-node-type-action",
    defaultTitle: "Forward to Business Number",
    defaultDescription: "Sends lead/order summary + Google Maps pin to a second WhatsApp number.",
  },
  {
    key: "act_handover",
    group: "integrations",
    nodeType: "action",
    actionKind: "handover",
    name: "Human Takeover",
    icon: "👤",
    detail: "Switch thread from Bot to Agent Inbox",
    toneClass: "wa-node-type-action",
    defaultTitle: "Handover to Human Agent",
    defaultDescription: "Routes conversation to live support queue & alerts Slack.",
  },
];

export type BlueprintIndustry =
  | "all"
  | "ecommerce"
  | "healthcare"
  | "realestate"
  | "edtech"
  | "fintech"
  | "saas";

export type FlowBlueprintPreset = {
  id: string;
  category: Exclude<BlueprintIndustry, "all">;
  badge: string;
  name: string;
  description: string;
  triggerType: WhatsAppFlowTriggerType;
  triggerKeyword: string;
  ecommerceStoreProvider?: string;
  nodes: WhatsAppFlowNode[];
  edges: WhatsAppFlowEdge[];
};

export function autoLayoutFlowNodes(
  nodes: WhatsAppFlowNode[],
  edges: WhatsAppFlowEdge[],
): WhatsAppFlowNode[] {
  if (nodes.length === 0) return [];
  const trigger = nodes.find((n) => n.type === "trigger") || nodes[0];
  const depthMap = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [{ id: trigger.id, depth: 0 }];
  depthMap.set(trigger.id, 0);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const outs = edges.filter((e) => e.from === curr.id);
    for (const edge of outs) {
      if (!depthMap.has(edge.to) && nodes.some((n) => n.id === edge.to)) {
        const nextDepth = curr.depth + 1;
        depthMap.set(edge.to, nextDepth);
        queue.push({ id: edge.to, depth: nextDepth });
      }
    }
  }

  let unattachedDepth = Math.max(0, ...depthMap.values()) + 1;
  for (const node of nodes) {
    if (!depthMap.has(node.id)) {
      depthMap.set(node.id, unattachedDepth);
      unattachedDepth += 1;
    }
  }

  const columns = new Map<number, WhatsAppFlowNode[]>();
  for (const node of nodes) {
    const depth = depthMap.get(node.id) ?? 0;
    const list = columns.get(depth) ?? [];
    list.push(node);
    columns.set(depth, list);
  }

  return nodes.map((node) => {
    const depth = depthMap.get(node.id) ?? 0;
    const col = columns.get(depth) ?? [node];
    const rowIdx = col.findIndex((c) => c.id === node.id);
    const span = (col.length - 1) * 195;
    return {
      ...node,
      x: 80 + depth * 350,
      y: Math.round(240 - span / 2 + rowIdx * 195),
    };
  });
}

function buildBlueprint(
  def: Omit<FlowBlueprintPreset, "nodes"> & { nodes: WhatsAppFlowNode[] },
): FlowBlueprintPreset {
  return {
    ...def,
    nodes: autoLayoutFlowNodes(def.nodes, def.edges),
  };
}

export const WA_FLOW_BLUEPRINTS: FlowBlueprintPreset[] = [
  buildBlueprint({
    id: "ecom-concierge",
    category: "ecommerce",
    badge: "D2C · LIST + TRACKING + CTA",
    name: "Storefront List Menu & Live Order Tracker",
    description:
      "Interactive 10-row List Menu, live store product showcase, validated Order ID form, fulfillment router & clickable CTA tracking button.",
    triggerType: "keyword",
    triggerKeyword: "shop, track, order, catalog",
    nodes: [
      {
        id: "trig_shop",
        type: "trigger",
        title: "Shopper Message Trigger",
        description: "Fires on 'shop', 'track', 'order', or 'catalog'.",
      },
      {
        id: "msg_welcome_shop",
        type: "message",
        messageMode: "list",
        title: "Storefront Interactive List",
        description: "Welcome to {{storeName}}! 👋 Tap below to browse live inventory or track your package:",
        headerText: "Live Store Concierge",
        footerText: "Instant 24/7 WhatsApp Assistant",
        listButtonText: "Explore Store",
        listSections: [
          {
            title: "Shopping & Orders",
            rows: [
              { id: "row_catalog", title: "Browse Catalog", description: "See live best sellers & pricing" },
              { id: "row_track", title: "Track Order", description: "Check fulfillment & courier tracking" },
              { id: "row_stylist", title: "Talk to Stylist", description: "Connect with our shopping team" },
            ],
          },
        ],
      },
      {
        id: "cond_shop_intent",
        type: "condition",
        title: "Shopper Intent Router",
        description: "Routes List selection into catalog, tracking, or stylist chat.",
        conditionMode: "reply",
      },
      {
        id: "act_live_catalog",
        type: "action",
        title: "Send Live Store Catalog",
        description: "Pulls in-stock products directly from Shopify, WooCommerce, or Custom Store.",
        actionKind: "ecommerce_catalog",
        ecommerceProvider: "auto",
        ecommerceLimit: 4,
      },
      {
        id: "form_order_id",
        type: "form",
        title: "Ask Order Reference",
        description: "Please share your Order ID (for example #1001) so I can fetch live courier tracking.",
        captureField: "orderNumber",
        validationType: "none",
      },
      {
        id: "act_lookup_order",
        type: "action",
        title: "Fetch Order & Tracking",
        description: "Looks up live order fulfillment & courier tracking link.",
        actionKind: "ecommerce_order_lookup",
        ecommerceProvider: "auto",
      },
      {
        id: "cond_shipped",
        type: "condition",
        title: "Check Fulfillment Status",
        description: "Branches fulfilled orders to CTA tracking card vs preparing orders.",
        conditionMode: "order_status",
      },
      {
        id: "msg_order_shipped",
        type: "message",
        messageMode: "cta_url",
        title: "Shipped Tracking CTA",
        description:
          "📦 Great news {{name}}! Order *{{orderNumber}}* is *{{fulfillmentStatus}}*.\nTotal: {{orderTotal}}\nTracking ID: {{trackingNumber}}",
        ctaLabel: "Track Package",
        ctaUrl: "{{trackingUrl}}",
      },
      {
        id: "msg_order_pending",
        type: "message",
        title: "Order Preparing",
        description:
          "🕒 Order *{{orderNumber}}* ({{orderTotal}}) is currently *{{fulfillmentStatus}}*. We'll ping you automatically once shipped!",
      },
      {
        id: "act_stylist",
        type: "action",
        title: "Handover to Stylist",
        description: "Assigns chat to live agent & logs CRM lead.",
        actionKind: "handover",
      },
    ],
    edges: [
      { from: "trig_shop", to: "msg_welcome_shop" },
      { from: "msg_welcome_shop", to: "cond_shop_intent" },
      { from: "cond_shop_intent", to: "act_live_catalog", caseLabel: "Browse Catalog", matchKeywords: "browse,catalog,shop,product" },
      { from: "cond_shop_intent", to: "form_order_id", caseLabel: "Track Order", matchKeywords: "track,order,shipping" },
      { from: "cond_shop_intent", to: "act_stylist", caseLabel: "Default / Stylist", matchKeywords: "default" },
      { from: "form_order_id", to: "act_lookup_order" },
      { from: "act_lookup_order", to: "cond_shipped" },
      { from: "cond_shipped", to: "msg_order_shipped", caseLabel: "Fulfilled", matchKeywords: "fulfilled,shipped,partial" },
      { from: "cond_shipped", to: "msg_order_pending", caseLabel: "Default / Pending", matchKeywords: "default" },
    ],
  }),

  buildBlueprint({
    id: "ecom-abandoned-cart",
    category: "ecommerce",
    badge: "D2C REVENUE · DRIP WAIT",
    name: "Abandoned Cart + Wait Drip Follow-Up",
    description:
      "Webhook-triggered checkout recovery with discount coupon, 2-hour smart delay follow-up nudge, express Razorpay fallback, and stylist handover.",
    triggerType: "cart_abandoned",
    triggerKeyword: "cart",
    nodes: [
      {
        id: "trig_cart",
        type: "trigger",
        title: "Cart Abandoned Webhook",
        description: "Runs when Shopify / WooCommerce fires checkout drop or shopper messages CART.",
      },
      {
        id: "act_cart_prep",
        type: "action",
        title: "Hydrate Cart & SAVE10",
        description: "Prepares cart items, recovery URL, and discount coupon.",
        actionKind: "ecommerce_cart_recovery",
        ecommerceProvider: "auto",
        ecommerceDiscountCode: "SAVE10",
      },
      {
        id: "msg_cart",
        type: "message",
        messageMode: "buttons",
        title: "Cart Recovery Nudge",
        description:
          "Hey {{name}}, you left {{itemsSummary}} in your bag at {{storeName}}! Complete checkout with *{{couponCode}}*:\n{{cartUrl}}",
        buttons: ["Express Pay Link", "Need Help", "No Thanks"],
      },
      {
        id: "delay_cart_wait",
        type: "delay",
        title: "Wait 2 Hours (Reply Wakes Early)",
        description: "Waits 2 hours before sending final nudge unless customer replies.",
        delayValue: 2,
        delayUnit: "hours",
        cancelOnReply: true,
      },
      {
        id: "cond_cart",
        type: "condition",
        title: "Route Customer or Drip",
        description: "Branches reply intent vs drip reminder timeout.",
        conditionMode: "reply",
      },
      {
        id: "act_cart_rzp",
        type: "action",
        title: "Razorpay Express Checkout",
        description: "Creates instant UPI/card payment link.",
        actionKind: "razorpay",
        paymentAmount: 1499,
        paymentCurrency: "INR",
      },
      {
        id: "act_cart_help",
        type: "action",
        title: "Handover to Stylist",
        description: "Escalates sizing/shipping question to human inbox.",
        actionKind: "handover",
      },
      {
        id: "msg_cart_final",
        type: "message",
        messageMode: "cta_url",
        title: "Final Coupon Reminder CTA",
        description: "⏰ Quick reminder {{name}} — your cart at {{storeName}} & code *{{couponCode}}* expire soon!",
        ctaLabel: "Complete Checkout",
        ctaUrl: "{{cartUrl}}",
      },
    ],
    edges: [
      { from: "trig_cart", to: "act_cart_prep" },
      { from: "act_cart_prep", to: "msg_cart" },
      { from: "msg_cart", to: "delay_cart_wait" },
      { from: "delay_cart_wait", to: "msg_cart_final", caseLabel: "timeout", matchKeywords: "timeout" },
      { from: "delay_cart_wait", to: "cond_cart", caseLabel: "Replied", matchKeywords: "default" },
      { from: "cond_cart", to: "act_cart_rzp", caseLabel: "Express Pay", matchKeywords: "express,pay,buy,complete" },
      { from: "cond_cart", to: "act_cart_help", caseLabel: "Default / Help", matchKeywords: "default" },
    ],
  }),

  buildBlueprint({
    id: "ecom-cod-confirm",
    category: "ecommerce",
    badge: "D2C RTO GUARD",
    name: "COD Order Confirmation & Prepaid Switch",
    description:
      "Confirm Cash-on-Delivery orders on WhatsApp to cut RTO returns and offer 1-tap Razorpay UPI conversion.",
    triggerType: "cod_confirmation",
    triggerKeyword: "cod",
    nodes: [
      {
        id: "trig_cod",
        type: "trigger",
        title: "COD Order Created",
        description: "Triggered via Store Webhook or 'COD' keyword.",
      },
      {
        id: "msg_cod",
        type: "message",
        title: "Verify COD Order",
        description:
          "Hi {{name}}, please confirm your Cash-on-Delivery order *{{orderNumber}}* ({{orderTotal}}), or pay now via UPI for priority dispatch:",
        buttons: ["Confirm COD", "Pay UPI Now", "Cancel Order"],
      },
      {
        id: "cond_cod",
        type: "condition",
        title: "COD Decision",
        description: "Dispatch COD, send UPI link, or open cancellation case.",
        conditionMode: "reply",
      },
      {
        id: "act_cod_ok",
        type: "action",
        title: "Confirm COD Dispatch",
        description: "Marks COD confirmed & updates CRM stage.",
        actionKind: "ecommerce_cod_confirm",
      },
      {
        id: "act_cod_upi",
        type: "action",
        title: "Send UPI Payment Link",
        description: "Generates Razorpay prepaid link.",
        actionKind: "razorpay",
        paymentAmount: 999,
        paymentCurrency: "INR",
      },
      {
        id: "act_cod_cancel",
        type: "action",
        title: "Log Cancellation Ticket",
        description: "Creates high-priority cancellation ticket.",
        actionKind: "support_case",
        caseAction: "create",
        caseSubject: "COD Order Cancellation {{orderNumber}}",
        caseCategory: "Cancellation",
        casePriority: "high",
      },
    ],
    edges: [
      { from: "trig_cod", to: "msg_cod" },
      { from: "msg_cod", to: "cond_cod" },
      { from: "cond_cod", to: "act_cod_ok", caseLabel: "Confirm COD", matchKeywords: "confirm,cod,yes" },
      { from: "cond_cod", to: "act_cod_upi", caseLabel: "Pay UPI Now", matchKeywords: "upi,pay,prepaid" },
      { from: "cond_cod", to: "act_cod_cancel", caseLabel: "Default / Cancel", matchKeywords: "default" },
    ],
  }),

  buildBlueprint({
    id: "health-clinic-triage",
    category: "healthcare",
    badge: "HEALTHCARE · VOICE + BOOK",
    name: "Clinic Appointment List & Voice Confirm",
    description:
      "Patient chooses medical department from a List Menu, enters preferred date (validated), books calendar slot & receives an AI Voice confirmation call.",
    triggerType: "keyword",
    triggerKeyword: "book, clinic, appointment, doctor",
    nodes: [
      {
        id: "trig_clinic",
        type: "trigger",
        title: "Patient Inquiry Trigger",
        description: "Triggers when patient sends 'book', 'clinic', or 'appointment'.",
      },
      {
        id: "msg_dept_list",
        type: "message",
        messageMode: "list",
        title: "Medical Departments Menu",
        description: "Hello {{name}}! 🏥 Select the department you want to consult:",
        headerText: "Clinic Desk",
        listButtonText: "Select Department",
        listSections: [
          {
            title: "Specialists",
            rows: [
              { id: "dept_gen", title: "General Physician", description: "Fever, routine checkup, lab review" },
              { id: "dept_cardio", title: "Cardiology", description: "Heart consultation & ECG" },
              { id: "dept_derm", title: "Dermatology", description: "Skin & hair specialist" },
              { id: "dept_urgent", title: "Urgent Callback", description: "Need immediate doctor call" },
            ],
          },
        ],
      },
      {
        id: "cond_clinic",
        type: "condition",
        title: "Triage Urgency",
        description: "Routes routine booking vs urgent doctor voice call.",
        conditionMode: "reply",
      },
      {
        id: "form_visit_date",
        type: "form",
        title: "Preferred Appointment Date",
        description: "Please share your preferred visit date (for example 2026-12-05):",
        captureField: "preferredDate",
        validationType: "date",
      },
      {
        id: "act_cal_clinic",
        type: "action",
        title: "Schedule Slot & Voice Confirm",
        description: "Books calendar slot and places confirmation call.",
        actionKind: "calendar",
      },
      {
        id: "act_voice_urgent",
        type: "action",
        title: "Trigger Urgent AI Voice Call",
        description: "Calls patient immediately and opens urgent case.",
        actionKind: "voice_call",
      },
    ],
    edges: [
      { from: "trig_clinic", to: "msg_dept_list" },
      { from: "msg_dept_list", to: "cond_clinic" },
      { from: "cond_clinic", to: "act_voice_urgent", caseLabel: "Urgent Callback", matchKeywords: "urgent,emergency,callback,call" },
      { from: "cond_clinic", to: "form_visit_date", caseLabel: "Default / Book Slot", matchKeywords: "default" },
      { from: "form_visit_date", to: "act_cal_clinic" },
    ],
  }),

  buildBlueprint({
    id: "realestate-qualifier",
    category: "realestate",
    badge: "REAL ESTATE · BROCHURE + VISIT",
    name: "Property Qualifier, PDF Brochure & Site Visit",
    description:
      "Qualifies buyer via List Menu, validates numeric budget into {{budget}}, delivers PDF floorplan brochure CTA, schedules site visit & syncs CRM.",
    triggerType: "keyword",
    triggerKeyword: "property, flat, villa, visit",
    nodes: [
      {
        id: "trig_re",
        type: "trigger",
        title: "Buyer Lead Trigger",
        description: "Triggers on 'property', 'flat', 'villa', or 'visit'.",
      },
      {
        id: "msg_re_list",
        type: "message",
        messageMode: "list",
        title: "Property Configuration Menu",
        description: "Hi {{name}}! 🏡 Which property type are you exploring?",
        listButtonText: "Choose Property",
        listSections: [
          {
            title: "Residences",
            rows: [
              { id: "re_2bhk", title: "2 BHK Smart Homes", description: "Starting INR 65L · Ready to Move" },
              { id: "re_3bhk", title: "3 BHK Luxury Suites", description: "Clubhouse & landscaped views" },
              { id: "re_villa", title: "Independent Villas", description: "Private garden · Premium gated" },
            ],
          },
        ],
      },
      {
        id: "form_re_budget",
        type: "form",
        title: "Capture Budget (Lakhs INR)",
        description: "Please enter your approximate budget in Lakhs (for example 85):",
        captureField: "budget",
        validationType: "number",
        validationErrorPrompt: "Please enter numbers only (for example 85 for ₹85 Lakhs).",
      },
      {
        id: "act_re_crm",
        type: "action",
        title: "Sync Buyer to CRM & Schedule",
        description: "Logs lead budget to CRM & fetches site visit calendar link.",
        actionKind: "calendar",
      },
      {
        id: "msg_re_brochure",
        type: "message",
        messageMode: "cta_url",
        title: "Floorplan Brochure + Visit Link",
        description:
          "Thanks {{name}}! Based on your INR {{budget}}L preference, your site visit booking link is ready: {{calendlyLink}}",
        ctaLabel: "Book Site Visit",
        ctaUrl: "{{calendlyLink}}",
      },
    ],
    edges: [
      { from: "trig_re", to: "msg_re_list" },
      { from: "msg_re_list", to: "form_re_budget" },
      { from: "form_re_budget", to: "act_re_crm" },
      { from: "act_re_crm", to: "msg_re_brochure" },
    ],
  }),

  buildBlueprint({
    id: "edtech-counselor",
    category: "edtech",
    badge: "EDTECH · EMAIL CAPTURE + PAY",
    name: "Course Finder, Validated Email & Seat Pay",
    description:
      "Course catalog List Menu, validated student Email capture into {{email}}, instant Razorpay registration fee link or Counselor Demo.",
    triggerType: "keyword",
    triggerKeyword: "course, syllabus, batch, enroll",
    nodes: [
      {
        id: "trig_ed",
        type: "trigger",
        title: "Student Inquiry Trigger",
        description: "Triggers on 'course', 'syllabus', 'batch', or 'enroll'.",
      },
      {
        id: "msg_ed_courses",
        type: "message",
        messageMode: "list",
        title: "Program Catalog List",
        description: "Welcome {{name}}! 🎓 Pick a cohort to receive syllabus & scholarship details:",
        listButtonText: "Select Program",
        listSections: [
          {
            title: "Live Cohorts",
            rows: [
              { id: "ed_ai", title: "AI & Data Science", description: "16 Weeks · Placement Support" },
              { id: "ed_fs", title: "Full-Stack Engineering", description: "24 Weeks · Live Mentors" },
              { id: "ed_pm", title: "Product Management", description: "12 Weeks · Weekend Batch" },
            ],
          },
        ],
      },
      {
        id: "form_ed_email",
        type: "form",
        title: "Capture Verified Email",
        description: "Enter your email address so we can send the full syllabus brochure PDF:",
        captureField: "email",
        validationType: "email",
        validationErrorPrompt: "Please share a valid email like name@gmail.com to receive your syllabus.",
      },
      {
        id: "msg_ed_next",
        type: "message",
        title: "Enroll or Book Counseling",
        description: "Got it ({{email}})! Want to reserve your cohort seat or chat with a mentor first?",
        buttons: ["Reserve Seat ₹999", "Free Counseling"],
      },
      {
        id: "cond_ed",
        type: "condition",
        title: "Route Student Decision",
        description: "Routes seat payment vs counselor calendar.",
        conditionMode: "reply",
      },
      {
        id: "act_ed_pay",
        type: "action",
        title: "Razorpay Seat Booking Link",
        description: "Generates ₹999 registration checkout link.",
        actionKind: "razorpay",
        paymentAmount: 999,
        paymentCurrency: "INR",
      },
      {
        id: "act_ed_cal",
        type: "action",
        title: "Schedule Academic Counseling",
        description: "Shares 1:1 mentor slot and syncs CRM.",
        actionKind: "calendar",
      },
    ],
    edges: [
      { from: "trig_ed", to: "msg_ed_courses" },
      { from: "msg_ed_courses", to: "form_ed_email" },
      { from: "form_ed_email", to: "msg_ed_next" },
      { from: "msg_ed_next", to: "cond_ed" },
      { from: "cond_ed", to: "act_ed_pay", caseLabel: "Reserve Seat", matchKeywords: "reserve,seat,pay,999,enroll" },
      { from: "cond_ed", to: "act_ed_cal", caseLabel: "Default / Counselor", matchKeywords: "default" },
    ],
  }),

  buildBlueprint({
    id: "fintech-kyc-api",
    category: "fintech",
    badge: "FINTECH · TWO-WAY API CHECK",
    name: "Eligibility Checker (Two-Way API + Branch)",
    description:
      "Captures monthly income, calls an external Two-Way REST API, extracts JSON limit into {{approvedLimit}}, and routes Approval vs Manual Review.",
    triggerType: "keyword",
    triggerKeyword: "loan, credit, kyc, check",
    nodes: [
      {
        id: "trig_fin",
        type: "trigger",
        title: "Eligibility Keyword Trigger",
        description: "Starts on 'loan', 'credit', 'kyc', or 'check'.",
      },
      {
        id: "form_fin_inc",
        type: "form",
        title: "Monthly Income (INR)",
        description: "Hi {{name}}! Enter your monthly income in INR (numbers only) to check instant eligibility:",
        captureField: "monthlyIncome",
        validationType: "number",
      },
      {
        id: "api_fin_check",
        type: "api_request",
        title: "Call Underwriting API",
        description: "Posts income & phone to underwriting API and reads approvedLimit.",
        apiMethod: "POST",
        webhookUrl: "https://api.example.com/v1/eligibility",
        responseMappings: [{ jsonPath: "data.approvedLimit", variableName: "approvedLimit" }],
      },
      {
        id: "cond_fin_api",
        type: "condition",
        title: "Check API Approval Status",
        description: "Branches automatically based on _lastApiOk (success vs error).",
        conditionMode: "api_status",
      },
      {
        id: "msg_fin_ok",
        type: "message",
        messageMode: "cta_url",
        title: "Pre-Approved Offer CTA",
        description: "🎉 Congratulations {{name}}! You are pre-approved up to *{{approvedLimit}}*. Tap below to complete digital KYC:",
        ctaLabel: "Complete KYC",
        ctaUrl: "https://kyc.example.com/start",
      },
      {
        id: "act_fin_case",
        type: "action",
        title: "Open Manual Underwriting Case",
        description: "Creates SLA case for loan specialist follow-up.",
        actionKind: "support_case",
        caseAction: "create",
        caseCategory: "KYC Review",
        casePriority: "high",
      },
    ],
    edges: [
      { from: "trig_fin", to: "form_fin_inc" },
      { from: "form_fin_inc", to: "api_fin_check" },
      { from: "api_fin_check", to: "cond_fin_api" },
      { from: "cond_fin_api", to: "msg_fin_ok", caseLabel: "API Success", matchKeywords: "success,true,200" },
      { from: "cond_fin_api", to: "act_fin_case", caseLabel: "Default / Manual", matchKeywords: "default" },
    ],
  }),

  buildBlueprint({
    id: "saas-ctwa-demo",
    category: "saas",
    badge: "B2B SAAS · CTWA AD + CRM",
    name: "Click-to-WhatsApp Ad Qualifier & Demo Bot",
    description:
      "Captures Meta Ad click referral ({{adHeadline}}), qualifies team intent, books live calendar slot or creates SLA support case.",
    triggerType: "ctwa_ad",
    triggerKeyword: "demo",
    nodes: [
      {
        id: "trig_ctwa",
        type: "trigger",
        title: "Click-to-WhatsApp Ad Click",
        description: "Fires directly when visitor taps your Meta Ad.",
      },
      {
        id: "msg_saas",
        type: "message",
        title: "Ad Welcome & Intent",
        description: "Hey {{name}}! Thanks for tapping *{{adHeadline}}*. How would you like to proceed?",
        buttons: ["Book Live Demo", "Buy Pro Plan", "Open Support"],
      },
      {
        id: "cond_saas",
        type: "condition",
        title: "Route Prospect Intent",
        description: "Branches Demo, Checkout, or Support Desk.",
        conditionMode: "reply",
      },
      {
        id: "act_saas_cal",
        type: "action",
        title: "Book Demo + Sync CRM",
        description: "Shares booking calendar and logs VIP lead in HubSpot/Zoho/Sheets.",
        actionKind: "calendar",
      },
      {
        id: "act_saas_pay",
        type: "action",
        title: "Razorpay Pro Checkout",
        description: "Generates ₹2999 Pro plan payment link.",
        actionKind: "razorpay",
        paymentAmount: 2999,
        paymentCurrency: "INR",
      },
      {
        id: "act_saas_sup",
        type: "action",
        title: "Create Support Ticket",
        description: "Creates SLA ticket and replies with CASE number.",
        actionKind: "support_case",
        caseAction: "create",
        casePriority: "high",
      },
    ],
    edges: [
      { from: "trig_ctwa", to: "msg_saas" },
      { from: "msg_saas", to: "cond_saas" },
      { from: "cond_saas", to: "act_saas_cal", caseLabel: "Book Demo", matchKeywords: "book,demo,slot,schedule" },
      { from: "cond_saas", to: "act_saas_pay", caseLabel: "Buy Pro", matchKeywords: "buy,pro,plan,pay" },
      { from: "cond_saas", to: "act_saas_sup", caseLabel: "Default / Support", matchKeywords: "default" },
    ],
  }),
];

export type FlowValidationIssue = {
  id: string;
  nodeId: string;
  severity: "error" | "warning";
  message: string;
};

export function validateWhatsAppFlowReadiness(
  flow: Pick<WhatsAppFlow, "triggerType" | "triggerKeyword" | "nodes" | "edges" | "ecommerceStoreProvider">,
  stores: EcommerceStoreSummary[],
): FlowValidationIssue[] {
  const issues: FlowValidationIssue[] = [];
  const nodes = flow.nodes || [];
  const edges = flow.edges || [];

  if (nodes.length === 0) {
    issues.push({
      id: "empty-flow",
      nodeId: "",
      severity: "error",
      message: "Flow has no blocks yet. Add a Trigger and at least one step.",
    });
    return issues;
  }

  const triggerNode = nodes.find((n) => n.type === "trigger");
  if (!triggerNode) {
    issues.push({
      id: "missing-trigger",
      nodeId: nodes[0]?.id || "",
      severity: "error",
      message: "Add a Start Trigger block so WhatsApp knows how this flow starts.",
    });
  }

  if ((flow.triggerType || "keyword") === "keyword" && !String(flow.triggerKeyword || "").trim()) {
    issues.push({
      id: "missing-keyword",
      nodeId: triggerNode?.id || "",
      severity: "error",
      message: "Keyword triggers need at least one keyword (e.g. HI, SHOP, ORDER) in Settings or Trigger Inspector.",
    });
  }

  const hasConnectedStore = stores.some((s) => s.connected);

  for (const node of nodes) {
    if (node.type === "message") {
      if (node.messageMode === "template") {
        if (!String(node.templateName || "").trim()) {
          issues.push({
            id: `${node.id}-tpl-name`,
            nodeId: node.id,
            severity: "error",
            message: `"${node.title}" is set to Approved Template mode — select a template name.`,
          });
        }
      } else if (!String(node.description || "").trim()) {
        issues.push({
          id: `${node.id}-empty-msg`,
          nodeId: node.id,
          severity: "error",
          message: `"${node.title}" has empty WhatsApp message body copy.`,
        });
      }
      if (node.messageMode === "list") {
        const totalRows = (node.listSections || []).reduce((sum, s) => sum + (s.rows?.length || 0), 0);
        if (totalRows === 0 || totalRows > 10) {
          issues.push({
            id: `${node.id}-list-rows`,
            nodeId: node.id,
            severity: "error",
            message: `"${node.title}" List Menu must contain between 1 and 10 total rows (currently ${totalRows}).`,
          });
        }
      }
      if (node.messageMode === "cta_url" && !/^https?:\/\//i.test(String(node.ctaUrl || "").trim()) && !String(node.ctaUrl || "").includes("{{")) {
        issues.push({
          id: `${node.id}-cta-url`,
          nodeId: node.id,
          severity: "error",
          message: `"${node.title}" CTA URL button needs a valid URL or {{trackingUrl}} / {{cartUrl}} variable.`,
        });
      }
      if (node.buttons && node.buttons.some((b) => b.trim().length > 20)) {
        issues.push({
          id: `${node.id}-btn-len`,
          nodeId: node.id,
          severity: "warning",
          message: `"${node.title}" has a quick-reply button over 20 chars (Meta truncates at 20).`,
        });
      }
    }

    if (node.type === "delay" && (Number(node.delayValue) || 0) <= 0) {
      issues.push({
        id: `${node.id}-delay-val`,
        nodeId: node.id,
        severity: "error",
        message: `"${node.title}" delay duration must be at least 1.`,
      });
    }

    if (node.type === "api_request" || (node.type === "action" && node.actionKind === "api_request")) {
      if (!String(node.webhookUrl || "").trim().startsWith("https://")) {
        issues.push({
          id: `${node.id}-api-url`,
          nodeId: node.id,
          severity: "error",
          message: `"${node.title}" Two-Way API Request requires an https:// endpoint URL.`,
        });
      }
    }

    if (node.type === "condition") {
      const outs = edges.filter((e) => e.from === node.id);
      if (outs.length < 2) {
        issues.push({
          id: `${node.id}-branches`,
          nodeId: node.id,
          severity: "warning",
          message: `Condition "${node.title}" should have at least 2 outgoing branches.`,
        });
      } else {
        const hasFallback = outs.some((e) => {
          const val = String(e.matchKeywords || e.caseLabel || "").toLowerCase().trim();
          return val === "default" || val === "else" || val === "*";
        });
        if (!hasFallback) {
          issues.push({
            id: `${node.id}-default`,
            nodeId: node.id,
            severity: "warning",
            message: `Add a "default" fallback branch on "${node.title}" so unmatched replies never drop.`,
          });
        }
      }
    }

    if (node.type === "action") {
      if (
        (node.actionKind === "ecommerce_catalog" ||
          node.actionKind === "ecommerce_order_lookup" ||
          node.actionKind === "ecommerce_cart_recovery" ||
          node.actionKind === "ecommerce_cod_confirm") &&
        !hasConnectedStore
      ) {
        issues.push({
          id: `${node.id}-ecom-store`,
          nodeId: node.id,
          severity: "warning",
          message: `"${node.title}" uses E-Commerce data — connect Shopify, WooCommerce, or Custom Store in E-Commerce Hub for live lookups.`,
        });
      }
      if (node.actionKind === "webhook" && !String(node.webhookUrl || "").trim().startsWith("https://")) {
        issues.push({
          id: `${node.id}-webhook-url`,
          nodeId: node.id,
          severity: "error",
          message: `"${node.title}" requires a valid https:// webhook URL.`,
        });
      }
    }
  }

  return issues;
}

export function getNodeToneClass(node: WhatsAppFlowNode): string {
  if (node.type === "trigger") return "wa-node-type-trigger";
  if (node.type === "message") return "wa-node-type-message";
  if (node.type === "form") return "wa-node-type-form";
  if (node.type === "condition") return "wa-node-type-condition";
  if (node.type === "delay") return "wa-node-type-delay";
  if (node.type === "api_request" || node.actionKind === "api_request") return "wa-node-type-api";
  if (
    node.actionKind === "ecommerce_catalog" ||
    node.actionKind === "ecommerce_order_lookup" ||
    node.actionKind === "ecommerce_cart_recovery" ||
    node.actionKind === "ecommerce_cod_confirm"
  ) {
    return "wa-node-type-ecommerce";
  }
  if (node.actionKind === "razorpay" || node.title.toLowerCase().includes("razorpay") || node.title.toLowerCase().includes("payment")) {
    return "wa-node-type-payment";
  }
  return "wa-node-type-action";
}

export function getNodeIcon(node: WhatsAppFlowNode): string {
  if (node.type === "trigger") return "⚡";
  if (node.type === "message") {
    if (node.messageMode === "list") return "☰";
    if (node.messageMode === "cta_url") return "↗";
    if (node.messageMode === "template") return "📄";
    return node.buttons?.length ? "💬" : "✉";
  }
  if (node.type === "form") return "📝";
  if (node.type === "delay") return "⏳";
  if (node.type === "api_request" || node.actionKind === "api_request") return "🔌";
  if (node.type === "condition") {
    if (node.conditionMode === "order_status") return "📦";
    if (node.conditionMode === "api_status" || node.conditionMode === "variable") return "◈";
    return "⑂";
  }
  if (node.actionKind === "ecommerce_catalog") return "🛍️";
  if (node.actionKind === "ecommerce_order_lookup") return "🚚";
  if (node.actionKind === "ecommerce_cart_recovery") return "🛒";
  if (node.actionKind === "ecommerce_cod_confirm") return "✅";
  if (node.actionKind === "razorpay") return "₹";
  if (node.actionKind === "calendar") return "📅";
  if (node.actionKind === "support_case" || node.caseAction) return "🎫";
  if (node.actionKind === "crm") return "▥";
  if (node.actionKind === "tag_contact") return "🏷";
  if (node.actionKind === "voice_call") return "☎";
  if (node.actionKind === "notify_whatsapp") return "📲";
  if (node.actionKind === "webhook") return "🔗";
  if (node.actionKind === "handover") return "👤";
  return "⚙";
}

export function getNodeKicker(node: WhatsAppFlowNode): string {
  if (node.type === "trigger") return "TRIGGER";
  if (node.type === "message") {
    if (node.messageMode === "list") return "LIST MENU";
    if (node.messageMode === "cta_url") return "CTA URL BUTTON";
    if (node.messageMode === "template") return "META TEMPLATE";
    if (node.messageMode === "catalog") return "META CATALOG";
    return node.buttons?.length ? "QUICK REPLIES" : "WHATSAPP MSG";
  }
  if (node.type === "form") return node.captureField ? `ASK {{${node.captureField}}}` : "VALIDATED FORM";
  if (node.type === "delay") return `WAIT ${node.delayValue || 15} ${(node.delayUnit || "min").toUpperCase()}`;
  if (node.type === "api_request" || node.actionKind === "api_request") return `${node.apiMethod || "POST"} REST API`;
  if (node.type === "condition") {
    if (node.conditionMode === "order_status") return "ORDER ROUTER";
    if (node.conditionMode === "api_status") return "API STATUS";
    if (node.conditionMode === "variable") return "VARIABLE RULE";
    return "LOGIC BRANCH";
  }
  if (node.actionKind === "ecommerce_catalog") return "LIVE CATALOG";
  if (node.actionKind === "ecommerce_order_lookup") return "ORDER TRACKER";
  if (node.actionKind === "ecommerce_cart_recovery") return "CART RECOVERY";
  if (node.actionKind === "ecommerce_cod_confirm") return "COD VERIFY";
  if (node.actionKind === "razorpay") return "RAZORPAY PAY";
  if (node.actionKind === "calendar") return "CALENDAR";
  if (node.actionKind === "support_case" || node.caseAction) return "SUPPORT CASE";
  if (node.actionKind === "crm") return "CRM SYNC";
  if (node.actionKind === "tag_contact") return "AUDIENCE TAG";
  if (node.actionKind === "voice_call") return "AI VOICE CALL";
  if (node.actionKind === "notify_whatsapp") return "TEAM ALERT";
  if (node.actionKind === "webhook") return "WEBHOOK POST";
  if (node.actionKind === "handover") return "HUMAN HANDOFF";
  return "ACTION";
}
