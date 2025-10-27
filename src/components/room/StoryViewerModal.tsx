
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface StoryPage {
  id: string;
  scenario_id: string;
  page_number: number;
  title: string;
  content: string;
  background_image?: string;
  is_start_page: boolean;
  is_end_page: boolean;
}

interface StoryChoice {
  id: string;
  page_id: string;
  choice_text: string;
  next_page_id?: string;
  choice_order: number;
  conditions?: any;
  rewards?: any;
  is_repeatable: boolean;
  // Extended fields for new logic
  condition_type?: string;
  condition_value?: number;
  condition_item_id?: string;
  condition_item_quantity?: number;
  consume_item_id?: string;
  consume_item_quantity?: number;
  reward_type?: string;
  reward_currency_amount?: number;
  reward_item_id?: string;
  reward_item_quantity?: number;
  reward_skill_id?: string;
  reward_skill_experience?: number;
  reward_skill_level?: number;
}

interface StoryScenario {
  id: string;
  title: string;
  description: string;
  background_image?: string;
  is_active: boolean;
  allow_repeat?: boolean;
  max_repeat_count?: number;
  repeat_cooldown_minutes?: number;
}

interface StoryViewerModalProps {
  scenario: StoryScenario;
  roomId: string;
  participantId: string;
  onClose: () => void;
}

/* 시스템 메시지 컴포넌트 추가 */
const SystemMessage = ({
  type,
  message,
  items = [],
  onClose,
}: {
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  items?: Array<{ name: string; quantity: number; type: 'gain' | 'lose' | 'check' }>;
  onClose: () => void;
}) => {
  const getTypeStyles = () => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'error':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'info':
        return 'bg-blue-50 border-blue-200 text-blue-800';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800';
    }
  };

  const getTypeIcon = () => {
    switch (type) {
      case 'success':
        return 'ri-check-circle-line text-green-600';
      case 'error':
        return 'ri-error-warning-line text-red-600';
      case 'warning':
        return 'ri-alert-line text-yellow-600';
      case 'info':
        return 'ri-information-line text-blue-600';
      default:
        return 'ri-notification-line text-gray-600';
    }
  };

  const getItemIcon = (itemType: string) => {
    switch (itemType) {
      case 'gain':
        return 'ri-add-circle-line text-green-600';
      case 'lose':
        return 'ri-subtract-line text-red-600';
      case 'check':
        return 'ri-search-line text-blue-600';
      default:
        return 'ri-circle-line text-gray-600';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden">
        {/* 헤더 */}
        <div className={`p-6 border-b ${getTypeStyles()}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mr-3">
                <i className={`${getTypeIcon()} text-xl`}></i>
              </div>
              <div>
                <h3 className="font-bold text-lg">시스템 알림</h3>
                <p className="text-sm opacity-80">아이템 처리 결과</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-white/20 rounded-lg transition-colors"
              type="button"
            >
              <i className="ri-close-line text-lg"></i>
            </button>
          </div>
        </div>

        {/* 내용 */}
        <div className="p-6">
          <p className="text-gray-800 mb-4 leading-relaxed">{message}</p>

          {items.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-semibold text-gray-800 text-sm">아이템 변동 내역:</h4>
              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center">
                      <i className={`${getItemIcon(item.type)} text-lg mr-3`}></i>
                      <span className="font-medium text-gray-800">{item.name}</span>
                    </div>
                    <div className="flex items-center">
                      <span
                        className={`font-bold ${
                          item.type === 'gain'
                            ? 'text-green-600'
                            : item.type === 'lose'
                            ? 'text-red-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {item.type === 'gain' ? '+' : item.type === 'lose' ? '-' : ''}
                        {item.quantity}
                      </span>
                      <span className="text-gray-500 text-sm ml-1">개</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="bg-gray-50 px-6 py-4 border-t">
          <button
            onClick={onClose}
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            type="button"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};

const StoryViewerModal = ({
  scenario,
  roomId,
  participantId,
  onClose,
}: StoryViewerModalProps) => {
  const [currentPage, setCurrentPage] = useState<StoryPage | null>(null);
  const [choices, setChoices] = useState<StoryChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [participantProgress, setParticipantProgress] = useState<any>(null);
  const [participantCurrency, setParticipantCurrency] = useState<any>(null);
  const [participantInventory, setParticipantInventory] = useState<any[]>([]);
  const [systemMessage, setSystemMessage] = useState<{
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    items?: Array<{ name: string; quantity: number; type: 'gain' | 'lose' | 'check' }>;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    loadStoryData();
    loadParticipantData();
  }, [scenario.id, participantId]);

  const loadStoryData = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log('시나리오 로딩 시작:', scenario.id);

      const { data: allPages, error: pagesError } = await supabase
        .from('story_pages')
        .select('*')
        .eq('scenario_id', scenario.id);

      if (pagesError) {
        console.error('페이지 조회 오류:', pagesError);
        throw new Error('스토리 페이지를 불러올 수 없습니다.');
      }

      if (!allPages || allPages.length === 0) {
        console.log('페이지가 없음');
        setError('이 시나리오에는 아직 페이지가 없습니다. 관리자에게 문의하세요.');
        return;
      }

      console.log('찾은 페이지들:', allPages);

      const { data: progressData } = await supabase
        .from('participant_story_progress')
        .select('*')
        .eq('participant_id', participantId)
        .eq('scenario_id', scenario.id)
        .single();

      console.log('진행 상황:', progressData);

      let startPageId = null;

      if (progressData && progressData.current_page_id) {
        const currentPageExists = allPages.find(p => p.id === progressData.current_page_id);
        if (currentPageExists) {
          startPageId = progressData.current_page_id;
          console.log('기존 진행 페이지 사용:', startPageId);
        } else {
          console.log('기존 진행 페이지가 존재하지 않음, 시작 페이지로 이동');
        }
      }

      if (!startPageId) {
        const startPage = allPages.find(p => p.is_start_page === true);
        if (startPage) {
          startPageId = startPage.id;
          console.log('시작 페이지 사용:', startPageId);
        } else {
          const firstPage = allPages.sort((a, b) => a.page_number - b.page_number)[0];
          if (firstPage) {
            startPageId = firstPage.id;
            console.log('첫 번째 페이지 사용:', startPageId);
          }
        }
      }

      if (startPageId) {
        await loadPage(startPageId);
      } else {
        setError('시작할 수 있는 페이지를 찾을 수 없습니다.');
      }

      setParticipantProgress(progressData);
    } catch (error) {
      console.error('스토리 데이터 로드 실패:', error);
      setError(error instanceof Error ? error.message : '스토리를 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const loadParticipantData = async () => {
    try {
      const { data: currencyData } = await supabase
        .from('participant_currency')
        .select('*')
        .eq('participant_id', participantId);

      setParticipantCurrency(currencyData?.[0] || null);

      const { data: inventoryData } = await supabase
        .from('participant_inventory')
        .select('*, room_items(*)')
        .eq('participant_id', participantId);

      setParticipantInventory(inventoryData || []);
    } catch (error) {
      console.error('참가자 데이터 로드 실패:', error);
    }
  };

  const loadPage = async (pageId: string) => {
    try {
      console.log('페이지 로딩 시작:', pageId);

      if (!pageId) {
        throw new Error('페이지 ID가 없습니다.');
      }

      const { data: pageData, error: pageError } = await supabase
        .from('story_pages')
        .select('*')
        .eq('id', pageId)
        .single();

      if (pageError) {
        console.error('페이지 로드 오류:', pageError);
        if (pageError.code === 'PGRST116') {
          throw new Error('해당 페이지를 찾을 수 없습니다.');
        }
        throw new Error('페이지를 불러올 수 없습니다.');
      }

      if (!pageData) {
        throw new Error('페이지 데이터가 없습니다.');
      }

      console.log('페이지 로드 성공:', pageData);
      setCurrentPage(pageData);

      try {
        const { data: choicesData, error: choicesError } = await supabase
          .from('story_choices')
          .select('*')
          .eq('page_id', pageId)
          .order('choice_order');

        if (choicesError) {
          console.error('선택지 로드 오류:', choicesError);
          setChoices([]);
        } else {
          console.log('선택지 로드 성공:', choicesData);
          setChoices(choicesData || []);
        }
      } catch (choicesError) {
        console.error('선택지 로드 처리 오류:', choicesError);
        setChoices([]);
      }

      console.log('페이지 로딩 완료');
    } catch (error) {
      console.error('페이지 로드 실패:', error);
      throw error;
    }
  };

  const checkConditions = (choice: StoryChoice): { canSelect: boolean; reason?: string } => {
    if (!choice.conditions) return { canSelect: true };

    const conditions = choice.conditions;

    if (conditions.required_level && participantProgress?.level < conditions.required_level) {
      return { canSelect: false, reason: `레벨 ${conditions.required_level} 필요` };
    }

    if (conditions.required_currency && participantCurrency) {
      if (participantCurrency.amount < conditions.required_currency) {
        return { canSelect: false, reason: `화폐 ${conditions.required_currency} 필요` };
      }
    }

    if (conditions.required_items) {
      for (const requiredItem of conditions.required_items) {
        const hasItem = participantInventory.find(
          item => item.room_items?.name === requiredItem.name && item.quantity >= requiredItem.quantity
        );
        if (!hasItem) {
          return { canSelect: false, reason: `${requiredItem.name} ${requiredItem.quantity}개 필요` };
        }
      }
    }

    if (!choice.is_repeatable && participantProgress?.completed_choices?.includes(choice.id)) {
      return { canSelect: false, reason: '이미 선택한 선택지입니다' };
    }

    return { canSelect: true };
  };

  const recordChoice = async (choice: StoryChoice) => {
    try {
      const { error: choiceError } = await supabase
        .from('participant_choice_history')
        .upsert(
          {
            participant_id: participantId,
            scenario_id: scenario.id,
            page_id: currentPage!.id,
            choice_id: choice.id,
            choice_text: choice.choice_text,
            selected_at: new Date().toISOString(),
          },
          {
            onConflict: 'participant_id,scenario_id,choice_id',
            ignoreDuplicates: false,
          }
        );

      if (choiceError) {
        console.error('선택지 기록 실패:', choiceError);
      } else {
        console.log('선택지 기록 성공');
      }
    } catch (err) {
      console.error('선택지 기록 처리 오류:', err);
    }
  };

  const loadStoryPage = async (pageId: string) => {
    await loadPage(pageId);
  };

  const handleChoiceSelect = async (choice: StoryChoice) => {
    if (isProcessing) return;

    try {
      setIsProcessing(true);

      // 1단계: 조건 확인
      const conditionCheck = await checkChoiceConditions(choice);
      if (!conditionCheck.canSelect) {
        setSystemMessage({
          type: 'error',
          message: conditionCheck.reason || '선택 조건을 만족하지 않습니다.',
          items: conditionCheck.checkedItems || [],
        });
        return;
      }

      // 조건 확인 성공 시 시스템 메시지 표시
      if (conditionCheck.checkedItems && conditionCheck.checkedItems.length > 0) {
        setSystemMessage({
          type: 'info',
          message: '선택 조건을 확인했습니다.',
          items: conditionCheck.checkedItems,
        });

        // 잠시 대기 후 다음 단계 진행
        await new Promise(resolve => setTimeout(resolve, 1500));
        setSystemMessage(null);
      }

      // 2단계: 아이템 소비
      const consumeResult = await processItemConsumption(choice);
      if (!consumeResult.success) {
        setSystemMessage({
          type: 'error',
          message: consumeResult.message || '아이템 소비에 실패했습니다.',
          items: consumeResult.items || [],
        });
        return;
      }

      // 소비 성공 시 시스템 메시지 표시
      if (consumeResult.items && consumeResult.items.length > 0) {
        setSystemMessage({
          type: 'warning',
          message: '아이템을 소비했습니다.',
          items: consumeResult.items,
        });

        // 잠시 대기 후 다음 단계 진행
        await new Promise(resolve => setTimeout(resolve, 1500));
        setSystemMessage(null);
      }

      // 3단계: 보상 지급
      const rewardResult = await processRewards(choice);
      if (rewardResult.items && rewardResult.items.length > 0) {
        setSystemMessage({
          type: 'success',
          message: '보상을 받았습니다!',
          items: rewardResult.items,
        });

        // 잠시 대기 후 다음 단계 진행
        await new Promise(resolve => setTimeout(resolve, 2000));
        setSystemMessage(null);
      }

      // 4단계: 선택 기록 및 다음 페이지 이동
      await recordChoice(choice);

      if (choice.next_page_id) {
        await loadStoryPage(choice.next_page_id);
      } else {
        // 스토리 완료
        setSystemMessage({
          type: 'success',
          message: '스토리가 완료되었습니다! 수고하셨습니다.',
          items: [],
        });
        await handleStoryCompletion(
          (participantProgress?.completed_choices || []).concat(choice.id)
        );
      }
    } catch (error) {
      console.error('선택지 처리 오류:', error);
      setSystemMessage({
        type: 'error',
        message: '선택지 처리 중 오류가 발생했습니다.',
        items: [],
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const checkChoiceConditions = async (choice: StoryChoice): Promise<{
    canSelect: boolean;
    reason?: string;
    checkedItems?: Array<{ name: string; quantity: number; type: 'check' }>;
  }> => {
    const checkedItems: Array<{ name: string; quantity: number; type: 'check' }> = [];

    try {
      // 레벨 조건 확인
      if (choice.condition_type === 'level' && choice.condition_value && choice.condition_value > 0) {
        const participantLevel = participantProgress?.level ?? 1; // 실제 레벨 로직 필요
        if (participantLevel < choice.condition_value) {
          return {
            canSelect: false,
            reason: `레벨 ${choice.condition_value} 이상이 필요합니다. (현재 레벨: ${participantLevel})`,
          };
        }
        checkedItems.push({
          name: `레벨 ${choice.condition_value} 조건`,
          quantity: participantLevel,
          type: 'check',
        });
      }

      // 화폐 조건 확인
      if (choice.condition_type === 'currency' && choice.condition_value && choice.condition_value > 0) {
        const { data: currencyData } = await supabase
          .from('participant_currency')
          .select('amount')
          .eq('participant_id', participantId)
          .single();

        const currentAmount = currencyData?.amount || 0;
        if (currentAmount < choice.condition_value) {
          return {
            canSelect: false,
            reason: `${choice.condition_value} G가 필요합니다. (현재: ${currentAmount} G)`,
          };
        }
        checkedItems.push({
          name: '화폐 조건',
          quantity: choice.condition_value,
          type: 'check',
        });
      }

      // 아이템 조건 확인
      if (choice.condition_type === 'item' && choice.condition_item_id) {
        const { data: inventoryData } = await supabase
          .from('participant_inventory')
          .select('quantity, room_items(name)')
          .eq('participant_id', participantId)
          .eq('item_id', choice.condition_item_id)
          .single();

        const currentQuantity = inventoryData?.quantity || 0;
        const requiredQuantity = choice.condition_item_quantity || 1;

        if (currentQuantity < requiredQuantity) {
          const itemName = inventoryData?.room_items?.name || '알 수 없는 아이템';
          return {
            canSelect: false,
            reason: `${itemName} ${requiredQuantity}개가 필요합니다. (현재: ${currentQuantity}개)`,
          };
        }

        checkedItems.push({
          name: inventoryData?.room_items?.name || '아이템',
          quantity: requiredQuantity,
          type: 'check',
        });
      }

      return { canSelect: true, checkedItems };
    } catch (error) {
      console.error('조건 확인 오류:', error);
      return {
        canSelect: false,
        reason: '조건 확인 중 오류가 발생했습니다.',
      };
    }
  };

  const processItemConsumption = async (choice: StoryChoice): Promise<{
    success: boolean;
    message?: string;
    items?: Array<{ name: string; quantity: number; type: 'lose' }>;
  }> => {
    if (!choice.consume_item_id || !choice.consume_item_quantity) {
      return { success: true };
    }

    try {
      const { data: inventoryData } = await supabase
        .from('participant_inventory')
        .select('quantity, room_items(name)')
        .eq('participant_id', participantId)
        .eq('item_id', choice.consume_item_id)
        .single();

      const currentQuantity = inventoryData?.quantity || 0;
      const consumeQuantity = choice.consume_item_quantity;
      const itemName = inventoryData?.room_items?.name || '알 수 없는 아이템';

      if (currentQuantity < consumeQuantity) {
        return {
          success: false,
          message: `${itemName}이 부족합니다. (필요: ${consumeQuantity}개, 보유: ${currentQuantity}개)`,
        };
      }

      const newQuantity = currentQuantity - consumeQuantity;

      if (newQuantity <= 0) {
        await supabase
          .from('participant_inventory')
          .delete()
          .eq('participant_id', participantId)
          .eq('item_id', choice.consume_item_id);
      } else {
        await supabase
          .from('participant_inventory')
          .update({ quantity: newQuantity })
          .eq('participant_id', participantId)
          .eq('item_id', choice.consume_item_id);
      }

      return {
        success: true,
        message: `${itemName} ${consumeQuantity}개를 소비했습니다.`,
        items: [
          {
            name: itemName,
            quantity: consumeQuantity,
            type: 'lose',
          },
        ],
      };
    } catch (error) {
      console.error('아이템 소비 오류:', error);
      return {
        success: false,
        message: '아이템 소비 중 오류가 발생했습니다.',
      };
    }
  };

  const processRewards = async (choice: StoryChoice): Promise<{
    success: boolean;
    items?: Array<{ name: string; quantity: number; type: 'gain' }>;
  }> => {
    const rewardItems: Array<{ name: string; quantity: number; type: 'gain' }> = [];

    try {
      // 화폐 보상
      if (choice.reward_type === 'currency' && choice.reward_currency_amount && choice.reward_currency_amount > 0) {
        const { data: currencyData } = await supabase
          .from('participant_currency')
          .select('amount')
          .eq('participant_id', participantId)
          .single();

        const currentAmount = currencyData?.amount || 0;
        const newAmount = currentAmount + choice.reward_currency_amount;

        await supabase
          .from('participant_currency')
          .upsert({
            participant_id: participantId,
            amount: newAmount,
          });

        rewardItems.push({
          name: '골드',
          quantity: choice.reward_currency_amount,
          type: 'gain',
        });
      }

      // 아이템 보상
      if (choice.reward_type === 'item' && choice.reward_item_id && choice.reward_item_quantity && choice.reward_item_quantity > 0) {
        const { data: itemData } = await supabase
          .from('room_items')
          .select('name')
          .eq('id', choice.reward_item_id)
          .single();

        const itemName = itemData?.name || '알 수 없는 아이템';

        const { data: existingInventory } = await supabase
          .from('participant_inventory')
          .select('quantity')
          .eq('participant_id', participantId)
          .eq('item_id', choice.reward_item_id)
          .single();

        if (existingInventory) {
          await supabase
            .from('participant_inventory')
            .update({
              quantity: existingInventory.quantity + choice.reward_item_quantity,
            })
            .eq('participant_id', participantId)
            .eq('item_id', choice.reward_item_id);
        } else {
          await supabase
            .from('participant_inventory')
            .insert({
              participant_id: participantId,
              item_id: choice.reward_item_id,
              quantity: choice.reward_item_quantity,
            });
        }

        rewardItems.push({
          name: itemName,
          quantity: choice.reward_item_quantity,
          type: 'gain',
        });
      }

      // 스킬 경험치 보상
      if (choice.reward_type === 'skill' && choice.reward_skill_id && choice.reward_skill_experience && choice.reward_skill_experience > 0) {
        const { data: skillData } = await supabase
          .from('room_skills')
          .select('name')
          .eq('id', choice.reward_skill_id)
          .single();

        const skillName = skillData?.name || '알 수 없는 스킬';

        const { data: existingSkill } = await supabase
          .from('participant_skills')
          .select('experience')
          .eq('participant_id', participantId)
          .eq('skill_id', choice.reward_skill_id)
          .single();

        if (existingSkill) {
          await supabase
            .from('participant_skills')
            .update({
              experience: existingSkill.experience + choice.reward_skill_experience,
            })
            .eq('participant_id', participantId)
            .eq('skill_id', choice.reward_skill_id);
        } else {
          await supabase
            .from('participant_skills')
            .insert({
              participant_id: participantId,
              skill_id: choice.reward_skill_id,
              experience: choice.reward_skill_experience,
              level: 1,
            });
        }

        rewardItems.push({
          name: `${skillName} 경험치`,
          quantity: choice.reward_skill_experience,
          type: 'gain',
        });
      }

      return { success: true, items: rewardItems };
    } catch (error) {
      console.error('보상 처리 오류:', error);
      return { success: false };
    }
  };

  const updateProgress = async (participantId: string, scenarioId: string, nextPageId: string, completedChoices: string[]) => {
    try {
      const currentTime = new Date().toISOString();

      const { data: existingData } = await supabase
        .from('participant_story_progress')
        .select('id')
        .eq('participant_id', participantId)
        .eq('scenario_id', scenarioId)
        .maybeSingle();

      if (existingData) {
        const { error: updateError } = await supabase
          .from('participant_story_progress')
          .update({
            current_page_id: nextPageId,
            completed_choices: completedChoices,
            is_completed: false,
            updated_at: currentTime,
          })
          .eq('id', existingData.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('participant_story_progress')
          .insert({
            participant_id: participantId,
            scenario_id: scenarioId,
            room_id: roomId,
            current_page_id: nextPageId,
            completed_choices: completedChoices,
            is_completed: false,
            created_at: currentTime,
            updated_at: currentTime,
          });

        if (insertError) throw insertError;
      }
    } catch (error) {
      console.error('진행 상황 업데이트 실패:', error);
      throw error;
    }
  };

  const handleStoryCompletion = async (completedChoices: string[]) => {
    try {
      const completionTime = new Date().toISOString();
      console.log('스토리 완료 처리 시작');

      const { data: existingData } = await supabase
        .from('participant_story_progress')
        .select('id')
        .eq('participant_id', participantId)
        .eq('scenario_id', scenario.id)
        .maybeSingle();

      if (existingData) {
        await supabase
          .from('participant_story_progress')
          .update({
            current_page_id: null,
            completed_choices: completedChoices,
            is_completed: true,
            updated_at: completionTime,
          })
          .eq('id', existingData.id);
      } else {
        await supabase
          .from('participant_story_progress')
          .insert({
            participant_id: participantId,
            scenario_id: scenario.id,
            room_id: roomId,
            current_page_id: null,
            completed_choices: completedChoices,
            is_completed: true,
            created_at: completionTime,
            updated_at: completionTime,
          });
      }

      await updatePlayRestrictions(participantId, scenario.id, completionTime);

      console.log('스토리 완료 처리 완료');
      alert('스토리가 완료되었습니다!');
      onClose();
    } catch (error) {
      console.error('스토리 완료 처리 실패:', error);
      alert('스토리가 완료되었습니다!');
      onClose();
    }
  };

  const updatePlayRestrictions = async (participantId: string, scenarioId: string, completionTime: string) => {
    try {
      const { data: scenarioData } = await supabase
        .from('story_scenarios')
        .select('allow_repeat, max_repeat_count, repeat_cooldown_minutes')
        .eq('id', scenarioId)
        .single();

      if (!scenarioData) return;

      let { data: restrictionData } = await supabase
        .from('scenario_play_restrictions')
        .select('*')
        .eq('participant_id', participantId)
        .eq('scenario_id', scenarioId)
        .maybeSingle();

      if (!restrictionData) {
        const { data: newRestriction } = await supabase
          .from('scenario_play_restrictions')
          .insert({
            participant_id: participantId,
            scenario_id: scenarioId,
            play_count: 0,
            is_blocked: false,
            created_at: completionTime,
          })
          .select()
          .single();

        restrictionData = newRestriction;
      }

      if (!restrictionData) return;

      const newPlayCount = (restrictionData.play_count || 0) + 1;

      let cooldownUntil = null;
      if (scenarioData.allow_repeat && scenarioData.repeat_cooldown_minutes > 0) {
        const cooldownMs = scenarioData.repeat_cooldown_minutes * 60 * 1000;
        cooldownUntil = new Date(new Date(completionTime).getTime() + cooldownMs).toISOString();
      }

      await supabase
        .from('scenario_play_restrictions')
        .update({
          play_count: newPlayCount,
          last_played_at: completionTime,
          cooldown_until: cooldownUntil,
          updated_at: completionTime,
        })
        .eq('participant_id', participantId)
        .eq('scenario_id', scenarioId);
    } catch (error) {
      console.error('플레이 제한 업데이트 실패:', error);
    }
  };

  const giveRewards = async (rewards: any) => {
    try {
      console.log('보상 지급 처리 시작:', rewards);

      if (rewards.currency && participantCurrency) {
        try {
          const { error: currencyError } = await supabase
            .from('participant_currency')
            .update({
              amount: participantCurrency.amount + rewards.currency,
            })
            .eq('id', participantCurrency.id);

          if (currencyError) {
            console.error('화폐 보상 지급 실패:', currencyError);
          } else {
            console.log('화폐 보상 지급 성공:', rewards.currency);
          }
        } catch (currencyRewardError) {
          console.error('화폐 보상 처리 오류:', currencyRewardError);
        }
      }

      if (rewards.items && Array.isArray(rewards.items)) {
        for (const rewardItem of rewards.items) {
          try {
            const { data: roomItem, error: itemError } = await supabase
              .from('room_items')
              .select('*')
              .eq('room_id', roomId)
              .eq('name', rewardItem.name)
              .single();

            if (itemError) {
              console.error('아이템 조회 실패:', itemError);
              continue;
            }

            if (roomItem) {
              const { data: existingItem, error: existingError } = await supabase
                .from('participant_inventory')
                .select('*')
                .eq('participant_id', participantId)
                .eq('item_id', roomItem.id)
                .single();

              if (existingError && existingError.code !== 'PGRST116') {
                console.error('기존 아이템 조회 실패:', existingError);
                continue;
              }

              if (existingItem) {
                const { error: updateError } = await supabase
                  .from('participant_inventory')
                  .update({
                    quantity: existingItem.quantity + rewardItem.quantity,
                  })
                  .eq('id', existingItem.id);

                if (updateError) {
                  console.error('아이템 수량 증가 실패:', updateError);
                } else {
                  console.log('아이템 수량 증가 성공:', rewardItem.name, rewardItem.quantity);
                }
              } else {
                const { error: insertError } = await supabase
                  .from('participant_inventory')
                  .insert({
                    participant_id: participantId,
                    item_id: roomItem.id,
                    quantity: rewardItem.quantity,
                  });

                if (insertError) {
                  console.error('새 아이템 추가 실패:', insertError);
                } else {
                  console.log('새 아이템 추가 성공:', rewardItem.name, rewardItem.quantity);
                }
              }
            }
          } catch (itemRewardError) {
            console.error('아이템 보상 처리 오류:', itemRewardError);
            continue;
          }
        }
      }

      console.log('보상 지급 처리 완료');
    } catch (error) {
      console.error('보상 지급 전체 실패:', error);
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">스토리를 불러오는 중...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-red-600">스토리 오류</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
              <i className="ri-error-warning-line text-2xl text-red-500"></i>
            </div>
            <h3 className="text-lg font-medium text-gray-800 mb-2">스토리를 불러올 수 없습니다</h3>
            <p className="text-gray-600 mb-6">{error}</p>

            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  setError(null);
                  loadStoryData();
                }}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 cursor-pointer"
                type="button"
              >
                다시 시도
              </button>
              <button
                onClick={onClose}
                className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600 cursor-pointer"
                type="button"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!currentPage) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">스토리 준비 중</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
              <i className="ri-book-line text-2xl text-gray-400"></i>
            </div>
            <h3 className="text-lg font-medium text-gray-800 mb-2">스토리를 준비하고 있습니다</h3>
            <p className="text-gray-600 mb-6">잠시만 기다려주세요...</p>

            <button
              onClick={onClose}
              className="bg-gray-500 text-white px-6 py-2 rounded-lg hover:bg-gray-600 cursor-pointer"
              type="button"
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 기존 모달 내용 */}
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-hidden">
          <div className="flex justify-between items-center p-4 border-b border-gray-200">
            <h2 className="text-lg font-bold">{scenario.title}</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="flex flex-col max-h-[calc(90vh-80px)] overflow-y-auto">
            <div
              className="relative bg-cover bg-center bg-gray-100 min-h-[200px] flex items-center justify-center"
              style={{
                backgroundImage: currentPage.background_image
                  ? `url(${currentPage.background_image})`
                  : scenario.background_image
                  ? `url(${scenario.background_image})`
                  : 'none',
              }}
            >
              {(currentPage.background_image || scenario.background_image) && (
                <div className="absolute inset-0 bg-black/40"></div>
              )}

              <div className="relative z-10 p-4 w-full">
                <div className="bg-white/95 backdrop-blur-sm rounded-lg p-4">
                  <h3 className="text-lg font-bold mb-3 text-gray-800">{currentPage.title}</h3>
                  <div className="text-gray-700 text-sm leading-relaxed whitespace-pre-wrap">
                    {currentPage.content}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-4">
              {choices.length > 0 ? (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-800 mb-3 text-sm">선택하세요:</h4>
                  {choices.map(choice => {
                    const conditionCheck = checkConditions(choice);
                    return (
                      <button
                        key={choice.id}
                        onClick={() => handleChoiceSelect(choice)}
                        disabled={!conditionCheck.canSelect}
                        className={`w-full text-left p-3 rounded-lg border transition-colors text-sm ${
                          conditionCheck.canSelect
                            ? 'border-gray-200 hover:border-blue-300 hover:bg-blue-50 cursor-pointer'
                            : 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                        }`}
                        type="button"
                      >
                        <div className="flex justify-between items-start">
                          <span className="flex-1">{choice.choice_text}</span>
                          {!conditionCheck.canSelect && (
                            <span className="text-xs text-red-500 ml-2">{conditionCheck.reason}</span>
                          )}
                        </div>

                        {choice.rewards && conditionCheck.canSelect && (
                          <div className="mt-2 text-xs text-green-600">
                            {choice.rewards.currency && `💰 +${choice.rewards.currency}`}
                            {choice.rewards.items &&
                              choice.rewards.items.map((item: any, index: number) => (
                                <span key={index} className="ml-2">
                                  📦 {item.name} x{item.quantity}
                                </span>
                              ))}
                          </div>
                        )}

                        {choice.next_page_id && (
                          <div className="mt-1 text-xs text-gray-500">→ 다음 페이지로 이동</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6">
                  <p className="text-gray-600 mb-4 text-sm">스토리가 완료되었습니다!</p>
                  <button
                    onClick={onClose}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
                    type="button"
                  >
                    닫기
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 시스템 메시지 모달 */}
      {systemMessage && (
        <SystemMessage
          type={systemMessage.type}
          message={systemMessage.message}
          items={systemMessage.items || []}
          onClose={() => setSystemMessage(null)}
        />
      )}
    </>
  );
};

export default StoryViewerModal;
