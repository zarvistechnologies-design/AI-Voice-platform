export type CustomWhatsAppAuthType = "bearer" | "header" | "body" | "query";

export type CustomWhatsAppPreset = {
  id: string;
  label: string;
  providerName: string;
  apiUrl: string;
  httpMethod: "POST" | "PUT";
  authType: CustomWhatsAppAuthType;
  authHeaderName: string;
  authQueryParam: string;
  payloadTemplate: string;
  hint: string;
};

export const CUSTOM_WHATSAPP_PRESETS: CustomWhatsAppPreset[] = [
  {
    id: "custom",
    label: "Custom REST API (Any Platform)",
    providerName: "Custom WhatsApp API",
    apiUrl: "",
    httpMethod: "POST",
    authType: "bearer",
    authHeaderName: "Authorization",
    authQueryParam: "apiKey",
    payloadTemplate: `{
  "to": "{{to}}",
  "templateName": "{{template_name}}",
  "language": "{{language}}",
  "variables": {{variables_json}},
  "message": "{{message}}"
}`,
    hint: "Works with any WhatsApp BSP or webhook URL. Replace field names to match your provider's API docs.",
  },
  {
    id: "aisensy",
    label: "AiSensy",
    providerName: "AiSensy",
    apiUrl: "https://backend.aisensy.com/campaign/t1/api/v2",
    httpMethod: "POST",
    authType: "body",
    authHeaderName: "Authorization",
    authQueryParam: "apiKey",
    payloadTemplate: `{
  "apiKey": "{{api_key}}",
  "campaignName": "{{template_name}}",
  "destination": "{{to}}",
  "userName": "{{var1}}",
  "templateParams": {{variables_json}}
}`,
    hint: "Paste your AiSensy API Key and use your AiSensy API Campaign name as the Template Name.",
  },
  {
    id: "interakt",
    label: "Interakt",
    providerName: "Interakt",
    apiUrl: "https://api.interakt.ai/v1/public/message/",
    httpMethod: "POST",
    authType: "header",
    authHeaderName: "Authorization",
    authQueryParam: "apiKey",
    payloadTemplate: `{
  "fullPhoneNumber": "{{to_with_plus}}",
  "type": "Template",
  "template": {
    "name": "{{template_name}}",
    "languageCode": "{{language}}",
    "bodyValues": {{variables_json}}
  }
}`,
    hint: "In API Key, paste your Interakt Authorization value (e.g. Basic <your-secret-key>).",
  },
  {
    id: "wati",
    label: "Wati",
    providerName: "Wati",
    apiUrl: "https://live-server-XXXX.wati.io/api/v1/sendTemplateMessage?whatsappNumber={{to}}",
    httpMethod: "POST",
    authType: "bearer",
    authHeaderName: "Authorization",
    authQueryParam: "apiKey",
    payloadTemplate: `{
  "template_name": "{{template_name}}",
  "broadcast_name": "vozon_automation",
  "parameters": {{wati_parameters_json}}
}`,
    hint: "Replace live-server-XXXX with your Wati tenant endpoint URL and paste your Wati Bearer Access Token.",
  },
  {
    id: "doubletick",
    label: "DoubleTick",
    providerName: "DoubleTick",
    apiUrl: "https://public.doubletick.io/whatsapp/message/template",
    httpMethod: "POST",
    authType: "header",
    authHeaderName: "Authorization",
    authQueryParam: "apiKey",
    payloadTemplate: `{
  "messages": [
    {
      "to": "{{to_with_plus}}",
      "content": {
        "templateName": "{{template_name}}",
        "language": "{{language}}",
        "templateData": {
          "body": {
            "placeholders": {{variables_json}}
          }
        }
      }
    }
  ]
}`,
    hint: "Paste your DoubleTick API key from Settings → Developer API.",
  },
];
