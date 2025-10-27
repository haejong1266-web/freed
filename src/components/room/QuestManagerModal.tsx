
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface QuestManagerModalProps {
  roomId: string;
  onClose: () => void;
}

interface Quest {
  id: string;
  title: string;
  description: string;
  quest_type: 'main' | 'side' | 'daily' | 'weekly';
  difficulty: 'easy' | 'normal' | 'hard' | 'epic';
  level_required: number;
  is_active: boolean;
  auto_accept: boolean;
  max_completions: number;
  reset_type: 'none' | 'daily' | 'weekly' | 'monthly';
  created_at: string;
  quest_objectives?: QuestObjective[];
  quest_rewards?: QuestReward[];
}

interface QuestObjective {
  id: string;
  quest_id: string;
  objective_type: 'collect_item' | 'craft_item' | 'enhance_item' | 'spend_currency' | 'login_days' | 'complete_quest' | 'reach_level';
  target_item_id?: string;
  target_quantity: number;
  description: string;
  display_order: number;
  room_items?: {
    name: string;
    image_url: string;
  };
}

interface QuestReward {
  id: string;
  quest_id: string;
  reward_type: 'currency' | 'item' | 'experience';
  reward_item_id?: string;
  reward_currency_amount?: number;
  reward_item_quantity?: number;
  reward_experience?: number;
  is_bonus_reward: boolean;
  room_items?: {
    name: string;
    image_url: string;
  };
}

interface RoomItem {
  id: string;
  name: string;
  image_url: string;
  rarity: string;
  rarity_color: string;
}

const QuestManagerModal = ({ roomId, onClose }: QuestManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<'quests' | 'analytics'>('quests');
  const [quests, setQuests] = useState<Quest[]>([]);
  const [roomItems, setRoomItems] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showQuestForm, setShowQuestForm] = useState(false);
  const [editingQuest, setEditingQuest] = useState<Quest | null>(null);

  // 퀘스트 폼 상태
  const [questForm, setQuestForm] = useState({
    title: '',
    description: '',
    quest_type: 'main' as 'main' | 'side' | 'daily' | 'weekly',
    difficulty: 'normal' as 'easy' | 'normal' | 'hard' | 'epic',
    level_required: 1,
    is_active: true,
    auto_accept: false,
    max_completions: 1,
    reset_type: 'none' as 'none' | 'daily' | 'weekly' | 'monthly',
    objectives: [] as Array<{
      objective_type: 'collect_item' | 'craft_item' | 'enhance_item' | 'spend_currency' | 'login_days' | 'complete_quest' | 'reach_level';
      target_item_id?: string;
      target_quantity: number;
      description: string;
    }>,
    rewards: [] as Array<{
      reward_type: 'currency' | 'item' | 'experience';
      reward_item_id?: string;
      reward_currency_amount?: number;
      reward_item_quantity?: number;
      reward_experience?: number;
      is_bonus_reward: boolean;
    }>
  });

  useEffect(() => {
    fetchQuests();
    fetchRoomItems();
  }, [roomId]);

  const fetchQuests = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('room_quests')
        .select(`
          *,
          quest_objectives (
            *,
            room_items (
              name,
              image_url
            )
          ),
          quest_rewards (
            *,
            room_items (
              name,
              image_url
            )
          )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setQuests(data || []);
    } catch (error) {
      console.error('퀘스트 로드 실패:', error);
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

  const resetQuestForm = () => {
    setQuestForm({
      title: '',
      description: '',
      quest_type: 'main',
      difficulty: 'normal',
      level_required: 1,
      is_active: true,
      auto_accept: false,
      max_completions: 1,
      reset_type: 'none',
      objectives: [],
      rewards: []
    });
    setEditingQuest(null);
  };

  const saveQuest = async () => {
    if (!questForm.title.trim()) {
      alert('퀘스트 제목을 입력해주세요.');
      return;
    }

    if (questForm.objectives.length === 0) {
      alert('최소 1개 이상의 목표를 추가해주세요.');
      return;
    }

    if (questForm.rewards.length === 0) {
      alert('최소 1개 이상의 보상을 추가해주세요.');
      return;
    }

    setLoading(true);
    try {
      const questData = {
        room_id: roomId,
        title: questForm.title.trim(),
        description: questForm.description.trim(),
        quest_type: questForm.quest_type,
        difficulty: questForm.difficulty,
        level_required: questForm.level_required,
        is_active: questForm.is_active,
        auto_accept: questForm.auto_accept,
        max_completions: questForm.max_completions,
        reset_type: questForm.reset_type
      };

      let questId: string;

      if (editingQuest) {
        const { error } = await supabase
          .from('room_quests')
          .update(questData)
          .eq('id', editingQuest.id);

        if (error) throw error;
        questId = editingQuest.id;

        // 기존 목표와 보상 삭제
        await supabase.from('quest_objectives').delete().eq('quest_id', questId);
        await supabase.from('quest_rewards').delete().eq('quest_id', questId);
      } else {
        const { data, error } = await supabase
          .from('room_quests')
          .insert(questData)
          .select()
          .single();

        if (error) throw error;
        questId = data.id;
      }

      // 목표 추가
      if (questForm.objectives.length > 0) {
        const objectivesData = questForm.objectives.map((obj, index) => ({
          quest_id: questId,
          objective_type: obj.objective_type,
          target_item_id: obj.target_item_id || null,
          target_quantity: obj.target_quantity,
          description: obj.description,
          display_order: index + 1
        }));

        const { error: objectivesError } = await supabase
          .from('quest_objectives')
          .insert(objectivesData);

        if (objectivesError) throw objectivesError;
      }

      // 보상 추가
      if (questForm.rewards.length > 0) {
        const rewardsData = questForm.rewards.map((reward) => ({
          quest_id: questId,
          reward_type: reward.reward_type,
          reward_item_id: reward.reward_item_id || null,
          reward_currency_amount: reward.reward_currency_amount || null,
          reward_item_quantity: reward.reward_item_quantity || null,
          reward_experience: reward.reward_experience || null,
          is_bonus_reward: reward.is_bonus_reward
        }));

        const { error: rewardsError } = await supabase
          .from('quest_rewards')
          .insert(rewardsData);

        if (rewardsError) throw rewardsError;
      }

      alert(editingQuest ? '퀘스트가 수정되었습니다!' : '퀘스트가 생성되었습니다!');
      setShowQuestForm(false);
      resetQuestForm();
      fetchQuests();
    } catch (error) {
      console.error('퀘스트 저장 실패:', error);
      alert('퀘스트 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const editQuest = (quest: Quest) => {
    setEditingQuest(quest);
    setQuestForm({
      title: quest.title,
      description: quest.description,
      quest_type: quest.quest_type,
      difficulty: quest.difficulty,
      level_required: quest.level_required,
      is_active: quest.is_active,
      auto_accept: quest.auto_accept,
      max_completions: quest.max_completions,
      reset_type: quest.reset_type,
      objectives: quest.quest_objectives?.map(obj => ({
        objective_type: obj.objective_type,
        target_item_id: obj.target_item_id || undefined,
        target_quantity: obj.target_quantity,
        description: obj.description
      })) || [],
      rewards: quest.quest_rewards?.map(reward => ({
        reward_type: reward.reward_type,
        reward_item_id: reward.reward_item_id || undefined,
        reward_currency_amount: reward.reward_currency_amount || undefined,
        reward_item_quantity: reward.reward_item_quantity || undefined,
        reward_experience: reward.reward_experience || undefined,
        is_bonus_reward: reward.is_bonus_reward
      })) || []
    });
    setShowQuestForm(true);
  };

  const deleteQuest = async (questId: string) => {
    if (!confirm('정말로 이 퀘스트를 삭제하시겠습니까?')) return;

    setLoading(true);
    try {
      // 관련 데이터 삭제
      await supabase.from('participant_quest_objectives').delete().eq('quest_id', questId);
      await supabase.from('participant_quests').delete().eq('quest_id', questId);
      await supabase.from('quest_objectives').delete().eq('quest_id', questId);
      await supabase.from('quest_rewards').delete().eq('quest_id', questId);
      
      const { error } = await supabase
        .from('room_quests')
        .delete()
        .eq('id', questId);

      if (error) throw error;
      alert('퀘스트가 삭제되었습니다!');
      fetchQuests();
    } catch (error) {
      console.error('퀘스트 삭제 실패:', error);
      alert('퀘스트 삭제에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const toggleQuestActive = async (questId: string, currentActive: boolean) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_quests')
        .update({ is_active: !currentActive })
        .eq('id', questId);

      if (error) throw error;
      fetchQuests();
    } catch (error) {
      console.error('퀘스트 상태 변경 실패:', error);
      alert('퀘스트 상태 변경에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const addObjective = () => {
    setQuestForm({
      ...questForm,
      objectives: [
        ...questForm.objectives,
        {
          objective_type: 'collect_item',
          target_quantity: 1,
          description: ''
        }
      ]
    });
  };

  const removeObjective = (index: number) => {
    const newObjectives = questForm.objectives.filter((_, i) => i !== index);
    setQuestForm({ ...questForm, objectives: newObjectives });
  };

  const updateObjective = (index: number, field: string, value: any) => {
    const newObjectives = [...questForm.objectives];
    (newObjectives[index] as any)[field] = value;
    
    // 아이템 선택 시 자동으로 설명 생성
    if (field === 'target_item_id' && value && (newObjectives[index].objective_type === 'collect_item' || newObjectives[index].objective_type === 'craft_item' || newObjectives[index].objective_type === 'enhance_item')) {
      const selectedItem = roomItems.find(item => item.id === value);
      if (selectedItem && !newObjectives[index].description) {
        const actionText = newObjectives[index].objective_type === 'collect_item' ? '수집하기' : 
                          newObjectives[index].objective_type === 'craft_item' ? '제작하기' : '강화하기';
        newObjectives[index].description = `${selectedItem.name} ${newObjectives[index].target_quantity}개 ${actionText}`;
      }
    }
    
    setQuestForm({ ...questForm, objectives: newObjectives });
  };

  const addReward = () => {
    setQuestForm({
      ...questForm,
      rewards: [
        ...questForm.rewards,
        {
          reward_type: 'currency',
          reward_currency_amount: 100,
          is_bonus_reward: false
        }
      ]
    });
  };

  const removeReward = (index: number) => {
    const newRewards = questForm.rewards.filter((_, i) => i !== index);
    setQuestForm({ ...questForm, rewards: newRewards });
  };

  const updateReward = (index: number, field: string, value: any) => {
    const newRewards = [...questForm.rewards];
    (newRewards[index] as any)[field] = value;
    setQuestForm({ ...questForm, rewards: newRewards });
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return 'bg-green-100 text-green-800';
      case 'normal': return 'bg-blue-100 text-blue-800';
      case 'hard': return 'bg-orange-100 text-orange-800';
      case 'epic': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getQuestTypeColor = (type: string) => {
    switch (type) {
      case 'main': return 'bg-red-100 text-red-800';
      case 'side': return 'bg-yellow-100 text-yellow-800';
      case 'daily': return 'bg-green-100 text-green-800';
      case 'weekly': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">🎯 퀘스트 관리</h2>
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
              onClick={() => setActiveTab('quests')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'quests'
                  ? 'bg-white text-green-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              🎯 퀘스트 관리
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'analytics'
                  ? 'bg-white text-green-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              📊 통계
            </button>
          </div>

          {/* 퀘스트 관리 탭 */}
          {activeTab === 'quests' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">퀘스트 목록</h3>
                <button
                  onClick={() => {
                    resetQuestForm();
                    setShowQuestForm(true);
                  }}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                  type="button"
                >
                  퀘스트 추가
                </button>
              </div>

              {/* 퀘스트 추가/수정 폼 */}
              {showQuestForm && (
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold mb-4">
                    {editingQuest ? '퀘스트 수정' : '새 퀘스트 추가'}
                  </h4>
                  
                  <div className="space-y-4">
                    {/* 기본 정보 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-1">퀘스트 제목</label>
                        <input
                          type="text"
                          value={questForm.title}
                          onChange={(e) => setQuestForm({ ...questForm, title: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          placeholder="퀘스트 제목을 입력하세요"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium mb-1">퀘스트 타입</label>
                        <select
                          value={questForm.quest_type}
                          onChange={(e) => setQuestForm({ ...questForm, quest_type: e.target.value as any })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                        >
                          <option value="main">메인 퀘스트</option>
                          <option value="side">사이드 퀘스트</option>
                          <option value="daily">일일 퀘스트</option>
                          <option value="weekly">주간 퀘스트</option>
                        </select>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium mb-1">난이도</label>
                        <select
                          value={questForm.difficulty}
                          onChange={(e) => setQuestForm({ ...questForm, difficulty: e.target.value as any })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                        >
                          <option value="easy">쉬움</option>
                          <option value="normal">보통</option>
                          <option value="hard">어려움</option>
                          <option value="epic">에픽</option>
                        </select>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium mb-1">필요 레벨</label>
                        <input
                          type="number"
                          value={questForm.level_required}
                          onChange={(e) => setQuestForm({ ...questForm, level_required: parseInt(e.target.value) || 1 })}
                          min="1"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-1">퀘스트 설명</label>
                      <textarea
                        value={questForm.description}
                        onChange={(e) => setQuestForm({ ...questForm, description: e.target.value })}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                        placeholder="퀘스트에 대한 자세한 설명을 입력하세요"
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="is_active"
                          checked={questForm.is_active}
                          onChange={(e) => setQuestForm({ ...questForm, is_active: e.target.checked })}
                          className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                        />
                        <label htmlFor="is_active" className="ml-3 block text-sm font-medium cursor-pointer">
                          퀘스트 활성화
                        </label>
                      </div>
                      
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="auto_accept"
                          checked={questForm.auto_accept}
                          onChange={(e) => setQuestForm({ ...questForm, auto_accept: e.target.checked })}
                          className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                        />
                        <label htmlFor="auto_accept" className="ml-3 block text-sm font-medium cursor-pointer">
                          자동 수락
                        </label>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium mb-1">최대 완료 횟수</label>
                        <input
                          type="number"
                          value={questForm.max_completions}
                          onChange={(e) => setQuestForm({ ...questForm, max_completions: parseInt(e.target.value) || 1 })}
                          min="1"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    {/* 목표 설정 */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <h5 className="font-medium">퀘스트 목표</h5>
                        <button
                          onClick={addObjective}
                          className="bg-blue-500 text-white px-3 py-1 rounded text-sm hover:bg-blue-600 cursor-pointer"
                          type="button"
                        >
                          목표 추가
                        </button>
                      </div>
                      
                      {questForm.objectives.map((objective, index) => (
                        <div key={index} className="bg-white border border-gray-200 rounded-lg p-3 mb-2">
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-2">
                            <select
                              value={objective.objective_type}
                              onChange={(e) => updateObjective(index, 'objective_type', e.target.value)}
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                            >
                              <option value="collect_item">아이템 수집</option>
                              <option value="craft_item">아이템 제작</option>
                              <option value="enhance_item">아이템 강화</option>
                              <option value="spend_currency">화폐 사용</option>
                              <option value="login_days">로그인 일수</option>
                              <option value="complete_quest">퀘스트 완료</option>
                              <option value="reach_level">레벨 달성</option>
                            </select>
                            
                            {(objective.objective_type === 'collect_item' || 
                              objective.objective_type === 'craft_item' || 
                              objective.objective_type === 'enhance_item') && (
                              <select
                                value={objective.target_item_id || ''}
                                onChange={(e) => updateObjective(index, 'target_item_id', e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                              >
                                <option value="">아이템 선택</option>
                                {roomItems.map((item) => (
                                  <option key={item.id} value={item.id}>
                                    {item.name} ({item.rarity})
                                  </option>
                                ))}
                              </select>
                            )}
                            
                            <input
                              type="number"
                              value={objective.target_quantity}
                              onChange={(e) => updateObjective(index, 'target_quantity', parseInt(e.target.value) || 1)}
                              min="1"
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                              placeholder="목표 수량"
                            />
                            
                            <button
                              onClick={() => removeObjective(index)}
                              className="bg-red-500 text-white px-3 py-2 rounded-lg hover:bg-red-600 cursor-pointer text-sm"
                              type="button"
                            >
                              삭제
                            </button>
                          </div>
                          
                          <input
                            type="text"
                            value={objective.description}
                            onChange={(e) => updateObjective(index, 'description', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                            placeholder="목표 설명 (비워두면 자동 생성)"
                          />
                        </div>
                      ))}
                    </div>

                    {/* 보상 설정 */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <h5 className="font-medium">퀘스트 보상</h5>
                        <button
                          onClick={addReward}
                          className="bg-green-500 text-white px-3 py-1 rounded text-sm hover:bg-green-600 cursor-pointer"
                          type="button"
                        >
                          보상 추가
                        </button>
                      </div>
                      
                      {questForm.rewards.map((reward, index) => (
                        <div key={index} className="bg-white border border-gray-200 rounded-lg p-3 mb-2">
                          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                            <select
                              value={reward.reward_type}
                              onChange={(e) => updateReward(index, 'reward_type', e.target.value)}
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                            >
                              <option value="currency">화폐</option>
                              <option value="item">아이템</option>
                              <option value="experience">경험치</option>
                            </select>
                            
                            {reward.reward_type === 'currency' && (
                              <input
                                type="number"
                                value={reward.reward_currency_amount || 0}
                                onChange={(e) => updateReward(index, 'reward_currency_amount', parseInt(e.target.value) || 0)}
                                min="1"
                                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                                placeholder="화폐 수량"
                              />
                            )}
                            
                            {reward.reward_type === 'item' && (
                              <>
                                <select
                                  value={reward.reward_item_id || ''}
                                  onChange={(e) => updateReward(index, 'reward_item_id', e.target.value)}
                                  className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                                >
                                  <option value="">아이템 선택</option>
                                  {roomItems.map((item) => (
                                    <option key={item.id} value={item.id}>
                                      {item.name} ({item.rarity})
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  value={reward.reward_item_quantity || 1}
                                  onChange={(e) => updateReward(index, 'reward_item_quantity', parseInt(e.target.value) || 1)}
                                  min="1"
                                  className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                                  placeholder="아이템 수량"
                                />
                              </>
                            )}
                            
                            {reward.reward_type === 'experience' && (
                              <input
                                type="number"
                                value={reward.reward_experience || 0}
                                onChange={(e) => updateReward(index, 'reward_experience', parseInt(e.target.value) || 0)}
                                min="1"
                                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                                placeholder="경험치"
                              />
                            )}
                            
                            <div className="flex items-center">
                              <input
                                type="checkbox"
                                checked={reward.is_bonus_reward}
                                onChange={(e) => updateReward(index, 'is_bonus_reward', e.target.checked)}
                                className="h-4 w-4 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200 mr-2"
                              />
                              <span className="text-sm">보너스</span>
                            </div>
                            
                            <button
                              onClick={() => removeReward(index)}
                              className="bg-red-500 text-white px-3 py-2 rounded-lg hover:bg-red-600 cursor-pointer text-sm"
                              type="button"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>

                  <div className="flex gap-3 mt-4">
                    <button
                      onClick={saveQuest}
                      disabled={loading}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap text-sm disabled:bg-gray-300"
                      type="button"
                    >
                      {loading ? '저장 중...' : '퀘스트 저장'}
                    </button>
                    <button
                      onClick={() => {
                        setShowQuestForm(false);
                        resetQuestForm();
                      }}
                      className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors cursor-pointer whitespace-nowrap text-sm"
                      type="button"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}

              {/* 퀘스트 목록 */}
              {loading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {quests.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-questionnaire-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600 text-sm">생성된 퀘스트가 없습니다.</p>
                      <p className="text-gray-500 text-xs mt-1">퀘스트를 추가하여 참가자들에게 목표를 제공해보세요.</p>
                    </div>
                  ) : (
                    quests.map((quest) => (
                      <div
                        key={quest.id}
                        className={`border border-gray-200 rounded-lg p-4 ${
                          quest.is_active ? 'bg-white' : 'bg-gray-50 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <h4 className="font-semibold text-sm">{quest.title}</h4>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getQuestTypeColor(quest.quest_type)}`}>
                                {quest.quest_type === 'main' ? '메인' : 
                                 quest.quest_type === 'side' ? '사이드' :
                                 quest.quest_type === 'daily' ? '일일' : '주간'}
                              </span>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(quest.difficulty)}`}>
                                {quest.difficulty === 'easy' ? '쉬움' :
                                 quest.difficulty === 'normal' ? '보통' :
                                 quest.difficulty === 'hard' ? '어려움' : '에픽'}
                              </span>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                quest.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                              }`}>
                                {quest.is_active ? '활성' : '비활성'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 mb-2">{quest.description}</p>
                            <div className="text-xs text-gray-500">
                              필요 레벨: {quest.level_required} | 최대 완료: {quest.max_completions}회
                              {quest.auto_accept && ' | 자동 수락'}
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => editQuest(quest)}
                              className="text-blue-600 hover:text-blue-800 text-sm cursor-pointer"
                              type="button"
                            >
                              수정
                            </button>
                            <button
                              onClick={() => toggleQuestActive(quest.id, quest.is_active)}
                              className={`text-sm cursor-pointer ${
                                quest.is_active 
                                  ? 'text-orange-600 hover:text-orange-800' 
                                  : 'text-green-600 hover:text-green-800'
                              }`}
                              type="button"
                            >
                              {quest.is_active ? '비활성화' : '활성화'}
                            </button>
                            <button
                              onClick={() => deleteQuest(quest.id)}
                              className="text-red-600 hover:text-red-800 text-sm cursor-pointer"
                              type="button"
                            >
                              삭제
                            </button>
                          </div>
                        </div>

                        {/* 목표 표시 */}
                        {quest.quest_objectives && quest.quest_objectives.length > 0 && (
                          <div className="mb-3">
                            <h5 className="text-xs font-medium text-gray-700 mb-1">목표:</h5>
                            <div className="space-y-1">
                              {quest.quest_objectives.map((objective) => (
                                <div key={objective.id} className="text-xs text-gray-600 flex items-center space-x-2">
                                  <i className="ri-checkbox-circle-line text-blue-500"></i>
                                  <span>
                                    {objective.description || 
                                     `${objective.objective_type === 'collect_item' ? '수집' :
                                       objective.objective_type === 'craft_item' ? '제작' :
                                       objective.objective_type === 'enhance_item' ? '강화' :
                                       objective.objective_type === 'spend_currency' ? '화폐 사용' :
                                       objective.objective_type === 'login_days' ? '로그인' :
                                       objective.objective_type === 'complete_quest' ? '퀘스트 완료' : '레벨 달성'}: ${objective.target_quantity}${objective.room_items ? ` (${objective.room_items.name})` : ''}`}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* 보상 표시 */}
                        {quest.quest_rewards && quest.quest_rewards.length > 0 && (
                          <div>
                            <h5 className="text-xs font-medium text-gray-700 mb-1">보상:</h5>
                            <div className="flex flex-wrap gap-2">
                              {quest.quest_rewards.map((reward) => (
                                <span
                                  key={reward.id}
                                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    reward.is_bonus_reward 
                                      ? 'bg-yellow-100 text-yellow-800' 
                                      : 'bg-green-100 text-green-800'
                                  }`}
                                >
                                  {reward.is_bonus_reward && '🎁 '}
                                  {reward.reward_type === 'currency' 
                                    ? `화폐 ${reward.reward_currency_amount}`
                                    : reward.reward_type === 'item'
                                    ? `${reward.room_items?.name || '아이템'} x${reward.reward_item_quantity}`
                                    : `경험치 ${reward.reward_experience}`}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* 통계 탭 */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">📊 퀘스트 통계</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-blue-600 mb-1">총 퀘스트</p>
                      <p className="text-2xl font-bold text-blue-800">{quests.length}</p>
                    </div>
                    <i className="ri-questionnaire-line text-3xl text-blue-600"></i>
                  </div>
                </div>
                
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-green-600 mb-1">활성 퀘스트</p>
                      <p className="text-2xl font-bold text-green-800">
                        {quests.filter(q => q.is_active).length}
                      </p>
                    </div>
                    <i className="ri-play-circle-line text-3xl text-green-600"></i>
                  </div>
                </div>
                
                <div className="bg-purple-50 p-4 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-purple-600 mb-1">일일 퀘스트</p>
                      <p className="text-2xl font-bold text-purple-800">
                        {quests.filter(q => q.quest_type === 'daily').length}
                      </p>
                    </div>
                    <i className="ri-calendar-line text-3xl text-purple-600"></i>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <h4 className="font-semibold text-gray-800 mb-3">📋 퀘스트 현황</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>메인 퀘스트:</span>
                    <span className="font-medium">{quests.filter(q => q.quest_type === 'main').length}개</span>
                  </div>
                  <div className="flex justify-between">
                    <span>사이드 퀘스트:</span>
                    <span className="font-medium">{quests.filter(q => q.quest_type === 'side').length}개</span>
                  </div>
                  <div className="flex justify-between">
                    <span>주간 퀘스트:</span>
                    <span className="font-medium">{quests.filter(q => q.quest_type === 'weekly').length}개</span>
                  </div>
                  <div className="flex justify-between">
                    <span>자동 수락 퀘스트:</span>
                    <span className="font-medium">{quests.filter(q => q.auto_accept).length}개</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 퀘스트 시스템 안내 */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mt-6">
            <h4 className="font-semibold text-green-800 mb-2 text-sm">🎯 퀘스트 시스템 안내</h4>
            <ul className="text-xs text-green-700 space-y-1">
              <li>• 참가자들은 다양한 퀘스트를 통해 목표를 달성할 수 있습니다</li>
              <li>• 퀘스트 타입에 따라 반복 주기가 다릅니다 (일일, 주간 등)</li>
              <li>• 자동 수락 퀘스트는 조건을 만족하면 자동으로 시작됩니다</li>
              <li>• 보상은 퀘스트 완료 시 자동으로 지급됩니다</li>
              <li>• 난이도에 따라 보상의 가치를 조정하는 것을 권장합니다</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuestManagerModal;
