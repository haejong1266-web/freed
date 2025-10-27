

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { User } from '@supabase/supabase-js';

interface UserProfileData {
  username: string;
  nickname: string;
  profile_image?: string;
  points: number;
  created_at: string;
}

interface UserProfileProps {
  user: User;
  onLogout: () => void;
}

export default function UserProfile({ user, onLogout }: UserProfileProps): JSX.Element {
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editData, setEditData] = useState<{ nickname: string; profile_image: string }>({ 
    nickname: '', 
    profile_image: '' 
  });
  const [uploadedImage, setUploadedImage] = useState<string>('');
  const [useUploadedImage, setUseUploadedImage] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  // 관리자 확인
  const isAdmin = user?.id === '00000000-0000-0000-0000-000000000001';

  // 기본 프로필 이미지들
  const profileImages = [
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile1&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20cat%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile2&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20dog%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile3&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20bear%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile4&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20robot%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile5&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20alien%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile6&orientation=squarish'
  ];

  // 컴포넌트 마운트 시 프로필 로드
  useEffect(() => {
    void fetchProfile();
  }, []);

  // 사용자가 변경될 때도 프로필 다시 로드
  useEffect(() => {
    if (user?.id) {
      void fetchProfile();
    }
  }, [user?.id]);

  const fetchProfile = async (): Promise<void> => {
    try {
      setIsLoading(true);
      
      if (isAdmin) {
        // 관리자인 경우 고정 프로필 사용
        const adminProfile = {
          username: 'freedasta',
          nickname: '관리자',
          profile_image: 'https://readdy.ai/api/search-image?query=professional%20business%20administrator%20manager%20avatar%20character%20profile%20picture%20with%20simple%20background%20confident%20friendly%20face%20round%20circle%20shape%20modern%20minimalist%20design%20office%20formal&width=100&height=100&seq=admin1&orientation=squarish',
          points: 0,
          created_at: new Date().toISOString()
        };
        setProfile(adminProfile);
        setEditData({ 
          nickname: adminProfile.nickname,
          profile_image: adminProfile.profile_image 
        });
        setIsLoading(false);
        return;
      }

      console.log('🔍 프로필 로드 시작 - 사용자 ID:', user.id);

      // 일반 사용자 프로필 로드
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      console.log('📊 프로필 로드 결과:', { data, error });

      if (error) {
        console.error('❌ 프로필 로드 실패:', error);
        // 프로필이 없는 경우 기본 프로필 생성
        if (error.code === 'PGRST116') {
          const userEmail = user?.email || '';
          const username = userEmail.split('@')[0] || 'user';
          const defaultProfileImage = profileImages[0];
          
          console.log('🆕 새 프로필 생성 시도...');
          
          const { data: newProfile, error: createError } = await supabase
            .from('user_profiles')
            .insert({
              id: user.id,
              username: username,
              nickname: username,
              profile_image: defaultProfileImage,
              points: 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .select('*')
            .single();

          if (createError) {
            console.error('❌ 프로필 생성 실패:', createError);
            throw createError;
          }
          
          console.log('✅ 새 프로필 생성 성공:', newProfile);
          setProfile(newProfile);
          setEditData({ 
            nickname: newProfile.nickname,
            profile_image: newProfile.profile_image || defaultProfileImage
          });
        } else {
          throw error;
        }
      } else {
        console.log('✅ 프로필 로드 성공:', data);
        
        // profile_image가 null인 경우 기본 이미지 설정
        const profileImage = data.profile_image || profileImages[0];
        
        // 만약 profile_image가 null이었다면 기본 이미지로 업데이트
        if (!data.profile_image) {
          console.log('🔄 profile_image가 null이므로 기본 이미지로 업데이트...');
          const { error: updateError } = await supabase
            .from('user_profiles')
            .update({ 
              profile_image: profileImages[0],
              updated_at: new Date().toISOString()
            })
            .eq('id', user.id);
            
          if (updateError) {
            console.error('❌ 기본 이미지 설정 실패:', updateError);
          } else {
            console.log('✅ 기본 이미지 설정 완료');
          }
        }
        
        setProfile({
          ...data,
          profile_image: profileImage
        });
        setEditData({ 
          nickname: data.nickname,
          profile_image: profileImage
        });
        
        // 기존 이미지가 업로드된 이미지인지 확인
        if (profileImage && !profileImages.includes(profileImage)) {
          setUploadedImage(profileImage);
          setUseUploadedImage(true);
        } else {
          setUploadedImage('');
          setUseUploadedImage(false);
        }
      }
    } catch (err) {
      console.error('💥 프로필 처리 실패:', err);
      setError('프로필을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async (): Promise<void> => {
    try {
      setIsLoading(true);
      
      if (isAdmin) {
        // 관리자 세션 정리
        localStorage.removeItem('admin_session');
        localStorage.removeItem('supabase.auth.token');
      } else {
        await supabase.auth.signOut();
      }
      
      onLogout();
    } catch (err) {
      console.error('로그아웃 오류:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB 제한
        setError('파일 크기는 5MB 이하여야 합니다.');
        return;
      }

      if (!file.type.startsWith('image/')) {
        setError('이미지 파일만 업로드 가능합니다.');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        console.log('📸 이미지 업로드 완료');
        setUploadedImage(result);
        setUseUploadedImage(true);
        setEditData(prev => ({ ...prev, profile_image: result }));
        setError('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileImageSelect = (image: string) => {
    console.log('🖼️ 기본 이미지 선택:', image);
    setEditData(prev => ({ ...prev, profile_image: image }));
    setUseUploadedImage(false);
    setUploadedImage('');
  };

  const getCurrentProfileImage = () => {
    if (useUploadedImage && uploadedImage) {
      return uploadedImage;
    }
    return editData.profile_image || profileImages[0];
  };

  const handleUpdateProfile = async (): Promise<void> => {
    if (!editData.nickname.trim()) {
      setError('닉네임을 입력해주세요.');
      return;
    }

    try {
      setIsLoading(true);
      setError('');
      
      if (isAdmin) {
        // 관리자 프로필 업데이트 (로컬에서만)
        const updatedProfile = {
          ...profile!,
          nickname: editData.nickname.trim(),
          profile_image: getCurrentProfileImage()
        };
        setProfile(updatedProfile);
        setIsEditing(false);
        setIsLoading(false);
        return;
      }

      const finalProfileImage = getCurrentProfileImage();
      
      const updateData = {
        nickname: editData.nickname.trim(),
        profile_image: finalProfileImage,
        updated_at: new Date().toISOString()
      };

      console.log('💾 업데이트 시작 - 데이터:', updateData);
      console.log('🎯 업데이트 대상 사용자 ID:', user.id);

      // 먼저 현재 데이터 확인
      const { data: currentData } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      console.log('📋 업데이트 전 현재 데이터:', currentData);

      // 업데이트 실행
      const { data: updatedData, error } = await supabase
        .from('user_profiles')
        .update(updateData)
        .eq('id', user.id)
        .select('*')
        .single();

      if (error) {
        console.error('❌ 업데이트 오류:', error);
        throw error;
      }

      console.log('✅ 업데이트 성공 - 결과:', updatedData);

      // 업데이트 후 다시 한번 확인
      const { data: verifyData } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      console.log('🔍 업데이트 후 검증 데이터:', verifyData);

      // 상태 즉시 업데이트
      setProfile(updatedData);
      setEditData({ 
        nickname: updatedData.nickname,
        profile_image: updatedData.profile_image || profileImages[0]
      });
      
      // 편집 상태 정리
      setIsEditing(false);
      setUploadedImage('');
      setUseUploadedImage(false);
      setError('');
      
      console.log('🎉 프로필 업데이트 완료!');
      
    } catch (err) {
      console.error('💥 프로필 업데이트 실패:', err);
      setError('프로필 업데이트에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEdit = (): void => {
    setIsEditing(false);
    setEditData({ 
      nickname: profile?.nickname || '',
      profile_image: profile?.profile_image || profileImages[0]
    });
    setUploadedImage('');
    setUseUploadedImage(false);
    setError('');
  };

  const handleStartEdit = (): void => {
    setIsEditing(true);
    setEditData({
      nickname: profile?.nickname || '',
      profile_image: profile?.profile_image || profileImages[0]
    });
    
    // 기존 이미지가 업로드된 이미지인지 확인
    if (profile?.profile_image && !profileImages.includes(profile.profile_image)) {
      setUploadedImage(profile.profile_image);
      setUseUploadedImage(true);
    } else {
      setUploadedImage('');
      setUseUploadedImage(false);
    }
    setError('');
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-6 w-full max-w-md">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-gray-600">프로필 로딩 중...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-6 w-full max-w-md">
        <div className="text-center text-red-600">
          프로필을 불러올 수 없습니다.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-3 overflow-hidden">
          {profile.profile_image ? (
            <img 
              src={profile.profile_image} 
              alt="프로필"
              className="w-full h-full object-cover"
            />
          ) : (
            <i className="ri-user-line text-2xl text-white"></i>
          )}
        </div>
        <h2 className="text-2xl font-bold text-gray-800">마이 프로필</h2>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">아이디</span>
          </div>
          <div className="text-lg font-semibold text-gray-800">@{profile.username}</div>
        </div>

        {/* 프로필 이미지 편집 */}
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">프로필 사진</span>
            {!isEditing && (
              <button
                onClick={handleStartEdit}
                className="text-blue-600 hover:text-blue-700 text-sm cursor-pointer"
                type="button"
              >
                <i className="ri-edit-line mr-1"></i>편집
              </button>
            )}
          </div>
          
          {isEditing ? (
            <div className="space-y-4">
              {/* 현재 선택된 이미지 미리보기 */}
              <div className="flex justify-center">
                <div className="w-20 h-20 rounded-full overflow-hidden border-3 border-blue-500">
                  <img 
                    src={getCurrentProfileImage()} 
                    alt="선택된 프로필"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* 사진 업로드 버튼 */}
              <div>
                <label className="block w-full">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <div className="w-full bg-green-50 border-2 border-dashed border-green-300 rounded-lg p-3 text-center hover:bg-green-100 cursor-pointer transition-colors">
                    <i className="ri-upload-cloud-line text-xl text-green-600 mb-1 block"></i>
                    <p className="text-sm text-green-700 font-medium">갤러리에서 선택</p>
                  </div>
                </label>
              </div>

              {/* 기본 프로필 이미지 선택 */}
              <div>
                <p className="text-sm text-gray-600 mb-2">기본 이미지 선택:</p>
                <div className="grid grid-cols-3 gap-2">
                  {profileImages.map((image, index) => (
                    <button
                      key={index}
                      onClick={() => handleProfileImageSelect(image)}
                      className={`w-12 h-12 rounded-full overflow-hidden border-2 transition-all ${
                        !useUploadedImage && editData.profile_image === image ? 'border-blue-500 scale-110' : 'border-gray-200 hover:border-gray-300'
                      }`}
                      type="button"
                    >
                      <img 
                        src={image} 
                        alt={`프로필 ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full overflow-hidden">
                <img 
                  src={profile.profile_image || profileImages[0]} 
                  alt="프로필"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}
        </div>

        {/* 닉네임 편집 */}
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">닉네임</span>
            {!isEditing && (
              <button
                onClick={handleStartEdit}
                className="text-blue-600 hover:text-blue-700 text-sm cursor-pointer"
                type="button"
              >
                <i className="ri-edit-line mr-1"></i>편집
              </button>
            )}
          </div>
          {isEditing ? (
            <div className="space-y-3">
              <input
                type="text"
                value={editData.nickname}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditData(prev => ({ ...prev, nickname: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                maxLength={20}
                placeholder="닉네임을 입력하세요"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleUpdateProfile}
                  disabled={isLoading}
                  className={`flex-1 px-3 py-2 rounded-lg text-sm cursor-pointer whitespace-nowrap ${
                    isLoading 
                      ? 'bg-gray-400 text-white cursor-not-allowed' 
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                  type="button"
                >
                  {isLoading ? '저장 중...' : '수정 완료'}
                </button>
                <button
                  onClick={handleCancelEdit}
                  disabled={isLoading}
                  className="flex-1 px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 text-sm cursor-pointer whitespace-nowrap"
                  type="button"
                >
                  취소
                </button>
              </div>
            </div>
          ) : (
            <div className="text-lg font-semibold text-gray-800">{profile.nickname}</div>
          )}
        </div>

        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">보유 포인트</span>
            <i className="ri-coin-line text-yellow-600"></i>
          </div>
          <div className="text-2xl font-bold text-yellow-700">{profile.points.toLocaleString()}P</div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">이메일</span>
          </div>
          <div className="text-lg text-gray-800">{isAdmin ? 'freedasta@system.local' : user.email}</div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">가입일</span>
          </div>
          <div className="text-lg text-gray-800">
            {new Date(profile.created_at).toLocaleDateString('ko-KR')}
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          type="button"
        >
          <i className="ri-logout-circle-line mr-2"></i>
          로그아웃
        </button>
      </div>
    </div>
  );
}

