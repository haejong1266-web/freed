
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface AttendanceReward {
  id: string;
  reward_type: 'currency' | 'item';
  reward_item_id?: string;
  reward_currency_amount?: number;
  reward_item_quantity?: number;
  reset_hours: number;
  reset_minutes?: number;
  is_active: boolean;
  room_items?: {
    name: string;
    image_url: string;
  };
}

interface AttendanceRecord {
  id: string;
  last_attendance: string;
  total_attendance_count: number;
  consecutive_days: number;
}

interface AttendanceModalProps {
  roomId: string;
  participantId: string;
  room: any;
  onClose: () => void;
  onAttendanceComplete: () => void;
}

const AttendanceModal = ({
  roomId,
  participantId,
  room,
  onClose,
  onAttendanceComplete,
}: AttendanceModalProps) => {
  const [attendanceRewards, setAttendanceRewards] = useState<AttendanceReward[]>([]);
  const [attendanceRecord, setAttendanceRecord] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [canAttend, setCanAttend] = useState(false);
  const [nextAttendanceTime, setNextAttendanceTime] = useState<Date | null>(null);

  useEffect(() => {
    if (room?.attendance_system_enabled) {
      initializeAttendanceData();
    }
  }, [room?.attendance_system_enabled]);

  // 출석체크 데이터 초기화 (순서 보장)
  const initializeAttendanceData = async () => {
    try {
      // 1. 먼저 보상 데이터 로드
      const rewards = await fetchAttendanceRewards();
      // 2. 그 다음 출석 기록 로드 및 시간 검증
      await fetchAttendanceRecord(rewards);
    } catch (error) {
      console.error('출석체크 데이터 초기화 실패:', error);
    }
  };

  const fetchAttendanceRewards = async (): Promise<AttendanceReward[]> => {
    try {
      const { data, error } = await supabase
        .from('attendance_rewards')
        .select(`
          *,
          room_items (
            name,
            image_url
          )
        `)
        .eq('room_id', roomId)
        .eq('is_active', true);

      if (error) throw error;
      const rewards = data || [];
      setAttendanceRewards(rewards);
      return rewards;
    } catch (error) {
      console.error('출석체크 보상 로드 실패:', error);
      return [];
    }
  };

  const fetchAttendanceRecord = async (rewards?: AttendanceReward[]) => {
    try {
      const { data, error } = await supabase
        .from('participant_attendance')
        .select('*')
        .eq('room_id', roomId)
        .eq('participant_id', participantId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      
      if (data) {
        setAttendanceRecord(data);
        // 보상 데이터와 함께 시간 검증
        checkCanAttend(data, rewards || attendanceRewards);
      } else {
        // 첫 출석체크인 경우
        setCanAttend(true);
        setNextAttendanceTime(null);
      }
    } catch (error) {
      console.error('출석체크 기록 로드 실패:', error);
    }
  };

  const checkCanAttend = (record: AttendanceRecord, rewards: AttendanceReward[]) => {
    // 출석 기록이 없거나 보상이 없으면 출석 가능
    if (!record || rewards.length === 0) {
      setCanAttend(true);
      setNextAttendanceTime(null);
      return;
    }

    const lastAttendance = new Date(record.last_attendance);
    const now = new Date();
    
    // 가장 짧은 리셋 시간을 기준으로 판단 (분 단위 포함)
    const resetTimes = rewards.map(r => {
      const totalMinutes = (r.reset_hours * 60) + (r.reset_minutes || 0);
      // 0분인 경우 즉시 출석 가능하도록 0.1분으로 설정
      return totalMinutes === 0 ? 0.1 : totalMinutes;
    });
    
    const minResetMinutes = Math.min(...resetTimes);
    const timeDiff = now.getTime() - lastAttendance.getTime();
    const minutesDiff = timeDiff / (1000 * 60);

    console.log('시간 검증:', {
      lastAttendance: lastAttendance.toISOString(),
      now: now.toISOString(),
      minResetMinutes,
      minutesDiff,
      canAttend: minutesDiff >= minResetMinutes
    });

    if (minutesDiff >= minResetMinutes) {
      setCanAttend(true);
      setNextAttendanceTime(null);
    } else {
      setCanAttend(false);
      const nextTime = new Date(lastAttendance.getTime() + (minResetMinutes * 60 * 1000));
      setNextAttendanceTime(nextTime);
    }
  };

  const doAttendance = async () => {
    // 실시간 시간 재검증
    if (attendanceRecord && attendanceRewards.length > 0) {
      const lastAttendance = new Date(attendanceRecord.last_attendance);
      const now = new Date();
      
      const resetTimes = attendanceRewards.map(r => {
        const totalMinutes = (r.reset_hours * 60) + (r.reset_minutes || 0);
        return totalMinutes === 0 ? 0.1 : totalMinutes;
      });
      
      const minResetMinutes = Math.min(...resetTimes);
      const timeDiff = now.getTime() - lastAttendance.getTime();
      const minutesDiff = timeDiff / (1000 * 60);

      if (minutesDiff < minResetMinutes) {
        const remainingMinutes = Math.ceil(minResetMinutes - minutesDiff);
        alert(`아직 출석체크를 할 수 없습니다. ${remainingMinutes}분 후에 다시 시도해주세요.`);
        // 상태 업데이트
        checkCanAttend(attendanceRecord, attendanceRewards);
        return;
      }
    }

    if (attendanceRewards.length === 0) {
      alert('설정된 출석체크 보상이 없습니다.');
      return;
    }

    setLoading(true);
    try {
      const now = new Date().toISOString();
      
      // 출석체크 기록 업데이트 또는 생성
      if (attendanceRecord) {
        const lastAttendance = new Date(attendanceRecord.last_attendance);
        const daysDiff = Math.floor((new Date().getTime() - lastAttendance.getTime()) / (1000 * 60 * 60 * 24));
        const isConsecutive = daysDiff === 1;

        const { error } = await supabase
          .from('participant_attendance')
          .update({
            last_attendance: now,
            total_attendance_count: attendanceRecord.total_attendance_count + 1,
            consecutive_days: isConsecutive ? attendanceRecord.consecutive_days + 1 : 1
          })
          .eq('id', attendanceRecord.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('participant_attendance')
          .insert({
            room_id: roomId,
            participant_id: participantId,
            last_attendance: now,
            total_attendance_count: 1,
            consecutive_days: 1
          });

        if (error) throw error;
      }

      // 보상 지급
      for (const reward of attendanceRewards) {
        if (reward.reward_type === 'currency' && reward.reward_currency_amount && reward.reward_currency_amount > 0) {
          // 화폐 보상
          const { data: currentCurrency } = await supabase
            .from('participant_currency')
            .select('amount')
            .eq('participant_id', participantId)
            .eq('room_id', roomId)
            .single();

          if (currentCurrency) {
            await supabase
              .from('participant_currency')
              .update({ amount: currentCurrency.amount + reward.reward_currency_amount })
              .eq('participant_id', participantId)
              .eq('room_id', roomId);
          } else {
            await supabase
              .from('participant_currency')
              .insert({
                participant_id: participantId,
                room_id: roomId,
                amount: reward.reward_currency_amount
              });
          }
        } else if (reward.reward_type === 'item' && reward.reward_item_id && reward.reward_item_quantity && reward.reward_item_quantity > 0) {
          // 아이템 보상 - 안전한 조회 방식 사용
          const { data: existingItems, error: queryError } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', participantId)
            .eq('item_id', reward.reward_item_id)
            .eq('enhancement_level', 0); // 기본 강화 레벨

          if (queryError) {
            console.error('기존 아이템 조회 실패:', queryError);
            throw queryError;
          }

          // 기존 아이템이 있는지 확인 (배열에서 첫 번째 항목 사용)
          const existingItem = existingItems && existingItems.length > 0 ? existingItems[0] : null;

          if (existingItem) {
            // 기존 아이템 수량 증가
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({ quantity: existingItem.quantity + reward.reward_item_quantity })
              .eq('id', existingItem.id);

            if (updateError) {
              console.error('아이템 수량 업데이트 실패:', updateError);
              throw updateError;
            }
          } else {
            // 새 아이템 추가
            const { error: insertError } = await supabase
              .from('participant_inventory')
              .insert({
                participant_id: participantId,
                item_id: reward.reward_item_id,
                quantity: reward.reward_item_quantity,
                enhancement_level: 0,
                received_at: now
              });

            if (insertError) {
              console.error('새 아이템 추가 실패:', insertError);
              throw insertError;
            }
          }
        }
      }

      alert('출석체크가 완료되었습니다! 보상을 받았습니다.');
      // 출석체크 완료 후 데이터 새로고침
      await initializeAttendanceData();
      onAttendanceComplete();
    } catch (error) {
      console.error('출석체크 실패:', error);
      alert('출석체크에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const formatTimeRemaining = (targetTime: Date) => {
    const now = new Date();
    const diff = targetTime.getTime() - now.getTime();
    
    if (diff <= 0) return '지금 가능';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}시간 ${minutes}분 후`;
    } else {
      return `${minutes}분 후`;
    }
  };

  // 실시간 시간 업데이트
  useEffect(() => {
    if (!canAttend && nextAttendanceTime) {
      const interval = setInterval(() => {
        const now = new Date();
        if (now >= nextAttendanceTime) {
          setCanAttend(true);
          setNextAttendanceTime(null);
          clearInterval(interval);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [canAttend, nextAttendanceTime]);

  if (!room?.attendance_system_enabled) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl w-full max-w-md">
          <div className="p-4 sm:p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">📅 출석체크</h2>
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
              <p className="text-gray-600">출석체크 시스템이 비활성화되어 있습니다.</p>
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
            <h2 className="text-lg font-bold">📅 출석체크</h2>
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
              <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-green-100 rounded-full mx-auto mb-3">
                <i className="ri-calendar-check-line text-xl sm:text-2xl text-green-600"></i>
              </div>
              <p className="text-gray-600 mb-4 text-sm">
                매일 출석체크를 하고 보상을 받아보세요!
              </p>
            </div>

            {/* 출석체크 현황 - 제거됨 */}

            {/* 보상 정보 */}
            {attendanceRewards.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <h4 className="font-semibold text-yellow-800 mb-2 text-sm">🎁 출석 보상</h4>
                <div className="space-y-2">
                  {attendanceRewards.map((reward) => (
                    <div key={reward.id} className="flex items-center space-x-3 p-2 bg-white rounded border">
                      {reward.reward_type === 'currency' ? (
                        <>
                          <div className="w-8 h-8 flex items-center justify-center bg-yellow-100 rounded-full">
                            <i className="ri-coins-line text-yellow-600"></i>
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">
                              {room?.currency_name || '화폐'} {reward.reward_currency_amount?.toLocaleString()}
                              {room?.currency_unit || 'G'}
                            </p>
                            <p className="text-xs text-gray-600">
                              {reward.reset_hours > 0 && `${reward.reset_hours}시간`}
                              {reward.reset_hours > 0 && (reward.reset_minutes || 0) > 0 && ' '}
                              {(reward.reset_minutes || 0) > 0 && `${reward.reset_minutes}분`}
                              {reward.reset_hours === 0 && (reward.reset_minutes || 0) === 0 && '즉시'}
                              마다 획득 가능
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <img
                            src={reward.room_items?.image_url || 'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=32&height=32&seq=item-default&orientation=squarish'}
                            alt={reward.room_items?.name || '아이템'}
                            className="w-8 h-8 rounded object-cover"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-medium">
                              {reward.room_items?.name || '아이템'} x{reward.reward_item_quantity}
                            </p>
                            <p className="text-xs text-gray-600">
                              {reward.reset_hours > 0 && `${reward.reset_hours}시간`}
                              {reward.reset_hours > 0 && (reward.reset_minutes || 0) > 0 && ' '}
                              {(reward.reset_minutes || 0) > 0 && `${reward.reset_minutes}분`}
                              {reward.reset_hours === 0 && (reward.reset_minutes || 0) === 0 && '즉시'}
                              마다 획득 가능
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 출석체크 버튼 */}
            <div className="space-y-3">
              {canAttend ? (
                <button
                  onClick={doAttendance}
                  disabled={loading || attendanceRewards.length === 0}
                  className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer text-sm"
                  type="button"
                >
                  {loading ? '출석체크 중...' : '📅 출석체크 하기'}
                </button>
              ) : (
                <div className="text-center">
                  <button
                    disabled
                    className="w-full bg-gray-300 text-gray-500 py-3 rounded-lg font-medium cursor-not-allowed text-sm"
                    type="button"
                  >
                    이미 출석체크 완료
                  </button>
                  {nextAttendanceTime && (
                    <p className="text-sm text-gray-600 mt-2">
                      다음 출석체크: {formatTimeRemaining(nextAttendanceTime)}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 출석체크 안내 */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <p className="text-sm text-green-700">
                💡 출석체크 안내
              </p>
              <ul className="text-xs text-green-600 mt-1 space-y-1">
                <li>• 설정된 시간마다 출석체크를 할 수 있습니다</li>
                <li>• 연속 출석 시 추가 혜택이 있을 수 있습니다</li>
                <li>• 보상은 자동으로 지급됩니다</li>
                {attendanceRewards.length === 0 && (
                  <li className="text-orange-600">• 현재 설정된 보상이 없습니다</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendanceModal;
