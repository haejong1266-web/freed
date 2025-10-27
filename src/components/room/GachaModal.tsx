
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
  gacha_system_enabled?: boolean;
  currency_system_enabled?: boolean;
  currency_name?: string;
  currency_unit?: string;
}

interface GachaPool {
  id: string;
  name: string;
  description: string;
  image_url: string;
  is_active: boolean;
  ticket_cost: number;
  currency_cost: number;
  max_pulls_per_day: number;
  ticket_item_id?: string;
  ticket_item_cost?: number;
}

interface GachaTicket {
  id: string;
  ticket_type: string;
  quantity: number;
  expires_at: string;
}

interface GachaResult {
  item_type: 'item' | 'skill' | 'currency';
  item_id: string;
  item_name: string;
  item_image: string;
  quantity: number;
  is_jackpot: boolean;
}

interface GachaModalProps {
  roomId: string;
  participantId: string;
  room: Room | null;
  onClose: () => void;
  onGachaComplete: () => void;
}

const GachaModal = ({
  roomId,
  participantId,
  room,
  onClose,
  onGachaComplete,
}: GachaModalProps) => {
  const [gachaPools, setGachaPools] = useState<GachaPool[]>([]);
  const [gachaTickets, setGachaTickets] = useState<GachaTicket[]>([]);
  const [currentCurrency, setCurrentCurrency] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedPool, setSelectedPool] = useState<GachaPool | null>(null);
  const [pullCount, setPullCount] = useState(1);
  const [showResult, setShowResult] = useState(false);
  const [gachaResults, setGachaResults] = useState<GachaResult[]>([]);
  const [pulling, setPulling] = useState(false);
  
  // 일일 뽑기 한도 관련 상태 추가
  const [dailyPullCounts, setDailyPullCounts] = useState<Record<string, number>>({});
  
  // 뽑기권 아이템 인벤토리 상태 추가
  const [ticketItemInventory, setTicketItemInventory] = useState<Record<string, number>>({});

  // Modified useEffect with additional dependencies
  useEffect(() => {
    if (room?.gacha_system_enabled) {
      fetchGachaPools();
      fetchGachaTickets();
      fetchDailyPullCounts();
      fetchTicketItemInventory();
      if (room?.currency_system_enabled) {
        fetchCurrentCurrency();
      }
    }
  }, [room?.gacha_system_enabled, roomId, participantId]);

  // fetchGachaPools - 뽑기 관리에서 생성된 풀들을 가져오도록 수정
  const fetchGachaPools = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('gacha_pools')
        .select('*')
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setGachaPools(data || []);
    } catch (error) {
      console.error('가챠 풀 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  // fetchGachaTickets
  const fetchGachaTickets = async () => {
    try {
      const { data, error } = await supabase
        .from('gacha_tickets')
        .select('*')
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .gt('quantity', 0);

      if (error) throw error;
      setGachaTickets(data || []);
    } catch (error) {
      console.error('가챠 티켓 로드 실패:', error);
    }
  };

  // 뽑기권 아이템 인벤토리 조회 함수 추가
  const fetchTicketItemInventory = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select('item_id, quantity')
        .eq('participant_id', participantId);

      if (error) throw error;
      
      const inventory: Record<string, number> = {};
      (data || []).forEach(item => {
        inventory[item.item_id] = item.quantity;
      });
      
      setTicketItemInventory(inventory);
    } catch (error) {
      console.error('뽑기권 아이템 인벤토리 로드 실패:', error);
    }
  };

  // fetchCurrentCurrency
  const fetchCurrentCurrency = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      setCurrentCurrency(data?.amount || 0);
    } catch (error) {
      console.error('화폐 정보 로드 실패:', error);
    }
  };

  // 일일 뽑기 횟수 조회 함수 추가
  const fetchDailyPullCounts = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const { data, error } = await supabase
        .from('gacha_history')
        .select('pool_id, pull_count')
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .gte('created_at', `${today}T00:00:00.000Z`)
        .lt('created_at', `${today}T23:59:59.999Z`);

      if (error) throw error;

      const counts: Record<string, number> = {};
      (data || []).forEach((record: any) => {
        if (!counts[record.pool_id]) {
          counts[record.pool_id] = 0;
        }
        counts[record.pool_id] += record.pull_count;
      });

      setDailyPullCounts(counts);
    } catch (error) {
      console.error('일일 뽑기 횟수 조회 실패:', error);
    }
  };

  // 뽑기 가능 여부 확인 함수 수정 - 더 엄격한 검증
  const canPull = (pool: GachaPool, requestedPullCount: number = pullCount) => {
    // 일일 한도 확인 (가장 우선)
    if (pool.max_pulls_per_day && pool.max_pulls_per_day > 0) {
      const todayPulls = dailyPullCounts[pool.id] || 0;
      const remainingPulls = pool.max_pulls_per_day - todayPulls;
      if (requestedPullCount > remainingPulls) {
        return false;
      }
    }

    // 뽑기권 확인
    let hasTickets = false;
    
    // 기본 티켓 확인
    if (pool.ticket_cost > 0) {
      const basicTickets = gachaTickets.find(ticket => 
        ticket.ticket_type === 'basic' && ticket.quantity >= pool.ticket_cost * requestedPullCount
      );
      if (basicTickets) {
        hasTickets = true;
      }
    }
    
    // 아이템 뽑기권 확인
    if (!hasTickets && pool.ticket_item_id && pool.ticket_item_cost && pool.ticket_item_cost > 0) {
      const itemTicketCount = ticketItemInventory[pool.ticket_item_id] || 0;
      if (itemTicketCount >= pool.ticket_item_cost * requestedPullCount) {
        hasTickets = true;
      }
    }
    
    // 화폐로 뽑기 가능한지 확인
    const hasCurrency = pool.currency_cost === 0 || currentCurrency >= pool.currency_cost * requestedPullCount;
    
    // 뽑기권이나 화폐 중 하나라도 충족하면 가능
    return hasTickets || hasCurrency;
  };

  // 최대 뽑기 가능 개수 계산 함수 수정
  const getMaxPullCount = (pool: GachaPool) => {
    let maxByResource = 10; // 기본 최대값
    
    // 일일 한도 기준 최대값 (가장 우선)
    if (pool.max_pulls_per_day && pool.max_pulls_per_day > 0) {
      const todayPulls = dailyPullCounts[pool.id] || 0;
      const remainingPulls = pool.max_pulls_per_day - todayPulls;
      maxByResource = Math.min(maxByResource, remainingPulls);
    }
    
    // 자원별 최대값 계산
    let maxByTickets = 0;
    let maxByCurrency = 0;
    
    // 기본 티켓 기준 최대값
    if (pool.ticket_cost > 0) {
      const basicTicket = gachaTickets.find(ticket => ticket.ticket_type === 'basic');
      if (basicTicket && basicTicket.quantity >= pool.ticket_cost) {
        maxByTickets = Math.max(maxByTickets, Math.floor(basicTicket.quantity / pool.ticket_cost));
      }
    }
    
    // 아이템 뽑기권 기준 최대값
    if (pool.ticket_item_id && pool.ticket_item_cost && pool.ticket_item_cost > 0) {
      const itemTicketCount = ticketItemInventory[pool.ticket_item_id] || 0;
      if (itemTicketCount >= pool.ticket_item_cost) {
        maxByTickets = Math.max(maxByTickets, Math.floor(itemTicketCount / pool.ticket_item_cost));
      }
    }
    
    // 화폐 기준 최대값
    if (pool.currency_cost > 0) {
      maxByCurrency = Math.floor(currentCurrency / pool.currency_cost);
    }
    
    // 뽑기권과 화폐 중 더 많이 뽑을 수 있는 것 선택
    const maxByPayment = Math.max(maxByTickets, maxByCurrency);
    
    // 일일 한도와 결제 수단 중 더 작은 값 선택
    return Math.max(0, Math.min(maxByResource, maxByPayment));
  };

  // 뽑기 개수 변경 시 한도 확인
  const handlePullCountChange = (pool: GachaPool, newCount: number) => {
    const maxPossible = getMaxPullCount(pool);
    const adjustedCount = Math.min(Math.max(1, newCount), maxPossible);
    setPullCount(adjustedCount);
    
    if (newCount > maxPossible && maxPossible > 0) {
      // 한도 초과 시 경고 메시지 (선택사항)
      console.log(`최대 ${maxPossible}회까지만 뽑을 수 있습니다.`);
    }
  };

  const pullGacha = async (pool: GachaPool) => {
    // 뽑기 가능 여부 재확인
    if (!canPull(pool, pullCount)) {
      // 구체적인 오류 메시지 제공
      if (pool.max_pulls_per_day && pool.max_pulls_per_day > 0) {
        const todayPulls = dailyPullCounts[pool.id] || 0;
        const remainingPulls = pool.max_pulls_per_day - todayPulls;
        if (pullCount > remainingPulls) {
          alert(`일일 뽑기 한도를 초과했습니다. 오늘 남은 뽑기 횟수: ${remainingPulls}회`);
          return;
        }
      }
      
      alert('뽑기권이나 화폐가 부족합니다.');
      return;
    }

    setPulling(true);
    try {
      // 가챠 아이템 목록 가져오기 - 뽑기 관리에서 설정된 아이템들 사용
      const { data: gachaItems, error: itemsError } = await supabase
        .from('gacha_items')
        .select('*')
        .eq('pool_id', pool.id)
        .eq('room_id', roomId);

      if (itemsError) throw itemsError;

      if (!gachaItems || gachaItems.length === 0) {
        alert('이 가챠 풀에는 아이템이 없습니다.');
        return;
      }

      // 비용 차감 - 우선순위: 기본 티켓 > 아이템 뽑기권 > 화폐
      let usedBasicTicket = false;
      let usedItemTicket = false;
      
      // 기본 티켓 사용 시도
      if (pool.ticket_cost > 0) {
        const availableTicket = gachaTickets.find(ticket => 
          ticket.ticket_type === 'basic' && ticket.quantity >= pool.ticket_cost * pullCount
        );
        if (availableTicket) {
          const { error } = await supabase
            .from('gacha_tickets')
            .update({ quantity: availableTicket.quantity - (pool.ticket_cost * pullCount) })
            .eq('id', availableTicket.id);

          if (error) throw error;
          usedBasicTicket = true;
        }
      }
      
      // 아이템 뽑기권 사용 시도 (기본 티켓이 없을 때)
      if (!usedBasicTicket && pool.ticket_item_id && pool.ticket_item_cost && pool.ticket_item_cost > 0) {
        const itemTicketCount = ticketItemInventory[pool.ticket_item_id] || 0;
        if (itemTicketCount >= pool.ticket_item_cost * pullCount) {
          // 인벤토리에서 아이템 뽑기권 차감
          const { data: currentItem } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', participantId)
            .eq('item_id', pool.ticket_item_id)
            .single();

          if (currentItem) {
            const newQuantity = currentItem.quantity - (pool.ticket_item_cost * pullCount);
            if (newQuantity <= 0) {
              await supabase
                .from('participant_inventory')
                .delete()
                .eq('id', currentItem.id);
            } else {
              await supabase
                .from('participant_inventory')
                .update({ quantity: newQuantity })
                .eq('id', currentItem.id);
            }
            usedItemTicket = true;
          }
        }
      }

      // 화폐 사용 (티켓이 모두 없을 때)
      if (!usedBasicTicket && !usedItemTicket && pool.currency_cost > 0 && room?.currency_system_enabled) {
        const { error } = await supabase
          .from('participant_currency')
          .update({ amount: currentCurrency - (pool.currency_cost * pullCount) })
          .eq('participant_id', participantId)
          .eq('room_id', roomId);

        if (error) throw error;
      }

      // 개선된 가챠 실행 - 한 번에 여러 종류의 아이템이 나올 수 있도록 수정
      const results: GachaResult[] = [];
      const itemCounts: { [key: string]: number } = {};

      for (let i = 0; i < pullCount; i++) {
        const pullResults: any[] = [];
        
        // 모든 아이템에 대해 확률 체크 (여러 개가 동시에 나올 수 있음)
        for (const item of gachaItems) {
          const randomValue = Math.random() * 100;
          if (randomValue <= item.drop_rate) {
            const baseQuantity = Math.floor(Math.random() * (item.max_quantity - item.min_quantity + 1)) + item.min_quantity;
            pullResults.push({
              ...item,
              quantity: baseQuantity
            });
          }
        }
        
        // 아무것도 나오지 않았다면 가장 높은 확률의 아이템 하나는 보장
        if (pullResults.length === 0) {
          const sortedItems = [...gachaItems].sort((a, b) => b.drop_rate - a.drop_rate);
          const guaranteedItem = sortedItems[0];
          const baseQuantity = Math.floor(Math.random() * (guaranteedItem.max_quantity - guaranteedItem.min_quantity + 1)) + guaranteedItem.min_quantity;
          pullResults.push({
            ...guaranteedItem,
            quantity: baseQuantity
          });
        }
        
        // 결과를 전체 결과에 합치기
        for (const selectedItem of pullResults) {
          const itemKey = `${selectedItem.item_type}-${selectedItem.item_id}`;
          if (itemCounts[itemKey]) {
            itemCounts[itemKey] += selectedItem.quantity;
          } else {
            itemCounts[itemKey] = selectedItem.quantity;
            results.push({
              item_type: selectedItem.item_type,
              item_id: selectedItem.item_id,
              item_name: selectedItem.item_name,
              item_image: selectedItem.item_image,
              quantity: selectedItem.quantity,
              is_jackpot: selectedItem.is_jackpot
            });
          }
        }
      }

      // 결과 배열의 수량을 합친 수량으로 업데이트
      results.forEach(result => {
        const itemKey = `${result.item_type}-${result.item_id}`;
        result.quantity = itemCounts[itemKey];
      });

      // 아이템 지급 - 합쳐진 수량으로 한 번에 지급
      for (const result of results) {
        if (result.item_type === 'item') {
          const { data: existingItems, error: queryError } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', participantId)
            .eq('item_id', result.item_id)
            .eq('enhancement_level', 0);

          if (queryError) {
            console.error('기존 아이템 조회 실패:', queryError);
            throw queryError;
          }

          const existingItem = existingItems && existingItems.length > 0 ? existingItems[0] : null;

          if (existingItem) {
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({ quantity: existingItem.quantity + result.quantity })
              .eq('id', existingItem.id);

            if (updateError) {
              console.error('아이템 수량 업데이트 실패:', updateError);
              throw updateError;
            }
          } else {
            const { error: insertError } = await supabase
              .from('participant_inventory')
              .insert({
                item_id: result.item_id,
                participant_id: participantId,
                quantity: result.quantity,
                enhancement_level: 0,
                received_at: new Date().toISOString()
              });

            if (insertError) {
              console.error('새 아이템 추가 실패:', insertError);
              throw insertError;
            }
          }
        } else if (result.item_type === 'skill') {
          const { data: existingSkills, error: skillQueryError } = await supabase
            .from('participant_skills')
            .select('*')
            .eq('participant_id', participantId)
            .eq('skill_id', result.item_id);

          if (skillQueryError) {
            console.error('기존 스킬 조회 실패:', skillQueryError);
            throw skillQueryError;
          }

          const existingSkill = existingSkills && existingSkills.length > 0 ? existingSkills[0] : null;

          if (existingSkill) {
            await supabase
              .from('participant_skills')
              .update({ 
                experience: existingSkill.experience + result.quantity * 10 
              })
              .eq('id', existingSkill.id);
          } else {
            await supabase
              .from('participant_skills')
              .insert({
                room_id: roomId,
                participant_id: participantId,
                skill_id: result.item_id,
                level: 1,
                experience: 0,
                last_used: new Date().toISOString()
              });
          }
        } else if (result.item_type === 'currency') {
          if (room?.currency_system_enabled) {
            const { data: currencyData, error: currencyQueryError } = await supabase
              .from('participant_currency')
              .select('amount')
              .eq('participant_id', participantId)
              .eq('room_id', roomId);

            if (currencyQueryError) {
              console.error('화폐 조회 실패:', currencyQueryError);
              throw currencyQueryError;
            }

            const existingCurrency = currencyData && currencyData.length > 0 ? currencyData[0] : null;

            if (existingCurrency) {
              await supabase
                .from('participant_currency')
                .update({ amount: existingCurrency.amount + result.quantity })
                .eq('participant_id', participantId)
                .eq('room_id', roomId);
            } else {
              await supabase
                .from('participant_currency')
                .insert({
                  participant_id: participantId,
                  room_id: roomId,
                  amount: result.quantity
                });
            }
          }
        }
      }

      // 가챠 기록 저장 시 일일 뽑기 횟수 업데이트
      await supabase
        .from('gacha_history')
        .insert({
          room_id: roomId,
          participant_id: participantId,
          pool_id: pool.id,
          results: results,
          pull_count: pullCount,
          ticket_cost: usedBasicTicket ? pool.ticket_cost * pullCount : 0,
          currency_cost: (!usedBasicTicket && !usedItemTicket) ? pool.currency_cost * pullCount : 0
        });

      setGachaResults(results);
      setShowResult(true);
      
      // 데이터 새로고침
      fetchGachaTickets();
      fetchDailyPullCounts();
      fetchTicketItemInventory();
      if (room?.currency_system_enabled) {
        fetchCurrentCurrency();
      }
    } catch (error) {
      console.error('가챠 실행 실패:', error);
      alert('가챠 실행에 실패했습니다.');
    } finally {
      setPulling(false);
    }
  };

  // 뽑기권 정보 표시 함수 추가
  const getTicketInfo = (pool: GachaPool) => {
    const info = [];
    
    // 기본 티켓 정보
    if (pool.ticket_cost > 0) {
      const basicTicket = gachaTickets.find(ticket => ticket.ticket_type === 'basic');
      const basicTicketCount = basicTicket?.quantity || 0;
      info.push({
        type: 'basic',
        name: '기본 뽑기권',
        required: pool.ticket_cost,
        available: basicTicketCount,
        sufficient: basicTicketCount >= pool.ticket_cost
      });
    }
    
    // 아이템 뽑기권 정보
    if (pool.ticket_item_id && pool.ticket_item_cost && pool.ticket_item_cost > 0) {
      const itemTicketCount = ticketItemInventory[pool.ticket_item_id] || 0;
      info.push({
        type: 'item',
        name: '아이템 뽑기권',
        required: pool.ticket_item_cost,
        available: itemTicketCount,
        sufficient: itemTicketCount >= pool.ticket_item_cost
      });
    }
    
    return info;
  };

  // 기존 코드 (조건에 따라 가챠 시스템 비활성화 UI)
  if (!room?.gacha_system_enabled) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl w-full max-w-md">
          <div className="p-4 sm:p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">🎰 뽑기</h2>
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
              <p className="text-gray-600">뽑기 시스템이 비활성화되어 있습니다.</p>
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
            <h2 className="text-lg font-bold">🎰 뽑기</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="space-y-4">
            {/* 보유 자원 표시 - 개선된 버전 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <h4 className="font-semibold text-yellow-800 mb-2 text-sm">💰 보유 자원</h4>
              <div className="space-y-2 text-sm">
                {/* 기본 뽑기권 표시 */}
                {gachaTickets.map((ticket) => (
                  <div key={ticket.id} className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <i className="ri-ticket-line text-purple-600"></i>
                      <span className="text-yellow-700">{ticket.ticket_type} 뽑기권:</span>
                    </div>
                    <span className="font-semibold text-yellow-600">{ticket.quantity}개</span>
                  </div>
                ))}
                
                {/* 화폐 표시 */}
                {room?.currency_system_enabled && (
                  <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <i className="ri-coins-line text-yellow-600"></i>
                      <span className="text-yellow-700">{room.currency_name || '화폐'}:</span>
                    </div>
                    <span className="font-semibold text-yellow-600">
                      {currentCurrency.toLocaleString()} {room.currency_unit || 'G'}
                    </span>
                  </div>
                )}
                
                {/* 뽑기권 아이템 표시 */}
                {Object.entries(ticketItemInventory).filter(([_, count]) => count > 0).map(([itemId, count]) => (
                  <div key={itemId} className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <i className="ri-gift-line text-blue-600"></i>
                      <span className="text-yellow-700">뽑기권 아이템:</span>
                    </div>
                    <span className="font-semibold text-yellow-600">{count}개</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-purple-100 rounded-full mx-auto mb-3">
                <i className="ri-treasure-map-line text-xl sm:text-2xl text-purple-600"></i>
              </div>
              <p className="text-gray-600 mb-4 text-sm">
                뽑기를 돌려서 아이템, 스킬, 화폐를 획득하세요!
              </p>
            </div>

            {loading ? (
              <div className="text-center py-4">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                <p className="mt-2 text-sm text-gray-600">뽑기 풀 로딩 중...</p>
              </div>
            ) : (
              <div className="space-y-3">
                {gachaPools.length === 0 ? (
                  <div className="text-center py-8">
                    <i className="ri-treasure-map-line text-4xl text-gray-400 mb-2 block"></i>
                    <p className="text-sm text-gray-600">이용 가능한 뽑기 풀이 없습니다.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {gachaPools.map((pool) => {
                      const maxPullCount = getMaxPullCount(pool);
                      const todayPulls = dailyPullCounts[pool.id] || 0;
                      const remainingPulls = pool.max_pulls_per_day && pool.max_pulls_per_day > 0 
                        ? pool.max_pulls_per_day - todayPulls 
                        : null;
                      const ticketInfo = getTicketInfo(pool);

                      return (
                        <div
                          key={pool.id}
                          className={`border border-gray-200 rounded-lg p-4 transition-colors ${
                            maxPullCount > 0 ? 'bg-purple-50 hover:bg-purple-100' : 'bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center space-x-3 mb-3">
                            <img
                              src={pool.image_url}
                              alt={pool.name}
                              className="w-12 h-12 rounded object-cover"
                            />
                            <div className="flex-1">
                              <h4 className="font-semibold text-sm">{pool.name}</h4>
                              <p className="text-xs text-gray-600">{pool.description}</p>
                              
                              {/* 뽑기 비용 정보 개선 */}
                              <div className="mt-2 space-y-1">
                                {/* 뽑기권 정보 표시 */}
                                {ticketInfo.map((info, index) => (
                                  <div key={index} className="flex items-center justify-between text-xs">
                                    <span className={`${info.type === 'basic' ? 'text-purple-600' : 'text-blue-600'}`}>
                                      🎫 {info.name}: {info.required}개 필요
                                    </span>
                                    <span className={`font-medium ${info.sufficient ? 'text-green-600' : 'text-red-600'}`}>
                                      보유: {info.available}개
                                    </span>
                                  </div>
                                ))}
                                
                                {/* 화폐 비용 표시 */}
                                {pool.currency_cost > 0 && (
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-yellow-600">
                                      💰 화폐: {pool.currency_cost} {room?.currency_unit || 'G'}
                                    </span>
                                    <span className={`font-medium ${currentCurrency >= pool.currency_cost ? 'text-green-600' : 'text-red-600'}`}>
                                      보유: {currentCurrency.toLocaleString()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          
                          {/* 일일 한도 표시 개선 */}
                          {pool.max_pulls_per_day && pool.max_pulls_per_day > 0 && (
                            <div className="mb-3">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-gray-600 font-medium">📅 일일 뽑기 한도</span>
                                <span className={`font-bold ${remainingPulls === 0 ? 'text-red-600' : remainingPulls! <= 3 ? 'text-orange-600' : 'text-blue-600'}`}>
                                  {todayPulls}/{pool.max_pulls_per_day} (남은 횟수: {remainingPulls}회)
                                </span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div
                                  className={`h-2 rounded-full transition-all ${
                                    remainingPulls === 0 ? 'bg-red-500' : 
                                    remainingPulls! <= 3 ? 'bg-orange-500' : 'bg-blue-500'
                                  }`}
                                  style={{ 
                                    width: `${Math.min(100, (todayPulls / pool.max_pulls_per_day) * 100)}%` 
                                  }}
                                ></div>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handlePullCountChange(pool, pullCount - 1)}
                                disabled={pullCount <= 1}
                                className="w-6 h-6 flex items-center justify-center bg-gray-200 text-gray-600 rounded hover:bg-gray-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                type="button"
                              >
                                -
                              </button>
                              <span className="text-sm font-medium w-8 text-center">{pullCount}</span>
                              <button
                                onClick={() => handlePullCountChange(pool, pullCount + 1)}
                                disabled={pullCount >= maxPullCount}
                                className="w-6 h-6 flex items-center justify-center bg-gray-200 text-gray-600 rounded hover:bg-gray-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                type="button"
                              >
                                +
                              </button>
                            </div>

                            <button
                              onClick={() => {
                                setSelectedPool(pool);
                                pullGacha(pool);
                              }}
                              disabled={maxPullCount === 0 || pulling}
                              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                                maxPullCount > 0 && !pulling
                                  ? 'bg-purple-600 text-white hover:bg-purple-700'
                                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                              }`}
                              type="button"
                            >
                              {pulling ? '뽑는 중...' : 
                               maxPullCount === 0 ? (
                                 remainingPulls === 0 ? '일일 한도 초과' : '자원 부족'
                               ) : 
                               `${pullCount}회 뽑기`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 뽑기 이용 안내 개선 */}
            {gachaPools.length > 0 && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                <p className="text-sm text-purple-700 font-medium mb-2">
                  💡 뽑기 이용 안내
                </p>
                <ul className="text-xs text-purple-600 space-y-1">
                  <li>• 뽑기권(기본/아이템) 또는 화폐로 뽑기를 이용할 수 있습니다</li>
                  <li>• 뽑기권이 우선적으로 사용되며, 없을 경우 화폐가 사용됩니다</li>
                  <li>• 일일 뽑기 한도가 설정된 경우 하루에 정해진 횟수만 뽑을 수 있습니다</li>
                  <li>• 한 번에 최대 10회까지 연속 뽑기 가능합니다</li>
                  <li>• 획득한 아이템은 자동으로 인벤토리에 추가됩니다</li>
                </ul>
              </div>
            )}
          </div>

          {/* 뽑기 결과 모달 - 개선된 버전 */}
          {showResult && gachaResults.length > 0 && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">🎉 뽑기 결과</h3>
                    <button
                      onClick={() => {
                        setShowResult(false);
                        setGachaResults([]);
                        onGachaComplete();
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  {/* 뽑기 요약 정보 */}
                  <div className="bg-gradient-to-r from-purple-100 to-pink-100 rounded-lg p-3 mb-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-purple-800">
                          {pullCount}회 뽑기 완료!
                        </p>
                        <p className="text-xs text-purple-600">
                          총 {gachaResults.length}종류 {gachaResults.reduce((sum, r) => sum + r.quantity, 0)}개 획득
                        </p>
                      </div>
                      <div className="text-right">
                        {gachaResults.some(r => r.is_jackpot) && (
                          <div className="bg-red-500 text-white text-xs px-2 py-1 rounded-full font-bold animate-pulse">
                            🎊 JACKPOT!
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {gachaResults.map((result, index) => (
                      <div
                        key={index}
                        className={`relative flex items-center space-x-3 p-3 rounded-lg border-2 transition-all ${
                          result.is_jackpot
                            ? 'bg-gradient-to-r from-yellow-100 to-orange-100 border-yellow-400 shadow-lg'
                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {result.is_jackpot && (
                          <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full font-bold animate-bounce">
                            🎊 JACKPOT!
                          </div>
                        )}
                        <img
                          src={result.item_image}
                          alt={result.item_name}
                          className="w-12 h-12 rounded object-cover"
                        />
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <h4 className="font-semibold text-sm">{result.item_name}</h4>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              result.item_type === 'item' ? 'bg-blue-100 text-blue-800' :
                              result.item_type === 'skill' ? 'bg-purple-100 text-purple-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {result.item_type === 'item' ? '아이템' : 
                               result.item_type === 'skill' ? '스킬' : '화폐'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-sm text-gray-600">
                              {result.quantity}개 획득
                            </p>
                            {result.quantity > 1 && (
                              <div className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full font-medium">
                                +{result.quantity}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 획득 아이템 통계 */}
                  <div className="mt-4 bg-blue-50 rounded-lg p-3">
                    <h4 className="font-medium text-blue-800 mb-2 text-sm">📊 획득 통계</h4>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div>
                        <p className="text-xs text-blue-600">아이템</p>
                        <p className="font-bold text-blue-800">
                          {gachaResults.filter(r => r.item_type === 'item').length}종
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-purple-600">스킬</p>
                        <p className="font-bold text-purple-800">
                          {gachaResults.filter(r => r.item_type === 'skill').length}종
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-yellow-600">화폐</p>
                        <p className="font-bold text-yellow-800">
                          {gachaResults.filter(r => r.item_type === 'currency').reduce((sum, r) => sum + r.quantity, 0)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      onClick={() => {
                        setShowResult(false);
                        setGachaResults([]);
                        onGachaComplete();
                      }}
                      className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors cursor-pointer text-sm"
                      type="button"
                    >
                      확인
                    </button>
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

export default GachaModal;
