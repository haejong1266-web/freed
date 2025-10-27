
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface ScenarioCardProps {
  scenario: any;
  userParticipant: any;
  onPlay: (scenario: any) => void;
}

export default function ScenarioCard({ scenario, userParticipant, onPlay }: ScenarioCardProps) {
  const [isPlayable, setIsPlayable] = useState(false);
  const [cooldownStatus, setCooldownStatus] = useState({ isOnCooldown: false, remainingTime: '' });
  const [playCount, setPlayCount] = useState(0);
  const [remainingCount, setRemainingCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [blockReason, setBlockReason] = useState('');
  const [currentScenario, setCurrentScenario] = useState(scenario);

  // 플레이 가능 여부를 확인
  const checkPlayability = async () => {
    if (!userParticipant) return;

    try {
      setLoading(true);

      // 시나리오 설정 정보 가져오기 (데이터베이스에서 최신 정보)
      const { data: scenarioData, error: scenarioError } = await supabase
        .from('story_scenarios')
        .select(`
          *,
          story_pages!story_pages_scenario_id_fkey (
            id,
            is_active
          )
        `)
        .eq('id', scenario.id)
        .single();

      if (scenarioError) {
        console.error('시나리오 정보 조회 실패:', scenarioError);
        throw scenarioError;
      }

      console.log('최신 시나리오 데이터:', scenarioData);
      setCurrentScenario(scenarioData);

      // 활성화된 페이지 수 계산
      const activePagesCount = scenarioData.story_pages?.filter(page => page.is_active).length || 0;
      setTotalPages(activePagesCount);

      // 플레이 제한 정보 확인
      const { data: restrictionData } = await supabase
        .from('scenario_play_restrictions')
        .select('*')
        .eq('participant_id', userParticipant.id)
        .eq('scenario_id', scenario.id)
        .maybeSingle();

      console.log('제한 데이터:', restrictionData);

      const currentPlayCount = restrictionData?.play_count || 0;
      setPlayCount(currentPlayCount);

      // 플레이 가능 여부 확인
      let canPlay = true;
      let reason = '';
      let cooldownInfo = { isOnCooldown: false, remainingTime: '' };

      console.log('시나리오 설정 확인:', {
        allow_repeat: scenarioData.allow_repeat,
        max_repeat_count: scenarioData.max_repeat_count,
        repeat_cooldown_minutes: scenarioData.repeat_cooldown_minutes,
        currentPlayCount
      });

      // 1. 반복 불가능한 시나리오이고 이미 플레이한 경우
      if (scenarioData.allow_repeat === false && currentPlayCount > 0) {
        canPlay = false;
        reason = '이 시나리오는 한 번만 플레이할 수 있습니다.';
        setRemainingCount(0);
        console.log('1회 한정 시나리오 - 이미 플레이함');
      }
      // 2. 반복 가능하지만 최대 횟수 도달 (무제한이 아닌 경우만)
      else if (
        scenarioData.allow_repeat === true &&
        scenarioData.max_repeat_count > 0 &&
        currentPlayCount >= scenarioData.max_repeat_count
      ) {
        canPlay = false;
        reason = `최대 플레이 횟수에 도달했습니다 (${scenarioData.max_repeat_count}회)`;
        setRemainingCount(0);
        console.log('최대 반복 횟수 도달');
      }
      // 3. 쿨타임 확인 (반복 가능하고 쿨타임이 설정되어 있으며 실제로 쿨타임 데이터가 있는 경우만)
      else if (
        scenarioData.allow_repeat === true &&
        scenarioData.repeat_cooldown_minutes > 0 &&
        restrictionData?.cooldown_until &&
        currentPlayCount > 0
      ) {
        const now = new Date();
        const cooldownUntil = new Date(restrictionData.cooldown_until);

        console.log('쿨타임 체크:', {
          now: now.toISOString(),
          cooldownUntil: cooldownUntil.toISOString(),
          isOnCooldown: now < cooldownUntil
        });

        if (now < cooldownUntil) {
          canPlay = false;
          const remainingMs = cooldownUntil.getTime() - now.getTime();
          const remainingMinutes = Math.ceil(remainingMs / (60 * 1000));
          const hours = Math.floor(remainingMinutes / 60);
          const minutes = remainingMinutes % 60;

          let timeString = '';
          if (hours > 0) {
            timeString = `${hours}시간`;
            if (minutes > 0) timeString += ` ${minutes}분`;
          } else {
            timeString = `${minutes}분`;
          }

          cooldownInfo = { isOnCooldown: true, remainingTime: timeString };
          reason = `쿨타임 중입니다 (${timeString} 남음)`;
          console.log('쿨타임 중');
        }
      }

      // 남은 횟수 계산
      if (canPlay) {
        if (scenarioData.allow_repeat === false) {
          setRemainingCount(currentPlayCount > 0 ? 0 : 1);
        } else if (scenarioData.max_repeat_count === 0) {
          setRemainingCount(-1); // 무제한
        } else {
          setRemainingCount(Math.max(0, scenarioData.max_repeat_count - currentPlayCount));
        }
      }

      console.log('최종 플레이 가능 여부:', canPlay, '이유:', reason);

      setCooldownStatus(cooldownInfo);
      setIsPlayable(canPlay);
      setBlockReason(reason);
    } catch (error) {
      console.error('플레이 가능 여부 확인 실패:', error);
      setIsPlayable(false);
      setBlockReason('시스템 오류가 발생했습니다');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkPlayability();
  }, [scenario, userParticipant]);

  const handlePlay = () => {
    if (!isPlayable) {
      return;
    }

    console.log('시나리오 플레이 시작:', currentScenario.title);
    onPlay(currentScenario);
  };

  // 반복 정보 표시
  const getRepeatInfo = () => {
    if (loading) {
      return (
        <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
          로딩 중...
        </span>
      );
    }

    if (currentScenario?.allow_repeat === false) {
      return (
        <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs rounded-full">
          1회 한정
        </span>
      );
    }

    const badges = [];

    if (currentScenario?.max_repeat_count === 0) {
      badges.push(
        <span key="unlimited" className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
          무제한 반복
        </span>
      );
    } else {
      badges.push(
        <span key="limited" className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
          최대 {currentScenario?.max_repeat_count}회
        </span>
      );
    }

    if (currentScenario?.repeat_cooldown_minutes > 0) {
      const hours = Math.floor(currentScenario.repeat_cooldown_minutes / 60);
      const minutes = currentScenario.repeat_cooldown_minutes % 60;
      let cooldownText = '';

      if (hours > 0) {
        cooldownText = `${hours}시간`;
        if (minutes > 0) cooldownText += `${minutes}분`;
      } else {
        cooldownText = `${minutes}분`;
      }

      badges.push(
        <span key="cooldown" className="px-2 py-1 bg-indigo-100 text-indigo-800 text-xs rounded-full">
          {cooldownText} 쿨타임
        </span>
      );
    }

    return badges;
  };

  if (loading) {
    return (
      <div className="p-4 border rounded-lg bg-gray-50">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded mb-2"></div>
          <div className="h-4 bg-gray-200 rounded mb-3"></div>
          <div className="h-32 bg-gray-200 rounded mb-3"></div>
          <div className="h-20 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  const isDisabled = !isPlayable;

  return (
    <div className="relative">
      <div
        className={`p-4 border rounded-lg transition-all ${
          isDisabled
            ? 'opacity-50 bg-gray-100 border-gray-300 cursor-not-allowed'
            : 'hover:shadow-md hover:border-blue-300 bg-white cursor-pointer'
        }`}
        onClick={isDisabled ? undefined : handlePlay}
      >
        <div className="flex items-start justify-between mb-2">
          <h3 className={`font-semibold text-lg ${isDisabled ? 'text-gray-500' : 'text-gray-900'}`}>
            {currentScenario?.title}
          </h3>
          <div className="flex gap-2 flex-wrap">{getRepeatInfo()}</div>
        </div>

        {currentScenario?.description && (
          <p className={`text-sm mb-3 ${isDisabled ? 'text-gray-400' : 'text-gray-600'}`}>
            {currentScenario.description}
          </p>
        )}

        {currentScenario?.background_image_url && (
          <div className="mb-3">
            <img
              src={currentScenario.background_image_url}
              alt={currentScenario.title}
              className={`w-full h-32 object-cover rounded ${isDisabled ? 'grayscale' : ''}`}
            />
          </div>
        )}

        {/* 플레이 정보 */}
        <div className="bg-gray-50 rounded-lg p-3 mb-3">
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="flex flex-col">
              <span className="text-gray-500 text-xs mb-1">플레이 현황</span>
              <div className="flex items-center gap-2">
                <span className={`font-medium ${isDisabled ? 'text-gray-400' : 'text-gray-700'}`}>
                  {playCount}회 플레이
                </span>
                {currentScenario?.allow_repeat === false && (
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      remainingCount === 0
                        ? 'bg-red-100 text-red-700'
                        : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {remainingCount}회 남음
                  </span>
                )}
                {currentScenario?.allow_repeat === true && currentScenario?.max_repeat_count > 0 && (
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      remainingCount === 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {remainingCount}회 남음
                  </span>
                )}
                {currentScenario?.allow_repeat === true && currentScenario?.max_repeat_count === 0 && (
                  <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-700">
                    무제한
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-gray-500 text-xs mb-1">상태</span>
              <div className="flex items-center gap-2">
                {cooldownStatus.isOnCooldown ? (
                  <div className="flex items-center gap-1">
                    <i className="ri-time-line text-orange-500"></i>
                    <span className="text-orange-600 font-medium text-sm">
                      {cooldownStatus.remainingTime}
                    </span>
                  </div>
                ) : !isPlayable ? (
                  <div className="flex items-center gap-1">
                    <i className="ri-close-circle-line text-red-500"></i>
                    <span className="text-red-600 font-medium text-sm">플레이 불가</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <i className="ri-play-circle-line text-green-500"></i>
                    <span className="text-green-600 font-medium text-sm">플레이 가능</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-gray-500 text-xs mb-1">페이지 수</span>
              <div className="flex items-center gap-1">
                <i className="ri-file-text-line text-blue-500"></i>
                <span className={`font-medium text-sm ${isDisabled ? 'text-gray-400' : 'text-blue-600'}`}>
                  {totalPages}페이지
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          {/* 설정 정보 요약 */}
          <div className="text-xs text-gray-500 space-y-1">
            {currentScenario?.allow_repeat === true ? (
              <div>
                <span>반복: </span>
                {currentScenario?.max_repeat_count === 0 ? (
                  <span className="text-blue-600">무제한</span>
                ) : (
                  <span className="text-purple-600">최대 {currentScenario?.max_repeat_count}회</span>
                )}
                {currentScenario?.repeat_cooldown_minutes > 0 && (
                  <>
                    <span> • 쿨타임: </span>
                    <span className="text-indigo-600">
                      {currentScenario.repeat_cooldown_minutes >= 60
                        ? `${Math.floor(currentScenario.repeat_cooldown_minutes / 60)}시간${currentScenario.repeat_cooldown_minutes % 60 > 0 ? `${currentScenario.repeat_cooldown_minutes % 60}분` : ''}`
                        : `${currentScenario.repeat_cooldown_minutes}분`}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div>
                <span className="text-orange-600">1회 한정 시나리오</span>
              </div>
            )}
          </div>

          {/* 플레이 버튼 */}
          <button
            onClick={handlePlay}
            disabled={isDisabled}
            className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
              isDisabled ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-blue-500 text-white hover:bg-blue-600 active:scale-95'
            }`}
          >
            {cooldownStatus.isOnCooldown ? '쿨타임 중' : !isPlayable ? '플레이 불가' : '플레이'}
          </button>
        </div>

        {/* 비활성화 상태 오버레이 */}
        {isDisabled && (
          <div className="absolute inset-0 bg-gray-200/20 rounded-lg flex items-center justify-center pointer-events-none">
            <div className="bg-white/90 px-3 py-2 rounded-full text-sm font-medium text-gray-600 shadow-sm">
              {cooldownStatus.isOnCooldown
                ? `⏰ ${cooldownStatus.remainingTime}`
                : blockReason
                ? `🚫 ${blockReason}`
                : '🚫 플레이 불가'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
