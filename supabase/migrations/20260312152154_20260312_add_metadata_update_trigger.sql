/*
  # Add update trigger for auth.users metadata changes

  1. Changes
    - Create trigger function to update user_profiles when auth.users metadata changes
    - Update profiles when role is added/changed in metadata
*/

CREATE OR REPLACE FUNCTION public.handle_user_metadata_update()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.raw_app_meta_data IS DISTINCT FROM OLD.raw_app_meta_data THEN
    UPDATE public.user_profiles
    SET role = COALESCE(NEW.raw_app_meta_data->>'role', 'User')
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_metadata_updated ON auth.users;
CREATE TRIGGER on_auth_user_metadata_updated
  AFTER UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_metadata_update();
