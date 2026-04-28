import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ASPIRE_BASE_URL = "https://cloud-api.youraspire.com";

async function getAspireToken(clientId: string, clientSecret: string) {
  const res = await fetch(`${ASPIRE_BASE_URL}/Authorization`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ClientId: clientId, Secret: clientSecret }),
  });
  if (!res.ok) throw new Error("Failed to authenticate with Aspire");
  const data = await res.json();
  return data.Token;
}

function parseConnectionString(connStr: string) {
  const parts: Record<string, string> = {};
  for (const part of connStr.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      parts[part.substring(0, idx)] = part.substring(idx + 1);
    }
  }
  return {
    endpoint: parts["endpoint"] || "",
    accessKey: parts["accesskey"] || "",
  };
}

async function sendTestEmail(
  endpoint: string,
  accessKey: string,
  senderAddress: string,
  toEmail: string,
  subject: string,
  htmlBody: string
) {
  const apiPath = "/emails:send?api-version=2023-03-31";
  const fullUrl = endpoint.replace(/\/$/, "") + apiPath;
  const url = new URL(fullUrl);

  const emailPayload = {
    senderAddress,
    recipients: { to: [{ address: toEmail }] },
    content: { subject, html: htmlBody },
  };

  const body = JSON.stringify(emailPayload);
  const bodyBytes = new TextEncoder().encode(body);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bodyBytes);
  const bodyHash = btoa(String.fromCharCode(...new Uint8Array(hashBuffer)));

  const utcNow = new Date().toUTCString();
  const host = url.host;
  const pathAndQuery = url.pathname + url.search;

  const stringToSign = `POST\n${pathAndQuery}\n${utcNow};${host};${bodyHash}`;
  const keyBytes = Uint8Array.from(atob(accessKey), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(stringToSign)
  );
  const signature = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));

  const res = await fetch(fullUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-ms-date": utcNow,
      "x-ms-content-sha256": bodyHash,
      Authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`,
      "repeatability-request-id": crypto.randomUUID(),
      "repeatability-first-sent": utcNow,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Azure Email API error (${res.status}): ${errText}`);
  }

  return await res.json();
}

async function sendAzureEmail(
  endpoint: string,
  accessKey: string,
  senderAddress: string,
  toEmail: string,
  subject: string,
  htmlBody: string,
  pdfBase64: string,
  pdfFilename: string
) {
  const apiPath = "/emails:send?api-version=2023-03-31";
  const fullUrl = endpoint.replace(/\/$/, "") + apiPath;
  const url = new URL(fullUrl);

  const emailPayload = {
    senderAddress,
    recipients: {
      to: [{ address: toEmail }],
    },
    content: {
      subject,
      html: htmlBody,
    },
    attachments: [
      {
        name: pdfFilename,
        contentType: "application/pdf",
        contentInBase64: pdfBase64,
      },
    ],
  };

  const body = JSON.stringify(emailPayload);
  const bodyBytes = new TextEncoder().encode(body);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bodyBytes);
  const bodyHash = btoa(String.fromCharCode(...new Uint8Array(hashBuffer)));

  const utcNow = new Date().toUTCString();
  const host = url.host;
  const pathAndQuery = url.pathname + url.search;

  const stringToSign = `POST\n${pathAndQuery}\n${utcNow};${host};${bodyHash}`;
  const keyBytes = Uint8Array.from(atob(accessKey), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(stringToSign)
  );
  const signature = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));

  const res = await fetch(fullUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-ms-date": utcNow,
      "x-ms-content-sha256": bodyHash,
      Authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`,
      "repeatability-request-id": crypto.randomUUID(),
      "repeatability-first-sent": utcNow,
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Azure Email API error (${res.status}): ${errText}`);
  }

  return await res.json();
}

async function logIntegration(
  supabaseAdmin: any,
  entry: {
    action: string;
    status: string;
    message: string;
    request_summary?: Record<string, unknown>;
    response_summary?: Record<string, unknown>;
    duration_ms?: number;
    user_id?: string;
    user_email?: string;
    metadata?: Record<string, unknown>;
  }
) {
  try {
    await supabaseAdmin.from("integration_logs").insert({
      integration_name: "azure_email",
      action: entry.action,
      status: entry.status,
      message: entry.message,
      request_summary: entry.request_summary || null,
      response_summary: entry.response_summary || null,
      duration_ms: entry.duration_ms || null,
      user_id: entry.user_id || null,
      user_email: entry.user_email || "",
      metadata: entry.metadata || null,
    });
  } catch {
    // logging should never break the main flow
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) throw new Error("Unauthorized");

    const { data: profile } = await supabaseAdmin
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (!profile || !["Admin", "Manager"].includes(profile.role))
      throw new Error("Manager or Admin access required");

    const { reportId, testEmail } = await req.json();

    const { data: emailSettings } = await supabaseAdmin
      .from("app_settings")
      .select("key, value")
      .in("key", ["azure_email_connection_string", "azure_email_sender_address"]);

    let connectionString = "";
    let senderAddress = "";
    for (const s of emailSettings || []) {
      if (s.key === "azure_email_connection_string") connectionString = s.value;
      if (s.key === "azure_email_sender_address") senderAddress = s.value;
    }

    if (!connectionString) {
      throw new Error("Azure Email connection string not configured in app settings");
    }

    const { endpoint: acsEndpoint, accessKey } =
      parseConnectionString(connectionString);
    if (!acsEndpoint || !accessKey) {
      throw new Error("Invalid Azure Email connection string");
    }

    if (!senderAddress) {
      throw new Error("Sender email address not configured in app settings");
    }

    if (reportId === "test" && testEmail) {
      const { data: brandSettings } = await supabaseAdmin
        .from("brand_settings")
        .select("company_name")
        .maybeSingle();

      const companyName = brandSettings?.company_name || "Irrigation Inspector";

      const testHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #1e40af; color: white; padding: 16px 20px; border-radius: 8px 8px 0 0;">
    <h2 style="margin: 0; font-size: 18px;">${companyName}</h2>
    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.85;">Azure Email Configuration Test</p>
  </div>
  <div style="border: 1px solid #e5e7eb; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
    <p>This is a test email to verify your Azure Communication Services email configuration.</p>
    <p>If you are reading this, your email settings are working correctly.</p>
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
      <tr>
        <td style="padding: 6px 0; font-size: 13px; color: #6b7280; width: 140px;">Sender Address</td>
        <td style="padding: 6px 0; font-size: 14px;">${senderAddress}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 13px; color: #6b7280;">Endpoint</td>
        <td style="padding: 6px 0; font-size: 14px;">${acsEndpoint}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 13px; color: #6b7280;">Sent At</td>
        <td style="padding: 6px 0; font-size: 14px;">${new Date().toLocaleString()}</td>
      </tr>
    </table>
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
    <p style="font-size: 11px; color: #9ca3af;">This is an automated test email from ${companyName}.</p>
  </div>
</body>
</html>`;

      await sendTestEmail(acsEndpoint, accessKey, senderAddress, testEmail, `${companyName} - Email Configuration Test`, testHtml);

      const durationMs = Date.now() - startTime;
      logIntegration(supabaseAdmin, {
        action: "test",
        status: "success",
        message: `Test email sent to ${testEmail}`,
        request_summary: { action: "test", recipient: testEmail, sender: senderAddress },
        response_summary: { success: true },
        duration_ms: durationMs,
        user_id: user.id,
        user_email: user.email || "",
      });

      return new Response(
        JSON.stringify({
          success: true,
          message: `Test email sent to ${testEmail}`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!reportId) throw new Error("reportId is required");

    const { data: report } = await supabaseAdmin
      .from("inspection_reports")
      .select("*")
      .eq("id", reportId)
      .maybeSingle();
    if (!report) throw new Error("Report not found");

    const { data: jobSite } = await supabaseAdmin
      .from("job_sites")
      .select("*")
      .eq("id", report.job_site_id)
      .maybeSingle();
    if (!jobSite) throw new Error("Job site not found");

    if (!jobSite.aspire_property_id) {
      throw new Error("Property is not linked to Aspire. Cannot determine Account Manager email.");
    }

    logIntegration(supabaseAdmin, {
      action: "send_report",
      status: "info",
      message: `Starting report email for ${report.job_site_name} - ${report.month}`,
      request_summary: { report_id: reportId, property: report.job_site_name, aspire_property_id: jobSite.aspire_property_id },
      user_id: user.id,
      user_email: user.email || "",
      metadata: { report_id: reportId, job_site_id: jobSite.id },
    });

    const { data: integration } = await supabaseAdmin
      .from("aspire_integrations")
      .select("client_id, client_secret")
      .maybeSingle();
    if (!integration?.client_id || !integration?.client_secret) {
      throw new Error("Aspire integration not configured");
    }

    const aspireToken = await getAspireToken(
      integration.client_id,
      integration.client_secret
    );

    const propRes = await fetch(
      `${ASPIRE_BASE_URL}/Properties?$filter=PropertyID eq ${jobSite.aspire_property_id}&$select=AccountOwnerContactID,AccountOwnerContactName`,
      { headers: { Authorization: `Bearer ${aspireToken}` } }
    );
    const props = await propRes.json();
    const prop =
      Array.isArray(props) && props.length > 0 ? props[0] : null;

    if (!prop?.AccountOwnerContactID) {
      throw new Error("No Account Manager assigned to this property in Aspire");
    }

    const contactRes = await fetch(
      `${ASPIRE_BASE_URL}/Contacts?$filter=ContactID eq ${prop.AccountOwnerContactID}&$select=FirstName,LastName,Email`,
      { headers: { Authorization: `Bearer ${aspireToken}` } }
    );
    const contacts = await contactRes.json();
    const contact =
      Array.isArray(contacts) && contacts.length > 0 ? contacts[0] : null;

    const recipientEmail = contact?.Email;
    if (!recipientEmail) {
      throw new Error(
        `Account Manager (${prop.AccountOwnerContactName || "Unknown"}) does not have an email address in Aspire`
      );
    }

    const accountManagerName =
      [contact.FirstName, contact.LastName].filter(Boolean).join(" ") ||
      prop.AccountOwnerContactName ||
      "Account Manager";

    const pdfRes = await fetch(
      `${supabaseUrl}/functions/v1/generate-report-pdf`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabaseServiceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reportId }),
      }
    );
    const pdfData = await pdfRes.json();
    if (!pdfData.success || !pdfData.pdf_base64) {
      throw new Error(
        `PDF generation failed: ${pdfData.error || "Unknown error"}`
      );
    }

    const monthFormatted = formatMonth(report.month);
    const subject = `Irrigation Inspection Report - ${report.job_site_name} - ${monthFormatted}`;

    const { data: brandSettings } = await supabaseAdmin
      .from("brand_settings")
      .select("company_name")
      .maybeSingle();

    const companyName = brandSettings?.company_name || "Irrigation Inspector";

    const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #1e40af; color: white; padding: 16px 20px; border-radius: 8px 8px 0 0;">
    <h2 style="margin: 0; font-size: 18px;">${companyName}</h2>
    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.85;">Irrigation Inspection Report</p>
  </div>
  <div style="border: 1px solid #e5e7eb; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
    <p>Dear ${accountManagerName},</p>
    <p>Please find attached the approved irrigation inspection report for <strong>${report.job_site_name}</strong> for the period of <strong>${monthFormatted}</strong>.</p>
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
      <tr>
        <td style="padding: 6px 0; font-size: 13px; color: #6b7280; width: 120px;">Property</td>
        <td style="padding: 6px 0; font-size: 14px; font-weight: 600;">${report.job_site_name}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 13px; color: #6b7280;">Report Period</td>
        <td style="padding: 6px 0; font-size: 14px;">${monthFormatted}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 13px; color: #6b7280;">Technicians</td>
        <td style="padding: 6px 0; font-size: 14px;">${(report.technicians || []).join(", ") || "N/A"}</td>
      </tr>
    </table>
    <p style="font-size: 13px; color: #6b7280;">The full inspection report is attached as a PDF.</p>
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
    <p style="font-size: 11px; color: #9ca3af;">This email was sent by ${companyName}. Please do not reply to this email.</p>
  </div>
</body>
</html>`;

    await sendAzureEmail(
      acsEndpoint,
      accessKey,
      senderAddress,
      recipientEmail,
      subject,
      htmlBody,
      pdfData.pdf_base64,
      pdfData.filename
    );

    await supabaseAdmin
      .from("inspection_reports")
      .update({
        email_sent_at: new Date().toISOString(),
        email_sent_to: recipientEmail,
      })
      .eq("id", reportId);

    const durationMs = Date.now() - startTime;
    logIntegration(supabaseAdmin, {
      action: "send_report",
      status: "success",
      message: `Report emailed to ${recipientEmail} (${accountManagerName})`,
      request_summary: { report_id: reportId, property: report.job_site_name, sender: senderAddress },
      response_summary: { success: true, recipient: recipientEmail, account_manager: accountManagerName },
      duration_ms: durationMs,
      user_id: user.id,
      user_email: user.email || "",
      metadata: { report_id: reportId, job_site_id: jobSite.id, recipient: recipientEmail },
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: `Report emailed to ${recipientEmail}`,
        recipient: recipientEmail,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    const durationMs = Date.now() - startTime;

    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const logClient = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      logIntegration(logClient, {
        action: "send_report",
        status: "error",
        message: error.message || "Unknown error",
        request_summary: { method: req.method },
        response_summary: { error: error.message },
        duration_ms: durationMs,
      });
    } catch {
      // can't log
    }

    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

function formatMonth(monthString: string): string {
  if (!monthString) return "";
  const [year, month] = monthString.split("-");
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}
