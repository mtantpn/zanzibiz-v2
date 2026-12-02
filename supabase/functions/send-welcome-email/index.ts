import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface WelcomeEmailPayload {
  email: string;
  full_name: string;
  user_id: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    if (!resendApiKey) {
      console.error('RESEND_API_KEY not configured');
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Email service not configured',
          message: 'RESEND_API_KEY environment variable is required'
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    // Only the database trigger may call this function. It sends a key that is
    // stored in the database (migration 051); anyone else gets 403. Stops the
    // function being used to send mail from our domain to any address.
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: expectedKey } = await admin.rpc("welcome_email_key");
    const givenKey = req.headers.get("x-internal-key") || "";
    if (!expectedKey || givenKey !== expectedKey) {
      return new Response(JSON.stringify({ success: false, error: "Not allowed" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload: WelcomeEmailPayload = await req.json();
    const { email, full_name, user_id } = payload;
    const escHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
    // Get user's first name
    const firstName = escHtml(((full_name || "").trim().split(/\s+/)[0] || "there").slice(0, 40));

    // Welcome email in the site's Bendera design. Source of truth for the
    // layout: supabase/email-templates/welcome.html
    const isBusiness = (payload as { user_type?: string }).user_type === "business";
    const ctaLabel = isBusiness ? "Add your business" : "Start exploring";
    const ctaUrl = isBusiness ? "https://zanzibiz.com/business/dashboard.html" : "https://zanzibiz.com/";
    const businessBlock = isBusiness
      ? '<p style="margin:16px 0 0 0;">You signed up as a business owner. Add your listing from your dashboard so visitors can find you, call you and message you on WhatsApp.</p>'
      : "";
    const emailHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Karibu, ${firstName}!</title>
</head>
<body style="margin:0;padding:0;background:#FBF8F1;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your ZanziBiz account is ready.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FBF8F1;">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E6E0D3;border-radius:12px;overflow:hidden;">
    <tr><td style="padding:0;font-size:0;line-height:0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="34%" height="6" style="background:#12803E;"></td>
        <td width="4%" height="6" style="background:#FCD116;"></td>
        <td width="20%" height="6" style="background:#15191C;"></td>
        <td width="4%" height="6" style="background:#FCD116;"></td>
        <td width="38%" height="6" style="background:#0A66B2;"></td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:28px 32px 8px 32px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="vertical-align:middle;padding-right:10px;"><img src="https://zanzibiz.com/brand/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:8px;"></td>
        <td style="vertical-align:middle;font-family:'Bricolage Grotesque',Arial,Helvetica,sans-serif;font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#15191C;">zanzi<span style="color:#12803E;">biz</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:16px 32px 0 32px;font-family:'Bricolage Grotesque',Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;font-weight:800;color:#15191C;">Karibu, ${firstName}!</td></tr>
    <tr><td style="padding:12px 32px 0 32px;font-family:Figtree,Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#3A4148;">Your account is active. Here is what you can do now:
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;">
<tr><td style="padding:6px 10px 6px 0;vertical-align:top;color:#0A66B2;font-weight:700;">1</td><td style="padding:6px 0;">Find places to eat, stay and shop across Zanzibar</td></tr>
<tr><td style="padding:6px 10px 6px 0;vertical-align:top;color:#0A66B2;font-weight:700;">2</td><td style="padding:6px 0;">Save your favourites with the heart button</td></tr>
<tr><td style="padding:6px 10px 6px 0;vertical-align:top;color:#0A66B2;font-weight:700;">3</td><td style="padding:6px 0;">Read our travel guide before your next trip</td></tr>
</table>
${businessBlock}</td></tr>
    <tr><td style="padding:24px 32px 8px 32px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="background:#FCD116;border-radius:8px;">
          <a href="${ctaUrl}" style="display:inline-block;padding:14px 28px;font-family:Figtree,Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;color:#15191C;text-decoration:none;border-radius:8px;">${ctaLabel}</a>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:12px 32px 28px 32px;font-family:Figtree,Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#6B7A8D;">Questions? Write to us at <a href="mailto:hello@zanzibiz.com" style="color:#0A66B2;">hello@zanzibiz.com</a>.</td></tr>
    <tr><td style="padding:20px 32px;background:#15191C;font-family:Figtree,Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#B8C0C8;">
      You got this email because you created a ZanziBiz account.<br>
      ZanziBiz is run by SQNWeb, Zanzibar. &nbsp;·&nbsp;
      <a href="https://zanzibiz.com/terms" style="color:#FCD116;text-decoration:none;">Terms</a> &nbsp;·&nbsp;
      <a href="https://zanzibiz.com/privacy" style="color:#FCD116;text-decoration:none;">Privacy</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;

    // Send email using Resend API
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'ZanziBiz <noreply@zanzibiz.com>',
        to: [email],
        reply_to: 'hello@zanzibiz.com',
        subject: 'Karibu to ZanziBiz: your account is ready',
        html: emailHtml,
      }),
    });

    const resendData = await resendResponse.json();

    if (!resendResponse.ok) {
      console.error('Email sending error:', resendData);
      return new Response(
        JSON.stringify({
          success: false,
          error: resendData.message || 'Failed to send email',
          message: 'Email could not be sent but user registration succeeded'
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    console.log(`Welcome email sent successfully to ${email}, ID: ${resendData.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Welcome email sent successfully',
        emailId: resendData.id
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );

  } catch (error) {
    console.error('Error in send-welcome-email function:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Unknown error occurred'
      }),
      {
        status: 200, // Return 200 so registration isn't blocked
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
