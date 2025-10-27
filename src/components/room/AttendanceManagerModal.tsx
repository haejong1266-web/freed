
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface RoomItem {
  id: string;
  name: string;
  image_url: string;
  rarity: string;
  rarity_color: string;
}

interface AttendanceReward {
  id: string;
  reward_type: 'currency' | 'item';
  reward_item_id?: string;
  reward_currency_amount?: number;
  reward_item_quantity?: number;
  reset_hours: number;
  reset_minutes?: number;
  is_active: boolean;
  room_items?: RoomItem;
}

interface AttendanceRecord {
  id: string;
  participant_id: string;
  last_attendance: string;
  total_attendance_count: number;
  consecutive_days: number;
  room_participants?: {
    nickname: string;
    profile_image: string;
  };
}

interface AttendanceManagerModalProps {
  roomId: string;
  room: any;
  onClose: () => void;
}

const AttendanceManagerModal = ({
  roomId,
  room,
  onClose,
}: AttendanceManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<'rewards' | 'records' | 'statistics'>('rewards');
  const [attendanceRewards, setAttendanceRewards] = useState<AttendanceReward[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [roomItems, setRoomItems] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showRewardForm, setShowRewardForm] = useState(false);
  const [editingReward, setEditingReward] = useState<AttendanceReward | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [showRecordDetail, setShowRecordDetail] = useState(false);

  // 보상 폼 상태
  const [rewardType, setRewardType] = useState<'currency' | 'item'>('currency');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [currencyAmount, setCurrencyAmount] = useState(100);
  const [itemQuantity, setItemQuantity] = useState(1);
  const [resetHours, setResetHours] = useState(24);
  const [resetMinutes, setResetMinutes] = useState(0);
  const [isActive, setIsActive] = useState(true);

  // 통계 상태
  const [statistics, setStatistics] = useState({
    totalParticipants: 0,
    activeAttendees: 0,
    averageAttendanceRate: 0,
    totalRewardsGiven: 0,
    mostPopularReward: '',
    longestStreak: 0
  });

  useEffect(() => {
    fetchAttendanceRewards();
    fetchRoomItems();
    if (activeTab === 'records') {
      fetchAttendanceRecords();
    }
    if (activeTab === 'statistics') {
      fetchStatistics();
    }
  }, [activeTab]);

  const fetchAttendanceRewards = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('attendance_rewards')
        .select(`
          *,
          room_items (
            id,
            name,
            image_url,
            rarity,
            rarity_color
          )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAttendanceRewards(data || []);
    } catch (error) {
      console.error('출석체크 보상 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendanceRecords = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('participant_attendance')
        .select(`
          *,
          room_participants (
            nickname,
            profile_image
          )
        `)
        .eq('room_id', roomId)
        .order('last_attendance', { ascending: false });

      if (error) throw error;
      setAttendanceRecords(data || []);
    } catch (error) {
      console.error('출석체크 기록 로드 실패:', error);
      } finally {
        setLoading(false);
      }
  };

  const fetchStatistics = async () => {
    setLoading(true);
    try {
      // 전체 참가자 수
      const { data: participantsData } = await supabase
        .from('room_participants')
        .select('id')
        .eq('room_id', roomId)
        .eq('is_banned', false);

      // 출석체크 기록이 있는 참가자 수
      const { data: attendeesData } = await supabase
        .from('participant_attendance')
        .select('participant_id')
        .eq('room_id', roomId);

      // 최장 연속 출석
      const { data: streakData } = await supabase
        .from('participant_attendance')
        .select('consecutive_days')
        .eq('room_id', roomId)
        .order('consecutive_days', { ascending: false })
        .limit(1);

      // 평균 출석률 계산 (최근 7일 기준)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      const { data: recentAttendance } = await supabase
        .from('participant_attendance')
        .select('last_attendance')
        .eq('room_id', roomId)
        .gte('last_attendance', sevenDaysAgo.toISOString());

      const totalParticipants = participantsData?.length || 0;
      const activeAttendees = attendeesData?.length || 0;
      const longestStreak = streakData?.[0]?.consecutive_days || 0;
      const averageAttendanceRate = totalParticipants > 0 
        ? Math.round((activeAttendees / totalParticipants) * 100) 
        : 0;

      setStatistics({
        totalParticipants,
        activeAttendees,
        averageAttendanceRate,
        totalRewardsGiven: recentAttendance?.length || 0,
        mostPopularReward: '화폐 보상', // 임시값
        longestStreak
      });
    } catch (error) {
      console.error('통계 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('id, name, image_url, rarity, rarity_color')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setRoomItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const resetRewardForm = () => {
    setRewardType('currency');
    setSelectedItemId('');
    setCurrencyAmount(100);
    setItemQuantity(1);
    setResetHours(24);
    setResetMinutes(0);
    setIsActive(true);
    setEditingReward(null);
  };

  const saveReward = async () => {
    if (rewardType === 'item' && !selectedItemId) {
      alert('아이템을 선택해주세요.');
      return;
    }

    if (rewardType === 'currency' && currencyAmount <= 0) {
      alert('화폐 금액을 올바르게 입력해주세요.');
      return;
    }

    const totalMinutes = resetHours * 60 + resetMinutes;
    if (totalMinutes <= 0) {
      alert('리셋 시간을 올바르게 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      const rewardData = {
        room_id: roomId,
        reward_type: rewardType,
        reward_item_id: rewardType === 'item' ? selectedItemId : null,
        reward_currency_amount: rewardType === 'currency' ? currencyAmount : 0,
        reward_item_quantity: rewardType === 'item' ? itemQuantity : 1,
        reset_hours: Math.floor(totalMinutes / 60),
        reset_minutes: totalMinutes % 60,
        is_active: isActive,
      };

      if (editingReward) {
        const { error } = await supabase
          .from('attendance_rewards')
          .update(rewardData)
          .eq('id', editingReward.id);

        if (error) throw error;
        alert('출석체크 보상이 수정되었습니다!');
      } else {
        const { error } = await supabase
          .from('attendance_rewards')
          .insert(rewardData);

        if (error) throw error;
        alert('출석체크 보상이 추가되었습니다!');
      }

      setShowRewardForm(false);
      resetRewardForm();
      fetchAttendanceRewards();
    } catch (error) {
      console.error('보상 저장 실패:', error);
      alert('보상 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const editReward = (reward: AttendanceReward) => {
    setEditingReward(reward);
    setRewardType(reward.reward_type);
    setSelectedItemId(reward.reward_item_id || '');
    setCurrencyAmount(reward.reward_currency_amount || 100);
    setItemQuantity(reward.reward_item_quantity || 1);
    setResetHours(reward.reset_hours);
    setResetMinutes(reward.reset_minutes || 0);
    setIsActive(reward.is_active);
    setShowRewardForm(true);
  };

  const deleteReward = async (rewardId: string) => {
    if (!confirm('정말로 이 보상을 삭제하시겠습니까?')) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('attendance_rewards')
        .delete()
        .eq('id', rewardId);

      if (error) throw error;
      alert('출석체크 보상이 삭제되었습니다!');
      fetchAttendanceRewards();
    } catch (error) {
      console.error('보상 삭제 실패:', error);
      alert('보상 삭제에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const toggleRewardActive = async (rewardId: string, currentActive: boolean) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('attendance_rewards')
        .update({ is_active: !currentActive })
        .eq('id', rewardId);

      if (error) throw error;
      fetchAttendanceRewards();
    } catch (error) {
      console.error('보상 상태 변경 실패:', error);
      alert('보상 상태 변경에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const resetAttendanceRecord = async (recordId: string) => {
    if (!confirm('정말로 이 참가자의 출석 기록을 초기화하시겠습니까?')) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('participant_attendance')
        .update({
          total_attendance_count: 0,
          consecutive_days: 0,
          last_attendance: new Date().toISOString()
        })
        .eq('id', recordId);

      if (error) throw error;
      alert('출석 기록이 초기화되었습니다!');
      fetchAttendanceRecords();
      setShowRecordDetail(false);
      setSelectedRecord(null);
    } catch (error) {
      console.error('출석 기록 초기화 실패:', error);
      alert('출석 기록 초기화에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return '방금 전';
    if (diffInHours < 24) return `${diffInHours}시간 전`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}일 전`;
    
    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInWeeks < 4) return `${diffInWeeks}주 전`;
    
    const diffInMonths = Math.floor(diffInDays / 30);
    return `${diffInMonths}개월 전`;
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">📅 출석체크 관리</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 탭 네비게이션 */}
          <div className="flex space-x-1 mb-6 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('rewards')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'rewards'
                  ? 'bg-white text-green-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              🎁 보상 관리
            </button>
            <button
              onClick={() => setActiveTab('records')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'records'
                  ? 'bg-white text-green-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              📊 출석 기록
            </button>
            <button
              onClick={() => setActiveTab('statistics')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'statistics'
                  ? 'bg-white text-green-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              📈 통계
            </button>
          </div>

          {/* 보상 관리 탭 */}
          {activeTab === 'rewards' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">출석체크 보상 목록</h3>
                <button
                  onClick={() => {
                    resetRewardForm();
                    setShowRewardForm(true);
                  }}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                  type="button"
                >
                  보상 추가
                </button>
              </div>

              {/* 보상 추가/수정 폼 */}
              {showRewardForm && (
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold mb-4">
                    {editingReward ? '보상 수정' : '새 보상 추가'}
                  </h4>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">보상 타입</label>
                      <select
                        value={rewardType}
                        onChange={(e) => setRewardType(e.target.value as 'currency' | 'item')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                      >
                        <option value="currency">화폐</option>
                        <option value="item">아이템</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">리셋 시간</label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <input
                            type="number"
                            value={resetHours}
                            onChange={(e) => setResetHours(parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            min="0"
                            max="168"
                            placeholder="시간"
                          />
                          <p className="text-xs text-gray-600 mt-1">시간</p>
                        </div>
                        <div>
                          <input
                            type="number"
                            value={resetMinutes}
                            onChange={(e) => setResetMinutes(parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            min="0"
                            max="59"
                            placeholder="분"
                          />
                          <p className="text-xs text-gray-600 mt-1">분</p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">출석체크를 다시 할 수 있는 시간 간격</p>
                    </div>

                    {rewardType === 'currency' ? (
                      <div>
                        <label className="block text-sm font-medium mb-1">
                          화폐 금액 ({room?.currency_unit || 'G'})
                        </label>
                        <input
                          type="number"
                          value={currencyAmount}
                          onChange={(e) => setCurrencyAmount(parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          min="1"
                          max="999999"
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-sm font-medium mb-1">보상 아이템</label>
                          <select
                            value={selectedItemId}
                            onChange={(e) => setSelectedItemId(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                          >
                            <option value="">아이템 선택</option>
                            {roomItems.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({item.rarity})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-sm font-medium mb-1">아이템 수량</label>
                          <input
                            type="number"
                            value={itemQuantity}
                            onChange={(e) => setItemQuantity(parseInt(e.target.value) || 1)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            min="1"
                            max="999"
                          />
                        </div>
                      </>
                    )}

                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        id="isActive"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                      />
                      <label htmlFor="isActive" className="ml-2 block text-sm font-medium cursor-pointer">
                        보상 활성화
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-4">
                    <button
                      onClick={saveReward}
                      disabled={loading}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap text-sm disabled:bg-gray-300"
                      type="button"
                    >
                      {loading ? '저장 중...' : '보상 저장'}
                    </button>
                    <button
                      onClick={() => {
                        setShowRewardForm(false);
                        resetRewardForm();
                      }}
                      className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors cursor-pointer whitespace-nowrap text-sm"
                      type="button"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}

              {/* 보상 목록 */}
              {loading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {attendanceRewards.length === 0 ? (
                    <div className="col-span-full text-center py-8">
                      <i className="ri-gift-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600 text-sm">설정된 출석체크 보상이 없습니다.</p>
                      <p className="text-gray-500 text-xs mt-1">보상을 추가하여 참가자들이 출석체크를 할 수 있게 해주세요.</p>
                    </div>
                  ) : (
                    attendanceRewards.map((reward) => (
                      <div
                        key={reward.id}
                        className={`border border-gray-200 rounded-lg p-4 ${
                          reward.is_active ? 'bg-white' : 'bg-gray-50 opacity-75'
                        }`}
                      >
                        <div className="flex items-center space-x-3 mb-3">
                          {reward.reward_type === 'currency' ? (
                            <div className="w-12 h-12 flex items-center justify-center bg-yellow-100 rounded-lg">
                              <i className="ri-coins-line text-yellow-600 text-xl"></i>
                            </div>
                          ) : (
                            <img
                              src={reward.room_items?.image_url || 'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=48&height=48&seq=item-default&orientation=squarish'}
                              alt={reward.room_items?.name || '아이템'}
                              className="w-12 h-12 rounded-lg object-cover"
                            />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center space-x-2">
                              <h4 className="font-medium text-sm">
                                {reward.reward_type === 'currency' 
                                  ? `${room?.currency_name || '화폐'} ${reward.reward_currency_amount?.toLocaleString()}${room?.currency_unit || 'G'}`
                                  : `${reward.room_items?.name || '아이템'} x${reward.reward_item_quantity}`
                                }
                              </h4>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                reward.is_active 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {reward.is_active ? '활성' : '비활성'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600">
                              {reward.reset_hours > 0 && `${reward.reset_hours}시간`}
                              {reward.reset_hours > 0 && (reward.reset_minutes || 0) > 0 && ' '}
                              {(reward.reset_minutes || 0) > 0 && `${reward.reset_minutes}분`}
                              {reward.reset_hours === 0 && (reward.reset_minutes || 0) === 0 && '즉시'}
                              마다 획득 가능
                            </p>
                            {reward.reward_type === 'item' && reward.room_items && (
                              <span
                                className="inline-block text-xs px-2 py-0.5 rounded-full text-white mt-1"
                                style={{ backgroundColor: reward.room_items.rarity_color }}
                              >
                                {reward.room_items.rarity}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => editReward(reward)}
                            className="flex-1 bg-blue-50 text-blue-600 py-2 px-3 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer text-sm"
                            type="button"
                          >
                            수정
                          </button>
                          <button
                            onClick={() => toggleRewardActive(reward.id, reward.is_active)}
                            className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer text-sm ${
                              reward.is_active
                                ? 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                                : 'bg-green-50 text-green-600 hover:bg-green-100'
                            }`}
                            type="button"
                          >
                            {reward.is_active ? '비활성화' : '활성화'}
                          </button>
                          <button
                            onClick={() => deleteReward(reward.id)}
                            className="flex-1 bg-red-50 text-red-600 py-2 px-3 rounded-lg hover:bg-red-100 transition-colors cursor-pointer text-sm"
                            type="button"
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* 출석 기록 탭 */}
          {activeTab === 'records' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">참가자 출석 기록</h3>
                <div className="text-sm text-gray-600">
                  총 {attendanceRecords.length}명의 출석 기록
                </div>
              </div>

              {loading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {attendanceRecords.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-calendar-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600 text-sm">출석체크 기록이 없습니다.</p>
                      <p className="text-gray-500 text-xs mt-1">참가자들이 출석체크를 하면 여기에 기록이 표시됩니다.</p>
                    </div>
                  ) : (
                    attendanceRecords.map((record) => (
                      <div
                        key={record.id}
                        className="bg-white border border-gray-200 rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                        onClick={() => {
                          setSelectedRecord(record);
                          setShowRecordDetail(true);
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <img
                              src={record.room_participants?.profile_image || 'https://readdy.ai/api/search-image?query=user%20avatar%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=40&height=40&seq=user-default&orientation=squarish'}
                              alt={record.room_participants?.nickname || '참가자'}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                            <div>
                              <h4 className="font-medium text-sm">
                                {record.room_participants?.nickname || '알 수 없는 참가자'}
                              </h4>
                              <div className="flex items-center space-x-4 text-xs text-gray-600">
                                <span>총 출석: {record.total_attendance_count}일</span>
                                <span>연속: {record.consecutive_days}일</span>
                                <span>마지막: {formatTimeAgo(record.last_attendance)}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <div className="text-right">
                              <div className="text-sm font-medium text-green-600">
                                {record.consecutive_days >= 7 ? '🔥' : record.consecutive_days >= 3 ? '⭐' : '📅'}
                              </div>
                              <div className="text-xs text-gray-500">
                                {record.consecutive_days >= 7 ? '연속 출석' : record.consecutive_days >= 3 ? '꾸준히' : '시작'}
                              </div>
                            </div>
                            <i className="ri-arrow-right-s-line text-gray-400"></i>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* 통계 탭 */}
          {activeTab === 'statistics' && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">출석체크 통계</h3>

              {loading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                  <p className="mt-2 text-sm text-gray-600">통계 로딩 중...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* 전체 참가자 수 */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 flex items-center justify-center bg-blue-100 rounded-lg">
                        <i className="ri-group-line text-blue-600 text-xl"></i>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-800">전체 참가자</h4>
                        <p className="text-2xl font-bold text-blue-600">{statistics.totalParticipants}명</p>
                      </div>
                    </div>
                  </div>

                  {/* 출석체크 참여자 */}
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 flex items-center justify-center bg-green-100 rounded-lg">
                        <i className="ri-calendar-check-line text-green-600 text-xl"></i>
                      </div>
                      <div>
                        <h4 className="font-semibold text-green-800">출석 참여자</h4>
                        <p className="text-2xl font-bold text-green-600">{statistics.activeAttendees}명</p>
                      </div>
                    </div>
                  </div>

                  {/* 평균 출석률 */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 flex items-center justify-center bg-yellow-100 rounded-lg">
                        <i className="ri-pie-chart-line text-yellow-600 text-xl"></i>
                      </div>
                      <div>
                        <h4 className="font-semibold text-yellow-800">참여율</h4>
                        <p className="text-2xl font-bold text-yellow-600">{statistics.averageAttendanceRate}%</p>
                      </div>
                    </div>
                  </div>

                  {/* 최장 연속 출석 */}
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 flex items-center justify-center bg-purple-100 rounded-lg">
                        <i className="ri-fire-line text-purple-600 text-xl"></i>
                      </div>
                      <div>
                        <h4 className="font-semibold text-purple-800">최장 연속</h4>
                        <p className="text-2xl font-bold text-purple-600">{statistics.longestStreak}일</p>
                      </div>
                    </div>
                  </div>

                  {/* 최근 7일 출석 */}
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 flex items-center justify-center bg-orange-100 rounded-lg">
                        <i className="ri-calendar-event-line text-orange-600 text-xl"></i>
                      </div>
                      <div>
                        <h4 className="font-semibold text-orange-800">최근 7일</h4>
                        <p className="text-2xl font-bold text-orange-600">{statistics.totalRewardsGiven}회</p>
                      </div>
                    </div>
                  </div>

                  {/* 인기 보상 */}
                  <div className="bg-pink-50 border border-pink-200 rounded-lg p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 flex items-center justify-center bg-pink-100 rounded-lg">
                        <i className="ri-gift-line text-pink-600 text-xl"></i>
                      </div>
                      <div>
                        <h4 className="font-semibold text-pink-800">인기 보상</h4>
                        <p className="text-sm font-medium text-pink-600">{statistics.mostPopularReward}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 추가 통계 정보 */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <h4 className="font-semibold text-gray-800 mb-3">📊 상세 분석</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-700 mb-1">
                      <span className="font-medium">활성 보상 수:</span> {attendanceRewards.filter(r => r.is_active).length}개
                    </p>
                    <p className="text-gray-700 mb-1">
                      <span className="font-medium">비활성 보상 수:</span> {attendanceRewards.filter(r => !r.is_active).length}개
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">평균 리셋 시간:</span> {
                        attendanceRewards.length > 0 
                          ? (() => {
                              const totalMinutes = attendanceRewards.reduce((sum, r) => 
                                sum + (r.reset_hours * 60) + (r.reset_minutes || 0), 0
                              );
                              const avgMinutes = Math.round(totalMinutes / attendanceRewards.length);
                              const hours = Math.floor(avgMinutes / 60);
                              const minutes = avgMinutes % 60;
                              return hours > 0 
                                ? `${hours}시간${minutes > 0 ? ` ${minutes}분` : ''}`
                                : `${minutes}분`;
                            })()
                          : '0분'
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-700 mb-1">
                      <span className="font-medium">화폐 보상:</span> {attendanceRewards.filter(r => r.reward_type === 'currency').length}개
                    </p>
                    <p className="text-gray-700 mb-1">
                      <span className="font-medium">아이템 보상:</span> {attendanceRewards.filter(r => r.reward_type === 'item').length}개
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">시스템 상태:</span> 
                      <span className="text-green-600 ml-1">정상 운영</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 출석 기록 상세 모달 */}
          {showRecordDetail && selectedRecord && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">출석 기록 상세</h3>
                    <button
                      onClick={() => {
                        setShowRecordDetail(false);
                        setSelectedRecord(null);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="text-center mb-6">
                    <img
                      src={selectedRecord.room_participants?.profile_image || 'https://readdy.ai/api/search-image?query=user%20avatar%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=80&height=80&seq=user-default&orientation=squarish'}
                      alt={selectedRecord.room_participants?.nickname || '참가자'}
                      className="w-16 h-16 rounded-full object-cover mx-auto mb-3"
                    />
                    <h4 className="text-lg font-bold">
                      {selectedRecord.room_participants?.nickname || '알 수 없는 참가자'}
                    </h4>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h5 className="font-semibold text-blue-800 mb-2">📊 출석 통계</h5>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-blue-700">총 출석일</p>
                          <p className="text-xl font-bold text-blue-600">{selectedRecord.total_attendance_count}일</p>
                        </div>
                        <div>
                          <p className="text-blue-700">연속 출석</p>
                          <p className="text-xl font-bold text-blue-600">{selectedRecord.consecutive_days}일</p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h5 className="font-semibold text-green-800 mb-2">📅 최근 활동</h5>
                      <p className="text-sm text-green-700">
                        <span className="font-medium">마지막 출석:</span> {formatTimeAgo(selectedRecord.last_attendance)}
                      </p>
                      <p className="text-xs text-green-600 mt-1">
                        {new Date(selectedRecord.last_attendance).toLocaleString('ko-KR')}
                      </p>
                    </div>

                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <h5 className="font-semibold text-yellow-800 mb-2">🏆 성취도</h5>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-yellow-700">출석 등급</span>
                          <span className="font-medium text-yellow-600">
                            {selectedRecord.consecutive_days >= 30 ? '🔥 열정적' :
                             selectedRecord.consecutive_days >= 14 ? '⭐ 꾸준함' :
                             selectedRecord.consecutive_days >= 7 ? '📅 성실함' :
                             selectedRecord.consecutive_days >= 3 ? '🌱 시작' : '👋 새싹'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-yellow-700">참여도</span>
                          <span className="font-medium text-yellow-600">
                            {selectedRecord.total_attendance_count >= 50 ? '매우 높음' :
                             selectedRecord.total_attendance_count >= 20 ? '높음' :
                             selectedRecord.total_attendance_count >= 10 ? '보통' : '낮음'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-6">
                    <button
                      onClick={() => resetAttendanceRecord(selectedRecord.id)}
                      className="flex-1 bg-red-600 text-white py-2 rounded-lg font-medium hover:bg-red-700 transition-colors cursor-pointer text-sm"
                      type="button"
                    >
                      기록 초기화
                    </button>
                    <button
                      onClick={() => {
                        setShowRecordDetail(false);
                        setSelectedRecord(null);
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
          )}

          {/* 출석체크 시스템 안내 */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mt-6">
            <h4 className="font-semibold text-green-800 mb-2 text-sm">📅 출석체크 시스템 안내</h4>
            <ul className="text-xs text-green-700 space-y-1">
              <li>• 참가자들은 설정된 시간 간격마다 출석체크를 할 수 있습니다</li>
              <li>• 화폐 보상과 아이템 보상을 동시에 설정할 수 있습니다</li>
              <li>• 리셋 시간은 각 보상별로 개별 설정 가능합니다</li>
              <li>• 비활성화된 보상은 참가자에게 지급되지 않습니다</li>
              <li>• 출석체크 기록은 자동으로 저장되어 통계를 확인할 수 있습니다</li>
              <li>• 연속 출석일은 하루 단위로 계산되며, 하루를 넘기면 초기화됩니다</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendanceManagerModal;
