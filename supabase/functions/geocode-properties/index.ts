import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface JobSite {
  id: string;
  name: string;
  address: string;
}

interface GeocodeResult {
  id: string;
  name: string;
  success: boolean;
  error?: string;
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
      integration_name: "google_maps",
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
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role?.toLowerCase() !== "admin") {
      return new Response(
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: apiKeySetting } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "google_maps_api_key")
      .maybeSingle();

    if (!apiKeySetting?.value) {
      return new Response(
        JSON.stringify({ error: "Google Maps API key not configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const apiKey = apiKeySetting.value;

    const { data: sites, error: fetchError } = await supabase
      .from("job_sites")
      .select("id, name, address")
      .not("address", "is", null)
      .neq("address", "")
      .is("gps_location", null);

    if (fetchError) {
      return new Response(
        JSON.stringify({ error: `Failed to fetch properties: ${fetchError.message}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!sites || sites.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "All properties already have GPS coordinates",
          total: 0,
          geocoded: 0,
          failed: 0,
          results: [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: GeocodeResult[] = [];
    let geocoded = 0;
    let failed = 0;

    for (const site of sites as JobSite[]) {
      try {
        const encodedAddress = encodeURIComponent(site.address);
        const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodedAddress}&key=${apiKey}`;

        const geoRes = await fetch(geocodeUrl);
        const geoData = await geoRes.json();

        if (geoData.status === "OK" && geoData.results?.length > 0) {
          const location = geoData.results[0].geometry.location;
          const gpsLocation = {
            latitude: location.lat,
            longitude: location.lng,
          };

          const { error: updateError } = await supabase
            .from("job_sites")
            .update({ gps_location: gpsLocation })
            .eq("id", site.id);

          if (updateError) {
            failed++;
            results.push({ id: site.id, name: site.name, success: false, error: updateError.message });
          } else {
            geocoded++;
            results.push({ id: site.id, name: site.name, success: true });
          }
        } else {
          failed++;
          results.push({
            id: site.id,
            name: site.name,
            success: false,
            error: `Geocode status: ${geoData.status}${geoData.error_message ? ` - ${geoData.error_message}` : ""}`,
          });
        }

        await new Promise((r) => setTimeout(r, 100));
      } catch (err: any) {
        failed++;
        results.push({ id: site.id, name: site.name, success: false, error: err.message });
      }
    }

    const durationMs = Date.now() - startTime;
    logIntegration(supabase, {
      action: "geocode_all",
      status: failed > 0 && geocoded === 0 ? "error" : "success",
      message: `Geocoding complete. ${geocoded} updated, ${failed} failed out of ${sites.length} properties.`,
      request_summary: { action: "geocode_all", total_properties: sites.length },
      response_summary: { total: sites.length, geocoded, failed },
      duration_ms: durationMs,
      user_id: user.id,
      user_email: user.email || "",
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: `Geocoding complete. ${geocoded} updated, ${failed} failed out of ${sites.length} properties.`,
        total: sites.length,
        geocoded,
        failed,
        results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    try {
      const logClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      logIntegration(logClient, {
        action: "geocode_all",
        status: "error",
        message: err.message || "Internal server error",
        request_summary: { method: req.method },
        response_summary: { error: err.message },
        duration_ms: durationMs,
      });
    } catch {
      // can't log
    }

    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
