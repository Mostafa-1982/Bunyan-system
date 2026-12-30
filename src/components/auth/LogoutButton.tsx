import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';

interface LogoutButtonProps {
  compact?: boolean;
  className?: string;
  onAfterLogout?: () => void;
}

export const LogoutButton: React.FC<LogoutButtonProps> = ({
  compact = false,
  className = '',
  onAfterLogout,
}) => {
  const { t, language, logout } = useApp();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isRtl = language === 'ar';

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      logout();
      onAfterLogout?.();
      setIsSigningOut(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isSigningOut}
      title={t.logout || (isRtl ? 'تسجيل الخروج' : 'Sign Out')}
      className={`flex items-center ${
        compact ? 'justify-center px-2' : 'justify-center gap-2 px-3.5'
      } py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-colors cursor-pointer disabled:opacity-60 ${className}`}
    >
      <LogOut className="w-4 h-4 shrink-0" />
      {!compact && <span>{t.logout || (isRtl ? 'تسجيل الخروج' : 'Sign Out')}</span>}
    </button>
  );
};
