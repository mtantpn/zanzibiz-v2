-- 052: send the welcome email only after the person clicks the activation
-- link (email_confirmed_at goes from empty to set), not at sign-up.
-- Bots that never confirm get no welcome email. Run AFTER switching on
-- "Confirm email" in Supabase (Authentication > Sign In / Providers > Email).

-- 1. Stop sending it at sign-up.
DROP TRIGGER IF EXISTS send_welcome_email_trigger ON public.profiles;
DROP TRIGGER IF EXISTS on_profile_created_send_welcome ON public.profiles;
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT tg.tgname FROM pg_trigger tg
    JOIN pg_proc p ON p.oid = tg.tgfoid
    WHERE tg.tgrelid = 'public.profiles'::regclass
      AND p.proname = 'send_welcome_email_trigger'
      AND NOT tg.tgisinternal
  LOOP
    EXECUTE format('DROP TRIGGER %I ON public.profiles', t.tgname);
  END LOOP;
END $$;

-- 2. Send it when the email is confirmed.
CREATE OR REPLACE FUNCTION public.send_welcome_email_on_confirm()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  utype text;
  payload jsonb;
  http_response extensions.http_response;
BEGIN
  utype := COALESCE(NEW.raw_user_meta_data->>'user_type', 'user');
  IF utype IN ('user', 'business') THEN
    BEGIN
      payload := jsonb_build_object(
        'email', NEW.email,
        'full_name', COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        'user_id', NEW.id::text,
        'user_type', utype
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
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'Error sending welcome email to %: %', NEW.email, SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.send_welcome_email_on_confirm() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS send_welcome_email_on_confirm ON auth.users;
CREATE TRIGGER send_welcome_email_on_confirm
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.send_welcome_email_on_confirm();

-- Check: expect one row, send_welcome_email_on_confirm on users, and no
-- welcome trigger left on profiles.
SELECT tgname, tgrelid::regclass AS on_table
FROM pg_trigger
WHERE tgname LIKE '%welcome%' AND NOT tgisinternal;
