
import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface EnhancementPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  participantId: string;
}

interface Item {
  id: string;
  name: string;
  image_url?: string;
  enhancement_level?: number;
}

interface EnhancementMaterial {
  id: string;
  name: string;
  image_url?: string;
  success_rate_bonus: number;
  count: number;
}

interface EnhancementResult {
  success: boolean;
  newLevel: number;
  destroyed: boolean;
  levelDown: boolean;
  materialsUsed: { [key: string]: number };
  goldUsed: number;
}

const EnhancementPlayerModal: React.FC<EnhancementPlayerModalProps> = ({
  isOpen,
  onClose,
  roomId,
  participantId,
}) => {
  const [items, setItems] = useState<Item[]>([]);
  const [materials, setMaterials] = useState<EnhancementMaterial[]>([]);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [selectedMaterials, setSelectedMaterials] = useState<{ [key: string]: number }>({});
  const [useProtectionScroll, setUseProtectionScroll] = useState(false);
  const [enhancementResult, setEnhancementResult] = useState<EnhancementResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [gold, setGold] = useState(0);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, roomId, participantId]);

  const loadData = async () => {
    setLoading(true);
    try {
      // 참가자 아이템 로드
      const { data: itemsData } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          enhancement_level,
          room_items (
            id,
            name,
            image_url
          )
        `)
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .gt('quantity', 0);

      // 참가자 강화재료 로드
      const { data: materialsData } = await supabase
        .from('participant_inventory')
        .select(`
          quantity,
          enhancement_materials (
            id,
            name,
            image_url,
            success_rate_bonus
          )
        `)
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .not('enhancement_materials', 'is', null)
        .gt('quantity', 0);

      // 참가자 골드 로드
      const { data: currencyData } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .eq('currency_name', 'gold')
        .single();

      const processedItems = itemsData?.map(item => ({
        id: item.id,
        name: item.room_items.name,
        image_url: item.room_items.image_url,
        enhancement_level: item.enhancement_level || 0,
      })) || [];

      const processedMaterials = materialsData?.map(item => ({
        id: item.enhancement_materials.id,
        name: item.enhancement_materials.name,
        image_url: item.enhancement_materials.image_url,
        success_rate_bonus: item.enhancement_materials.success_rate_bonus,
        count: item.quantity,
      })) || [];

      setItems(processedItems);
      setMaterials(processedMaterials);
      setGold(currencyData?.amount || 0);
    } catch (error) {
      console.error('데이터 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateSuccessRate = (): number => {
    if (!selectedItem) return 0;

    const currentLevel = selectedItem.enhancement_level || 0;
    const baseSuccessRate = Math.max(10, 100 - currentLevel * 8);
    
    let materialBonus = 0;
    Object.entries(selectedMaterials).forEach(([materialId, count]) => {
      const material = materials.find(m => m.id === materialId);
      if (material && count > 0) {
        materialBonus += material.success_rate_bonus * count;
      }
    });

    return Math.min(100, baseSuccessRate + materialBonus);
  };

  const calculateGoldCost = (): number => {
    if (!selectedItem) return 0;
    const currentLevel = selectedItem.enhancement_level || 0;
    return (currentLevel + 1) * 1000;
  };

  const canEnhance = (): boolean => {
    if (!selectedItem) return false;
    
    const goldCost = calculateGoldCost();
    if (gold < goldCost) return false;

    // 선택된 재료가 충분한지 확인
    for (const [materialId, count] of Object.entries(selectedMaterials)) {
      if (count > 0) {
        const material = materials.find(m => m.id === materialId);
        if (!material || material.count < count) return false;
      }
    }

    return true;
  };

  const performEnhancement = async () => {
    if (!selectedItem || !canEnhance()) return;

    setLoading(true);
    try {
      const successRate = calculateSuccessRate();
      const goldCost = calculateGoldCost();
      const currentLevel = selectedItem.enhancement_level || 0;
      
      // 강화 시도 (랜덤 결과)
      const random = Math.random() * 100;
      const success = random <= successRate;
      
      let newLevel = currentLevel;
      let destroyed = false;
      let levelDown = false;

      if (success) {
        newLevel = currentLevel + 1;
      } else {
        // 실패 시 파괴 확률 (레벨이 높을수록 증가)
        const destructionRate = Math.min(50, currentLevel * 3);
        const destructionRandom = Math.random() * 100;
        
        if (!useProtectionScroll && destructionRandom <= destructionRate) {
          destroyed = true;
        } else if (currentLevel > 0) {
          // 레벨 하락
          levelDown = true;
          newLevel = Math.max(0, currentLevel - 1);
        }
      }

      // 결과 저장
      const result: EnhancementResult = {
        success,
        newLevel,
        destroyed,
        levelDown,
        materialsUsed: { ...selectedMaterials },
        goldUsed: goldCost,
      };

      // 데이터베이스 업데이트
      if (!destroyed) {
        // 아이템 강화 레벨 업데이트
        await supabase
          .from('participant_inventory')
          .update({ enhancement_level: newLevel })
          .eq('id', selectedItem.id);
      } else {
        // 아이템 삭제
        await supabase
          .from('participant_inventory')
          .delete()
          .eq('id', selectedItem.id);
      }

      // 골드 차감
      await supabase
        .from('participant_currency')
        .update({ amount: gold - goldCost })
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .eq('currency_name', 'gold');

      // 재료 소모
      for (const [materialId, count] of Object.entries(selectedMaterials)) {
        if (count > 0) {
          const material = materials.find(m => m.id === materialId);
          if (material) {
            const newCount = material.count - count;
            if (newCount <= 0) {
              await supabase
                .from('participant_inventory')
                .delete()
                .eq('participant_id', participantId)
                .eq('room_id', roomId)
                .eq('enhancement_material_id', materialId);
            } else {
              await supabase
                .from('participant_inventory')
                .update({ quantity: newCount })
                .eq('participant_id', participantId)
                .eq('room_id', roomId)
                .eq('enhancement_material_id', materialId);
            }
          }
        }
      }

      setEnhancementResult(result);
      
      // 데이터 새로고침
      setTimeout(() => {
        loadData();
        setSelectedItem(null);
        setSelectedMaterials({});
        setUseProtectionScroll(false);
      }, 3000);

    } catch (error) {
      console.error('강화 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white p-6">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">아이템 강화</h2>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors"
            >
              <i className="ri-close-line text-2xl"></i>
            </button>
          </div>
          
          <div className="mt-4 flex items-center space-x-6">
            <div className="flex items-center">
              <i className="ri-coin-line text-yellow-300 mr-2"></i>
              <span className="font-medium">{gold.toLocaleString()} 골드</span>
            </div>
          </div>
        </div>

        {/* 콘텐츠 */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
              <span className="ml-3 text-gray-600">로딩 중...</span>
            </div>
          ) : enhancementResult ? (
            /* 강화 결과 표시 */
            <div className="text-center py-12">
              <div className={`w-24 h-24 mx-auto mb-6 rounded-full flex items-center justify-center ${
                enhancementResult.success 
                  ? 'bg-green-100 text-green-600' 
                  : enhancementResult.destroyed 
                    ? 'bg-red-100 text-red-600'
                    : 'bg-yellow-100 text-yellow-600'
              }`}>
                <i className={`text-4xl ${
                  enhancementResult.success 
                    ? 'ri-check-line' 
                    : enhancementResult.destroyed 
                      ? 'ri-close-line'
                      : 'ri-arrow-down-line'
                }`}></i>
              </div>
              
              <h3 className={`text-2xl font-bold mb-4 ${
                enhancementResult.success 
                  ? 'text-green-600' 
                  : enhancementResult.destroyed 
                    ? 'text-red-600'
                    : 'text-yellow-600'
              }`}>
                {enhancementResult.success 
                  ? '강화 성공!' 
                  : enhancementResult.destroyed 
                    ? '아이템 파괴됨'
                    : '강화 실패'}
              </h3>
              
              <div className="bg-gray-50 rounded-lg p-6 max-w-md mx-auto">
                <div className="space-y-3 text-sm">
                  {!enhancementResult.destroyed && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">새로운 레벨:</span>
                      <span className="font-bold">+{enhancementResult.newLevel}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-gray-600">사용된 골드:</span>
                    <span className="font-bold">{enhancementResult.goldUsed.toLocaleString()}</span>
                  </div>
                  {Object.entries(enhancementResult.materialsUsed).map(([materialId, count]) => {
                    if (count === 0) return null;
                    const material = materials.find(m => m.id === materialId);
                    return (
                      <div key={materialId} className="flex justify-between">
                        <span className="text-gray-600">{material?.name}:</span>
                        <span className="font-bold">{count}개</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <button
                onClick={() => setEnhancementResult(null)}
                className="mt-6 bg-amber-600 text-white px-6 py-2 rounded-lg hover:bg-amber-700 transition-colors"
              >
                계속 강화하기
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 아이템 선택 */}
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-6 border border-blue-200">
                <h3 className="text-lg font-bold text-gray-800 mb-4">강화할 아이템 선택</h3>
                
                {items.length === 0 ? (
                  <div className="text-center py-8">
                    <i className="ri-inbox-line text-4xl text-gray-300 mb-2"></i>
                    <p className="text-gray-500">보유한 아이템이 없습니다.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={`cursor-pointer rounded-lg border-2 p-4 text-center transition-all hover:shadow-lg ${
                          selectedItem?.id === item.id
                            ? 'border-blue-500 bg-blue-50 shadow-lg'
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                      >
                        <img
                          src={item.image_url || `https://readdy.ai/api/search-image?query=fantasy%20game%20item%20$%7Bitem.name%7D%20equipment%20weapon%20armor&width=64&height=64&seq=${item.id}&orientation=squarish`}
                          alt={item.name}
                          className="w-12 h-12 mx-auto mb-2 rounded-lg object-cover"
                        />
                        <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
                        <p className="text-xs text-blue-600">+{item.enhancement_level || 0}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedItem && (
                <>
                  {/* 강화재료 선택 */}
                  <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-xl p-6 border border-green-200">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">강화재료 선택</h3>
                    
                    {materials.length === 0 ? (
                      <div className="text-center py-8">
                        <i className="ri-flask-line text-4xl text-gray-300 mb-2"></i>
                        <p className="text-gray-500">보유한 강화재료가 없습니다.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {materials.map((material) => (
                          <div key={material.id} className="bg-white rounded-lg p-4 border border-gray-200">
                            <div className="flex items-center mb-3">
                              <img
                                src={material.image_url}
                                alt={material.name}
                                className="w-10 h-10 rounded-lg object-cover mr-3"
                              />
                              <div className="flex-1">
                                <h4 className="font-medium text-gray-800">{material.name}</h4>
                                <p className="text-sm text-green-600">+{material.success_rate_bonus}% 성공률</p>
                                <p className="text-xs text-gray-500">보유: {material.count}개</p>
                              </div>
                            </div>
                            
                            <div className="flex items-center space-x-2">
                              <span className="text-sm text-gray-600">사용:</span>
                              <input
                                type="number"
                                min="0"
                                max={material.count}
                                value={selectedMaterials[material.id] || 0}
                                onChange={(e) => setSelectedMaterials({
                                  ...selectedMaterials,
                                  [material.id]: parseInt(e.target.value) || 0
                                })}
                                className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                              />
                              <span className="text-sm text-gray-600">개</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 강화 옵션 */}
                  <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-6 border border-purple-200">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">강화 옵션</h3>
                    
                    <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200">
                      <div>
                        <h4 className="font-medium text-gray-800">보호 주문서 사용</h4>
                        <p className="text-sm text-gray-500">실패 시 아이템 파괴 방지</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useProtectionScroll}
                          onChange={(e) => setUseProtectionScroll(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                      </label>
                    </div>
                  </div>

                  {/* 강화 정보 */}
                  <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-6 border border-gray-200">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">강화 정보</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
                        <h4 className="font-medium text-gray-800 mb-2">현재 레벨</h4>
                        <span className="text-2xl font-bold text-blue-600">+{selectedItem.enhancement_level || 0}</span>
                      </div>
                      
                      <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
                        <h4 className="font-medium text-gray-800 mb-2">성공률</h4>
                        <span className="text-2xl font-bold text-green-600">{calculateSuccessRate().toFixed(1)}%</span>
                      </div>
                      
                      <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
                        <h4 className="font-medium text-gray-800 mb-2">골드 비용</h4>
                        <span className="text-2xl font-bold text-amber-600">{calculateGoldCost().toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* 강화 버튼 */}
                  <div className="flex justify-center">
                    <button
                      onClick={performEnhancement}
                      disabled={!canEnhance() || loading}
                      className="px-8 py-4 bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-xl font-bold text-lg hover:from-amber-700 hover:to-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white inline-block mr-2"></div>
                          강화 중...
                        </>
                      ) : (
                        <>
                          <i className="ri-hammer-line mr-2"></i>
                          아이템 강화하기
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EnhancementPlayerModal;
