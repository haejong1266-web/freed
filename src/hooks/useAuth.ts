
import React, { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

// 관리자 전용 UUID (고정값)
const ADMIN_UUID = '00000000-0000-0000-0000-000000000001';

export function AuthProvider({ children }: AuthProviderProps): JSX.Element {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  // 관리자 계정 확인 (은밀하게)
  const checkAdminStatus = (userObject: User | null): boolean => {
    if (!userObject) return false;
    
    // 관리자 세션 확인
    const adminSession = localStorage.getItem('admin_session');
    if (adminSession) {
      try {
        const adminData = JSON.parse(adminSession);
        return adminData.user?.user_metadata?.isAdmin === true && adminData.user?.id === ADMIN_UUID;
      } catch {
        return false;
      }
    }
    
    return false;
  };

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async (): Promise<void> => {
      try {
        // 관리자 세션 확인
        const adminSession = localStorage.getItem('admin_session');
        if (adminSession) {
          try {
            const adminData = JSON.parse(adminSession);
            if (adminData.user && adminData.user.id === ADMIN_UUID) {
              if (isMounted) {
                setUser(adminData.user);
                setIsAdmin(true);
                setLoading(false);
              }
              return;
            }
          } catch {
            localStorage.removeItem('admin_session');
          }
        }

        // 일반 사용자 세션 복구 시도
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          console.warn('Session error:', sessionError);
        }

        if (isMounted) {
          setUser(session?.user ?? null);
          setIsAdmin(checkAdminStatus(session?.user ?? null));
          setLoading(false);
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
        if (isMounted) {
          setUser(null);
          setIsAdmin(false);
          setLoading(false);
        }
      }
    };

    void initializeAuth();

    // 인증 상태 변화 감지
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state changed:', event, session?.user?.email);
        
        // 관리자 세션이 있는 경우 일반 세션 변화 무시
        const adminSession = localStorage.getItem('admin_session');
        if (adminSession) {
          return;
        }
        
        if (isMounted) {
          setUser(session?.user ?? null);
          setIsAdmin(checkAdminStatus(session?.user ?? null));
          setLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async (): Promise<void> => {
    try {
      setLoading(true);
      
      // 관리자 세션 정리
      localStorage.removeItem('admin_session');
      
      // 일반 사용자 로그아웃
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Error signing out:', error);
        throw error;
      }
      
      setUser(null);
      setIsAdmin(false);
    } catch (err) {
      console.error('Sign-out error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return React.createElement(
    AuthContext.Provider,
    { value: { user, loading, isAdmin, signOut } },
    children
  );
}
