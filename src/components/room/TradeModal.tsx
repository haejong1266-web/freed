

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface InventoryItem {
  id: string;
  quantity: number;
  received_at: string;
  room_items: {
    id: string;
    name: string;
    description: string;
    image_url: string;
    rarity?: string;
    rarity_color?: string;
  };
}

interface TradeItem {
  inventoryId: string;
  itemId: string;
  itemName: string;
  itemImage: string;
  quantity: number;
  maxQuantity: number;
}

interface TradeModalProps {
  initiator: Participant;
  target: Participant;
  roomId: string;
  onClose: () => void;
  onTradeComplete: () => void;
}

const TradeModal = ({
  initiator,
  target,
  roomId,
  onClose,
  onTradeComplete,
}: TradeModalProps) => {
  const [initiatorInventory, setInitiatorInventory] = useState<InventoryItem[]>([]);
  const [initiatorOffer, setInitiatorOffer] = useState<TradeItem[]>([]);
  const [initiatorCurrencyOffer, setInitiatorCurrencyOffer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showItemSelector, setShowItemSelector] = useState(false);
  const [pendingTrades, setPendingTrades] = useState<any[]>([]);

  // 화폐 거래 관련 상태 - 내 화폐만 관리
  const [initiatorCurrency, setInitiatorCurrency] = useState(0);
  const [room, setRoom] = useState<any>(null);

  // 거래 응답 관련 상태 (상대방이 거래를 받았을 때)
  const [showTradeResponse, setShowTradeResponse] = useState(false);
  const [currentTradeRequest, setCurrentTradeRequest] = useState<any>(null);
  const [targetOffer, setTargetOffer] = useState<TradeItem[]>([]);
  const [targetCurrencyOffer, setTargetCurrencyOffer] = useState(0);
  const [targetInventory, setTargetInventory] = useState<InventoryItem[]>([]);
  const [targetCurrency, setTargetCurrency] = useState(0); // 거래 응답 시에만 사용

  useEffect(() => {
    fetchRoomInfo();
    fetchInitiatorCurrency();
    fetchPendingTrades();
    fetchInitiatorInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchRoomInfo = async () => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select(
          'currency_system_enabled, currency_name, currency_unit, initial_currency_amount, trade_max_currency',
        )
        .eq('id', roomId)
        .single();

      if (error) throw error;
      setRoom(data);
    } catch (error) {
      console.error('방 정보 로드 실패:', error);
    }
  };

  const fetchPendingTrades = async () => {
    try {
      const { data, error } = await supabase
        .from('item_trades')
        .select(`
          *,
          initiator:room_participants!item_trades_initiator_id_fkey(
            id,
            nickname,
            profile_image
          ),
          target_participant:room_participants!item_trades_target_id_fkey(
            id,
            nickname,
            profile_image
          )
        `)
        .eq('room_id', roomId)
        .in('status', ['pending', 'accepted'])
        .or(`initiator_id.eq.${initiator.id},target_id.eq.${initiator.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const processedTrades = (data || []).map((trade) => ({
        ...trade,
        initiator: trade.initiator || { nickname: '알 수 없음' },
        target: trade.target_participant || { nickname: '알 수 없음' },
      }));

      setPendingTrades(processedTrades);

      // 내가 대상자인 pending 상태 거래가 있으면 응답 모달 표시
      const incomingTrade = processedTrades.find(
        (trade) => trade.target_id === initiator.id && trade.status === 'pending'
      );

      if (incomingTrade) {
        setCurrentTradeRequest(incomingTrade);
        setShowTradeResponse(true);
        fetchTargetInventory();
        fetchTargetCurrency(); // 거래 응답 시에만 대상자 화폐 조회
      }
    } catch (error) {
      console.error('진행 중인 거래 로드 실패:', error);
    }
  };

  const fetchInitiatorInventory = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          received_at,
          room_items (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color
          )
        `)
        .eq('participant_id', initiator.id);

      if (error) throw error;
      setInitiatorInventory(data || []);
    } catch (error) {
      console.error('신청자 인벤토리 로드 실패:', error);
    }
  };

  const fetchTargetInventory = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          received_at,
          room_items (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color
          )
        `)
        .eq('participant_id', target.id);

      if (error) throw error;
      setTargetInventory(data || []);
    } catch (error) {
      console.error('대상자 인벤토리 로드 실패:', error);
    }
  };

  // 거래 취소 함수 수정
  const cancelTrade = async (tradeId: string) => {
    if (!confirm('정말로 거래를 취소하시겠습니까?')) return;

    try {
      setLoading(true);

      // 거래 상태를 rejected로 업데이트 (cancelled 대신 rejected 사용)
      const { error } = await supabase
        .from('item_trades')
        .update({
          status: 'rejected',
          updated_at: new Date().toISOString(),
        })
        .eq('id', tradeId);

      if (error) {
        console.error('거래 취소 DB 오류:', error);
        alert(`거래 취소에 실패했습니다: ${error.message}`);
        return;
      }

      alert('거래가 취소되었습니다.');
      
      // 거래 목록 새로고침
      await fetchPendingTrades();

      // 취소 후 모달 상태 초기화
      setCurrentTradeRequest(null);
      setShowTradeResponse(false);
      
      // 거래 취소 후 메인 모달도 닫기
      onClose();
      
    } catch (error) {
      console.error('거래 취소 실패:', error);
      alert('거래 취소 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  // 신청자(내) 화폐 정보만 조회하는 함수
  const fetchInitiatorCurrency = async () => {
    if (!room?.currency_system_enabled) return;

    try {
      console.log('신청자 화폐 조회 시작:', { participantId: initiator.id, roomId });
      
      let { data: initiatorData, error: initiatorError } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', initiator.id)
        .eq('room_id', roomId)
        .single();

      console.log('신청자 화폐 조회 결과:', { data: initiatorData, error: initiatorError });

      if (initiatorError && initiatorError.code === 'PGRST116') {
        // 화폐 정보가 없으면 초기 화폐 생성
        console.log('신청자 화폐 정보 없음, 초기 화폐 생성 중...');
        
        const initialAmount = room?.initial_currency_amount || 1000;
        const { data: newCurrency, error: insertError } = await supabase
          .from('participant_currency')
          .insert({
            participant_id: initiator.id,
            room_id: roomId,
            amount: initialAmount,
          })
          .select()
          .single();

        if (insertError) {
          console.error('신청자 화폐 생성 실패:', insertError);
          setInitiatorCurrency(initialAmount);
        } else {
          console.log('신청자 화폐 생성 성공:', newCurrency);
          setInitiatorCurrency(newCurrency.amount);
        }
      } else if (initiatorError) {
        console.error('신청자 화폐 조회 실패:', initiatorError);
        setInitiatorCurrency(room?.initial_currency_amount || 1000);
      } else {
        console.log('신청자 화폐 조회 성공:', initiatorData);
        setInitiatorCurrency(initiatorData?.amount || 0);
      }
    } catch (error) {
      console.error('신청자 화폐 정보 로드 실패:', error);
      // 기본값으로 초기 화폐량 설정
      setInitiatorCurrency(room?.initial_currency_amount || 1000);
    }
  };

  // 거래 응답 시에만 사용하는 대상자 화폐 조회 함수
  const fetchTargetCurrency = async () => {
    if (!room?.currency_system_enabled) return;

    try {
      console.log('대상자 화폐 조회 시작:', { participantId: target.id, roomId });
      
      let { data: targetData, error: targetError } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', target.id)
        .eq('room_id', roomId)
        .single();

      console.log('대상자 화폐 조회 결과:', { data: targetData, error: targetError });

      if (targetError && targetError.code === 'PGRST116') {
        // 화폐 정보가 없으면 초기 화폐 생성
        console.log('대상자 화폐 정보 없음, 초기 화폐 생성 중...');
        
        const initialAmount = room?.initial_currency_amount || 1000;
        const { data: newCurrency, error: insertError } = await supabase
          .from('participant_currency')
          .insert({
            participant_id: target.id,
            room_id: roomId,
            amount: initialAmount,
          })
          .select()
          .single();

        if (insertError) {
          console.error('대상자 화폐 생성 실패:', insertError);
          setTargetCurrency(initialAmount);
        } else {
          console.log('대상자 화폐 생성 성공:', newCurrency);
          setTargetCurrency(newCurrency.amount);
        }
      } else if (targetError) {
        console.error('대상자 화폐 조회 실패:', targetError);
        setTargetCurrency(room?.initial_currency_amount || 1000);
      } else {
        console.log('대상자 화폐 조회 성공:', targetData);
        setTargetCurrency(targetData?.amount || 0);
      }
    } catch (error) {
      console.error('대상자 화폐 정보 로드 실패:', error);
      // 기본값으로 초기 화폐량 설정
      setTargetCurrency(room?.initial_currency_amount || 1000);
    }
  };

  // room 정보가 로드된 후 화폐 정보 조회
  useEffect(() => {
    if (room?.currency_system_enabled) {
      fetchInitiatorCurrency();
    }
  }, [room]);

  const addToOffer = (item: InventoryItem, quantity: number) => {
    const existingOffer = initiatorOffer.find((offer) => offer.inventoryId === item.id);
    if (existingOffer) {
      setInitiatorOffer((prev) =>
        prev.map((offer) =>
          offer.inventoryId === item.id
            ? { ...offer, quantity: Math.min(offer.quantity + quantity, offer.maxQuantity) }
            : offer,
        ),
      );
    } else {
      setInitiatorOffer((prev) => [
        ...prev,
        {
          inventoryId: item.id,
          itemId: item.room_items.id,
          itemName: item.room_items.name,
          itemImage: item.room_items.image_url,
          quantity: Math.min(quantity, item.quantity),
          maxQuantity: item.quantity,
        },
      ]);
    }
  };

  const addToTargetOffer = (item: InventoryItem, quantity: number) => {
    const existingOffer = targetOffer.find((offer) => offer.inventoryId === item.id);
    if (existingOffer) {
      setTargetOffer((prev) =>
        prev.map((offer) =>
          offer.inventoryId === item.id
            ? { ...offer, quantity: Math.min(offer.quantity + quantity, offer.maxQuantity) }
            : offer,
        ),
      );
    } else {
      setTargetOffer((prev) => [
        ...prev,
        {
          inventoryId: item.id,
          itemId: item.room_items.id,
          itemName: item.room_items.name,
          itemImage: item.room_items.image_url,
          quantity: Math.min(quantity, item.quantity),
          maxQuantity: item.quantity,
        },
      ]);
    }
  };

  const updateOfferQuantity = (inventoryId: string, quantity: number) => {
    setInitiatorOffer((prev) =>
      prev.map((offer) =>
        offer.inventoryId === inventoryId
          ? { ...offer, quantity: Math.min(Math.max(1, quantity), offer.maxQuantity) }
          : offer,
      ),
    );
  };

  const updateTargetOfferQuantity = (inventoryId: string, quantity: number) => {
    setTargetOffer((prev) =>
      prev.map((offer) =>
        offer.inventoryId === inventoryId
          ? { ...offer, quantity: Math.min(Math.max(1, quantity), offer.maxQuantity) }
          : offer,
      ),
    );
  };

  const removeFromOffer = (inventoryId: string) => {
    setInitiatorOffer((prev) => prev.filter((offer) => offer.inventoryId !== inventoryId));
  };

  const removeFromTargetOffer = (inventoryId: string) => {
    setTargetOffer((prev) => prev.filter((offer) => offer.inventoryId !== inventoryId));
  };

  const createTrade = async () => {
    if (initiatorOffer.length === 0 && initiatorCurrencyOffer === 0) {
      alert('최소 한 개의 아이템이나 화폐를 제안해야 합니다.');
      return;
    }

    // 화폐 제안 검증
    if (initiatorCurrencyOffer > initiatorCurrency) {
      alert('보유한 화폐보다 많은 금액을 제안할 수 없습니다.');
      return;
    }

    // 거래 최대 화폐량 검증 수정
    if (room?.trade_max_currency && room.trade_max_currency > 0 && initiatorCurrencyOffer > room.trade_max_currency) {
      alert(
        `한 번에 거래할 수 있는 최대 화폐량은 ${room.trade_max_currency.toLocaleString()} ${
          room.currency_unit || 'G'
        }입니다.`,
      );
      return;
    }

    try {
      setLoading(true);

      const { error } = await supabase.from('item_trades').insert({
        room_id: roomId,
        initiator_id: initiator.id,
        target_id: target.id,
        initiator_items: initiatorOffer.map((item) => ({
          inventoryId: item.inventoryId,
          itemId: item.itemId,
          itemName: item.itemName,
          quantity: item.quantity,
        })),
        target_items: [],
        initiator_currency: initiatorCurrencyOffer,
        target_currency: 0,
        status: 'pending',
        created_at: new Date().toISOString(),
      });

      if (error) {
        console.error('거래 생성 DB 오류:', error);
        throw error;
      }

      alert('거래 요청이 전송되었습니다! 상대방의 응답을 기다려주세요.');
      onTradeComplete();
    } catch (error) {
      console.error('거래 생성 실패:', error);
      alert('거래 요청 전송에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const respondToTradeRequest = async () => {
    if (!currentTradeRequest) return;

    if (targetOffer.length === 0 && targetCurrencyOffer === 0) {
      alert('최소 한 개의 아이템이나 화폐를 제안해야 합니다.');
      return;
    }

    // 화폐 제안 검증
    if (targetCurrencyOffer > targetCurrency) {
      alert('보유한 화폐보다 많은 금액을 제안할 수 없습니다.');
      return;
    }

    // 거래 최대 화폐량 검증 수정
    if (room?.trade_max_currency && room.trade_max_currency > 0 && targetCurrencyOffer > room.trade_max_currency) {
      alert(
        `한 번에 거래할 수 있는 최대 화폐량은 ${room.trade_max_currency.toLocaleString()} ${
          room.currency_unit || 'G'
        }입니다.`,
      );
      return;
    }

    try {
      setLoading(true);

      const { error } = await supabase
        .from('item_trades')
        .update({
          target_items: targetOffer.map((item) => ({
            inventoryId: item.inventoryId,
            itemId: item.itemId,
            itemName: item.itemName,
            quantity: item.quantity,
          })),
          target_currency: targetCurrencyOffer,
          status: 'accepted', // counter_offer 대신 accepted 사용
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentTradeRequest.id);

      if (error) {
        console.error('거래 응답 DB 오류:', error);
        throw error;
      }

      alert('거래 제안을 보냈습니다! 상대방이 최종 결정을 내릴 때까지 기다려주세요.');
      setShowTradeResponse(false);
      setCurrentTradeRequest(null);
      onTradeComplete();
    } catch (error) {
      console.error('거래 응답 실패:', error);
      alert('거래 응답에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const finalizeTradeDecision = async (
    tradeId: string,
    accept: boolean,
    requestMore: boolean = false,
  ) => {
    try {
      setLoading(true);

      if (requestMore) {
        // 더 요청하기 - 거래를 pending 상태로 되돌림
        const { error } = await supabase
          .from('item_trades')
          .update({
            status: 'pending',
            target_items: [], // 대상자 제안 초기화
            target_currency: 0, // 대상자 화폐 제안 초기화
            updated_at: new Date().toISOString(),
          })
          .eq('id', tradeId);

        if (error) {
          console.error('더 요청 DB 오류:', error);
          throw error;
        }

        alert('상대방에게 더 많은 제안을 요청했습니다.');
        await fetchPendingTrades();
        return;
      }

      if (accept) {
        // 거래 수락 - 실제 교환 처리
        const trade = pendingTrades.find((t) => t.id === tradeId);
        if (!trade) {
          alert('거래 정보를 찾을 수 없습니다.');
          return;
        }

        // 화폐 거래 처리
        if (trade.initiator_currency > 0 || trade.target_currency > 0) {
          // 신청자 화폐 처리
          if (trade.initiator_currency > 0) {
            const { data: initiatorCurrencyData, error: initiatorCurrencyError } = await supabase
              .from('participant_currency')
              .select('amount')
              .eq('participant_id', trade.initiator_id)
              .eq('room_id', roomId)
              .single();

            if (initiatorCurrencyError) {
              console.error('신청자 화폐 조회 실패:', initiatorCurrencyError);
              throw new Error('신청자 화폐 정보를 가져올 수 없습니다.');
            }

            if (initiatorCurrencyData.amount < trade.initiator_currency) {
              alert('신청자의 화폐가 부족합니다.');
              return;
            }

            // 신청자 화폐 차감
            const { error: deductError } = await supabase
              .from('participant_currency')
              .update({ amount: initiatorCurrencyData.amount - trade.initiator_currency })
              .eq('participant_id', trade.initiator_id)
              .eq('room_id', roomId);

            if (deductError) {
              console.error('신청자 화폐 차감 실패:', deductError);
              throw deductError;
            }

            // 대상자 화폐 증가
            const { data: targetCurrencyData, error: targetCurrencyError } = await supabase
              .from('participant_currency')
              .select('amount')
              .eq('participant_id', trade.target_id)
              .eq('room_id', roomId)
              .single();

            if (targetCurrencyError && targetCurrencyError.code === 'PGRST116') {
              // 대상자 화폐 정보가 없으면 생성
              const { error: insertError } = await supabase.from('participant_currency').insert({
                participant_id: trade.target_id,
                room_id: roomId,
                amount: trade.initiator_currency,
              });

              if (insertError) {
                console.error('대상자 화폐 생성 실패:', insertError);
                throw insertError;
              }
            } else if (targetCurrencyError) {
              console.error('대상자 화폐 조회 실패:', targetCurrencyError);
              throw targetCurrencyError;
            } else {
              const { error: addError } = await supabase
                .from('participant_currency')
                .update({ amount: targetCurrencyData.amount + trade.initiator_currency })
                .eq('participant_id', trade.target_id)
                .eq('room_id', roomId);

              if (addError) {
                console.error('대상자 화폐 증가 실패:', addError);
                throw addError;
              }
            }
          }

          // 대상자 화폐 처리
          if (trade.target_currency > 0) {
            const { data: targetCurrencyData, error: targetCurrencyError } = await supabase
              .from('participant_currency')
              .select('amount')
              .eq('participant_id', trade.target_id)
              .eq('room_id', roomId)
              .single();

            if (targetCurrencyError) {
              console.error('대상자 화폐 조회 실패:', targetCurrencyError);
              throw targetCurrencyError;
            }

            if (targetCurrencyData.amount < trade.target_currency) {
              alert('대상자의 화폐가 부족합니다.');
              return;
            }

            // 대상자 화폐 차감
            const { error: deductError } = await supabase
              .from('participant_currency')
              .update({ amount: targetCurrencyData.amount - trade.target_currency })
              .eq('participant_id', trade.target_id)
              .eq('room_id', roomId);

            if (deductError) {
              console.error('대상자 화폐 차감 실패:', deductError);
              throw deductError;
            }

            // 신청자 화폐 증가
            const { data: initiatorCurrencyData, error: initiatorCurrencyError } = await supabase
              .from('participant_currency')
              .select('amount')
              .eq('participant_id', trade.initiator_id)
              .eq('room_id', roomId)
              .single();

            if (initiatorCurrencyError && initiatorCurrencyError.code === 'PGRST116') {
              // 신청자 화폐 정보가 없으면 생성
              const { error: insertError } = await supabase.from('participant_currency').insert({
                participant_id: trade.initiator_id,
                room_id: roomId,
                amount: trade.target_currency,
              });

              if (insertError) {
                console.error('신청자 화폐 생성 실패:', insertError);
                throw insertError;
              }
            } else if (initiatorCurrencyError) {
              console.error('신청자 화폐 조회 실패:', initiatorCurrencyError);
              throw initiatorCurrencyError;
            } else {
              const { error: addError } = await supabase
                .from('participant_currency')
                .update({ amount: initiatorCurrencyData.amount + trade.target_currency })
                .eq('participant_id', trade.initiator_id)
                .eq('room_id', roomId);

              if (addError) {
                console.error('신청자 화폐 증가 실패:', addError);
                throw addError;
              }
            }
          }
        }

        // 아이템 교환 처리 (신청자 -> 대상자)
        for (const item of trade.initiator_items) {
          const { data: initiatorItem, error: itemError } = await supabase
            .from('participant_inventory')
            .select('quantity')
            .eq('id', item.inventoryId)
            .single();

          if (itemError) {
            console.error('신청자 아이템 조회 실패:', itemError);
            throw itemError;
          }

          if (!initiatorItem || initiatorItem.quantity < item.quantity) {
            alert(`신청자의 ${item.itemName} 수량이 부족합니다.`);
            return;
          }

          // 신청자 아이템 차감
          if (initiatorItem.quantity <= item.quantity) {
            const { error: deleteError } = await supabase.from('participant_inventory').delete().eq('id', item.inventoryId);

            if (deleteError) {
              console.error('신청자 아이템 삭제 실패:', deleteError);
              throw deleteError;
            }
          } else {
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({ quantity: initiatorItem.quantity - item.quantity })
              .eq('id', item.inventoryId);

            if (updateError) {
              console.error('신청자 아이템 수량 업데이트 실패:', updateError);
              throw updateError;
            }
          }

          // 대상자 아이템 추가
          const { data: existingItem, error: existingError } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', target.id)
            .eq('item_id', item.itemId)
            .single();

          if (existingError && existingError.code !== 'PGRST116') {
            console.error('대상자 기존 아이템 조회 실패:', existingError);
            throw existingError;
          }

          if (existingItem) {
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({ quantity: existingItem.quantity + item.quantity })
              .eq('id', existingItem.id);

            if (updateError) {
              console.error('대상자 아이템 수량 업데이트 실패:', updateError);
              throw updateError;
            }
          } else {
            const { error: insertError } = await supabase.from('participant_inventory').insert({
              item_id: item.itemId,
              participant_id: target.id,
              quantity: item.quantity,
              received_at: new Date().toISOString(),
            });

            if (insertError) {
              console.error('대상자 아이템 추가 실패:', insertError);
              throw insertError;
            }
          }
        }

        // 아이템 교환 처리 (대상자 -> 신청자)
        for (const item of trade.target_items) {
          const { data: targetItem, error: itemError } = await supabase
            .from('participant_inventory')
            .select('quantity')
            .eq('id', item.inventoryId)
            .single();

          if (itemError) {
            console.error('대상자 아이템 조회 실패:', itemError);
            throw itemError;
          }

          if (!targetItem || targetItem.quantity < item.quantity) {
            alert(`대상자의 ${item.itemName} 수량이 부족합니다.`);
            return;
          }

          // 대상자 아이템 차감
          if (targetItem.quantity <= item.quantity) {
            const { error: deleteError } = await supabase.from('participant_inventory').delete().eq('id', item.inventoryId);

            if (deleteError) {
              console.error('대상자 아이템 삭제 실패:', deleteError);
              throw deleteError;
            }
          } else {
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({ quantity: targetItem.quantity - item.quantity })
              .eq('id', item.inventoryId);

            if (updateError) {
              console.error('대상자 아이템 수량 업데이트 실패:', updateError);
              throw updateError;
            }
          }

          // 신청자 아이템 추가
          const { data: existingItem, error: existingError } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', initiator.id)
            .eq('item_id', item.itemId)
            .single();

          if (existingError && existingError.code !== 'PGRST116') {
            console.error('신청자 기존 아이템 조회 실패:', existingError);
            throw existingError;
          }

          if (existingItem) {
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({ quantity: existingItem.quantity + item.quantity })
              .eq('id', existingItem.id);

            if (updateError) {
              console.error('신청자 아이템 수량 업데이트 실패:', updateError);
              throw updateError;
            }
          } else {
            const { error: insertError } = await supabase.from('participant_inventory').insert({
              item_id: item.itemId,
              participant_id: initiator.id,
              quantity: item.quantity,
              received_at: new Date().toISOString(),
            });

            if (insertError) {
              console.error('신청자 아이템 추가 실패:', insertError);
              throw insertError;
            }
          }
        }

        // 거래 완료 상태 업데이트
        const { error: completeError } = await supabase
          .from('item_trades')
          .update({ status: 'completed', updated_at: new Date().toISOString() })
          .eq('id', tradeId);

        if (completeError) {
          console.error('거래 완료 상태 업데이트 실패:', completeError);
          throw completeError;
        }

        alert('거래가 완료되었습니다!');
      } else {
        // 거래 거절
        const { error: rejectError } = await supabase
          .from('item_trades')
          .update({ status: 'rejected', updated_at: new Date().toISOString() })
          .eq('id', tradeId);

        if (rejectError) {
          console.error('거래 거절 상태 업데이트 실패:', rejectError);
          throw rejectError;
        }

        alert('거래를 거절했습니다.');
      }

      await fetchPendingTrades();
    } catch (error) {
      console.error('거래 처리 실패:', error);
      alert('거래 처리에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  // 거래 응답 모달 (상대방이 거래 요청을 받았을 때)
  if (showTradeResponse && currentTradeRequest) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold">🤝 거래 요청 응답</h2>
            <button
              onClick={() => {
                setShowTradeResponse(false);
                setCurrentTradeRequest(null);
                onClose();
              }}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 상대방의 제안 내용 */}
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-800 mb-3">
              📥 {currentTradeRequest.initiator?.nickname || '알 수 없음'}님의 제안
            </h3>

            <div className="space-y-2">
              {currentTradeRequest.initiator_items && currentTradeRequest.initiator_items.length > 0 && (
                <div>
                  <p className="font-medium text-blue-700 mb-1">🎁 제안 아이템:</p>
                  {currentTradeRequest.initiator_items.map((item: any, index: number) => (
                    <p key={index} className="text-blue-600 text-sm">
                      • {item.itemName} x{item.quantity}
                    </p>
                  ))}
                </div>
              )}

              {currentTradeRequest.initiator_currency > 0 && room?.currency_system_enabled && (
                <div>
                  <p className="font-medium text-blue-700 mb-1">💰 제안 화폐:</p>
                  <p className="text-green-600 font-medium">
                    {currentTradeRequest.initiator_currency.toLocaleString()} {room.currency_unit || 'G'}
                  </p>
                </div>
              )}

              {(!currentTradeRequest.initiator_items ||
                currentTradeRequest.initiator_items.length === 0) &&
                currentTradeRequest.initiator_currency === 0 && (
                  <p className="text-blue-400">제안 내용이 없습니다.</p>
                )}
            </div>
          </div>

          {/* 내 제안 설정 */}
          <div className="mb-6">
            <h3 className="font-semibold text-green-700 mb-3">💰 내가 줄 것</h3>

            {/* 화폐 제안 */}
            {room?.currency_system_enabled && (
              <div className="mb-4 p-3 bg-green-50 rounded-lg">
                <label className="block text-sm font-medium text-green-800 mb-2">
                  💰 화폐 제안 ({room.currency_unit || 'G'})
                </label>
                <input
                  type="number"
                  value={targetCurrencyOffer}
                  onChange={(e) =>
                    setTargetCurrencyOffer(
                      Math.max(0, Math.min(parseInt(e.target.value) || 0, targetCurrency)),
                    )
                  }
                  min="0"
                  max={targetCurrency}
                  className="w-full px-3 py-2 border border-green-3
                  00 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                  placeholder="0"
                />
                <p className="text-xs text-green-600 mt-1">
                  최대: {targetCurrency.toLocaleString()} {room.currency_unit || 'G'}
                </p>
              </div>
            )}

            {/* 아이템 선택 */}
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-green-700">🎁 아이템 제안</span>
                <button
                  onClick={() => setShowItemSelector(true)}
                  className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 cursor-pointer"
                  type="button"
                >
                  + 아이템
                </button>
              </div>

              <div className="space-y-2 min-h-[100px] bg-green-50 rounded-lg p-3">
                {targetOffer.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-green-400 text-sm text-center">
                      제안할 아이템을 추가해주세요
                    </p>
                  </div>
                ) : (
                  targetOffer.map((item) => (
                    <div
                      key={item.inventoryId}
                      className="flex items-center justify-between bg-white p-2 rounded shadow-sm"
                    >
                      <div className="flex items-center space-x-2">
                        <img src={item.itemImage} alt={item.itemName} className="w-6 h-6 rounded object-cover" />
                        <span className="text-sm font-medium">{item.itemName}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) =>
                            updateTargetOfferQuantity(item.inventoryId, parseInt(e.target.value) || 1)
                          }
                          min="1"
                          max={item.maxQuantity}
                          className="w-12 px-1 py-1 border rounded text-xs text-center"
                        />
                        <button
                          onClick={() => removeFromTargetOffer(item.inventoryId)}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                          type="button"
                        >
                          <i className="ri-close-line text-sm"></i>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 응답 버튼 */}
          <div className="flex gap-3">
            <button
              onClick={respondToTradeRequest}
              disabled={targetOffer.length === 0 && targetCurrencyOffer === 0}
              className="flex-1 bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
              type="button"
            >
              🚀 거래 제안하기
            </button>
            <button
              onClick={() => finalizeTradeDecision(currentTradeRequest.id, false)}
              className="flex-1 bg-red-600 text-white py-3 rounded-lg font-medium hover:bg-red-700 transition-colors cursor-pointer"
              type="button"
            >
              ❌ 거래 거절
            </button>
          </div>

          {/* 아이템 선택 모달 (대상자) */}
          {showItemSelector && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60">
              <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">아이템 선택</h2>
                  <button
                    onClick={() => setShowItemSelector(false)}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                    type="button"
                  >
                    <i className="ri-close-line text-xl"></i>
                  </button>
                </div>

                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {targetInventory.map((item) => {
                    const alreadyOfferedQuantity =
                      targetOffer.find((offer) => offer.inventoryId === item.id)?.quantity || 0;
                    const availableQuantity = item.quantity - alreadyOfferedQuantity;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-3 border border-gray-200 rounded-lg ${
                          availableQuantity > 0 ? 'bg-gray-50 hover:bg-gray-100' : 'bg-gray-200'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <img
                            src={
                              item.room_items.image_url ||
                              'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=50&height=50&seq=item-default&orientation=squarish'
                            }
                            alt={item.room_items.name}
                            className="w-10 h-10 rounded object-cover"
                            onError={(e) => {
                              e.currentTarget.src =
                                'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=50&height=50&seq=item-default&orientation=squarish';
                            }}
                          />
                          <div className="flex-1">
                            <div className="flex items-center space-x-2">
                              <p className="font-semibold text-sm">{item.room_items.name}</p>
                              {item.room_items.rarity && (
                                <div
                                  className="px-1.5 py-0.5 rounded-full text-xs font-medium text-white"
                                  style={{
                                    backgroundColor: item.room_items.rarity_color || '#6B7280',
                                  }}
                                >
                                  {item.room_items.rarity}
                                </div>
                              )}
                            </div>
                            <p className="text-xs text-gray-600">
                              보유: {item.quantity}개 / 사용 가능: {availableQuantity}개
                            </p>
                          </div>
                        </div>
                        {availableQuantity > 0 && (
                          <button
                            onClick={() => {
                              addToTargetOffer(item, 1);
                              setShowItemSelector(false);
                            }}
                            className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 cursor-pointer"
                            type="button"
                          >
                            추가
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {targetInventory.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <i className="ri-box-3-line text-4xl mb-2 block"></i>
                    <p>아이템이 없습니다.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 메인 모달
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold">🤝 아이템 거래</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center 텍스트-gray-400 hover:text-gray-600 cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        {/* 진행 중인 거래 요청 */}
        {pendingTrades.length > 0 && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <h3 className="font-semibold text-yellow-800 mb-3">📋 진행 중인 거래</h3>
            {pendingTrades.map((trade) => {
              const isMyRequest = trade.initiator_id === initiator.id;
              const isCounterOffer = trade.status === 'accepted' && trade.target_items && trade.target_items.length > 0; // accepted 상태이면서 대상자 제안이 있으면 counter offer

              return (
                <div key={trade.id} className="mb-3 p-3 bg-white rounded border">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-800">
                      {isMyRequest ? (
                        isCounterOffer ? (
                          '🔄 상대방이 제안을 보냈습니다'
                        ) : (
                          '📤 내가 보낸 거래 요청'
                        )
                      ) : (
                        `📥 ${trade.initiator?.nickname || '알 수 없음'}님의 거래 요청`
                      )}
                    </p>
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        isCounterOffer ? 'text-blue-600 bg-blue-100' : 'text-yellow-600 bg-yellow-100'
                      }`}
                    >
                      {isCounterOffer ? '제안 대기' : '대기중'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="font-semibold text-gray-700 mb-1">
                        💰 {isMyRequest ? '내 제안' : '상대방 제안'}:
                      </p>
                      {trade.initiator_items && trade.initiator_items.length > 0 ? (
                        trade.initiator_items.map((item: any, index: number) => (
                          <p key={index} className="text-gray-600">
                            • {item.itemName} x{item.quantity}
                          </p>
                        ))
                      ) : (
                        <p className="text-gray-400">없음</p>
                      )}
                      {trade.initiator_currency > 0 && room?.currency_system_enabled && (
                        <p className="text-green-600 font-medium">
                          💰 {trade.initiator_currency.toLocaleString()} {room.currency_unit || 'G'}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-700 mb-1">
                        🎯 {isMyRequest ? '상대방 제안' : '내 제안'}:
                      </p>
                      {trade.target_items && trade.target_items.length > 0 ? (
                        trade.target_items.map((item: any, index: number) => (
                          <p key={index} className="text-gray-600">
                            • {item.itemName} x{item.quantity}
                          </p>
                        ))
                      ) : (
                        <p className="text-gray-400">없음</p>
                      )}
                      {trade.target_currency > 0 && room?.currency_system_enabled && (
                        <p className="text-green-600 font-medium">
                          💰 {trade.target_currency.toLocaleString()} {room.currency_unit || 'G'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 최종 결정 버튼 (내가 신청자이고 상대방이 제안을 보낸 경우) */}
                  {isMyRequest && isCounterOffer && (
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => finalizeTradeDecision(trade.id, true)}
                        className="flex-1 bg-green-600 text-white py-2 rounded font-medium hover:bg-green-700 cursor-pointer text-sm"
                        type="button"
                      >
                        ✅ 거래 수락
                      </button>
                      <button
                        onClick={() => finalizeTradeDecision(trade.id, false, true)}
                        className="flex-1 bg-blue-600 text-white py-2 rounded font-medium hover:bg-blue-700 cursor-pointer text-sm"
                        type="button"
                      >
                        🔄 더 요청
                      </button>
                      <button
                        onClick={() => finalizeTradeDecision(trade.id, false)}
                        className="flex-1 bg-red-600 text-white py-2 rounded font-medium hover:bg-red-700 cursor-pointer text-sm"
                        type="button"
                      >
                        ❌ 거래 취소
                      </button>
                    </div>
                  )}

                  {/* 거래 취소 버튼 (내가 신청자인 경우 언제든 취소 가능) */}
                  {isMyRequest && !isCounterOffer && (
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => cancelTrade(trade.id)}
                        className="flex-1 bg-red-600 text-white py-2 rounded font-medium hover:bg-red-700 cursor-pointer text-sm"
                        type="button"
                      >
                        ❌ 거래 취소
                      </button>
                    </div>
                  )}

                  {/* 대기 메시지 */}
                  {((isMyRequest && !isCounterOffer) || (!isMyRequest && !isCounterOffer)) && (
                    <div className="mt-3 text-center">
                      <p className="text-xs text-gray-500">
                        {isMyRequest ? '상대방의 응답을 기다리고 있습니다...' : '응답을 기다리고 있습니다...'}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 거래 참가자 정보 - 상대방 화폐 정보 제거 */}
        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <img
              src={initiator.profile_image}
              alt={initiator.nickname}
              className="w-12 h-12 rounded-full object-cover mx-auto mb-2"
            />
            <p className="font-semibold">{initiator.nickname}</p>
            <p className="text-sm text-blue-600">거래 신청자 (나)</p>
            {room?.currency_system_enabled && (
              <p className="text-xs text-gray-600 mt-1">
                보유: {initiatorCurrency.toLocaleString()} {room.currency_unit || 'G'}
              </p>
            )}
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <img
              src={target.profile_image}
              alt={target.nickname}
              className="w-12 h-12 rounded-full object-cover mx-auto mb-2"
            />
            <p className="font-semibold">{target.nickname}</p>
            <p className="text-sm text-green-600">거래 대상자</p>
            {/* 상대방 화폐 정보 제거 - 보안상 숨김 */}
          </div>
        </div>

        {/* 내 제안 설정 */}
        <div className="mb-6">
          <h3 className="font-semibold text-blue-700 mb-3">💰 내가 줄 것</h3>

          {/* 화폐 제안 */}
          {room?.currency_system_enabled && (
            <div className="mb-4 p-3 bg-blue-50 rounded-lg">
              <label className="block text-sm font-medium text-blue-800 mb-2">
                💰 화폐 제안 ({room.currency_unit || 'G'})
              </label>
              <input
                type="number"
                value={initiatorCurrencyOffer}
                onChange={(e) =>
                  setInitiatorCurrencyOffer(
                    Math.max(
                      0,
                      Math.min(
                        parseInt(e.target.value) || 0,
                        room?.trade_max_currency && room.trade_max_currency > 0
                          ? Math.min(initiatorCurrency, room.trade_max_currency)
                          : initiatorCurrency,
                      ),
                    ),
                  )
                }
                min="0"
                max={room?.trade_max_currency && room.trade_max_currency > 0
                  ? Math.min(initiatorCurrency, room.trade_max_currency)
                  : initiatorCurrency}
                className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                placeholder="0"
              />
              <p className="text-xs text-blue-600 mt-1">
                최대:{' '}
                {room?.trade_max_currency && room.trade_max_currency > 0
                  ? Math.min(initiatorCurrency, room.trade_max_currency).toLocaleString()
                  : initiatorCurrency.toLocaleString()}{' '}
                {room.currency_unit || 'G'}
                {room?.trade_max_currency && room.trade_max_currency > 0 && (
                  <span className="text-orange-600 ml-1">
                    (거래 한도: {room.trade_max_currency.toLocaleString()} {room.currency_unit || 'G'})
                  </span>
                )}
              </p>
            </div>
          )}

          {/* 아이템 선택 */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-blue-700">🎁 아이템 제안</span>
              <button
                onClick={() => setShowItemSelector(true)}
                className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 cursor-pointer"
                type="button"
              >
                + 아이템
              </button>
            </div>

            <div className="space-y-2 min-h-[100px] bg-blue-50 rounded-lg p-3">
              {initiatorOffer.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-blue-400 text-sm text-center">제안할 아이템을 추가해주세요</p>
                </div>
              ) : (
                initiatorOffer.map((item) => (
                  <div key={item.inventoryId} className="flex items-center justify-between bg-white p-2 rounded shadow-sm">
                    <div className="flex items-center space-x-2">
                      <img src={item.itemImage} alt={item.itemName} className="w-6 h-6 rounded object-cover" />
                      <span className="text-sm font-medium">{item.itemName}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) =>
                          updateOfferQuantity(item.inventoryId, parseInt(e.target.value) || 1)
                        }
                        min="1"
                        max={item.maxQuantity}
                        className="w-12 px-1 py-1 border rounded text-xs text-center"
                      />
                      <button
                        onClick={() => removeFromOffer(item.inventoryId)}
                        className="text-red-600 hover:text-red-800 cursor-pointer"
                        type="button"
                      >
                        <i className="ri-close-line text-sm"></i>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* 거래 안내 */}
        <div className="mb-6 p-3 bg-gray-50 rounded-lg">
          <h4 className="font-medium text-sm mb-2">📋 거래 안내</h4>
          <div className="text-xs text-gray-600 space-y-1">
            <p>• 거래 요청을 보내면 상대방이 자신의 제안을 추가할 수 있습니다</p>
            <p>• 상대방이 제안을 보내면 수락/더 요청/취소를 선택할 수 있습니다</p>
            <p>• 거래가 수락되면 아이템과 화폐가 즉시 교환됩니다</p>
            {room?.currency_system_enabled && <p>• 화폐와 아이템을 함께 거래할 수 있습니다</p>}
            <p>• 상대방의 보유 화폐량은 보안상 표시되지 않습니다</p>
          </div>
        </div>

        {/* 거래 버튼 */}
        <div className="flex gap-3">
          <button
            onClick={createTrade}
            disabled={initiatorOffer.length === 0 && initiatorCurrencyOffer === 0}
            className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
            type="button"
          >
            🚀 거래 요청 보내기
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer"
            type="button"
          >
            취소
          </button>
        </div>

        {/* 아이템 선택 모달 (내가 제안할 아이템) */}
        {showItemSelector && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60">
            <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold">아이템 선택</h2>
                <button
                  onClick={() => setShowItemSelector(false)}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>

              <div className="space-y-3 max-h-64 overflow-y-auto">
                {initiatorInventory.map((item) => {
                  const alreadyOfferedQuantity =
                    initiatorOffer.find((offer) => offer.inventoryId === item.id)?.quantity || 0;
                  const availableQuantity = item.quantity - alreadyOfferedQuantity;

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between p-3 border border-gray-200 rounded-lg ${
                        availableQuantity > 0 ? 'bg-gray-50 hover:bg-gray-100' : 'bg-gray-200'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <img
                          src={
                            item.room_items.image_url ||
                            'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=50&height=50&seq=item-default&orientation=squarish'
                          }
                          alt={item.room_items.name}
                          className="w-10 h-10 rounded object-cover"
                          onError={(e) => {
                            e.currentTarget.src =
                              'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20with%20clean%20background%20modern%20minimalist%20design&width=50&height=50&seq=item-default&orientation=squarish';
                          }}
                        />
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <p className="font-semibold text-sm">{item.room_items.name}</p>
                            {item.room_items.rarity && (
                              <div
                                className="px-1.5 py-0.5 rounded-full text-xs font-medium text-white"
                                style={{
                                  backgroundColor: item.room_items.rarity_color || '#6B7280',
                                }}
                              >
                                {item.room_items.rarity}
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-gray-600">
                            보유: {item.quantity}개 / 사용 가능: {availableQuantity}개
                          </p>
                        </div>
                      </div>
                      {availableQuantity > 0 && (
                        <button
                          onClick={() => {
                            addToOffer(item, 1);
                            setShowItemSelector(false);
                          }}
                          className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 cursor-pointer"
                          type="button"
                        >
                          추가
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {initiatorInventory.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <i className="ri-box-3-line text-4xl mb-2 block"></i>
                  <p>아이템이 없습니다.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TradeModal;

