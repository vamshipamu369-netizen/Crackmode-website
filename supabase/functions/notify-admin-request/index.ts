// Sends a single admin email for a saved CrackMode request.
// Required Supabase Edge Function secrets:
// RESEND_API_KEY, RESEND_FROM_EMAIL, ADMIN_NOTIFICATION_EMAIL,
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://crackmode-website-ucyb.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const escapeHtml = (value: unknown) => String(value ?? "")
  .replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] || char);

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });

  try {
    const { request_type, request_id } = await request.json();
    const tableByType: Record<string, string> = {
      course_enquiry: "course_enquiries",
      contact_enquiry: "contact_enquiries",
      exam_application: "exam_application_requests",
    };
    const table = tableByType[String(request_type)];
    const id = String(request_id || "");
    if (!table || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return json(400, { error: "Invalid request type or request ID." });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL");
    const toEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL");
    if (!supabaseUrl || !serviceKey || !resendKey || !fromEmail || !toEmail) {
      console.error("Missing one or more email notification secrets.");
      return json(503, { error: "Email notifications are not configured yet." });
    }

    // Exam requests are private to signed-in students. Verify that the caller
    // owns the row before sending any notification.
    if (request_type === "exam_application") {
      const authorization = request.headers.get("Authorization") || "";
      if (!authorization.startsWith("Bearer ")) return json(401, { error: "Sign in required." });
      const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: serviceKey, Authorization: authorization },
      });
      if (!userResponse.ok) return json(401, { error: "Invalid login session." });
      const user = await userResponse.json();
      const ownership = await fetch(
        `${supabaseUrl}/rest/v1/${table}?id=eq.${id}&student_id=eq.${encodeURIComponent(user.id)}&select=id`,
        { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
      );
      if (!ownership.ok) return json(502, { error: "Could not verify request ownership." });
      const ownedRows = await ownership.json();
      if (!Array.isArray(ownedRows) || ownedRows.length === 0) return json(404, { error: "Request not found." });
    }

    const recordResponse = await fetch(
      `${supabaseUrl}/rest/v1/${table}?id=eq.${id}&select=*`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!recordResponse.ok) return json(502, { error: "Could not load the saved request." });
    const records = await recordResponse.json();
    if (!Array.isArray(records) || records.length !== 1) return json(404, { error: "Saved request not found." });
    const record = records[0];

    // Claim this request once. The unique key prevents duplicate emails when
    // a browser retries the same function call.
    const claimResponse = await fetch(`${supabaseUrl}/rest/v1/admin_email_notifications`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ request_type, request_id: id }),
    });
    if (claimResponse.status === 409) return json(200, { ok: true, already_notified: true });
    if (!claimResponse.ok) {
      console.error("Notification claim failed:", claimResponse.status, await claimResponse.text());
      return json(502, { error: "Could not register the email notification." });
    }

    const labels: Record<string, string> = {
      course_enquiry: "Course enquiry",
      contact_enquiry: "Contact enquiry",
      exam_application: "Exam application assistance request",
    };
    const fields: Array<[string, unknown]> = request_type === "exam_application"
      ? [["Student", record.full_name], ["Phone", record.phone], ["Email", record.email],
         ["Exam / job", record.exam_name], ["Category", record.category],
         ["Help needed", record.help_type], ["Additional details", record.notes],
         ["Student ID", record.student_id]]
      : request_type === "course_enquiry"
      ? [["Name", record.name], ["Contact", record.contact], ["Course", record.course],
         ["Student ID", record.student_id]]
      : [["Name", record.name], ["Contact", record.contact], ["Topic", record.topic],
         ["Message", record.message], ["Student ID", record.student_id]];
    const html = `<h2>New CrackMode ${escapeHtml(labels[request_type])}</h2>
      <p>A new request was saved on the CrackMode website.</p>
      <table cellpadding="8" cellspacing="0" border="1" style="border-collapse:collapse">
      ${fields.map(([label, value]) => `<tr><th align="left">${escapeHtml(label)}</th><td>${escapeHtml(value || "Not provided")}</td></tr>`).join("")}
      <tr><th align="left">Request ID</th><td>${escapeHtml(id)}</td></tr>
      <tr><th align="left">Submitted</th><td>${escapeHtml(record.created_at || new Date().toISOString())}</td></tr>
      </table>`;

    const mailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: `CrackMode: New ${labels[request_type]}`,
        html,
      }),
    });
    if (!mailResponse.ok) {
      const detail = await mailResponse.text();
      // Release the claim so a later retry can send the notification.
      await fetch(`${supabaseUrl}/rest/v1/admin_email_notifications?request_type=eq.${encodeURIComponent(request_type)}&request_id=eq.${id}`, {
        method: "DELETE",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      });
      console.error("Resend rejected the email:", mailResponse.status, detail);
      return json(502, { error: "The email provider could not send the notification." });
    }
    return json(200, { ok: true });
  } catch (error) {
    console.error("notify-admin-request error:", error);
    return json(500, { error: "Unexpected notification error." });
  }
});
