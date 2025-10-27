
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import StoryViewerModal from './StoryViewerModal';

interface StoryScenario {
  id: string;
  title: string;
  description: string;
  background_image?: string;
  is_active: boolean;
  allow_repeat: boolean;
  repeat_cooldown_minutes: number;
  max_repeat_count?: number;
  created_at: string;
}

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface Room {
  scenario_system_enabled?: boolean;
}

interface StoryPlayerWidgetProps {
  roomId: string;
  room: Room | null;
  userParticipant: Participant | null;
  className?: string;
}

const StoryPlayerWidget = ({ roomId, room, userParticipant, className = '' }: StoryPlayerWidgetProps) => {
  const [scenarios, setScenarios] = useState<StoryScenario[]>([]);
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<StoryScenario | null>(null);
  const [showScenarioList, setShowScenarioList] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scenarioCooldowns, setScenarioCooldowns] = useState<{[key: string]: { isOnCooldown: boolean; remainingSeconds: number; displayTime: string }}>({});

  useEffect(() => {
    if (room?.scenario_system_enabled) {
      fetchScenarios();
    }
  }, [roomId, room?.scenario_system_enabled]);

  useEffect(() => {
    if (scenarios.length > 0 && userParticipant) {
      checkAllCooldowns();
      // 1초마다 쿨타임 업데이트
      const interval = setInterval(updateCooldownTimers, 1000);
      return () => clearInterval(interval);
    }
  }, [scenarios, userParticipant]);

  const fetchScenarios = async () => {
    if (!roomId) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('story_scenarios')
        .select('*')
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('created_at');

      if (error) throw error;
      setScenarios(data || []);
    } catch (error) {
      console.error('시나리오 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateCooldownTimers = () => {
    setScenarioCooldowns(prev => {
      const updated = { ...prev };
      let hasChanges = false;

      Object.keys(updated).forEach(scenarioId => {
        if (updated[scenarioId].isOnCooldown && updated[scenarioId].remainingSeconds > 0) {
          updated[scenarioId].remainingSeconds -= 1;
          updated[scenarioId].displayTime = formatTime(updated[scenarioId].remainingSeconds);
          hasChanges = true;

          if (updated[scenarioId].remainingSeconds <= 0) {
            updated[scenarioId].isOnCooldown = false;
            updated[scenarioId].displayTime = '';
          }
        }
      });

      return hasChanges ? updated : prev;
    });
  };

  const formatTime = (seconds: number): string => {
    if (seconds <= 0) return '';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}시간 ${minutes}분 ${secs}초`;
    } else if (minutes > 0) {
      return `${minutes}분 ${secs}초`;
    } else {
      return `${secs}초`;
    }
  };

  const checkAllCooldowns = async () => {
    if (!userParticipant) return;

    const cooldownData: {[key: string]: { isOnCooldown: boolean; remainingSeconds: number; displayTime: string }} = {};

    for (const scenario of scenarios) {
      const cooldownStatus = await getScenarioCooldownStatus(scenario);
      cooldownData[scenario.id] = cooldownStatus;
    }

    setScenarioCooldowns(cooldownData);
  };

  const getScenarioCooldownStatus = async (scenario: StoryScenario) => {
    if (!scenario.allow_repeat || !userParticipant || scenario.repeat_cooldown_minutes === 0) {
      return { isOnCooldown: false, remainingSeconds: 0, displayTime: '' };
    }

    try {
      const { data: lastPlay, error } = await supabase
        .from('participant_story_progress')
        .select('updated_at')
        .eq('participant_id', userParticipant.id)
        .eq('scenario_id', scenario.id)
        .eq('is_completed', true)
        .order('updated_at', { ascending: false })
        .limit(1);

      if (error || !lastPlay || lastPlay.length === 0) {
        return { isOnCooldown: false, remainingSeconds: 0, displayTime: '' };
      }

      const lastPlayTime = new Date(lastPlay[0].updated_at);
      const now = new Date();
      const timeDiff = now.getTime() - lastPlayTime.getTime();
      const secondsDiff = Math.floor(timeDiff / 1000);
      const cooldownSeconds = scenario.repeat_cooldown_minutes * 60;

      if (secondsDiff < cooldownSeconds) {
        const remainingSeconds = cooldownSeconds - secondsDiff;
        const displayTime = formatTime(remainingSeconds);

        return { isOnCooldown: true, remainingSeconds, displayTime };
      }

      return { isOnCooldown: false, remainingSeconds: 0, displayTime: '' };
    } catch (error) {
      console.error('쿨타임 상태 확인 실패:', error);
      return { isOnCooldown: false, remainingSeconds: 0, displayTime: '' };
    }
  };

  const checkPlayHistory = async (scenario: StoryScenario) => {
    if (!userParticipant) return { canPlay: false, reason: '참가자 정보가 없습니다.' };

    // 반복 불가능한 시나리오인 경우 플레이 이력 확인
    if (!scenario.allow_repeat) {
      try {
        const { data: playHistory, error } = await supabase
          .from('participant_story_progress')
          .select('*')
          .eq('participant_id', userParticipant.id)
          .eq('scenario_id', scenario.id)
          .eq('is_completed', true)
          .limit(1);

        if (error) throw error;

        if (playHistory && playHistory.length > 0) {
          return { canPlay: false, reason: '이미 플레이한 시나리오입니다.' };
        }
      } catch (error) {
        console.error('플레이 이력 확인 실패:', error);
        return { canPlay: false, reason: '시나리오 확인 중 오류가 발생했습니다.' };
      }
    }

    // 반복 가능한 시나리오인 경우 쿨타임 확인
    const cooldownStatus = scenarioCooldowns[scenario.id];
    if (cooldownStatus?.isOnCooldown) {
      return { canPlay: false, reason: `${cooldownStatus.displayTime} 후에 다시 플레이할 수 있습니다.` };
    }

    return { canPlay: true, reason: '' };
  };

  const handleScenarioSelect = async (scenario: StoryScenario) => {
    const playCheck = await checkPlayHistory(scenario);
    if (!playCheck.canPlay) {
      alert(playCheck.reason);
      return;
    }

    setSelectedScenario(scenario);
    setShowScenarioList(false);
    setShowStoryModal(true);
  };

  const handleWidgetClick = () => {
    if (!room?.scenario_system_enabled) {
      alert('시나리오 시스템이 비활성화되어 있습니다.');
      return;
    }

    if (!userParticipant) {
      alert('방에 참가한 후 이용할 수 있습니다.');
      return;
    }

    if (scenarios.length === 0) {
      alert('활성화된 시나리오가 없습니다.');
      return;
    }

    setShowScenarioList(true);
  };

  const getScenarioStatusIcon = (scenario: StoryScenario) => {
    const cooldownStatus = scenarioCooldowns[scenario.id];
    
    if (!scenario.allow_repeat) {
      return '🔒';
    }
    
    if (cooldownStatus?.isOnCooldown) {
      return '⏰';
    }
    
    return '🔄';
  };

  const getScenarioStatusText = (scenario: StoryScenario) => {
    const cooldownStatus = scenarioCooldowns[scenario.id];
    
    if (!scenario.allow_repeat) {
      return '일회성';
    }
    
    if (cooldownStatus?.isOnCooldown) {
      return `쿨타임: ${cooldownStatus.displayTime}`;
    }
    
    return '반복 가능';
  };

  return (
    <>
      {/* 스토리 위젯 버튼 - 숫자 알람 제거 */}
      <div className={`relative ${className}`}>
        <button
          onClick={handleWidgetClick}
          disabled={loading}
          className="group relative w-10 h-10 flex items-center justify-center text-gray-500 hover:text-indigo-600 hover:bg-gradient-to-br hover:from-indigo-50 hover:to-purple-50 rounded-xl transition-all duration-300 cursor-pointer disabled:opacity-50 hover:shadow-lg hover:scale-105"
          title="스토리 플레이어"
          type="button"
        >
          {loading ? (
            <div className="animate-spin rounded-full h-5 w-5 border-2 border-gray-300 border-t-indigo-600"></div>
          ) : (
            <i className="ri-book-open-line text-xl group-hover:scale-110 transition-transform duration-200"></i>
          )}
          
          {/* 활성 상태 표시 점 */}
          {room?.scenario_system_enabled && scenarios.length > 0 && (
            <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full animate-pulse"></div>
          )}
        </button>

        {/* 고급 호버 툴팁 */}
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-3 px-4 py-2 bg-gradient-to-r from-gray-800 to-gray-900 text-white text-xs rounded-xl opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-10 shadow-xl">
          <div className="flex items-center space-x-2">
            <i className="ri-book-open-line"></i>
            <span className="font-medium">
              {room?.scenario_system_enabled 
                ? `스토리 플레이어 (${scenarios.length}개 시나리오)`
                : '스토리 시스템 비활성화'
              }
            </span>
          </div>
          <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
        </div>
      </div>

      {/* 고급 시나리오 선택 모달 */}
      {showScenarioList && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[85vh] overflow-hidden shadow-2xl border border-gray-100">
            {/* 고급 헤더 */}
            <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 text-white p-8 relative overflow-hidden">
              <div className="absolute inset-0 bg-black/10"></div>
              <div className="relative flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center mb-3">
                    <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mr-4">
                      <i className="ri-book-open-line text-2xl"></i>
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">스토리 플레이어</h2>
                      <p className="text-white/80 text-sm">몰입감 넘치는 스토리를 경험하세요</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-6 text-sm text-white/90">
                    <div className="flex items-center">
                      <i className="ri-file-list-3-line mr-2"></i>
                      <span>총 {scenarios.length}개 시나리오</span>
                    </div>
                    <div className="flex items-center">
                      <div className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></div>
                      <span>실시간 업데이트</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setShowScenarioList(false)}
                  className="w-10 h-10 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 rounded-xl transition-all duration-200 cursor-pointer backdrop-blur-sm"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>
            </div>

            {/* 시나리오 목록 */}
            <div className="p-8 max-h-[60vh] overflow-y-auto">
              {scenarios.length > 0 ? (
                <div className="space-y-6">
                  {scenarios.map((scenario) => {
                    const cooldownStatus = scenarioCooldowns[scenario.id];
                    const canPlay = !cooldownStatus?.isOnCooldown;
                    
                    return (
                      <div
                        key={scenario.id}
                        className={`group relative overflow-hidden rounded-2xl border-2 transition-all duration-300 ${
                          canPlay 
                            ? 'border-gray-200 hover:border-indigo-300 hover:shadow-xl cursor-pointer transform hover:-translate-y-1' 
                            : 'border-gray-100 bg-gray-50/50 cursor-not-allowed'
                        }`}
                        onClick={() => canPlay && handleScenarioSelect(scenario)}
                      >
                        {/* 배경 이미지 */}
                        {scenario.background_image && (
                          <div 
                            className="absolute inset-0 bg-cover bg-center opacity-5 group-hover:opacity-10 transition-opacity duration-300"
                            style={{ backgroundImage: `url(${scenario.background_image})` }}
                          />
                        )}
                        
                        {/* 그라데이션 오버레이 */}
                        <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-indigo-50/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                        
                        <div className="relative p-6">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex-1">
                              <div className="flex items-center mb-2">
                                <h3 className={`font-bold text-xl mr-3 ${canPlay ? 'text-gray-800' : 'text-gray-400'}`}>
                                  {scenario.title}
                                </h3>
                                <div className="text-2xl">
                                  {getScenarioStatusIcon(scenario)}
                                </div>
                              </div>
                              <p className={`text-sm leading-relaxed mb-4 ${canPlay ? 'text-gray-600' : 'text-gray-400'}`}>
                                {scenario.description}
                              </p>
                            </div>
                          </div>

                          {/* 상태 정보 바 */}
                          <div className="flex items-center justify-between">
                            <div className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                              canPlay 
                                ? scenario.allow_repeat
                                  ? 'bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 border border-green-200'
                                  : 'bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-700 border border-blue-200'
                                : 'bg-gray-100 text-gray-500 border border-gray-200'
                            }`}>
                              <i className={`mr-2 ${
                                !scenario.allow_repeat ? 'ri-lock-line' : 
                                cooldownStatus?.isOnCooldown ? 'ri-time-line' : 'ri-refresh-line'
                              }`}></i>
                              {getScenarioStatusText(scenario)}
                            </div>
                            
                            {canPlay && (
                              <div className="flex items-center text-indigo-600 text-sm font-medium group-hover:text-indigo-700 transition-colors">
                                <span className="mr-2">플레이하기</span>
                                <i className="ri-arrow-right-line group-hover:translate-x-1 transition-transform"></i>
                              </div>
                            )}
                          </div>

                          {/* 쿨타임 오버레이 */}
                          {!canPlay && cooldownStatus?.isOnCooldown && (
                            <div className="absolute inset-0 bg-gradient-to-br from-gray-900/20 to-gray-900/30 backdrop-blur-[1px] flex items-center justify-center rounded-2xl">
                              <div className="bg-white/95 backdrop-blur-sm px-6 py-4 rounded-2xl text-center shadow-lg border border-white/50">
                                <div className="w-12 h-12 mx-auto mb-3 bg-gradient-to-br from-orange-100 to-red-100 rounded-full flex items-center justify-center">
                                  <i className="ri-time-line text-orange-500 text-xl"></i>
                                </div>
                                <p className="text-sm text-gray-700 font-medium mb-1">쿨타임 진행 중</p>
                                <p className="text-lg font-bold text-orange-600">
                                  {cooldownStatus.displayTime}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">후 플레이 가능</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16">
                  <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center">
                    <i className="ri-book-line text-4xl text-gray-400"></i>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-3">시나리오가 없습니다</h3>
                  <p className="text-gray-500 max-w-sm mx-auto leading-relaxed">
                    방장이 스토리 관리에서 시나리오를 생성하면 여기에 표시됩니다
                  </p>
                </div>
              )}
            </div>

            {/* 고급 푸터 */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-8 py-6 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-6 text-sm text-gray-600">
                  <div className="flex items-center">
                    <i className="ri-information-line mr-2 text-indigo-500"></i>
                    <span className="font-medium">실시간 쿨타임 추적</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full mr-2 animate-pulse"></div>
                    <span>자동 업데이트</span>
                  </div>
                </div>
                <div className="text-sm text-gray-500">
                  마지막 업데이트: {new Date().toLocaleTimeString()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 스토리 뷰어 모달 */}
      {showStoryModal && selectedScenario && userParticipant && (
        <StoryViewerModal
          scenario={selectedScenario}
          roomId={roomId}
          participantId={userParticipant.id}
          onClose={() => {
            setShowStoryModal(false);
            setSelectedScenario(null);
            // 쿨타임 상태 새로고침
            checkAllCooldowns();
          }}
        />
      )}
    </>
  );
};

export default StoryPlayerWidget;
