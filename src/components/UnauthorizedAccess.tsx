import { ShieldAlert } from 'lucide-react';

interface UnauthorizedAccessProps {
  requiredRole?: string;
}

export function UnauthorizedAccess({ requiredRole = 'User' }: UnauthorizedAccessProps) {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center max-w-md">
        <ShieldAlert size={64} className="mx-auto text-red-500 mb-4" />
        <h2 className="text-2xl font-bold text-theme-primary mb-2">Access Denied</h2>
        <p className="text-gray-600 mb-1">
          You don't have permission to access this page.
        </p>
        <p className="text-sm text-gray-500">
          Required role: <span className="font-semibold">{requiredRole}</span>
        </p>
      </div>
    </div>
  );
}
