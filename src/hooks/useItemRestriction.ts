
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface SpecialItemRestriction {
  id: string;
  room_id: string;
  feature_name: string;
  required_item_ids: string[];
  condition_type: 'any' | 'all';
  is_active: boolean;
}

interface ParticipantInventory {
  item_id: string;
  quantity: number;
}

export const useItemRestriction = (roomId: string, participantId: string) => {
  const [restrictions, setRestrictions] = useState<SpecialItemRestriction[]>([]);
  const [inventory, setInventory] = useState<ParticipantInventory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (roomId && participantId) {
      fetchData();
    }
  }, [roomId, participantId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // 제한 설정과 인벤토리를 동시에 가져오기
      const [restrictionsResult, inventoryResult] = await Promise.all([
        supabase
          .from('special_item_restrictions')
          .select('*')
          .eq('room_id', roomId)
          .eq('is_active', true),
        supabase
          .from('participant_inventory')
          .select('item_id, quantity')
          .eq('participant_id', participantId)
          .gt('quantity', 0)
      ]);

      if (restrictionsResult.error) {
        console.error('제한 설정 로드 실패:', restrictionsResult.error);
        return;
      }

      if (inventoryResult.error) {
        console.error('인벤토리 로드 실패:', inventoryResult.error);
        return;
      }

      setRestrictions(restrictionsResult.data || []);
      setInventory(inventoryResult.data || []);
    } catch (error) {
      console.error('데이터 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkFeatureAccess = (featureName: string) => {
    // 해당 기능에 대한 제한 설정 찾기
    const featureRestriction = restrictions.find(r => r.feature_name === featureName);
    
    // 제한이 없거나 비활성화되어 있으면 접근 허용
    if (!featureRestriction || !featureRestriction.is_active) {
      return { allowed: true, reason: '' };
    }

    // 필요한 아이템 ID 목록
    const requiredItemIds = featureRestriction.required_item_ids || [];
    
    // 필요한 아이템이 설정되지 않았으면 접근 차단 (제한이 활성화되어 있지만 아이템이 없는 경우)
    if (requiredItemIds.length === 0) {
      return { 
        allowed: false, 
        reason: '이 기능은 특정 아이템이 필요하지만 아직 설정되지 않았습니다.' 
      };
    }
    
    // 참가자가 보유한 아이템 ID 목록
    const ownedItemIds = inventory.map(inv => inv.item_id);
    
    // 조건 확인
    const conditionType = featureRestriction.condition_type;
    
    if (conditionType === 'all') {
      // 모든 아이템이 필요한 경우
      const hasAllItems = requiredItemIds.every(itemId => ownedItemIds.includes(itemId));
      return {
        allowed: hasAllItems,
        reason: hasAllItems ? '' : '필요한 모든 아이템을 보유해야 합니다.'
      };
    } else {
      // 하나만 있으면 되는 경우 ('any')
      const hasAnyItem = requiredItemIds.some(itemId => ownedItemIds.includes(itemId));
      return {
        allowed: hasAnyItem,
        reason: hasAnyItem ? '' : '필요한 아이템 중 하나를 보유해야 합니다.'
      };
    }
  };

  return {
    checkFeatureAccess,
    loading,
    refreshData: fetchData
  };
};
