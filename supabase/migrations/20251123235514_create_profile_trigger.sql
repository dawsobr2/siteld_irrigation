/*
  # Create automatic user profile trigger
  
  1. Changes
    - Create a trigger function to automatically create user_profiles when auth.users are created
    - Create a trigger to execute this function
    - Ensure existing users have profiles
  
  2. Security
    - Function executes with security definer to bypass RLS
*/

-- Create trigger function to auto-create user profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'User')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Ensure existing users have profiles
INSERT INTO public.user_profiles (id, email, role)
SELECT id, email, 'User'
FROM auth.users
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_profiles WHERE user_profiles.id = auth.users.id
)
ON CONFLICT (id) DO NOTHING;