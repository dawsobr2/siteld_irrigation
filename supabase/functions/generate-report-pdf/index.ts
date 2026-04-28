import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ASPIRE_BASE_URL = "https://cloud-api.youraspire.com";
const MAX_PHOTOS = 30;
const MAX_FETCH_BYTES = 5 * 1024 * 1024;
const BATCH_SIZE = 3;
const PHOTO_RESIZE_WIDTH = 800;
const PHOTO_RESIZE_HEIGHT = 800;

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  return rgb(
    parseInt(h.substring(0, 2), 16) / 255,
    parseInt(h.substring(2, 4), 16) / 255,
    parseInt(h.substring(4, 6), 16) / 255
  );
}

async function getAspireToken(
  clientId: string,
  clientSecret: string
): Promise<string> {
  const res = await fetch(`${ASPIRE_BASE_URL}/Authorization`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ClientId: clientId, Secret: clientSecret }),
  });
  if (!res.ok) throw new Error("Aspire auth failed");
  const data = await res.json();
  if (!data.Token) throw new Error("No token returned from Aspire");
  return data.Token;
}


function parseStoragePath(url: string): { bucket: string; path: string } | null {
  const publicMatch = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)/);
  if (publicMatch) return { bucket: publicMatch[1], path: publicMatch[2] };
  const signMatch = url.match(/\/storage\/v1\/object\/sign\/([^/]+)\/(.+)/);
  if (signMatch) return { bucket: signMatch[1], path: signMatch[2].split("?")[0] };
  return null;
}

async function fetchImageBytes(
  url: string,
  supabaseAdmin: any
): Promise<Uint8Array | null> {
  const parsed = parseStoragePath(url);
  if (parsed) {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(parsed.bucket)
        .download(parsed.path, {
          transform: {
            width: PHOTO_RESIZE_WIDTH,
            height: PHOTO_RESIZE_HEIGHT,
            resize: "contain",
            quality: 70,
            format: "origin",
          },
        });
      if (!error && data) {
        const buf = await data.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= MAX_FETCH_BYTES) {
          return new Uint8Array(buf);
        }
      }
    } catch {
      // transform download failed, try without transform
    }
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(parsed.bucket)
        .download(parsed.path);
      if (!error && data) {
        const buf = await data.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= MAX_FETCH_BYTES) {
          return new Uint8Array(buf);
        }
      }
    } catch {
      // raw download failed
    }
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_FETCH_BYTES) return null;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

function detectImageType(bytes: Uint8Array): "png" | "jpeg" | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpeg";
  return null;
}

function formatMonth(monthString: string): string {
  if (!monthString) return "";
  const [year, month] = monthString.split("-");
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function toBase64Chunked(bytes: Uint8Array): string {
  const CHUNK = 8192;
  let binaryStr = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binaryStr += String.fromCharCode(
      ...bytes.subarray(i, Math.min(i + CHUNK, bytes.length))
    );
  }
  return btoa(binaryStr);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const token = authHeader.replace("Bearer ", "");

    const isServiceRole = token === supabaseServiceKey;
    if (!isServiceRole) {
      const {
        data: { user },
        error: userError,
      } = await supabaseAdmin.auth.getUser(token);
      if (userError || !user) throw new Error("Unauthorized");

      const { data: profile } = await supabaseAdmin
        .from("user_profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile || !["Admin", "Manager"].includes(profile.role))
        throw new Error("Manager or Admin access required");
    }

    const { reportId } = await req.json();
    if (!reportId) throw new Error("reportId is required");

    const { data: report } = await supabaseAdmin
      .from("inspection_reports")
      .select("*, report_statuses(label, status_type, color)")
      .eq("id", reportId)
      .maybeSingle();
    if (!report) throw new Error("Report not found");

    const { data: jobSite } = await supabaseAdmin
      .from("job_sites")
      .select("*")
      .eq("id", report.job_site_id)
      .maybeSingle();

    const { data: brandSettings } = await supabaseAdmin
      .from("brand_settings")
      .select("company_name, logo_url")
      .maybeSingle();

    const { data: activeTheme } = await supabaseAdmin
      .from("app_themes")
      .select("report_colors")
      .eq("is_active", true)
      .maybeSingle();

    const rc = activeTheme?.report_colors || {};
    const headerColor = rc.header_color || "#1e40af";
    const headerTextColor = rc.header_text_color || "#ffffff";
    const bodyTextColor = rc.body_text_color || "#1f2937";
    const infoLabelColor = rc.info_label_color || "#6b7280";
    const sectionHeadingColor = rc.section_heading_color || "#1f2937";
    const controllerHeaderColor = rc.controller_header_color || "#f9fafb";
    const tableHeaderColor = rc.table_header_color || "#f3f4f6";
    const tableHeaderLabelColor = rc.table_header_label_color || "#374151";
    const okStatusColor = rc.ok_status_color || "#16a34a";
    const issueStatusColor = rc.issue_status_color || "#d97706";
    const summaryHighlightColor = rc.summary_highlight_color || "#d97706";

    const { data: zoneInspections } = await supabaseAdmin
      .from("zone_inspections")
      .select("*, controllers(id, controller_number, description, location)")
      .eq("report_id", reportId)
      .order("created_at");

    const { data: zoneIssues } = await supabaseAdmin
      .from("zone_issues")
      .select("*")
      .in(
        "zone_inspection_id",
        (zoneInspections || []).map((z: any) => z.id)
      );

    const { data: dcInspections } = await supabaseAdmin
      .from("doublecheck_inspections")
      .select("*, double_checks(description, size)")
      .eq("report_id", reportId);

    const { data: ciData } = await supabaseAdmin
      .from("controller_inspections")
      .select("controller_id, failure_codes, notes, photo_urls")
      .eq("report_id", reportId);

    const { data: workCodesData } = await supabaseAdmin
      .from("work_codes_system")
      .select("code, is_issue");
    const workCodeMap = new Map<string, boolean>();
    for (const wc of workCodesData || []) {
      workCodeMap.set(wc.code, wc.is_issue === true);
    }

    let accountManagerName: string | null = null;
    let accountManagerEmail: string | null = null;
    if (jobSite?.aspire_property_id) {
      try {
        const { data: integration } = await supabaseAdmin
          .from("aspire_integrations")
          .select("client_id, client_secret")
          .maybeSingle();

        if (integration?.client_id && integration?.client_secret) {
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

          if (prop?.AccountOwnerContactID) {
            const contactRes = await fetch(
              `${ASPIRE_BASE_URL}/Contacts?$filter=ContactID eq ${prop.AccountOwnerContactID}&$select=FirstName,LastName,Email`,
              { headers: { Authorization: `Bearer ${aspireToken}` } }
            );
            const contacts = await contactRes.json();
            const contact =
              Array.isArray(contacts) && contacts.length > 0
                ? contacts[0]
                : null;
            if (contact) {
              accountManagerName =
                [contact.FirstName, contact.LastName]
                  .filter(Boolean)
                  .join(" ") || prop.AccountOwnerContactName;
              accountManagerEmail = contact.Email || null;
            } else {
              accountManagerName = prop.AccountOwnerContactName || null;
            }
          } else if (prop?.AccountOwnerContactName) {
            accountManagerName = prop.AccountOwnerContactName;
          }
        }
      } catch {
        // non-critical
      }
    }

    const controllerMap = new Map<string, any>();
    for (const zi of zoneInspections || []) {
      if (!zi.controllers) continue;
      const cId = zi.controllers.id;
      if (!controllerMap.has(cId)) {
        controllerMap.set(cId, {
          ...zi.controllers,
          zone_inspections: [],
        });
      }
      const issues = (zoneIssues || []).filter(
        (i: any) => i.zone_inspection_id === zi.id
      );
      controllerMap.get(cId).zone_inspections.push({ ...zi, issues });
    }
    const controllers = Array.from(controllerMap.values()).sort(
      (a: any, b: any) => a.controller_number - b.controller_number
    );
    controllers.forEach((c: any) =>
      c.zone_inspections.sort(
        (a: any, b: any) => a.zone_number - b.zone_number
      )
    );

    const allPhotoUrls: string[] = [];
    for (const ctrl of controllers) {
      const ci = (ciData || []).find(
        (c: any) => c.controller_id === ctrl.id
      );
      if (ci?.photo_urls) allPhotoUrls.push(...ci.photo_urls);
      for (const zi of ctrl.zone_inspections) {
        if (zi.photo_urls) allPhotoUrls.push(...zi.photo_urls);
        if (zi.issues) {
          for (const issue of zi.issues) {
            if (issue.photo_urls) allPhotoUrls.push(...issue.photo_urls);
          }
        }
      }
    }
    const formattedDC = (dcInspections || []).filter(
      (dc: any) => dc.double_checks
    );
    for (const dc of formattedDC) {
      if (dc.photo_urls) allPhotoUrls.push(...dc.photo_urls);
    }
    const uniquePhotos = [...new Set(allPhotoUrls)].slice(0, MAX_PHOTOS);

    const fetchedPhotos: (Uint8Array | null)[] = new Array(
      uniquePhotos.length
    ).fill(null);
    for (let batchStart = 0; batchStart < uniquePhotos.length; batchStart += BATCH_SIZE) {
      const batch = uniquePhotos.slice(batchStart, batchStart + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((url) => fetchImageBytes(url, supabaseAdmin))
      );
      results.forEach((r, idx) => {
        if (r.status === "fulfilled" && r.value) {
          fetchedPhotos[batchStart + idx] = r.value;
        }
      });
    }

    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const PAGE_W = 612;
    const PAGE_H = 792;
    const MARGIN = 40;
    const CONTENT_W = PAGE_W - MARGIN * 2;

    let page = pdf.addPage([PAGE_W, PAGE_H]);
    let y = PAGE_H - MARGIN;

    const addPage = () => {
      page = pdf.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    };

    const ensureSpace = (needed: number) => {
      if (y - needed < MARGIN) addPage();
    };

    const drawText = (
      text: string,
      x: number,
      yPos: number,
      options: {
        size?: number;
        font?: any;
        color?: any;
        maxWidth?: number;
      } = {}
    ) => {
      const sz = options.size || 10;
      const f = options.font || font;
      const c = options.color || rgb(0, 0, 0);
      let t = text || "";
      if (options.maxWidth) {
        while (f.widthOfTextAtSize(t, sz) > options.maxWidth && t.length > 0) {
          t = t.slice(0, -1);
        }
      }
      page.drawText(t, { x, y: yPos, size: sz, font: f, color: c });
    };

    const HEADER_H = 45;
    page.drawRectangle({
      x: MARGIN,
      y: y - HEADER_H,
      width: CONTENT_W,
      height: HEADER_H,
      color: hexToRgb(headerColor),
    });

    drawText("Inspection Report", MARGIN + 10, y - 20, {
      size: 16,
      font: fontBold,
      color: hexToRgb(headerTextColor),
    });
    if (brandSettings?.company_name) {
      drawText(brandSettings.company_name, MARGIN + 10, y - 34, {
        size: 9,
        color: hexToRgb(headerTextColor),
      });
    }

    if (brandSettings?.logo_url) {
      try {
        const logoBytes = await fetchImageBytes(brandSettings.logo_url, supabaseAdmin);
        if (logoBytes) {
          const imgType = detectImageType(logoBytes);
          let logoImage;
          if (imgType === "png") {
            logoImage = await pdf.embedPng(logoBytes);
          } else if (imgType === "jpeg") {
            logoImage = await pdf.embedJpg(logoBytes);
          }
          if (logoImage) {
            const logoMaxH = HEADER_H - 8;
            const logoMaxW = 100;
            const scaled = logoImage.scaleToFit(logoMaxW, logoMaxH);
            page.drawImage(logoImage, {
              x: MARGIN + CONTENT_W - scaled.width - 8,
              y: y - HEADER_H + (HEADER_H - scaled.height) / 2,
              width: scaled.width,
              height: scaled.height,
            });
          }
        }
      } catch {
        // logo embed failed
      }
    }

    const statusLabel =
      report.report_statuses?.label ||
      (report.is_draft ? "Draft" : "Submitted");
    if (!brandSettings?.logo_url) {
      const statusWidth = fontBold.widthOfTextAtSize(statusLabel, 8) + 12;
      page.drawRectangle({
        x: MARGIN + CONTENT_W - statusWidth - 10,
        y: y - HEADER_H + 12,
        width: statusWidth,
        height: 16,
        color: rgb(1, 1, 1, 0.25 as any),
      });
      drawText(
        statusLabel,
        MARGIN + CONTENT_W - statusWidth - 4,
        y - HEADER_H + 16,
        { size: 8, font: fontBold, color: hexToRgb(headerTextColor) }
      );
    }

    y -= HEADER_H + 15;

    const infoRows: [string, string][] = [
      ["Property", report.job_site_name || ""],
      ["Report Period", formatMonth(report.month)],
    ];
    if (jobSite?.address) infoRows.push(["Address", jobSite.address]);
    if (jobSite?.contact_name)
      infoRows.push(["Contact", jobSite.contact_name]);
    if (report.technicians?.length)
      infoRows.push(["Technicians", report.technicians.join(", ")]);
    if (accountManagerName)
      infoRows.push(["Account Manager", accountManagerName]);
    if (accountManagerEmail)
      infoRows.push(["AM Email", accountManagerEmail]);

    for (const [label, value] of infoRows) {
      ensureSpace(14);
      drawText(label, MARGIN, y, {
        size: 8,
        font: fontBold,
        color: hexToRgb(infoLabelColor),
      });
      drawText(value, MARGIN + 100, y, {
        size: 9,
        color: hexToRgb(bodyTextColor),
        maxWidth: CONTENT_W - 100,
      });
      y -= 14;
    }

    y -= 10;

    const totalZones = controllers.reduce(
      (s: number, c: any) => s + c.zone_inspections.length,
      0
    );
    const totalDC = formattedDC.length;
    ensureSpace(30);
    drawText(
      `Controllers: ${controllers.length}   |   Zones: ${totalZones}   |   Double Checks: ${totalDC}`,
      MARGIN,
      y,
      { size: 9, font: fontBold, color: hexToRgb(summaryHighlightColor) }
    );
    y -= 25;

    for (const ctrl of controllers) {
      ensureSpace(40);
      page.drawRectangle({
        x: MARGIN,
        y: y - 16,
        width: CONTENT_W,
        height: 18,
        color: hexToRgb(controllerHeaderColor),
      });
      drawText(
        `Controller #${ctrl.controller_number} - ${ctrl.description || ""}`,
        MARGIN + 5,
        y - 12,
        { size: 10, font: fontBold, color: hexToRgb(bodyTextColor) }
      );
      if (ctrl.location) {
        drawText(
          `Location: ${ctrl.location}`,
          MARGIN + CONTENT_W - 200,
          y - 12,
          {
            size: 7,
            color: hexToRgb(infoLabelColor),
            maxWidth: 195,
          }
        );
      }
      y -= 25;

      const ci = (ciData || []).find(
        (c: any) => c.controller_id === ctrl.id
      );
      if (ci && ci.failure_codes?.length) {
        ensureSpace(14);
        drawText(
          `Controller Issues: ${ci.failure_codes.join(", ")}`,
          MARGIN + 5,
          y,
          { size: 8, color: hexToRgb(issueStatusColor) }
        );
        y -= 12;
      }
      if (ci && ci.notes) {
        ensureSpace(14);
        drawText(`Notes: ${ci.notes}`, MARGIN + 5, y, {
          size: 8,
          color: hexToRgb(infoLabelColor),
          maxWidth: CONTENT_W - 10,
        });
        y -= 12;
      }

      ensureSpace(16);
      const colX = [MARGIN, MARGIN + 45, MARGIN + 100, MARGIN + 200];
      drawText("Zone", colX[0], y, {
        size: 7,
        font: fontBold,
        color: hexToRgb(tableHeaderLabelColor),
      });
      drawText("Type", colX[1], y, {
        size: 7,
        font: fontBold,
        color: hexToRgb(tableHeaderLabelColor),
      });
      drawText("Work Codes", colX[2], y, {
        size: 7,
        font: fontBold,
        color: hexToRgb(tableHeaderLabelColor),
      });
      drawText("Notes", colX[3], y, {
        size: 7,
        font: fontBold,
        color: hexToRgb(tableHeaderLabelColor),
      });
      y -= 12;

      for (const zi of ctrl.zone_inspections) {
        ensureSpace(12);
        const hasRealIssues = zi.issues?.some(
          (issue: any) => workCodeMap.get(issue.work_code) === true
        ) ?? false;
        const workCodesDisplay = hasRealIssues ? "ISSUES FOUND" : (zi.work_codes || "");
        const workCodesColor = hasRealIssues ? hexToRgb(issueStatusColor) : hexToRgb(bodyTextColor);
        drawText(String(zi.zone_number), colX[0], y, { size: 8, color: hexToRgb(bodyTextColor) });
        drawText(zi.zone_type_name || zi.type || "", colX[1], y, {
          size: 8,
          color: hexToRgb(infoLabelColor),
          maxWidth: 50,
        });
        drawText(workCodesDisplay, colX[2], y, {
          size: 8,
          color: workCodesColor,
          maxWidth: 95,
        });
        drawText(zi.notes || "", colX[3], y, {
          size: 8,
          color: hexToRgb(infoLabelColor),
          maxWidth: CONTENT_W - 200,
        });
        y -= 11;

        if (zi.issues && zi.issues.length > 0) {
          for (const issue of zi.issues) {
            ensureSpace(11);
            drawText(
              `  ${issue.work_code}${issue.notes ? ": " + issue.notes : ""}`,
              colX[1],
              y,
              {
                size: 7,
                color: hexToRgb(issueStatusColor),
                maxWidth: CONTENT_W - colX[1] + MARGIN,
              }
            );
            y -= 10;
          }
        }
      }
      y -= 10;
    }

    if (formattedDC.length > 0) {
      ensureSpace(30);
      drawText("Double Check / Backflow Inspections", MARGIN, y, {
        size: 11,
        font: fontBold,
        color: hexToRgb(sectionHeadingColor),
      });
      y -= 18;

      for (const dc of formattedDC) {
        ensureSpace(20);
        drawText(
          `${dc.double_checks.description} (${dc.double_checks.size}")`,
          MARGIN,
          y,
          { size: 9, font: fontBold, color: hexToRgb(bodyTextColor) }
        );
        y -= 12;
        if (dc.failure_codes?.length) {
          drawText(
            `Issues: ${dc.failure_codes.join(", ")}`,
            MARGIN + 10,
            y,
            {
              size: 8,
              color: hexToRgb(issueStatusColor),
            }
          );
          y -= 11;
        }
        if (dc.notes) {
          ensureSpace(11);
          drawText(`Notes: ${dc.notes}`, MARGIN + 10, y, {
            size: 8,
            color: hexToRgb(infoLabelColor),
            maxWidth: CONTENT_W - 20,
          });
          y -= 11;
        }
        y -= 5;
      }
    }

    if (uniquePhotos.length > 0) {
      ensureSpace(25);
      drawText("Photo Index", MARGIN, y, {
        size: 11,
        font: fontBold,
        color: hexToRgb(sectionHeadingColor),
      });
      y -= 15;
      drawText(
        `${uniquePhotos.length} photo(s) attached to this report.`,
        MARGIN,
        y,
        { size: 8, color: hexToRgb(infoLabelColor) }
      );
      y -= 15;

      const PHOTO_W = (CONTENT_W - 20) / 2;
      const PHOTO_MAX_H = 300;
      const PHOTO_GAP = 10;
      const LABEL_H = 14;

      for (let i = 0; i < uniquePhotos.length; i += 2) {
        const rowImages: { embeddedImage: any; drawW: number; drawH: number }[] = [];

        for (let j = i; j < Math.min(i + 2, uniquePhotos.length); j++) {
          const imgBytes = fetchedPhotos[j];
          if (imgBytes) {
            try {
              const imgType = detectImageType(imgBytes);
              let embeddedImage;
              if (imgType === "jpeg") {
                embeddedImage = await pdf.embedJpg(imgBytes);
              } else if (imgType === "png") {
                embeddedImage = await pdf.embedPng(imgBytes);
              }
              if (embeddedImage) {
                const visW = embeddedImage.width;
                const visH = embeddedImage.height;
                let drawW = PHOTO_W;
                let drawH = (visH / visW) * drawW;
                if (drawH > PHOTO_MAX_H) {
                  drawH = PHOTO_MAX_H;
                  drawW = (visW / visH) * drawH;
                }
                rowImages.push({ embeddedImage, drawW, drawH });
                continue;
              }
            } catch {
              // embed failed
            }
          }
          rowImages.push(null as any);
        }

        const rowH = Math.max(
          ...rowImages.map((r) => (r ? r.drawH : 30)),
          30
        );
        ensureSpace(rowH + LABEL_H + PHOTO_GAP);

        for (let j = 0; j < rowImages.length; j++) {
          const photoIdx = i + j;
          const xPos = MARGIN + j * (PHOTO_W + PHOTO_GAP);
          const img = rowImages[j];

          if (img) {
            page.drawImage(img.embeddedImage, {
              x: xPos,
              y: y - img.drawH,
              width: img.drawW,
              height: img.drawH,
            });
            drawText(`Photo ${photoIdx + 1}`, xPos, y - img.drawH - 10, {
              size: 6,
              color: hexToRgb(infoLabelColor),
            });
          } else {
            drawText(`Photo ${photoIdx + 1}:`, xPos, y - 10, {
              size: 7,
              font: fontBold,
              color: hexToRgb(infoLabelColor),
            });
            const shortUrl =
              uniquePhotos[photoIdx].length > 60
                ? uniquePhotos[photoIdx].substring(0, 57) + "..."
                : uniquePhotos[photoIdx];
            drawText(shortUrl, xPos, y - 20, {
              size: 6,
              color: rgb(0.2, 0.2, 0.8),
              maxWidth: PHOTO_W,
            });
          }
        }

        y -= rowH + LABEL_H + PHOTO_GAP;
      }
    }

    const photoResults = uniquePhotos.map((url, idx) => ({
      url: url.substring(url.lastIndexOf("/") + 1),
      embedded: fetchedPhotos[idx] !== null,
      bytes: fetchedPhotos[idx]?.byteLength ?? 0,
    }));
    const embeddedCount = photoResults.filter((p) => p.embedded).length;
    const failedCount = photoResults.filter((p) => !p.embedded).length;

    await supabaseAdmin.from("event_logs").insert({
      severity: failedCount > 0 ? "warning" : "info",
      category: "edge_function_error",
      message: `PDF generated for "${report.job_site_name}" (${report.month}): ${embeddedCount}/${uniquePhotos.length} photos embedded, ${controllers.length} controllers, ${totalZones} zones`,
      metadata: {
        report_id: reportId,
        job_site_name: report.job_site_name,
        month: report.month,
        photo_results: photoResults,
        total_photos: uniquePhotos.length,
        embedded_photos: embeddedCount,
        failed_photos: failedCount,
        has_logo: !!brandSettings?.logo_url,
        controllers_count: controllers.length,
        zones_count: totalZones,
        double_checks_count: totalDC,
      },
    });

    const pdfBytes = await pdf.save();
    const base64 = toBase64Chunked(new Uint8Array(pdfBytes));

    return new Response(
      JSON.stringify({
        success: true,
        pdf_base64: base64,
        filename: `Inspection_Report_${(report.job_site_name || "report").replace(/[^a-zA-Z0-9]/g, "_")}_${report.month}.pdf`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const logClient = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      await logClient.from("event_logs").insert({
        severity: "error",
        category: "edge_function_error",
        message: `PDF generation failed: ${error.message}`,
        metadata: { stack: error.stack },
      });
    } catch {
      // logging failed
    }
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
