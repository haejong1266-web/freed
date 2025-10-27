
import { useState } from 'react';
import { supabase } from '../../lib/supabase';

interface SignupFormProps {
  onSuccess: () => void;
  onSwitchToLogin: () => void;
}

export default function SignupForm({ onSuccess, onSwitchToLogin }: SignupFormProps): JSX.Element {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    username: '',
    nickname: ''
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    
    // 유효성 검사
    if (!formData.email || !formData.password || !formData.username || !formData.nickname) {
      setError('모든 필드를 입력해주세요.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('비밀번호가 일치하지 않습니다.');
      return;
    }

    if (formData.password.length < 6) {
      setError('비밀번호는 6자 이상이어야 합니다.');
      return;
    }

    if (formData.username.length < 3) {
      setError('아이디는 3자 이상이어야 합니다.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      // 기존 세션 정리
      await supabase.auth.signOut();
      
      // 먼저 아이디 중복 체크
      const { data: existingUser, error: checkError } = await supabase
        .from('user_profiles')
        .select('username')
        .eq('username', formData.username.trim())
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingUser) {
        setError('이미 사용 중인 아이디입니다.');
        return;
      }

      // 회원가입
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email.trim(),
        password: formData.password,
      });

      if (authError) {
        console.error('Signup error:', authError);
        if (authError.message.includes('User already registered')) {
          setError('이미 등록된 이메일입니다. 로그인을 시도해보세요.');
        } else if (authError.message.includes('Password should be at least 6 characters')) {
          setError('비밀번호는 6자 이상이어야 합니다.');
        } else if (authError.message.includes('Unable to validate email address')) {
          setError('유효하지 않은 이메일 주소입니다.');
        } else if (authError.message.includes('signup_disabled')) {
          setError('현재 회원가입이 비활성화되어 있습니다. 관리자에게 문의해주세요.');
        } else {
          setError(`회원가입에 실패했습니다: ${authError.message}`);
        }
        return;
      }

      if (!authData.user) {
        setError('회원가입에 실패했습니다.');
        return;
      }

      // 사용자 프로필 생성
      const { error: profileError } = await supabase
        .from('user_profiles')
        .insert([
          {
            id: authData.user.id,
            username: formData.username.trim(),
            nickname: formData.nickname.trim(),
            points: 100,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }
        ]);

      if (profileError) {
        console.error('Profile creation error:', profileError);
        if (profileError.message.includes('duplicate key value violates unique constraint')) {
          setError('이미 사용 중인 아이디입니다.');
        } else {
          setError('프로필 생성에 실패했습니다.');
        }
        return;
      }

      console.log('Signup successful:', authData.user.email);
      // 세션이 정상적으로 설정될 때까지 잠시 대기
      await new Promise(resolve => setTimeout(resolve, 100));
      onSuccess();
    } catch (err) {
      console.error('회원가입 오류:', err);
      setError('회원가입 중 오류가 발생했습니다.');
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

  return (
    <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-gray-800 mb-2">회원가입</h2>
        <p className="text-gray-600">새 계정을 만드세요</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-gray-700 mb-2">
            이메일
          </label>
          <input
            type="email"
            id="signup-email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            placeholder="example@email.com"
            required
            disabled={isLoading}
            autoComplete="email"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="signup-username" className="block text-sm font-medium text-gray-700 mb-2">
              아이디
            </label>
            <input
              type="text"
              id="signup-username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              placeholder="아이디"
              required
              minLength={3}
              maxLength={20}
              disabled={isLoading}
              autoComplete="username"
            />
          </div>
          <div>
            <label htmlFor="signup-nickname" className="block text-sm font-medium text-gray-700 mb-2">
              닉네임
            </label>
            <input
              type="text"
              id="signup-nickname"
              name="nickname"
              value={formData.nickname}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              placeholder="닉네임"
              required
              maxLength={20}
              disabled={isLoading}
              autoComplete="name"
            />
          </div>
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-sm font-medium text-gray-700 mb-2">
            비밀번호
          </label>
          <input
            type="password"
            id="signup-password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            placeholder="6자 이상 입력하세요"
            required
            minLength={6}
            disabled={isLoading}
            autoComplete="new-password"
          />
        </div>

        <div>
          <label htmlFor="signup-confirm-password" className="block text-sm font-medium text-gray-700 mb-2">
            비밀번호 확인
          </label>
          <input
            type="password"
            id="signup-confirm-password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            className="w_full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            placeholder="비밀번호를 다시 입력하세요"
            required
            disabled={isLoading}
            autoComplete="new-password"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-gradient-to-r from-green-600 to-blue-600 text-white font-semibold py-3 px-6 rounded-lg hover:from-green-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 whitespace-nowrap cursor-pointer"
        >
          {isLoading ? '회원가입 중...' : '회원가입 (100포인트 지급!)'}
        </button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-gray-600">
          이미 계정이 있으신가요?{' '}
          <button
            onClick={onSwitchToLogin}
            className="text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
            type="button"
          >
            로그인
          </button>
        </p>
      </div>

      {/* 도움말 */}
      <div className="mt-4 p-4 bg-green-50 rounded-lg">
        <p className="text-sm text-green-700 font-semibold mb-2">
          <i className="ri-information-line mr-1"></i>
          회원가입 안내:
        </p>
        <ul className="text-xs text-green-600 space-y-1">
          <li>• 회원가입 시 100포인트가 지급됩니다</li>
          <li>• 이메일은 실제 사용 가능한 주소를 입력해주세요</li>
          <li>• 비밀번호는 6자 이상으로 설정해주세요</li>
          <li>• 아이디와 닉네임은 나중에 변경할 수 있습니다</li>
        </ul>
      </div>

    </div>
  );
}
