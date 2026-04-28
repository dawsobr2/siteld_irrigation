import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ASPIRE_BASE_URL = "https://cloud-api.youraspire.com";

async function verifyRole(req: Request, allowedRoles: string[]) {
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

  if (!profile || !allowedRoles.includes(profile.role))
    throw new Error(`Access requires one of: ${allowedRoles.join(", ")}`);

  return { supabaseAdmin, user };
}

async function verifyAdmin(req: Request) {
  return verifyRole(req, ["Admin"]);
}

async function verifyManagerOrAdmin(req: Request) {
  return verifyRole(req, ["Admin", "Manager"]);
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

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Aspire auth failed (${res.status}): ${text}`);
  }

  const data = await res.json();
  if (!data.Token) throw new Error("No token returned from Aspire");
  return data.Token;
}

async function handleTest(req: Request) {
  const { supabaseAdmin } = await verifyAdmin(req);

  const { data: integration } = await supabaseAdmin
    .from("aspire_integrations")
    .select("client_id, client_secret")
    .maybeSingle();

  if (!integration || !integration.client_id || !integration.client_secret) {
    throw new Error("Aspire integration not configured");
  }

  const token = await getAspireToken(
    integration.client_id,
    integration.client_secret
  );

  const res = await fetch(
    `${ASPIRE_BASE_URL}/CatalogItemCategories?$top=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!res.ok) {
    throw new Error(`Aspire API test failed (${res.status})`);
  }

  return { success: true, message: "Connected to Aspire successfully" };
}

async function handleProperties(req: Request) {
  const { supabaseAdmin } = await verifyAdmin(req);

  const { data: integration } = await supabaseAdmin
    .from("aspire_integrations")
    .select("client_id, client_secret")
    .maybeSingle();

  if (!integration || !integration.client_id || !integration.client_secret) {
    throw new Error("Aspire integration not configured");
  }

  const token = await getAspireToken(
    integration.client_id,
    integration.client_secret
  );

  const url = new URL(req.url);
  const search = url.searchParams.get("search") || "";

  const filters: string[] = ["PropertyStatusName eq 'Customer'"];
  if (search.trim()) {
    filters.push(`contains(PropertyName,'${search.trim().replace(/'/g, "''")}')`);
  }
  let apiUrl = `${ASPIRE_BASE_URL}/Properties?$top=50&$orderby=PropertyName&$filter=${filters.join(" and ")}`;

  const res = await fetch(apiUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to fetch properties (${res.status}): ${text}`);
  }

  const properties = await res.json();

  const mapped = (Array.isArray(properties) ? properties : []).map((p: any) => {
    const contacts: any[] = p.PropertyContacts || [];
    const primary = contacts.find((c: any) => c.PrimaryContact) || contacts[0] || null;

    return {
      PropertyID: p.PropertyID,
      PropertyName: p.PropertyName || "",
      PropertyAddress: [
        p.PropertyAddressLine1,
        p.PropertyAddressLine2,
        p.PropertyAddressCity,
        p.PropertyAddressStateProvinceCode,
      ]
        .filter(Boolean)
        .join(", "),
      ContactID: primary?.ContactID ?? null,
      ContactName: primary?.ContactName || "",
      ContactCompany: primary?.CompanyName || "",
      Latitude: p.GEOLocationLatitude ?? null,
      Longitude: p.GEOLocationLongitude ?? null,
      Notes: p.Note || "",
    };
  });

  const contactIds = mapped
    .map((m: any) => m.ContactID)
    .filter((id: any) => id != null);

  const uniqueContactIds = [...new Set(contactIds)] as number[];
  const contactDetails: Record<number, { email: string; phone: string }> = {};

  for (const contactId of uniqueContactIds) {
    try {
      const contactRes = await fetch(
        `${ASPIRE_BASE_URL}/Contacts?$filter=ContactID eq ${contactId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (contactRes.ok) {
        const contactArr = await contactRes.json();
        const c = Array.isArray(contactArr) && contactArr.length > 0 ? contactArr[0] : null;
        if (c) {
          contactDetails[contactId] = {
            email: c.Email || "",
            phone: c.OfficePhone || c.MobilePhone || c.HomePhone || "",
          };
        }
      }
    } catch {
      // skip failed contact lookups
    }
  }

  const enriched = mapped.map((m: any) => {
    const detail = m.ContactID ? contactDetails[m.ContactID] : null;
    return {
      ...m,
      ContactEmail: detail?.email || "",
      ContactPhone: detail?.phone || "",
    };
  });

  return { success: true, properties: enriched };
}

const SPANISH_TRANSLATIONS: Record<string, { code: string; description: string }> = {
  "After Hours Emergency Call": { code: "Llamada de Emergencia Fuera de Horario", description: "Llamada de Emergencia Fuera de Horario" },
  "Cap Spray Head/Rotor": { code: "Tapar Cabezal de Riego/Rotor", description: "Tapar Cabezal de Riego/Rotor" },
  "Gas Sleeve": { code: "Manga de Gas", description: "Manga de Gas" },
  "Install Add-A-Zone": { code: "Instalar Zona Adicional", description: "Instalar Zona Adicional" },
  "Install Gravel in Double Check Box": { code: "Instalar Grava en Caja de Doble Verificacion", description: "Instalar Grava en Caja de Doble Verificacion" },
  "Install New Rain/Freeze Sensor": { code: "Instalar Nuevo Sensor de Lluvia/Helada", description: "Instalar Nuevo Sensor de Lluvia/Helada" },
  "Install New Rotor": { code: "Instalar Nuevo Rotor", description: "Instalar Nuevo Rotor" },
  "Install New Spray Head": { code: "Instalar Nuevo Cabezal de Riego", description: "Instalar Nuevo Cabezal de Riego" },
  "Install Solar Panel on Battery Controller": { code: "Instalar Panel Solar en Controlador de Bateria", description: "Instalar Panel Solar en Controlador de Bateria" },
  "Irrigation Inspection": { code: "Inspeccion de Riego", description: "Inspeccion de Riego" },
  "No Repairs Needed": { code: "Sin Reparaciones Necesarias", description: "Sin Reparaciones Necesarias" },
  "Raise Spray/Rotor Head": { code: "Levantar Cabezal de Riego/Rotor", description: "Levantar Cabezal de Riego/Rotor" },
  "Straighten Rotor": { code: "Enderezar Rotor", description: "Enderezar Rotor" },
  "Straighten Spray Head": { code: "Enderezar Cabezal de Riego", description: "Enderezar Cabezal de Riego" },
  "Track, Trace and Repair Broken Wire": { code: "Rastrear, Localizar y Reparar Cable Roto", description: "Rastrear, Localizar y Reparar Cable Roto" },
  "Replace Diaphragm": { code: "Reemplazar Diafragma", description: "Reemplazar Diafragma" },
  "Replace Double Check Handles": { code: "Reemplazar Manijas de Doble Verificacion", description: "Reemplazar Manijas de Doble Verificacion" },
  "Replace Hunter Node Battery Controller": { code: "Reemplazar Controlador de Bateria Hunter Node", description: "Reemplazar Controlador de Bateria Hunter Node" },
  "Replace Lead Soleniod": { code: "Reemplazar Solenoide Principal", description: "Reemplazar Solenoide Principal" },
  "Replace Master Valve": { code: "Reemplazar Valvula Maestra", description: "Reemplazar Valvula Maestra" },
  "Replace Single Station Decoder": { code: "Reemplazar Decodificador de Estacion Individual", description: "Reemplazar Decodificador de Estacion Individual" },
  "Replace Solenoid": { code: "Reemplazar Solenoide", description: "Reemplazar Solenoide" },
};

function generateSpanishTranslation(englishCode: string): { code: string; description: string } {
  if (SPANISH_TRANSLATIONS[englishCode]) {
    return SPANISH_TRANSLATIONS[englishCode];
  }

  const patterns: Array<{ match: RegExp; fn: (m: RegExpMatchArray) => string }> = [
    { match: /^Repair ([\d.]+"?) Main Line Leak$/, fn: (m) => `Reparar Fuga en Linea Principal de ${m[1]}` },
    { match: /^Repair (Small|Medium|Large|Extra Large) (Drip|Lateral) Line$/, fn: (m) => {
      const sizes: Record<string, string> = { Small: "Pequena", Medium: "Mediana", Large: "Grande", "Extra Large": "Extra Grande" };
      const types: Record<string, string> = { Drip: "Goteo", Lateral: "Lateral" };
      return `Reparar Linea de ${types[m[2]]} ${sizes[m[1]]}`;
    }},
    { match: /^Replace ([\d.]+"?) Backflow$/, fn: (m) => `Reemplazar Antirretorno de ${m[1]}` },
    { match: /^Replace ([\d."/]+) Faulty Electric Valve$/, fn: (m) => `Reemplazar Valvula Electrica Defectuosa de ${m[1]}` },
    { match: /^Replace ([\d.]+"?) RPZ$/, fn: (m) => `Reemplazar RPZ de ${m[1]}` },
    { match: /^Replace ([\d.]+"?) Broken\/Leaking Spray Head$/, fn: (m) => `Reemplazar Cabezal de Riego Roto/Con Fuga de ${m[1]}` },
    { match: /^Replace ([\d.]+"?) Broken\/Leaking Rotor$/, fn: (m) => `Reemplazar Rotor Roto/Con Fuga de ${m[1]}` },
    { match: /^Replace ([\d.]+"?) Broken\/Leaking Shrub Riser$/, fn: (m) => `Reemplazar Elevador de Arbusto Roto/Con Fuga de ${m[1]}` },
    { match: /^Replace Broken ([\d."x]+) Valve Box Lid$/, fn: (m) => `Reemplazar Tapa de Caja de Valvula Rota de ${m[1]}` },
    { match: /^Replace Broken ([\d."x]+) Valve Box$/, fn: (m) => `Reemplazar Caja de Valvula Rota de ${m[1]}` },
    { match: /^Replace Battery in (.+)$/, fn: (m) => `Reemplazar Bateria en ${m[1]}` },
    { match: /^Replace Broken\/Leaking (.+)$/, fn: (m) => `Reemplazar ${m[1]} Roto/Con Fuga` },
    { match: /^Install (.+)$/, fn: (m) => `Instalar ${m[1]}` },
    { match: /^Replace (.+)$/, fn: (m) => `Reemplazar ${m[1]}` },
    { match: /^Repair (.+)$/, fn: (m) => `Reparar ${m[1]}` },
  ];

  for (const { match, fn } of patterns) {
    const result = englishCode.match(match);
    if (result) {
      const translated = fn(result);
      return { code: translated, description: translated };
    }
  }

  return { code: englishCode, description: englishCode };
}

async function ensureTranslation(
  supabaseAdmin: any,
  workCodeId: string,
  englishCode: string,
  isUpdate: boolean,
) {
  const translation = generateSpanishTranslation(englishCode);

  if (isUpdate) {
    const { data: existing } = await supabaseAdmin
      .from("work_code_translations")
      .select("id")
      .eq("work_code_id", workCodeId)
      .eq("locale", "es")
      .maybeSingle();

    if (!existing) {
      await supabaseAdmin
        .from("work_code_translations")
        .insert({
          work_code_id: workCodeId,
          locale: "es",
          translated_code: translation.code,
          translated_description: translation.description,
        });
    }
  } else {
    await supabaseAdmin
      .from("work_code_translations")
      .upsert({
        work_code_id: workCodeId,
        locale: "es",
        translated_code: translation.code,
        translated_description: translation.description,
      }, { onConflict: "work_code_id,locale" });
  }
}

async function handleSync(req: Request) {
  const { supabaseAdmin } = await verifyAdmin(req);

  const { data: integration } = await supabaseAdmin
    .from("aspire_integrations")
    .select("id, client_id, client_secret")
    .maybeSingle();

  if (!integration || !integration.client_id || !integration.client_secret) {
    throw new Error("Aspire integration not configured");
  }

  const token = await getAspireToken(
    integration.client_id,
    integration.client_secret
  );

  const catRes = await fetch(
    `${ASPIRE_BASE_URL}/CatalogItemCategories?$filter=CategoryName eq 'Irrigation'`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!catRes.ok) {
    throw new Error(`Failed to fetch categories (${catRes.status})`);
  }

  const categories = await catRes.json();
  if (!categories || categories.length === 0) {
    throw new Error("Irrigation category not found in Aspire");
  }

  const categoryId = categories[0].CatalogItemCategoryID;

  let allItems: any[] = [];
  let page = 1;
  const pageSize = 100;

  while (true) {
    const itemsRes = await fetch(
      `${ASPIRE_BASE_URL}/CatalogItems?$filter=CatalogItemCategoryID eq ${categoryId}&$top=${pageSize}&$skip=${(page - 1) * pageSize}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!itemsRes.ok) {
      throw new Error(`Failed to fetch catalog items (${itemsRes.status})`);
    }

    const items = await itemsRes.json();
    if (!items || items.length === 0) break;

    allItems = allItems.concat(items);
    if (items.length < pageSize) break;
    page++;
  }

  if (allItems.length === 0) {
    throw new Error("No catalog items found for Irrigation category");
  }

  let synced = 0;
  let skipped = 0;

  for (const item of allItems) {
    const workCodeData = {
      code: item.ItemName || item.ItemAlternateName || `Item-${item.CatalogItemID}`,
      description: item.ItemDescription || item.ItemName || "",
      aspire_catalog_item_id: item.CatalogItemID,
      is_issue: true,
      is_default: false,
    };

    const { data: existing } = await supabaseAdmin
      .from("work_codes_system")
      .select("id")
      .eq("aspire_catalog_item_id", item.CatalogItemID)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from("work_codes_system")
        .update({
          code: workCodeData.code,
          description: workCodeData.description,
        })
        .eq("id", existing.id);
      await ensureTranslation(supabaseAdmin, existing.id, workCodeData.code, true);
      skipped++;
    } else {
      const { data: byCode } = await supabaseAdmin
        .from("work_codes_system")
        .select("id")
        .eq("code", workCodeData.code)
        .maybeSingle();

      if (byCode) {
        await supabaseAdmin
          .from("work_codes_system")
          .update({
            aspire_catalog_item_id: item.CatalogItemID,
            description: workCodeData.description,
          })
          .eq("id", byCode.id);
        await ensureTranslation(supabaseAdmin, byCode.id, workCodeData.code, true);
        skipped++;
      } else {
        const { data: newCode } = await supabaseAdmin
          .from("work_codes_system")
          .insert(workCodeData)
          .select("id")
          .single();
        if (newCode) {
          await ensureTranslation(supabaseAdmin, newCode.id, workCodeData.code, false);
        }
        synced++;
      }
    }
  }

  await supabaseAdmin
    .from("aspire_integrations")
    .update({ last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", integration.id);

  return {
    success: true,
    message: `Sync complete. ${synced} new codes added, ${skipped} existing codes updated. Total items from Aspire: ${allItems.length}.`,
    total: allItems.length,
    added: synced,
    updated: skipped,
  };
}

async function handleBackfillPropertyIds(req: Request) {
  const { supabaseAdmin } = await verifyAdmin(req);

  const { data: integration } = await supabaseAdmin
    .from("aspire_integrations")
    .select("client_id, client_secret")
    .maybeSingle();

  if (!integration || !integration.client_id || !integration.client_secret) {
    throw new Error("Aspire integration not configured");
  }

  const token = await getAspireToken(
    integration.client_id,
    integration.client_secret
  );

  let allProperties: any[] = [];
  let page = 0;
  const pageSize = 200;

  while (true) {
    const res = await fetch(
      `${ASPIRE_BASE_URL}/Properties?$top=${pageSize}&$skip=${page * pageSize}&$select=PropertyID,PropertyName`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) {
      throw new Error(`Failed to fetch Aspire properties (${res.status})`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    allProperties = allProperties.concat(batch);
    if (batch.length < pageSize) break;
    page++;
  }

  const aspireByName = new Map<string, number>();
  for (const p of allProperties) {
    const name = (p.PropertyName || "").trim();
    if (name) {
      aspireByName.set(name, p.PropertyID);
    }
  }

  const { data: jobSites } = await supabaseAdmin
    .from("job_sites")
    .select("id, name");

  if (!jobSites) throw new Error("Failed to load local job sites");

  let matched = 0;
  let unmatched = 0;
  const unmatchedNames: string[] = [];

  for (const site of jobSites) {
    const siteName = (site.name || "").trim();
    const aspireId = aspireByName.get(siteName);
    if (aspireId !== undefined) {
      await supabaseAdmin
        .from("job_sites")
        .update({ aspire_property_id: aspireId })
        .eq("id", site.id);
      matched++;
    } else {
      unmatched++;
      unmatchedNames.push(siteName);
    }
  }

  return {
    success: true,
    message: `Backfill complete. ${matched} matched, ${unmatched} unmatched out of ${jobSites.length} local properties. ${allProperties.length} Aspire properties fetched.`,
    total_local: jobSites.length,
    total_aspire: allProperties.length,
    matched,
    unmatched,
    unmatched_names: unmatchedNames,
  };
}

async function handleAccountManager(req: Request) {
  const { supabaseAdmin } = await verifyManagerOrAdmin(req);

  const url = new URL(req.url);
  const propertyId = url.searchParams.get("propertyId");
  if (!propertyId) throw new Error("propertyId parameter is required");

  const { data: integration } = await supabaseAdmin
    .from("aspire_integrations")
    .select("client_id, client_secret")
    .maybeSingle();

  if (!integration || !integration.client_id || !integration.client_secret) {
    throw new Error("Aspire integration not configured");
  }

  const token = await getAspireToken(
    integration.client_id,
    integration.client_secret
  );

  const propRes = await fetch(
    `${ASPIRE_BASE_URL}/Properties?$filter=PropertyID eq ${propertyId}&$select=PropertyID,PropertyName,AccountOwnerContactID,AccountOwnerContactName`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!propRes.ok) {
    throw new Error(`Failed to fetch Aspire property (${propRes.status})`);
  }

  const properties = await propRes.json();
  const property = Array.isArray(properties) && properties.length > 0 ? properties[0] : null;

  if (!property) {
    throw new Error("Property not found in Aspire");
  }

  const contactId = property.AccountOwnerContactID;
  const fallbackName = property.AccountOwnerContactName || null;

  if (!contactId) {
    return {
      success: true,
      account_manager: null,
      rawProperty: property,
      rawContact: null,
      message: "No Account Manager assigned to this property in Aspire",
    };
  }

  const contactRes = await fetch(
    `${ASPIRE_BASE_URL}/Contacts?$filter=ContactID eq ${contactId}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!contactRes.ok) {
    return {
      success: true,
      account_manager: {
        name: fallbackName,
        email: null,
        phone: null,
      },
      rawProperty: property,
      rawContact: null,
      message: "Could not fetch contact details; showing name from property record",
    };
  }

  const contacts = await contactRes.json();
  const contact = Array.isArray(contacts) && contacts.length > 0 ? contacts[0] : null;

  if (!contact) {
    return {
      success: true,
      account_manager: {
        name: fallbackName,
        email: null,
        phone: null,
      },
      rawProperty: property,
      rawContact: null,
      message: "Contact record not found; showing name from property record",
    };
  }

  const name = [contact.FirstName, contact.LastName].filter(Boolean).join(" ") || fallbackName;
  const phone = contact.OfficePhone || contact.MobilePhone || contact.HomePhone || null;

  return {
    success: true,
    account_manager: {
      name: name || null,
      email: contact.Email || null,
      phone,
    },
    rawProperty: property,
    rawContact: contact,
  };
}

async function handlePropertySync(req: Request) {
  const { supabaseAdmin } = await verifyManagerOrAdmin(req);

  const url = new URL(req.url);
  const propertyId = url.searchParams.get("propertyId");
  if (!propertyId) throw new Error("propertyId parameter is required");

  const { data: integration } = await supabaseAdmin
    .from("aspire_integrations")
    .select("client_id, client_secret")
    .maybeSingle();

  if (!integration || !integration.client_id || !integration.client_secret) {
    throw new Error("Aspire integration not configured");
  }

  const token = await getAspireToken(
    integration.client_id,
    integration.client_secret
  );

  const propRes = await fetch(
    `${ASPIRE_BASE_URL}/Properties?$filter=PropertyID eq ${propertyId}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!propRes.ok) {
    throw new Error(`Failed to fetch Aspire property (${propRes.status})`);
  }

  const properties = await propRes.json();
  const property =
    Array.isArray(properties) && properties.length > 0
      ? properties[0]
      : null;

  if (!property) {
    throw new Error("Property not found in Aspire");
  }

  const contacts: any[] = property.PropertyContacts || [];
  const primary =
    contacts.find((c: any) => c.PrimaryContact) || contacts[0] || null;

  const address = [
    property.PropertyAddressLine1,
    property.PropertyAddressLine2,
    property.PropertyAddressCity,
    property.PropertyAddressStateProvinceCode,
  ]
    .filter(Boolean)
    .join(", ");

  let contactEmail = "";
  let contactPhone = "";

  if (primary?.ContactID) {
    try {
      const contactRes = await fetch(
        `${ASPIRE_BASE_URL}/Contacts?$filter=ContactID eq ${primary.ContactID}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (contactRes.ok) {
        const contactArr = await contactRes.json();
        const c =
          Array.isArray(contactArr) && contactArr.length > 0
            ? contactArr[0]
            : null;
        if (c) {
          contactEmail = c.Email || "";
          contactPhone =
            c.OfficePhone || c.MobilePhone || c.HomePhone || "";
        }
      }
    } catch {
      // skip failed contact lookup
    }
  }

  const rawProperty = { ...property };
  delete rawProperty.PropertyContacts;

  return {
    success: true,
    property: {
      PropertyID: property.PropertyID,
      PropertyName: property.PropertyName || "",
      PropertyAddress: address,
      ContactName: primary?.ContactName || "",
      ContactEmail: contactEmail,
      ContactPhone: contactPhone,
      Latitude: property.GEOLocationLatitude ?? null,
      Longitude: property.GEOLocationLongitude ?? null,
    },
    rawProperty,
  };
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
      integration_name: "aspire",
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
  let adminClient: any = null;
  let userId: string | undefined;
  let userEmail: string | undefined;

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    let result;
    if (action === "test") {
      result = await handleTest(req);
    } else if (action === "sync") {
      result = await handleSync(req);
    } else if (action === "properties") {
      result = await handleProperties(req);
    } else if (action === "backfill-property-ids") {
      result = await handleBackfillPropertyIds(req);
    } else if (action === "account-manager") {
      result = await handleAccountManager(req);
    } else if (action === "property-sync") {
      result = await handlePropertySync(req);
    } else {
      throw new Error("Invalid action. Use ?action=test, sync, properties, backfill-property-ids, account-manager, or property-sync");
    }

    const durationMs = Date.now() - startTime;

    if (!adminClient) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      adminClient = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    }

    logIntegration(adminClient, {
      action: action || "unknown",
      status: "success",
      message: result?.message || `${action} completed successfully`,
      request_summary: { action, method: req.method },
      response_summary: {
        success: true,
        ...(result?.total !== undefined && { total: result.total }),
        ...(result?.added !== undefined && { added: result.added }),
        ...(result?.updated !== undefined && { updated: result.updated }),
        ...(result?.matched !== undefined && { matched: result.matched }),
        ...(result?.unmatched !== undefined && { unmatched: result.unmatched }),
      },
      duration_ms: durationMs,
      user_id: userId,
      user_email: userEmail,
    });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const durationMs = Date.now() - startTime;
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    if (!adminClient) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        adminClient = createClient(supabaseUrl, supabaseServiceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });
      } catch {
        // can't log if we can't create a client
      }
    }

    if (adminClient) {
      logIntegration(adminClient, {
        action: action || "unknown",
        status: "error",
        message: error.message || "Unknown error",
        request_summary: { action, method: req.method },
        response_summary: { error: error.message },
        duration_ms: durationMs,
        user_id: userId,
        user_email: userEmail,
      });
    }

    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
