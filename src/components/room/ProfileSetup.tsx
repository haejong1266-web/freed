
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';

interface ProfileSetupProps {
  onComplete: (nickname: string, profileImage: string) => void;
  initialNickname?: string;
  initialProfileImage?: string;
  isUpdate?: boolean;
  participantId?: string;
  roomId?: string;
}

const ProfileSetup = ({
  onComplete,
  initialNickname = '',
  initialProfileImage = '',
  isUpdate = false,
  participantId,
  roomId
}: ProfileSetupProps) => {
  const { user, isAdmin } = useAuth();
  const [nickname, setNickname] = useState(initialNickname);
  const [profileImage, setProfileImage] = useState(
    initialProfileImage ||
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile1&orientation=squarish'
  );
  const [uploadedImage, setUploadedImage] = useState<string>('');
  const [useUploadedImage, setUseUploadedImage] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const profileImages = [
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile1&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20cat%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile2&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20dog%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile3&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20bear%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile4&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20robot%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile5&orientation=squarish',
    'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20alien%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=100&height=100&seq=profile6&orientation=squarish'
  ];

  // 관리자인 경우 기본값 설정
  useEffect(() => {
    if (isAdmin && !isUpdate && !initialNickname) {
      setNickname('관리자');
      setProfileImage('https://readdy.ai/api/search-image?query=professional%20business%20administrator%20manager%20avatar%20character%20profile%20picture%20with%20simple%20background%20confident%20friendly%20face%20round%20circle%20shape%20modern%20minimalist%20design%20office%20formal&width=100&height=100&seq=admin1&orientation=squarish');
    }
  }, [isAdmin, isUpdate, initialNickname]);

  // isUpdate가 true일 때 기존 이미지가 업로드된 이미지인지 확인
  useEffect(() => {
    if (isUpdate && initialProfileImage && !profileImages.includes(initialProfileImage)) {
      setUploadedImage(initialProfileImage);
      setUseUploadedImage(true);
    }
  }, [isUpdate, initialProfileImage]);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB 제한
        alert('파일 크기는 5MB 이하여야 합니다.');
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert('이미지 파일만 업로드 가능합니다.');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setUploadedImage(result);
        setUseUploadedImage(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileImageSelect = (image: string) => {
    setProfileImage(image);
    setUseUploadedImage(false);
  };

  const getCurrentProfileImage = () => {
    return useUploadedImage ? uploadedImage : profileImage;
  };

  const handleSubmit = async () => {
    if (nickname.trim() === '') {
      alert('닉네임을 입력해주세요.');
      return;
    }

    setIsLoading(true);

    try {
      if (isUpdate && participantId) {
        // 참가자 정보 업데이트
        const { error } = await supabase
          .from('room_participants')
          .update({
            nickname: nickname.trim(),
            profile_image: getCurrentProfileImage()
          })
          .eq('id', participantId);

        if (error) throw error;

        // 성공 메시지 표시
        setShowSuccess(true);
        
        // 1.5초 후 성공 메시지 숨기고 완료 처리
        setTimeout(() => {
          setShowSuccess(false);
          setIsLoading(false);
          // 업데이트 성공 후 상위 컴포넌트에 변경사항 전달
          onComplete(nickname.trim(), getCurrentProfileImage());
        }, 1500);

      } else {
        // 새 참가자 생성의 경우
        setIsLoading(false);
        onComplete(nickname.trim(), getCurrentProfileImage());
      }
    } catch (error) {
      console.error('프로필 업데이트 실패:', error);
      alert('프로필 업데이트에 실패했습니다.');
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    if (isUpdate) {
      // 수정 모드에서 취소 시 빈 값 전달
      onComplete('', '');
    }
  };

  // 성공 메시지 표시 중일 때
  if (showSuccess) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl w-full max-w-md p-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="ri-check-line text-3xl text-green-600"></i>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">수정이 완료되었습니다.</h3>
            <p className="text-gray-600">프로필 정보가 성공적으로 업데이트되었습니다.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-6 sm:p-8">
          <h2 className="text-xl sm:text-2xl font-bold text-center mb-6">
            {isUpdate ? '프로필 수정' : '프로필 설정'}
          </h2>
          
          <div className="mb-6">
            <label className="block text-sm font-medium mb-3">프로필 사진</label>
            
            {/* 현재 선택된 이미지 미리보기 */}
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 rounded-full overflow-hidden border-3 border-blue-500">
                <img 
                  src={getCurrentProfileImage()} 
                  alt="선택된 프로필"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* 사진 업로드 버튼 */}
            <div className="mb-4">
              <label className="block w-full">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <div className="w-full bg-green-50 border-2 border-dashed border-green-300 rounded-lg p-4 text-center hover-bg-green-100 cursor-pointer transition-colors">
                  <i className="ri-upload-cloud-line text-2xl text-green-600 mb-2 block"></i>
                  <p className="text-sm text-green-700 font-medium">내 사진 업로드</p>
                  <p className="text-xs text-green-600 mt-1">5MB 이하의 이미지 파일</p>
                </div>
              </label>
            </div>

            {/* 기본 프로필 이미지 선택 */}
            <div>
              <p className="text-sm text-gray-600 mb-3">또는 기본 이미지 선택:</p>
              <div className="grid grid-cols-3 gap-3">
                {profileImages.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => handleProfileImageSelect(image)}
                    className={`w-16 h-16 rounded-full overflow-hidden border-3 transition-all ${
                      !useUploadedImage && profileImage === image ? 'border-blue-500 scale-110' : 'border-gray-200 hover:border-gray-300'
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

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2">닉네임</label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="닉네임을 입력하세요"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-base"
              maxLength={10}
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={isLoading}
              className={`flex-1 py-3 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap text-base flex items-center justify-center ${
                isLoading 
                  ? 'bg-gray-400 text-white cursor-not-allowed' 
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
              type="button"
            >
              {isLoading ? (
                <>
                  <i className="ri-loader-4-line animate-spin mr-2"></i>
                  처리 중...
                </>
              ) : (
                isUpdate ? '수정 완료' : '설정 완료'
              )}
            </button>
            {isUpdate && (
              <button
                onClick={handleCancel}
                disabled={isLoading}
                className={`flex-1 py-3 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap text-base ${
                  isLoading 
                    ? 'bg-gray-300 text-gray-5 cursor-not-allowed' 
                    : 'bg-gray-500 text-white hover:bg-gray-600'
                }`}
                type="button"
              >
                취소
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSetup;
