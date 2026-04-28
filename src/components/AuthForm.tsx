import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Loader2, Droplet } from 'lucide-react';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';

interface BrandSettings {
  company_name: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
}

interface AuthFormProps {
  onAuthSuccess: () => void;
}

export function AuthForm({ onAuthSuccess }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({
    company_name: 'Irrigation Inspector',
    logo_url: null,
    primary_color: '#2563eb',
    secondary_color: '#1e40af',
  });

  useEffect(() => {
    fetchBrandSettings();
  }, []);

  const fetchBrandSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('brand_settings')
        .select('company_name, logo_url, primary_color, secondary_color')
        .maybeSingle();

      if (data && !error) {
        setBrandSettings(data);
      }
    } catch (error) {
      console.error('Error fetching brand settings:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      logAudit({
        action: AUDIT_ACTIONS.LOGIN,
        entityType: AUDIT_ENTITIES.SESSION,
        entityLabel: data.user?.email || email,
        pageContext: 'login',
      });
      onAuthSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: `linear-gradient(to bottom right, ${brandSettings.primary_color}15, ${brandSettings.primary_color}30)`
      }}
    >
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          {brandSettings.logo_url ? (
            <div className="bg-white p-3 rounded-lg shadow-sm mb-3">
              <img
                src={brandSettings.logo_url}
                alt={brandSettings.company_name}
                className="h-16 w-auto object-contain"
              />
            </div>
          ) : (
            <div className="p-3 rounded-lg mb-3" style={{ backgroundColor: brandSettings.primary_color }}>
              <Droplet size={32} className="text-white" />
            </div>
          )}
          <h1 className="text-3xl font-bold text-theme-primary mb-2 text-center">
            {brandSettings.company_name}
          </h1>
          <p className="text-gray-600 text-center">
            Sign in to continue
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:border-transparent outline-none"
              style={{
                '--tw-ring-color': brandSettings.primary_color,
              } as React.CSSProperties}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:border-transparent outline-none"
              style={{
                '--tw-ring-color': brandSettings.primary_color,
              } as React.CSSProperties}
              placeholder="••••••••"
              minLength={6}
            />
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-white rounded-lg disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold transition-all"
            style={{
              backgroundColor: loading ? undefined : brandSettings.primary_color,
            }}
            onMouseEnter={(e) => {
              if (!loading) {
                e.currentTarget.style.backgroundColor = brandSettings.secondary_color;
              }
            }}
            onMouseLeave={(e) => {
              if (!loading) {
                e.currentTarget.style.backgroundColor = brandSettings.primary_color;
              }
            }}
          >
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Please wait...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
