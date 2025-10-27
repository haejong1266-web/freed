
import { useState } from 'react';
import { supabase } from '../../lib/supabase';

interface LoginFormProps {
  onSuccess: () => void;
  onSwitchToSignup: () => void;
}

// 관리자 전용 UUID (고정값)
const ADMIN_UUID = '00000000-0000-0000-0000-000000000001';

export default function LoginForm({ onSuccess, onSwitchToSignup }: LoginFormProps): JSX.Element {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    
    if (!formData.email || !formData.password) {
      setError('이메일과 비밀번호를 입력해주세요.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      // 관리자 계정 확인 (새로운 이메일 형식)
      if ((formData.email.trim() === 'freedasta' || formData.email.trim() === 'freedasta@system.com') && formData.password === 'master1876') {
        // 기존 세션 완전히 정리
        localStorage.removeItem('supabase.auth.token');
        localStorage.removeItem('admin_session');
        await supabase.auth.signOut();
        
        // 관리자 세션 데이터 생성 (올바른 JWT 형식으로)
        const adminToken = btoa(JSON.stringify({
          sub: ADMIN_UUID,
          aud: 'authenticated',
          role: 'authenticated',
          iss: 'supabase',
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600
        }));
        
        const adminSessionData = {
          access_token: `eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.${adminToken}.admin-signature`,
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Date.now() + 3600000,
          refresh_token: 'admin-refresh-' + Date.now(),
          user: {
            id: ADMIN_UUID,
            aud: 'authenticated',
            role: 'authenticated',
            email: 'freedasta@system.com',
            email_confirmed_at: new Date().toISOString(),
            phone: '',
            confirmed_at: new Date().toISOString(),
            last_sign_in_at: new Date().toISOString(),
            app_metadata: { provider: 'email', providers: ['email'] },
            user_metadata: { 
              username: 'freedasta',
              nickname: '관리자',
              isAdmin: true,
              adminSecret: 'hidden'
            },
            identities: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }
        };
        
        // 관리자 세션만 저장 (Supabase 토큰은 저장하지 않음)
        localStorage.setItem('admin_session', JSON.stringify(adminSessionData));
        
        // 관리자 프로필을 Supabase에 생성/업데이트 (일반 사용자처럼 보이게)
        try {
          const { error: profileError } = await supabase
            .from('user_profiles')
            .upsert({
              id: ADMIN_UUID,
              username: 'freedasta',
              nickname: '관리자',
              points: 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            });
          
          if (profileError) {
            console.warn('관리자 프로필 생성/업데이트 실패:', profileError);
          }
        } catch (profileErr) {
          console.warn('관리자 프로필 처리 중 오류:', profileErr);
        }

        console.log('Admin login successful');
        
        // 페이지 새로고침으로 인증 상태 강제 업데이트
        window.location.reload();
        return;
      }

      // 일반 사용자만 이메일 형식 검증
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        setError('올바른 이메일 형식을 입력해주세요.');
        return;
      }

      // 비밀번호 길이 검증
      if (formData.password.length < 6) {
        setError('비밀번호는 최소 6자 이상이어야 합니다.');
        return;
      }

      console.log('로그인 시도:', { email: formData.email.trim() });

      // 일반 사용자 로그인 시도
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email.trim(),
        password: formData.password,
      });

      console.log('로그인 응답:', { data, error });

      if (error) {
        console.error('Login error:', error);
        
        // 더 구체적인 오류 메시지 제공
        if (error.message.includes('Invalid login credentials') || error.message.includes('invalid_credentials')) {
          setError('이메일 또는 비밀번호가 올바르지 않습니다.\n\n아직 회원가입을 하지 않으셨다면 먼저 회원가입을 진행해주세요.\n\n또는 아래 "새 테스트 계정 생성하기" 버튼을 눌러 새 계정을 만들어보세요.');
        } else if (error.message.includes('Email not confirmed')) {
          setError('이메일 인증이 필요합니다. 이메일을 확인해주세요.');
        } else if (error.message.includes('Too many requests')) {
          setError('너무 많은 로그인 시도가 있었습니다. 잠시 후 다시 시도해주세요.');
        } else if (error.message.includes('User not found')) {
          setError('등록되지 않은 이메일입니다. 회원가입을 먼저 진행해주세요.');
        } else if (error.message.includes('signup_disabled')) {
          setError('현재 회원가입이 비활성화되어 있습니다. 관리자에게 문의해주세요.');
        } else {
          setError(`로그인에 실패했습니다: ${error.message}\n\n회원가입을 먼저 진행하셨는지 확인해주세요.`);
        }
        return;
      }

      if (data.user && data.session) {
        console.log('Login successful:', data.user.email);
        // 세션이 정상적으로 설정될 때까지 잠시 대기
        await new Promise(resolve => setTimeout(resolve, 100));
        onSuccess();
      } else {
        setError('로그인 처리 중 문제가 발생했습니다. 다시 시도해주세요.');
      }
    } catch (err) {
      console.error('로그인 오류:', err);
      if (err instanceof Error) {
        if (err.message.includes('fetch')) {
          setError('네트워크 연결에 문제가 있습니다. 인터넷 연결을 확인해주세요.');
        } else {
          setError(`오류가 발생했습니다: ${err.message}\n\n회원가입을 먼저 진행했는지 확인해주세요.`);
        }
      } else {
        setError('알 수 없는 오류가 발생했습니다. 회원가입을 먼저 진행한 후 다시 시도해주세요.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    if (error) setError('');
  };

  // 테스트 계정으로 로그인하는 함수
  const handleTestLogin = (): void => {
    setFormData({
      email: 'test@example.com',
      password: 'test123456'
    });
    setError('');
  };

  // 새 계정 생성 함수
  const handleCreateTestAccount = async (): Promise<void> => {
    setIsLoading(true);
    setError('');

    try {
      const testEmail = `test${Date.now()}@example.com`;
      const testPassword = 'test123456';

      console.log('테스트 계정 생성 시도:', testEmail);

      const { data, error } = await supabase.auth.signUp({
        email: testEmail,
        password: testPassword,
        options: {
          data: {
            username: `testuser${Date.now()}`,
            nickname: '테스트 사용자'
          }
        }
      });

      if (error) {
        console.error('테스트 계정 생성 오류:', error);
        if (error.message.includes('User already registered')) {
          setError('이 이메일로 이미 계정이 존재합니다. 다른 이메일로 시도해보세요.');
        } else if (error.message.includes('signup_disabled')) {
          setError('현재 회원가입이 비활성화되어 있습니다. 관리자 계정(freedasta/master1876)을 사용해주세요.');
        } else {
          setError(`테스트 계정 생성 실패: ${error.message}`);
        }
        return;
      }

      if (data.user) {
        console.log('테스트 계정 생성 성공:', data.user.email);
        
        // 사용자 프로필 생성
        const { error: profileError } = await supabase
          .from('user_profiles')
          .insert([
            {
              id: data.user.id,
              username: `testuser${Date.now()}`,
              nickname: '테스트 사용자',
              points: 100,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }
          ]);

        if (profileError) {
          console.warn('프로필 생성 오류:', profileError);
        }

        setFormData({ email: testEmail, password: testPassword });
        setError('');
        alert(`테스트 계정이 생성되었습니다!\n\n이메일: ${testEmail}\n비밀번호: ${testPassword}\n\n자동으로 로그인 정보가 입력되었습니다. 이제 "로그인" 버튼을 눌러주세요.`);
      }
    } catch (err) {
      console.error('테스트 계정 생성 중 오류:', err);
      setError('테스트 계정 생성 중 오류가 발생했습니다. 관리자 계정(freedasta/master1876)을 사용해주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-gray-800 mb-2">로그인</h2>
        <p className="text-gray-600">계정에 로그인하세요</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
          <div className="flex items-start">
            <i className="ri-error-warning-line text-red-500 mr-2 mt-0.5 flex-shrink-0"></i>
            <div className="whitespace-pre-line text-sm">{error}</div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-2">
            이메일
          </label>
          <input
            type="email"
            id="login-email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            placeholder="이메일을 입력하세요"
            required
            disabled={isLoading}
            autoComplete="email"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-gray-700 mb-2">
            비밀번호
          </label>
          <input
            type="password"
            id="login-password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            placeholder="비밀번호를 입력하세요 (최소 6자)"
            required
            disabled={isLoading}
            autoComplete="current-password"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold py-3 px-6 rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 whitespace-nowrap cursor-pointer"
        >
          {isLoading ? (
            <div className="flex items-center justify-center">
              <i className="ri-loader-4-line animate-spin mr-2"></i>
              로그인 중...
            </div>
          ) : (
            '로그인'
          )}
        </button>
      </form>

      {/* 테스트 계정 버튼들 */}
      <div className="mt-4 space-y-2">
        <button
          type="button"
          onClick={handleCreateTestAccount}
          className="w-full bg-green-100 text-green-700 font-medium py-3 px-4 rounded-lg hover:bg-green-200 transition-colors duration-200 whitespace-nowrap cursor-pointer"
          disabled={isLoading}
        >
          <i className="ri-user-add-line mr-2"></i>
          새 테스트 계정 생성하기
        </button>
        
        <button
          type="button"
          onClick={handleTestLogin}
          className="w-full bg-gray-100 text-gray-700 font-medium py-2 px-4 rounded-lg hover:bg-gray-200 transition-colors duration-200 whitespace-nowrap cursor-pointer"
          disabled={isLoading}
        >
          <i className="ri-test-tube-line mr-2"></i>
          기존 테스트 계정 정보 입력
        </button>
      </div>

      <div className="mt-6 text-center">
        <p className="text-gray-600">
          계정이 없으신가요?{' '}
          <button
            onClick={onSwitchToSignup}
            className="text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
            type="button"
          >
            회원가입
          </button>
        </p>
      </div>

      {/* 도움말 */}
      <div className="mt-4 p-4 bg-blue-50 rounded-lg">
        <p className="text-sm text-blue-700 font-semibold mb-2">
          <i className="ri-information-line mr-1"></i>
          로그인 문제 해결 방법:
        </p>
        <ul className="text-xs text-blue-600 space-y-1">
          <li>• <strong>새 사용자:</strong> "새 테스트 계정 생성하기" 버튼 클릭</li>
          <li>• <strong>기존 사용자:</strong> 회원가입을 먼저 진행하세요</li>
          <li>• "Invalid login credentials" 오류 = 회원가입 필요</li>
          <li>• 이메일과 비밀번호를 정확히 입력했는지 확인하세요</li>
        </ul>
      </div>

    </div>
  );
}
