
import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import ProfileSetup from './ProfileSetup';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface Room {
  id: string;
  name: string;
  password: string | null;
  owner_id: string;
  vice_owner_id?: string;
  max_participants: number;
}

interface ParticipantActionsModalProps {
  participant: Participant;
  onKick: () => void;
  onToggleBan: () => void;
  onForceProfileUpdate: (participantId: string, nickname: string, profileImage: string) => void;
  onSetViceOwner: () => void;
  onRemoveViceOwner: () => void;
  onClose: () => void;
  room: Room | null;
  roomId: string;
  participants: Participant[];
  currentUser: User | null;
  isOwner: boolean;
  isViceOwner: boolean;
}

const ParticipantActionsModal = ({
  participant,
  onKick,
  onToggleBan,
  onForceProfileUpdate,
  onSetViceOwner,
  onRemoveViceOwner,
  onClose,
  room,
  isOwner,
  isViceOwner,
}: ParticipantActionsModalProps) => {
  const [showProfileEdit, setShowProfileEdit] = useState(false);

  const handleProfileUpdate = (nickname: string, profileImage: string) => {
    if (!nickname && !profileImage) {
      // 취소된 경우
      setShowProfileEdit(false);
      return;
    }
    
    onForceProfileUpdate(participant.id, nickname, profileImage);
    setShowProfileEdit(false);
    onClose();
  };

  const isParticipantOwner = participant.user_id === room?.owner_id;
  const isParticipantViceOwner = participant.user_id === room?.vice_owner_id;

  const handleSetViceOwner = () => {
    if (!participant || !onSetViceOwner) return;
    
    // 이미 부방장인지 확인
    const isAlreadyViceOwner = room?.vice_owner_ids?.includes(participant.user_id) || 
                               participant.user_id === room?.vice_owner_id;
    
    if (isAlreadyViceOwner) {
      alert('이미 부방장으로 설정된 사용자입니다.');
      return;
    }
    
    const confirmed = confirm(`${participant.nickname}님을 부방장으로 지정하시겠습니까?`);
    if (confirmed) {
      onSetViceOwner();
    }
  };

  const handleRemoveViceOwner = () => {
    if (!participant || !onRemoveViceOwner) return;
    
    const confirmed = confirm(`${participant.nickname}님의 부방장을 해제하시겠습니까?`);
    if (confirmed) {
      onRemoveViceOwner(participant.user_id);
    }
  };

  // 현재 참가자가 부방장인지 확인
  const isCurrentlyViceOwner = room?.vice_owner_ids?.includes(participant.user_id) || 
                               participant.user_id === room?.vice_owner_id;

  // 프로필 수정 모달이 열려있는 경우
  if (showProfileEdit) {
    return (
      <ProfileSetup
        onComplete={handleProfileUpdate}
        initialNickname={participant.nickname}
        initialProfileImage={participant.profile_image}
        isUpdate={true}
        participantId={participant.id}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-4 md:p-6 max-w-md w-full mx-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold">참가자 관리</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        <div className="flex items-center space-x-3 mb-6">
          <img
            src={participant.profile_image}
            alt={participant.nickname}
            className="w-12 h-12 rounded-full object-cover"
          />
          <div>
            <h3 className="font-medium">{participant.nickname}</h3>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              {isParticipantOwner && (
                <span className="flex items-center">
                  <i className="ri-vip-crown-fill text-yellow-500 mr-1"></i>
                  방장
                </span>
              )}
              {isParticipantViceOwner && (
                <span className="flex items-center">
                  <i className="ri-shield-star-fill text-blue-500 mr-1"></i>
                  부방장
                </span>
              )}
              {participant.is_banned && (
                <span className="text-red-500">채팅 금지</span>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {/* 프로필 수정 */}
          <button
            onClick={() => setShowProfileEdit(true)}
            className="w-full flex items-center justify-center space-x-2 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
            type="button"
          >
            <i className="ri-edit-line text-gray-600"></i>
            <span>프로필 수정</span>
          </button>

          {/* 채팅 금지/허용 */}
          <button
            onClick={onToggleBan}
            className={`w-full flex items-center justify-center space-x-2 py-3 rounded-lg transition-colors cursor-pointer ${
              participant.is_banned
                ? 'bg-green-50 text-green-700 hover:bg-green-100'
                : 'bg-red-50 text-red-700 hover:bg-red-100'
            }`}
            type="button"
          >
            <i className={participant.is_banned ? 'ri-chat-1-line' : 'ri-chat-off-line'}></i>
            <span>{participant.is_banned ? '채팅 허용' : '채팅 금지'}</span>
          </button>

          {/* 부방장 관리 - 방장만 가능 */}
          {isOwner && participant.user_id !== room?.owner_id && (
            <div className="border-t pt-4">
              <h4 className="font-medium text-gray-800 mb-3">부방장 관리</h4>
              <div className="space-y-2">
                {!isCurrentlyViceOwner ? (
                  <button
                    onClick={handleSetViceOwner}
                    className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                    type="button"
                  >
                    🛡️ 부방장으로 지정
                  </button>
                ) : (
                  <button
                    onClick={handleRemoveViceOwner}
                    className="w-full bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                    type="button"
                  >
                    🛡️ 부방장 해제
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {isCurrentlyViceOwner 
                  ? '이 사용자는 현재 부방장입니다' 
                  : '부방장은 여러 명 지정할 수 있습니다'
                }
              </p>
            </div>
          )}

          {/* 강퇴 (방장이 아닌 경우만) */}
          {!isParticipantOwner && (
            <button
              onClick={onKick}
              className="w-full flex items-center justify-center space-x-2 py-3 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
              type="button"
            >
              <i className="ri-logout-box-line"></i>
              <span>강퇴</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParticipantActionsModal;
