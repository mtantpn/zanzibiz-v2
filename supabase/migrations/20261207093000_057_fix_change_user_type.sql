-- 057: fix "Could not change the account type: column "user_type" is of type
-- user_type but expression is of type text" (admin Users tab, 7 Dec 2026).
-- change_user_type() wrote a text value into the user_type enum column
-- without a cast. Same behaviour as before, now with the cast, the shared
-- is_admin() check and a fixed search_path. Safe to run more than once.

CREATE OR REPLACE FUNCTION public.change_user_type(target_user_id uuid, new_user_type text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  me uuid := auth.uid();
  old_type text;
BEGIN
  IF me IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can change user types';
  END IF;
  IF me = target_user_id THEN
    RAISE EXCEPTION 'You cannot change your own user type';
  END IF;
  IF new_user_type NOT IN ('user', 'business', 'admin') THEN
    RAISE EXCEPTION 'Invalid user type. Must be user, business, or admin';
  END IF;

  SELECT user_type::text INTO old_type FROM profiles WHERE id = target_user_id;
  IF old_type IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;
  IF old_type = new_user_type THEN
    RAISE EXCEPTION 'User already has this type';
  END IF;

  UPDATE profiles
     SET user_type = new_user_type::public.user_type
   WHERE id = target_user_id;

  IF new_user_type = 'business'
     AND NOT EXISTS (SELECT 1 FROM business_profiles WHERE user_id = target_user_id) THEN
    INSERT INTO business_profiles (user_id, business_name, token_balance)
    SELECT target_user_id, coalesce(nullif(full_name, ''), 'My Business'), 0
      FROM profiles WHERE id = target_user_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'old_type', old_type,
                            'new_type', new_user_type, 'user_id', target_user_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.change_user_type(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_user_type(uuid, text) TO authenticated;
