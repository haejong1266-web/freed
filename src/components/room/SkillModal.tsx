
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface Room {
  id: string;
  skill_system_enabled?: boolean;
}

interface ParticipantSkill {
  id: string;
  skill_id: string;
  level: number;
  experience: number;
  last_used: string;
  skills: {
    id: string;
    name: string;
    description: string;
    image_url: string;
    skill_type: string;
    max_level: number;
    base_cooldown: number;
    mana_cost: number;
    damage_base: number;
    damage_scaling: number;
    effect_duration: number;
    effect_value: number;
    is_passive: boolean;
    unlock_level: number;
  };
}

interface SkillModalProps {
  roomId: string;
  participantId: string;
  room: Room | null;
  onClose: () => void;
  onSkillUse: () => void;
}

const SkillModal = ({
  roomId,
  participantId,
  room,
  onClose,
  onSkillUse,
}: SkillModalProps) => {
  const [participantSkills, setParticipantSkills] = useState<ParticipantSkill[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState<ParticipantSkill | null>(null);
  const [showSkillDetail, setShowSkillDetail] = useState(false);

  useEffect(() => {
    if (room?.skill_system_enabled) {
      fetchParticipantSkills();
    }
  }, [room?.skill_system_enabled]);

  const fetchParticipantSkills = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('participant_skills')
        .select(`
          *,
          skills:room_skills!participant_skills_skill_id_fkey (
            id,
            name,
            description,
            image_url,
            skill_type,
            max_level,
            base_cooldown,
            mana_cost,
            damage_base,
            damage_scaling,
            effect_duration,
            effect_value,
            is_passive,
            unlock_level
          )
        `)
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      if (error) throw error;
      console.log('SkillModal - 보유 스킬 데이터:', data); // 디버깅용 로그 추가
      setParticipantSkills(data || []);
    } catch (error) {
      console.error('스킬 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const useSkill = async (skill: ParticipantSkill) => {
    if (skill.skills.is_passive) {
      alert('패시브 스킬은 사용할 수 없습니다.');
      return;
    }

    // 쿨다운 체크
    const lastUsed = new Date(skill.last_used);
    const now = new Date();
    const cooldownMs = skill.skills.base_cooldown * 1000;
    const timeSinceLastUse = now.getTime() - lastUsed.getTime();

    if (timeSinceLastUse < cooldownMs) {
      const remainingSeconds = Math.ceil((cooldownMs - timeSinceLastUse) / 1000);
      alert(`스킬이 쿨다운 중입니다. ${remainingSeconds}초 후 사용 가능합니다.`);
      return;
    }

    try {
      // 스킬 사용 시간 업데이트
      const { error } = await supabase
        .from('participant_skills')
        .update({ 
          last_used: now.toISOString(),
          experience: skill.experience + 1 // 경험치 증가
        })
        .eq('id', skill.id);

      if (error) throw error;

      alert(`${skill.skills.name} 스킬을 사용했습니다!`);
      onSkillUse();
      fetchParticipantSkills();
    } catch (error) {
      console.error('스킬 사용 실패:', error);
      alert('스킬 사용에 실패했습니다.');
    }
  };

  const showSkillDetails = (skill: ParticipantSkill) => {
    setSelectedSkill(skill);
    setShowSkillDetail(true);
  };

  const getRemainingCooldown = (skill: ParticipantSkill) => {
    if (skill.skills.is_passive) return 0;
    
    const lastUsed = new Date(skill.last_used);
    const now = new Date();
    const cooldownMs = skill.skills.base_cooldown * 1000;
    const timeSinceLastUse = now.getTime() - lastUsed.getTime();
    
    return Math.max(0, Math.ceil((cooldownMs - timeSinceLastUse) / 1000));
  };

  if (!room?.skill_system_enabled) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl w-full max-w-md">
          <div className="p-4 sm:p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">🎯 스킬</h2>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                type="button"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>
            <div className="text-center py-8">
              <i className="ri-lock-line text-4xl text-gray-300 mb-2 block"></i>
              <p className="text-gray-600">스킬 시스템이 비활성화되어 있습니다.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">🎯 스킬</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="space-y-4">
            <div className="text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-purple-100 rounded-full mx-auto mb-3">
                <i className="ri-magic-line text-xl sm:text-2xl text-purple-600"></i>
              </div>
              <p className="text-gray-600 mb-4 text-sm">
                보유한 스킬을 확인하고 사용합니다.
              </p>
            </div>

            {loading ? (
              <div className="text-center py-4">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                <p className="mt-2 text-sm text-gray-600">스킬 로딩 중...</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {participantSkills.length === 0 ? (
                  <div className="text-center py-8">
                    <i className="ri-magic-line text-4xl text-gray-400 mb-2 block"></i>
                    <p className="text-sm text-gray-600">보유한 스킬이 없습니다.</p>
                  </div>
                ) : (
                  participantSkills.map((skill) => {
                    const remainingCooldown = getRemainingCooldown(skill);
                    const isOnCooldown = remainingCooldown > 0;
                    
                    return (
                      <div
                        key={skill.id}
                        className={`flex items-center justify-between p-3 border border-gray-200 rounded-lg transition-colors ${
                          skill.skills.is_passive 
                            ? 'bg-blue-50 hover:bg-blue-100' 
                            : isOnCooldown 
                              ? 'bg-gray-50' 
                              : 'bg-purple-50 hover:bg-purple-100 cursor-pointer'
                        }`}
                        onClick={() => showSkillDetails(skill)}
                      >
                        <div className="flex items-center space-x-3">
                          <div className="relative">
                            <img
                              src={skill.skills.image_url}
                              alt={skill.skills.name}
                              className={`w-10 h-10 rounded object-cover ${
                                isOnCooldown && !skill.skills.is_passive ? 'opacity-50' : ''
                              }`}
                            />
                            {isOnCooldown && !skill.skills.is_passive && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded text-white text-xs font-bold">
                                {remainingCooldown}s
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <p className="font-semibold text-sm">{skill.skills.name}</p>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                skill.skills.skill_type === 'active' 
                                  ? 'bg-red-100 text-red-800' 
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {skill.skills.skill_type === 'active' ? '액티브' : '패시브'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600">
                              Lv.{skill.level}/{skill.skills.max_level} • 경험치 {skill.experience}
                            </p>
                            {!skill.skills.is_passive && skill.skills.mana_cost > 0 && (
                              <p className="text-xs text-blue-600">
                                마나: {skill.skills.mana_cost}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          {!skill.skills.is_passive && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                useSkill(skill);
                              }}
                              disabled={isOnCooldown}
                              className={`px-3 py-1 rounded text-sm font-medium transition-colors cursor-pointer ${
                                isOnCooldown
                                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                  : 'bg-purple-600 text-white hover:bg-purple-700'
                              }`}
                              type="button"
                            >
                              {isOnCooldown ? `${remainingCooldown}s` : '사용'}
                            </button>
                          )}
                          <i className="ri-arrow-right-s-line text-gray-400"></i>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {participantSkills.length > 0 && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                <p className="text-sm text-purple-700">
                  💡 스킬을 클릭하면 상세 정보를 확인할 수 있습니다.
                </p>
                <p className="text-xs text-purple-600 mt-1">
                  • 액티브 스킬은 사용 버튼으로 발동 가능
                  • 패시브 스킬은 자동으로 효과 적용
                </p>
              </div>
            )}
          </div>

          {/* 스킬 상세 모달 */}
          {showSkillDetail && selectedSkill && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-sm">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">스킬 상세</h3>
                    <button
                      onClick={() => {
                        setShowSkillDetail(false);
                        setSelectedSkill(null);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="text-center mb-4">
                    <img
                      src={selectedSkill.skills.image_url}
                      alt={selectedSkill.skills.name}
                      className="w-16 h-16 rounded-lg object-cover mx-auto mb-3"
                    />
                    <h4 className="text-lg font-bold mb-2">{selectedSkill.skills.name}</h4>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      selectedSkill.skills.skill_type === 'active' 
                        ? 'bg-red-100 text-red-800' 
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {selectedSkill.skills.skill_type === 'active' ? '액티브 스킬' : '패시브 스킬'}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-sm text-gray-700 mb-2">{selectedSkill.skills.description}</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="font-semibold">레벨:</span> {selectedSkill.level}/{selectedSkill.skills.max_level}
                        </div>
                        <div>
                          <span className="font-semibold">경험치:</span> {selectedSkill.experience}
                        </div>
                      </div>
                    </div>

                    {!selectedSkill.skills.is_passive && (
                      <div className="bg-purple-50 rounded-lg p-3">
                        <h5 className="font-semibold text-purple-800 mb-2 text-sm">스킬 정보</h5>
                        <div className="grid grid-cols-2 gap-2 text-xs text-purple-700">
                          {selectedSkill.skills.base_cooldown > 0 && (
                            <div>
                              <span className="font-semibold">쿨다운:</span> {selectedSkill.skills.base_cooldown}초
                            </div>
                          )}
                          {selectedSkill.skills.mana_cost > 0 && (
                            <div>
                              <span className="font-semibold">마나:</span> {selectedSkill.skills.mana_cost}
                            </div>
                          )}
                          {selectedSkill.skills.damage_base > 0 && (
                            <div>
                              <span className="font-semibold">기본 데미지:</span> {selectedSkill.skills.damage_base}
                            </div>
                          )}
                          {selectedSkill.skills.effect_duration > 0 && (
                            <div>
                              <span className="font-semibold">지속시간:</span> {selectedSkill.skills.effect_duration}초
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      {!selectedSkill.skills.is_passive && (
                        <button
                          onClick={() => {
                            useSkill(selectedSkill);
                            setShowSkillDetail(false);
                            setSelectedSkill(null);
                          }}
                          disabled={getRemainingCooldown(selectedSkill) > 0}
                          className={`flex-1 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                            getRemainingCooldown(selectedSkill) > 0
                              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                              : 'bg-purple-600 text-white hover:bg-purple-700'
                          }`}
                          type="button"
                        >
                          {getRemainingCooldown(selectedSkill) > 0 
                            ? `${getRemainingCooldown(selectedSkill)}초 후 사용가능` 
                            : '스킬 사용'}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setShowSkillDetail(false);
                          setSelectedSkill(null);
                        }}
                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        닫기
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SkillModal;
