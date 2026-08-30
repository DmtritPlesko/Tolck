import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface InvitationRequest {
  email: string;
  relationshipType: string;
  inviterName: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Create Supabase client with user's token
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Verify user token
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);
    
    if (userError || !user) {
      console.error("User verification failed:", userError);
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Rate limiting
    const rateLimitResponse = await checkRateLimit(user.id, "send-invitation", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const { email, relationshipType, inviterName }: InvitationRequest = await req.json();

    if (!email || !email.trim()) {
      return new Response(
        JSON.stringify({ error: "Email is required" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // HTML-escape user-supplied content before interpolating into the email
    // template to prevent HTML/link injection (phishing) via official email.
    const escapeHtml = (s: string): string =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const safeInviterName = escapeHtml(
      (typeof inviterName === "string" ? inviterName : "").trim().slice(0, 200) || "Преподаватель"
    );

    // Generate unique token
    const inviteToken = crypto.randomUUID();

    // Save invitation to database
    const { data: invitation, error: dbError } = await supabaseClient
      .from("invitations")
      .insert({
        inviter_id: user.id,
        email: email.trim().toLowerCase(),
        token: inviteToken,
        relationship_type: relationshipType || "teacher",
      })
      .select()
      .single();

    if (dbError) {
      console.error("Database error:", dbError);
      return new Response(
        JSON.stringify({ error: "Failed to create invitation" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Generate invite link
    const baseUrl = Deno.env.get("SITE_URL") || "https://tilman.lovable.app";
    const inviteLink = `${baseUrl}/auth?invite_token=${inviteToken}`;

    // Send email
    const emailResponse = await resend.emails.send({
      from: "Tilman <onboarding@resend.dev>",
      to: [email],
      subject: "Приглашение на платформу Tilman",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f4f4f5; margin: 0; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background-color: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
            <div style="background: linear-gradient(135deg, #FF6B35 0%, #FF8F5E 100%); padding: 32px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 28px;">🎓 Tilman</h1>
              <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">Учи языки с удовольствием!</p>
            </div>
            
            <div style="padding: 32px;">
              <h2 style="color: #1a1a2e; margin: 0 0 16px;">Привет! 👋</h2>
              
              <p style="color: #4a4a6a; font-size: 16px; line-height: 1.6; margin: 0 0 24px;">
                <strong>${safeInviterName}</strong> приглашает тебя присоединиться к платформе Tilman для изучения языков!
              </p>
              
              <p style="color: #4a4a6a; font-size: 16px; line-height: 1.6; margin: 0 0 24px;">
                На Tilman ты сможешь:
              </p>
              
              <ul style="color: #4a4a6a; font-size: 16px; line-height: 1.8; margin: 0 0 32px; padding-left: 20px;">
                <li>🎮 Играть в увлекательные игры для запоминания слов</li>
                <li>📚 Изучать курсы от своего преподавателя</li>
                <li>🏆 Зарабатывать XP и открывать достижения</li>
                <li>🔥 Соревноваться с друзьями</li>
              </ul>
              
              <div style="text-align: center; margin: 32px 0;">
                <a href="${inviteLink}" style="display: inline-block; background: linear-gradient(135deg, #FF6B35 0%, #FF8F5E 100%); color: white; text-decoration: none; padding: 16px 48px; border-radius: 12px; font-weight: bold; font-size: 18px; box-shadow: 0 4px 12px rgba(255, 107, 53, 0.4);">
                  Присоединиться
                </a>
              </div>
              
              <p style="color: #9999aa; font-size: 14px; text-align: center; margin: 24px 0 0;">
                Ссылка действительна 7 дней
              </p>
            </div>
            
            <div style="background-color: #f9f9fb; padding: 24px; text-align: center; border-top: 1px solid #e5e5ea;">
              <p style="color: #9999aa; font-size: 12px; margin: 0;">
                Если ты не ожидал это письмо, просто проигнорируй его.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log("Email send result:", emailResponse);

    if (emailResponse.error) {
      console.error("Resend error:", emailResponse.error);
      return new Response(
        JSON.stringify({ 
          error: `Ошибка отправки email: ${emailResponse.error.message}`,
          invitation: {
            id: invitation.id,
            email: invitation.email,
            token: invitation.token,
          }
        }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        invitation: {
          id: invitation.id,
          email: invitation.email,
          token: invitation.token,
        }
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-invitation function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
