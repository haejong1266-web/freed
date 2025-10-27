import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Quest {
  id: string;
  title: string;
  description: string;
  quest_type: 'main' | 'side' | 'daily' | 'weekly';
  difficulty: 'easy' | 'normal' | 'hard' | 'epic';
  difficulty_color: string;
  is_active: boolean;
  is_repeatable: boolean;
  max_completions: number;
  level_requirement: number;
  prerequisite_quest_id?: string;
  auto_accept: boolean;
  time_limit_hours?: number;
  objectives: QuestObjective[];
  rewards: QuestReward[];
  participant_quest?: ParticipantQuest;
}

interface QuestObjective {
  id: string;
  objective_type: string;
  target_id?: string;
  target_name?: string;
  required_amount: number;
  description: string;
  order_index: number;
  participant_objective?: {
    current_progress: number;
    is_completed: boolean;
  };
}

interface QuestReward {
  id: string;
  reward_type: 'currency' | 'item' | 'experience';
  reward_item_id?: string;
  reward_currency_amount: number;
  reward_item_quantity: number;
  reward_experience: number;
  is_bonus_reward: boolean;
  room_items?: {
    name: string;
    image_url: string;
    rarity_color: string;
  };
}

interface ParticipantQuest {
  id: string;
  status: 'available' | 'active' | 'completed' | 'failed' | 'expired';
  accepted_at?: string;
  completed_at?: string;
  completion_count: number;
  expires_at?: string;
}

interface QuestModalProps {
  roomId: string;
  participantId: string;
  room: any;
  onClose: () => void;
  onQuestComplete: () => void;
}

const QuestModal = ({
  roomId,
  participantId,
  room,
  onClose,
  onQuestComplete,
}: QuestModalProps) => {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [activeTab, setActiveTab] = useState<'available' | 'active' | 'completed'>('available');
  const [loading, setLoading] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState<Quest | null>(null);
  const [showQuestDetail, setShowQuestDetail] = useState(false);

  useEffect(() => {
    fetchQuests();
  }, [roomId, participantId]);

  const fetchQuests = async () => {
    setLoading(true);
    try {
      const { data: questsData, error } = await supabase
        .from('room_quests')
        .select(`
          *,
          quest_objectives (*),
          quest_rewards (
            *,
            room_items (
              name,
              image_url,
              rarity_color
            )
          ),
          participant_quests!inner (
            id,
            status,
            accepted_at,
            completed_at,
            completion_count,
            expires_at,
            participant_quest_objectives (
              objective_id,
              current_progress,
              is_completed
            )
          )
        `)
        .eq('room_id', roomId)
        .eq('is_active', true)
        .eq('participant_quests.participant_id', participantId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const processedQuests = (questsData || []).map((quest: any) => {
        const participantQuest = quest.participant_quests[0];
        const objectives = quest.quest_objectives.map((obj: any) => {
          const participantObjective = participantQuest?.participant_quest_objectives?.find(
            (pObj: any) => pObj.objective_id === obj.id
          );
          return {
            ...obj,
            participant_objective: participantObjective || {
              current_progress: 0,
              is_completed: false,
            },
          };
        });

        return {
          ...quest,
          objectives: objectives.sort((a: any, b: any) => a.order_index - b.order_index),
          rewards: quest.quest_rewards || [],
          participant_quest: participantQuest,
        };
      });

      setQuests(processedQuests);
    } catch (error) {
      console.error('퀘스트 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const acceptQuest = async (questId: string) => {
    try {
      const quest = quests.find(q => q.id === questId);
      if (!quest) return;

      // 퀘스트 수락
      const { data: participantQuestData, error: acceptError } = await supabase
        .from('participant_quests')
        .update({
          status: 'active',
          accepted_at: new Date().toISOString(),
          expires_at: quest.time_limit_hours 
            ? new Date(Date.now() + quest.time_limit_hours * 60 * 60 * 1000).toISOString()
            : null
        })
        .eq('participant_id', participantId)
        .eq('quest_id', questId)
        .select()
        .single();

      if (acceptError) throw acceptError;

      // 목표 진행 상황 초기화
      const objectiveInserts = quest.objectives.map(obj => ({
        participant_quest_id: participantQuestData.id,
        objective_id: obj.id,
        current_progress: 0,
        is_completed: false
      }));

      const { error: objectiveError } = await supabase
        .from('participant_quest_objectives')
        .insert(objectiveInserts);

      if (objectiveError) throw objectiveError;

      alert('퀘스트를 수락했습니다!');
      fetchQuests();
    } catch (error) {
      console.error('퀘스트 수락 실패:', error);
      alert('퀘스트 수락에 실패했습니다.');
    }
  };

  const completeQuest = async (questId: string) => {
    try {
      const quest = quests.find(q => q.id === questId);
      if (!quest || !quest.participant_quest) return;

      // 모든 목표가 완료되었는지 확인
      const allObjectivesCompleted = quest.objectives.every(
        obj => obj.participant_objective?.is_completed
      );

      if (!allObjectivesCompleted) {
        alert('모든 목표를 완료해야 퀘스트를 완료할 수 있습니다.');
        return;
      }

      // 퀘스트 완료 처리
      const { error: completeError } = await supabase
        .from('participant_quests')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          completion_count: quest.participant_quest.completion_count + 1
        })
        .eq('id', quest.participant_quest.id);

      if (completeError) throw completeError;

      // 보상 지급
      for (const reward of quest.rewards) {
        if (reward.reward_type === 'currency' && reward.reward_currency_amount > 0) {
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
        } else if (reward.reward_type === 'item' && reward.reward_item_id && reward.reward_item_quantity > 0) {
          // 아이템 보상
          const { data: existingItems } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', participantId)
            .eq('item_id', reward.reward_item_id)
            .eq('enhancement_level', 0);

          const existingItem = existingItems && existingItems.length > 0 ? existingItems[0] : null;

          if (existingItem) {
            await supabase
              .from('participant_inventory')
              .update({ quantity: existingItem.quantity + reward.reward_item_quantity })
              .eq('id', existingItem.id);
          } else {
            await supabase
              .from('participant_inventory')
              .insert({
                participant_id: participantId,
                item_id: reward.reward_item_id,
                quantity: reward.reward_item_quantity,
                enhancement_level: 0,
                received_at: new Date().toISOString()
              });
          }
        }
      }

      alert('퀘스트를 완료했습니다! 보상을 받았습니다.');
      fetchQuests();
      onQuestComplete();
    } catch (error) {
      console.error('퀘스트 완료 실패:', error);
      alert('퀘스트 완료에 실패했습니다.');
    }
  };

  const updateObjectiveProgress = async (objectiveId: string, progress: number) => {
    try {
      const quest = quests.find(q => 
        q.objectives.some(obj => obj.id === objectiveId) && 
        q.participant_quest?.status === 'active'
      );
      
      if (!quest || !quest.participant_quest) return;

      const objective = quest.objectives.find(obj => obj.id === objectiveId);
      if (!objective) return;

      const newProgress = Math.min(progress, objective.required_amount);
      const isCompleted = newProgress >= objective.required_amount;

      const { error } = await supabase
        .from('participant_quest_objectives')
        .update({
          current_progress: newProgress,
          is_completed: isCompleted,
          completed_at: isCompleted ? new Date().toISOString() : null
        })
        .eq('participant_quest_id', quest.participant_quest.id)
        .eq('objective_id', objectiveId);

      if (error) throw error;

      fetchQuests();
    } catch (error) {
      console.error('목표 진행도 업데이트 실패:', error);
    }
  };

  const getQuestsByTab = () => {
    return quests.filter(quest => {
      const status = quest.participant_quest?.status;
      switch (activeTab) {
        case 'available':
          return status === 'available';
        case 'active':
          return status === 'active';
        case 'completed':
          return status === 'completed';
        default:
          return false;
      }
    });
  };

  const getDifficultyIcon = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '⭐';
      case 'normal': return '⭐⭐';
      case 'hard': return '⭐⭐⭐';
      case 'epic': return '💎';
      default: return '⭐';
    }
  };

  const getQuestTypeIcon = (type: string) => {
    switch (type) {
      case 'main': return '📜';
      case 'side': return '📋';
      case 'daily': return '📅';
      case 'weekly': return '📆';
      default: return '📜';
    }
  };

  const formatTimeRemaining = (expiresAt: string) => {
    const now = new Date();
    const expires = new Date(expiresAt);
    const diff = expires.getTime() - now.getTime();
    
    if (diff <= 0) return '만료됨';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}시간 ${minutes}분 남음`;
    } else {
      return `${minutes}분 남음`;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">📜 퀘스트</h2>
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
              onClick={() => setActiveTab('available')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'available'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              📋 수락 가능
            </button>
            <button
              onClick={() => setActiveTab('active')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'active'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              ⚡ 진행 중
            </button>
            <button
              onClick={() => setActiveTab('completed')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'completed'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              ✅ 완료됨
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-sm text-gray-600">퀘스트 로딩 중...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {getQuestsByTab().length === 0 ? (
                <div className="text-center py-12">
                  <i className="ri-questionnaire-line text-4xl text-gray-300 mb-2 block"></i>
                  <p className="text-gray-600 text-sm">
                    {activeTab === 'available' && '수락 가능한 퀘스트가 없습니다.'}
                    {activeTab === 'active' && '진행 중인 퀘스트가 없습니다.'}
                    {activeTab === 'completed' && '완료한 퀘스트가 없습니다.'}
                  </p>
                </div>
              ) : (
                getQuestsByTab().map((quest) => (
                  <div
                    key={quest.id}
                    className="bg-gradient-to-r from-white to-gray-50 border border-gray-200 rounded-xl p-4 hover:shadow-lg transition-all duration-200"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <div className="text-2xl">{getQuestTypeIcon(quest.quest_type)}</div>
                        <div>
                          <div className="flex items-center space-x-2 mb-1">
                            <h3 className="font-bold text-lg" style={{ color: quest.difficulty_color }}>
                              {quest.title}
                            </h3>
                            <span className="text-sm">{getDifficultyIcon(quest.difficulty)}</span>
                            <span 
                              className="px-2 py-1 rounded-full text-xs font-medium text-white"
                              style={{ backgroundColor: quest.difficulty_color }}
                            >
                              {quest.difficulty.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600">{quest.description}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {quest.participant_quest?.expires_at && (
                          <div className="text-xs text-orange-600 font-medium">
                            {formatTimeRemaining(quest.participant_quest.expires_at)}
                          </div>
                        )}
                        
                        {activeTab === 'available' && (
                          <button
                            onClick={() => acceptQuest(quest.id)}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer"
                            type="button"
                          >
                            수락
                          </button>
                        )}
                        
                        {activeTab === 'active' && (
                          <button
                            onClick={() => completeQuest(quest.id)}
                            disabled={!quest.objectives.every(obj => obj.participant_objective?.is_completed)}
                            className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
                            type="button"
                          >
                            완료
                          </button>
                        )}
                        
                        <button
                          onClick={() => {
                            setSelectedQuest(quest);
                            setShowQuestDetail(true);
                          }}
                          className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors cursor-pointer"
                          type="button"
                        >
                          상세
                        </button>
                      </div>
                    </div>

                    {/* 목표 진행도 */}
                    <div className="space-y-2 mb-4">
                      {quest.objectives.map((objective) => {
                        const progress = objective.participant_objective?.current_progress || 0;
                        const isCompleted = objective.participant_objective?.is_completed || false;
                        const progressPercent = Math.min((progress / objective.required_amount) * 100, 100);

                        return (
                          <div key={objective.id} className="bg-white rounded-lg p-3 border border-gray-100">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-medium text-gray-700">
                                {objective.description}
                              </span>
                              <div className="flex items-center space-x-2">
                                <span className={`text-sm font-bold ${isCompleted ? 'text-green-600' : 'text-blue-600'}`}>
                                  {progress}/{objective.required_amount}
                                </span>
                                {isCompleted && <i className="ri-check-line text-green-600"></i>}
                              </div>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className={`h-2 rounded-full transition-all duration-300 ${
                                  isCompleted ? 'bg-green-500' : 'bg-blue-500'
                                }`}
                                style={{ width: `${progressPercent}%` }}
                              ></div>
                            </div>
                            
                            {/* 목표 진행도 수동 업데이트 버튼 (테스트용) */}
                            {activeTab === 'active' && !isCompleted && (
                              <div className="mt-2 flex items-center space-x-2">
                                <button
                                  onClick={() => updateObjectiveProgress(objective.id, progress + 1)}
                                  className="px-2 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600 transition-colors cursor-pointer"
                                  type="button"
                                >
                                  +1
                                </button>
                                <button
                                  onClick={() => updateObjectiveProgress(objective.id, objective.required_amount)}
                                  className="px-2 py-1 bg-green-500 text-white rounded text-xs hover:bg-green-600 transition-colors cursor-pointer"
                                  type="button"
                                >
                                  완료
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* 보상 미리보기 */}
                    {quest.rewards.length > 0 && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                        <h4 className="font-semibold text-yellow-800 text-sm mb-2">🎁 보상</h4>
                        <div className="flex flex-wrap gap-2">
                          {quest.rewards.map((reward) => (
                            <div key={reward.id} className="flex items-center space-x-2 bg-white rounded-lg px-3 py-1 border border-yellow-200">
                              {reward.reward_type === 'currency' ? (
                                <>
                                  <i className="ri-coins-line text-yellow-600"></i>
                                  <span className="text-sm font-medium">
                                    {reward.reward_currency_amount.toLocaleString()} {room?.currency_unit || 'G'}
                                  </span>
                                </>
                              ) : reward.reward_type === 'item' ? (
                                <>
                                  <img
                                    src={reward.room_items?.image_url || 'https://readdy.ai/api/search-image?query=item%20reward%20treasure%20chest%20with%20clean%20background%20modern%20design&width=20&height=20&seq=reward-item&orientation=squarish'}
                                    alt={reward.room_items?.name || '아이템'}
                                    className="w-5 h-5 rounded object-cover"
                                  />
                                  <span className="text-sm font-medium">
                                    {reward.room_items?.name || '아이템'} x{reward.reward_item_quantity}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <i className="ri-star-line text-purple-600"></i>
                                  <span className="text-sm font-medium">
                                    경험치 {reward.reward_experience}
                                  </span>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* 퀘스트 상세 모달 */}
          {showQuestDetail && selectedQuest && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">퀘스트 상세</h3>
                    <button
                      onClick={() => {
                        setShowQuestDetail(false);
                        setSelectedQuest(null);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="text-3xl">{getQuestTypeIcon(selectedQuest.quest_type)}</div>
                        <div>
                          <h4 className="text-xl font-bold" style={{ color: selectedQuest.difficulty_color }}>
                            {selectedQuest.title}
                          </h4>
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-sm">{getDifficultyIcon(selectedQuest.difficulty)}</span>
                            <span 
                              className="px-2 py-1 rounded-full text-xs font-medium text-white"
                              style={{ backgroundColor: selectedQuest.difficulty_color }}
                            >
                              {selectedQuest.difficulty.toUpperCase()}
                            </span>
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-medium">
                              {selectedQuest.quest_type.toUpperCase()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-700">{selectedQuest.description}</p>
                    </div>

                    {/* 퀘스트 정보 */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-gray-50 rounded-lg p-3">
                        <h5 className="font-semibold text-gray-700 text-sm mb-1">레벨 요구사항</h5>
                        <p className="text-lg font-bold text-blue-600">Lv.{selectedQuest.level_requirement}</p>
                      </div>
                      {selectedQuest.time_limit_hours && (
                        <div className="bg-gray-50 rounded-lg p-3">
                          <h5 className="font-semibold text-gray-700 text-sm mb-1">제한 시간</h5>
                          <p className="text-lg font-bold text-orange-600">{selectedQuest.time_limit_hours}시간</p>
                        </div>
                      )}
                    </div>

                    {/* 목표 상세 */}
                    <div>
                      <h5 className="font-semibold text-gray-800 mb-3">📋 퀘스트 목표</h5>
                      <div className="space-y-3">
                        {selectedQuest.objectives.map((objective, index) => {
                          const progress = objective.participant_objective?.current_progress || 0;
                          const isCompleted = objective.participant_objective?.is_completed || false;
                          
                          return (
                            <div key={objective.id} className="bg-white border border-gray-200 rounded-lg p-4">
                              <div className="flex items-center space-x-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                  isCompleted ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-600'
                                }`}>
                                  {isCompleted ? '✓' : index + 1}
                                </div>
                                <div className="flex-1">
                                  <p className="font-medium text-gray-800">{objective.description}</p>
                                  <div className="flex items-center justify-between mt-2">
                                    <span className="text-sm text-gray-600">
                                      진행도: {progress}/{objective.required_amount}
                                    </span>
                                    <span className={`text-sm font-bold ${isCompleted ? 'text-green-600' : 'text-blue-600'}`}>
                                      {Math.round((progress / objective.required_amount) * 100)}%
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 보상 상세 */}
                    {selectedQuest.rewards.length > 0 && (
                      <div>
                        <h5 className="font-semibold text-gray-800 mb-3">🎁 퀘스트 보상</h5>
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                          <div className="space-y-3">
                            {selectedQuest.rewards.map((reward) => (
                              <div key={reward.id} className="flex items-center space-x-4 bg-white rounded-lg p-3 border border-yellow-200">
                                {reward.reward_type === 'currency' ? (
                                  <>
                                    <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                                      <i className="ri-coins-line text-yellow-600 text-xl"></i>
                                    </div>
                                    <div>
                                      <p className="font-semibold text-gray-800">
                                        {room?.currency_name || '화폐'} {reward.reward_currency_amount.toLocaleString()}
                                        {room?.currency_unit || 'G'}
                                      </p>
                                      <p className="text-sm text-gray-600">화폐 보상</p>
                                    </div>
                                  </>
                                ) : reward.reward_type === 'item' ? (
                                  <>
                                    <img
                                      src={reward.room_items?.image_url || 'https://readdy.ai/api/search-image?query=item%20reward%20treasure%20chest%20with%20clean%20background%20modern%20design&width=48&height=48&seq=reward-item&orientation=squarish'}
                                      alt={reward.room_items?.name || '아이템'}
                                      className="w-12 h-12 rounded-lg object-cover border-2 border-white shadow-sm"
                                    />
                                    <div>
                                      <p className="font-semibold text-gray-800">
                                        {reward.room_items?.name || '아이템'} x{reward.reward_item_quantity}
                                      </p>
                                      <p className="text-sm text-gray-600">아이템 보상</p>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                                      <i className="ri-star-line text-purple-600 text-xl"></i>
                                    </div>
                                    <div>
                                      <p className="font-semibold text-gray-800">
                                        경험치 {reward.reward_experience}
                                      </p>
                                      <p className="text-sm text-gray-600">경험치 보상</p>
                                    </div>
                                  </>
                                )}
                                {reward.is_bonus_reward && (
                                  <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
                                    보너스
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 퀘스트 시스템 안내 */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-6">
            <h4 className="font-semibold text-blue-800 mb-2 text-sm">📜 퀘스트 시스템 안내</h4>
            <ul className="text-xs text-blue-700 space-y-1">
              <li>• 메인 퀘스트: 주요 스토리 진행 퀘스트</li>
              <li>• 사이드 퀘스트: 선택적으로 수행할 수 있는 추가 퀘스트</li>
              <li>• 일일/주간 퀘스트: 정기적으로 반복되는 퀘스트</li>
              <li>• 퀘스트를 수락한 후 목표를 달성하면 보상을 받을 수 있습니다</li>
              <li>• 일부 퀘스트는 시간 제한이 있으니 주의하세요</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuestModal;