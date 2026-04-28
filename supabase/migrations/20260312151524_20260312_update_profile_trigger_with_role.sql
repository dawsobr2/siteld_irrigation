/*
  # Update user profile trigger to handle role from metadata

  1. Changes
    - Modify trigger function to read role from user metadata
    - If no role in metadata, default to 'User'
    - This allows the edge function to pass the role during user creation
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_role text;
BEGIN
  user_role := COALESCE(
    NEW.raw_app_meta_data->>'role',
    'User'
  );
  
  INSERT INTO public.user_profiles (id, email, role)
  VALUES (NEW.id, NEW.email, user_role)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
