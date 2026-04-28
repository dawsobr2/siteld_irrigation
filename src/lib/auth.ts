import { supabase } from './supabase';

export type UserRole = 'User' | 'Manager' | 'Admin';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export async function getUserProfile(): Promise<UserProfile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }

  return data;
}

export function hasPermission(userRole: UserRole | null, requiredRole: UserRole): boolean {
  if (!userRole) return false;

  const roleHierarchy: Record<UserRole, number> = {
    'User': 1,
    'Manager': 2,
    'Admin': 3
  };

  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}

export function isAdmin(userRole: UserRole | null): boolean {
  return userRole === 'Admin';
}

export function isManager(userRole: UserRole | null): boolean {
  return hasPermission(userRole, 'Manager');
}

export function isUser(userRole: UserRole | null): boolean {
  return hasPermission(userRole, 'User');
}
