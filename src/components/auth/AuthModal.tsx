
import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import LoginForm from './LoginForm';
import SignupForm from './SignupForm';
import UserProfile from './UserProfile';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onAuthChange: () => void;
}

export default function AuthModal({ isOpen, onClose, user, onAuthChange }: AuthModalProps): JSX.Element | null {
  const [mode, setMode] = useState<'login' | 'signup'>('login');

  if (!isOpen) return null;

  const handleSuccess = (): void => {
    onAuthChange();
    onClose();
  };

  const handleLogout = (): void => {
    onAuthChange();
    onClose();
  };

  const handleClose = (): void => {
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="relative">
        <button
          onClick={handleClose}
          className="absolute -top-2 -right-2 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center text-gray-600 hover:text-gray-800 z-10 cursor-pointer"
          type="button"
        >
          <i className="ri-close-line"></i>
        </button>

        {user ? (
          <UserProfile user={user} onLogout={handleLogout} />
        ) : mode === 'login' ? (
          <LoginForm 
            onSuccess={handleSuccess}
            onSwitchToSignup={() => setMode('signup')}
          />
        ) : (
          <SignupForm 
            onSuccess={handleSuccess}
            onSwitchToLogin={() => setMode('login')}
          />
        )}
      </div>
    </div>
  );
}
