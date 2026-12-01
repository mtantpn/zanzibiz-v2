-- 051: only the sign-up trigger may call send-welcome-email.
-- A random key is stored in a private table. The trigger sends it as a header
-- and the edge function checks it (via welcome_email_key(), service role only).

CREATE TABLE IF NOT EXISTS public.internal_settings (
  key text PRIMARY KEY,
  value text NOT NULL
);
ALTER TABLE public.internal_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.internal_settings FROM PUBLIC, anon, authenticated;

INSERT INTO public.internal_settings (key, value)
VALUES ('welcome_email_key', encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.welcome_email_key()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT value FROM internal_settings WHERE key = 'welcome_email_key' $$;
REVOKE ALL ON FUNCTION public.welcome_email_key() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.welcome_email_key() TO service_role;

CREATE OR REPLACE FUNCTION public.send_welcome_email_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  payload jsonb;
  http_response extensions.http_response;
BEGIN
  IF NEW.user_type IN ('user', 'business') THEN
    BEGIN
      payload := jsonb_build_object(
        'email', NEW.email,
        'full_name', COALESCE(NEW.full_name, ''),
        'user_id', NEW.id::text
      );
      SELECT * INTO http_response
      FROM extensions.http((
        'POST',
        'https://jaoyujiwqzzrdhmzntlj.supabase.co/functions/v1/send-welcome-email',
        ARRAY[
          extensions.http_header('Content-Type', 'application/json'),
          extensions.http_header('x-internal-key', (SELECT value FROM internal_settings WHERE key = 'welcome_email_key'))
        ],
        'application/json',
        payload::text
      )::extensions.http_request);
      IF http_response.status < 200 OR http_response.status >= 300 THEN
        RAISE WARNING 'Welcome email failed for %: status=%', NEW.email, http_response.status;
      END IF;
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'Error sending welcome email to %: %', NEW.email, SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$function$;
