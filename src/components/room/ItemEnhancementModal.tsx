
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface ItemEnhancementModalProps {
  roomId: string;
  participantId: string;
  onClose: () => void;
  onEnhancementComplete: () => void;
}

interface EnhancementItem {
  id: string;
  quantity: number;
  enhancement_level: number;
  room_items: {
    id: string;
    name: string;
    image_url: string;
    rarity: string;
    rarity_color: string;
    is_enhanceable: boolean;
    max_enhancement: number;
  };
}

interface EnhancementMaterial {
  id: string;
  name: string;
  image_url: string;
  base_success_bonus: number;
}

interface EnhancementSetting {
  id: string;
  item_id: string;
  level: number;
  base_success_rate: number;
  destruction_rate: number;
  gold_cost: number;
  materials: {
    material_id: string;
    required_quantity: number;
    bonus_rate: number;
    enhancement_materials: EnhancementMaterial;
  }[];
}

const ItemEnhancementModal = ({
  roomId,
  participantId,
  onClose,
  onEnhancementComplete,
}: ItemEnhancementModalProps) => {
  const [enhanceableItems, setEnhanceableItems] = useState<EnhancementItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<EnhancementItem | null>(null);
  const [enhancementSettings, setEnhancementSettings] = useState<EnhancementSetting[]>([]);
  const [availableMaterials, setAvailableMaterials] = useState<any[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<{[key: string]: number}>({});
  const [currentCurrency, setCurrentCurrency] = useState(0);
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);

  useEffect(() => {
    fetchEnhanceableItems();
    fetchCurrentCurrency();
  }, []);

  useEffect(() => {
    if (selectedItem) {
      fetchEnhancementSettings();
      fetchAvailableMaterials();
    }
  }, [selectedItem]);

  const fetchEnhanceableItems = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          enhancement_level,
          room_items (
            id,
            name,
            image_url,
            rarity,
            rarity_color,
            is_enhanceable,
            max_enhancement
          )
        `)
        .eq('participant_id', participantId)
        .eq('room_items.is_enhanceable', true);

      if (error) throw error;

      const items = (data || []).filter(item => 
        item.room_items && 
        item.room_items.is_enhanceable && 
        (item.enhancement_level || 0) < (item.room_items.max_enhancement || 10)
      );

      setEnhanceableItems(items);
    } catch (error) {
      console.error('강화 가능 아이템 로드 실패:', error);
    }
  };

  const fetchEnhancementSettings = async () => {
    if (!selectedItem) return;

    try {
      const targetLevel = (selectedItem.enhancement_level || 0) + 1;
      
      const { data, error } = await supabase
        .from('enhancement_settings')
        .select(`
          *,
          enhancement_setting_materials (
            material_id,
            required_quantity,
            bonus_rate,
            enhancement_materials (
              id,
              name,
              image_url,
              base_success_bonus
            )
          )
        `)
        .eq('item_id', selectedItem.room_items.id)
        .eq('level', targetLevel);

      if (error) throw error;
      setEnhancementSettings(data || []);
    } catch (error) {
      console.error('강화 설정 로드 실패:', error);
    }
  };

  const fetchAvailableMaterials = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          room_items (
            id,
            name,
            image_url,
            rarity,
            rarity_color
          )
        `)
        .eq('participant_id', participantId)
        .in('room_items.id', 
          enhancementSettings.flatMap(setting => 
            setting.enhancement_setting_materials?.map(m => m.material_id) || []
          )
        );

      if (error) throw error;
      setAvailableMaterials(data || []);
    } catch (error) {
      console.error('강화재료 로드 실패:', error);
    }
  };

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

  const calculateSuccessRate = () => {
    if (!selectedItem || enhancementSettings.length === 0) return 0;

    const setting = enhancementSettings[0];
    let totalRate = setting.base_success_rate;

    // 재료별 보너스 계산
    setting.enhancement_setting_materials?.forEach(materialSetting => {
      const usedQuantity = selectedMaterials[materialSetting.material_id] || 0;
      if (usedQuantity > 0) {
        const baseBonus = materialSetting.enhancement_materials.base_success_bonus;
        const additionalBonus = materialSetting.bonus_rate;
        totalRate += (baseBonus + additionalBonus) * usedQuantity;
      }
    });

    return Math.min(100, Math.max(0, totalRate));
  };

  const calculateTotalCost = () => {
    if (!selectedItem || enhancementSettings.length === 0) return 0;
    return enhancementSettings[0].gold_cost;
  };

  const canEnhance = () => {
    if (!selectedItem || enhancementSettings.length === 0) return false;

    const setting = enhancementSettings[0];
    
    // 골드 확인
    if (currentCurrency < setting.gold_cost) return false;

    // 필수 재료 확인
    return setting.enhancement_setting_materials?.every(materialSetting => {
      const usedQuantity = selectedMaterials[materialSetting.material_id] || 0;
      return usedQuantity >= materialSetting.required_quantity;
    }) || false;
  };

  const handleEnhancement = async () => {
    if (!selectedItem || !canEnhance()) return;

    setEnhancing(true);
    try {
      const setting = enhancementSettings[0];
      const successRate = calculateSuccessRate();
      const isSuccess = Math.random() * 100 < successRate;
      const isDestroyed = !isSuccess && Math.random() * 100 < setting.destruction_rate;

      // 재료 소모
      for (const materialSetting of setting.enhancement_setting_materials || []) {
        const usedQuantity = selectedMaterials[materialSetting.material_id] || 0;
        if (usedQuantity > 0) {
          const materialInventory = availableMaterials.find(m => m.room_items.id === materialSetting.material_id);
          if (materialInventory) {
            const newQuantity = materialInventory.quantity - usedQuantity;
            if (newQuantity <= 0) {
              await supabase
                .from('participant_inventory')
                .delete()
                .eq('id', materialInventory.id);
            } else {
              await supabase
                .from('participant_inventory')
                .update({ quantity: newQuantity })
                .eq('id', materialInventory.id);
            }
          }
        }
      }

      // 골드 소모
      await supabase
        .from('participant_currency')
        .update({ amount: currentCurrency - setting.gold_cost })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      if (isDestroyed) {
        // 아이템 파괴
        if (selectedItem.quantity <= 1) {
          await supabase
            .from('participant_inventory')
            .delete()
            .eq('id', selectedItem.id);
        } else {
          await supabase
            .from('participant_inventory')
            .update({ quantity: selectedItem.quantity - 1 })
            .eq('id', selectedItem.id);
        }
        alert('💥 강화에 실패하여 아이템이 파괴되었습니다!');
      } else if (isSuccess) {
        // 강화 성공
        await supabase
          .from('participant_inventory')
          .update({ enhancement_level: (selectedItem.enhancement_level || 0) + 1 })
          .eq('id', selectedItem.id);
        alert('✨ 강화에 성공했습니다!');
      } else {
        // 강화 실패 (아이템 유지)
        alert('❌ 강화에 실패했지만 아이템은 유지됩니다.');
      }

      onEnhancementComplete();
      onClose();
    } catch (error) {
      console.error('강화 실행 실패:', error);
      alert('강화 실행에 실패했습니다.');
    } finally {
      setEnhancing(false);
    }
  };

  const getMaxMaterialQuantity = (materialId: string) => {
    const material = availableMaterials.find(m => m.room_items.id === materialId);
    return material?.quantity || 0;
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[95vh] overflow-hidden shadow-2xl">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600 p-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <i className="ri-flashlight-line text-white text-xl"></i>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">아이템 강화</h2>
                <p className="text-purple-100 text-sm">아이템을 강화하여 더 강력하게 만드세요</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center text-white transition-all cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 화폐 정보 */}
          <div className="mt-4 bg-white/10 backdrop-blur-sm rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-yellow-400 rounded-full flex items-center justify-center">
                  <i className="ri-coins-line text-yellow-800 text-lg"></i>
                </div>
                <span className="font-semibold text-white">보유 골드</span>
              </div>
              <span className="text-xl font-bold text-yellow-300">
                {currentCurrency.toLocaleString()} G
              </span>
            </div>
          </div>
        </div>

        {/* 메인 콘텐츠 */}
        <div className="p-6 overflow-y-auto max-h-[calc(95vh-200px)]">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            {/* 강화할 아이템 선택 */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-bold">1</div>
                <h3 className="text-xl font-bold text-gray-800">강화할 아이템 선택</h3>
              </div>
              
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-200">
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {enhanceableItems.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <i className="ri-flashlight-line text-3xl text-gray-400"></i>
                      </div>
                      <p className="text-gray-600 font-medium">강화 가능한 아이템이 없습니다</p>
                      <p className="text-gray-500 text-sm mt-1">강화 가능한 아이템을 먼저 획득해주세요</p>
                    </div>
                  ) : (
                    enhanceableItems.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={`group relative p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${
                          selectedItem?.id === item.id
                            ? 'border-blue-500 bg-blue-50 shadow-lg scale-[1.02]'
                            : 'border-gray-200 hover:border-blue-300 hover:shadow-md bg-white'
                        }`}
                      >
                        <div className="flex items-center space-x-4">
                          <div className="relative">
                            <img
                              src={item.room_items.image_url}
                              alt={item.room_items.name}
                              className="w-16 h-16 rounded-xl object-cover shadow-md"
                            />
                            {(item.enhancement_level || 0) > 0 && (
                              <div className="absolute -top-2 -right-2 bg-yellow-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                                +{item.enhancement_level}
                              </div>
                            )}
                          </div>
                          <div className="flex-1">
                            <h4 className="font-bold text-lg text-gray-800">
                              {item.room_items.name}
                            </h4>
                            <div className="flex items-center space-x-3 mt-2">
                              <div
                                className="px-3 py-1 rounded-full text-xs font-bold text-white shadow-sm"
                                style={{ backgroundColor: item.room_items.rarity_color }}
                              >
                                {item.room_items.rarity}
                              </div>
                              <span className="text-sm text-gray-600 bg-gray-100 px-2 py-1 rounded-full">
                                수량: {item.quantity}개
                              </span>
                            </div>
                            <div className="mt-2 flex items-center space-x-2">
                              <span className="text-sm text-gray-600">강화 레벨:</span>
                              <div className="flex items-center space-x-1">
                                <span className="font-bold text-blue-600">+{item.enhancement_level || 0}</span>
                                <i className="ri-arrow-right-line text-gray-400"></i>
                                <span className="font-bold text-green-600">+{(item.enhancement_level || 0) + 1}</span>
                                <span className="text-gray-400 text-sm">/ +{item.room_items.max_enhancement}</span>
                              </div>
                            </div>
                          </div>
                          {selectedItem?.id === item.id && (
                            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                              <i className="ri-check-line text-white text-sm"></i>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* 강화 설정 및 실행 */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center text-white text-sm font-bold">2</div>
                <h3 className="text-xl font-bold text-gray-800">강화 설정 및 실행</h3>
              </div>

              {!selectedItem ? (
                <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-8 text-center border border-gray-200">
                  <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="ri-arrow-left-line text-3xl text-gray-400"></i>
                  </div>
                  <p className="text-gray-600 font-medium">강화할 아이템을 선택해주세요</p>
                  <p className="text-gray-500 text-sm mt-1">왼쪽에서 강화하고 싶은 아이템을 클릭하세요</p>
                </div>
              ) : enhancementSettings.length === 0 ? (
                <div className="bg-gradient-to-br from-red-50 to-pink-50 rounded-xl p-8 text-center border border-red-200">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="ri-error-warning-line text-3xl text-red-500"></i>
                  </div>
                  <p className="text-red-600 font-medium">강화 설정이 없습니다</p>
                  <p className="text-red-500 text-sm mt-1">이 아이템의 강화 설정이 등록되지 않았습니다</p>
                </div>
              ) : (
                <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-6 border border-purple-200 space-y-6">
                  {/* 강화 정보 카드 */}
                  <div className="bg-white rounded-xl p-5 shadow-sm border border-purple-100">
                    <h4 className="font-bold text-lg mb-4 flex items-center space-x-2">
                      <i className="ri-information-line text-purple-600"></i>
                      <span>강화 정보</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-blue-50 rounded-lg p-3">
                        <div className="text-xs text-blue-600 font-medium mb-1">기본 성공률</div>
                        <div className="text-lg font-bold text-blue-700">{enhancementSettings[0].base_success_rate}%</div>
                      </div>
                      <div className="bg-red-50 rounded-lg p-3">
                        <div className="text-xs text-red-600 font-medium mb-1">파괴율</div>
                        <div className="text-lg font-bold text-red-700">{enhancementSettings[0].destruction_rate}%</div>
                      </div>
                      <div className="bg-yellow-50 rounded-lg p-3">
                        <div className="text-xs text-yellow-600 font-medium mb-1">골드 비용</div>
                        <div className="text-lg font-bold text-yellow-700">{enhancementSettings[0].gold_cost.toLocaleString()} G</div>
                      </div>
                      <div className="bg-green-50 rounded-lg p-3">
                        <div className="text-xs text-green-600 font-medium mb-1">최종 성공률</div>
                        <div className="text-lg font-bold text-green-700">{calculateSuccessRate()}%</div>
                      </div>
                    </div>
                  </div>

                  {/* 강화재료 선택 */}
                  <div className="bg-white rounded-xl p-5 shadow-sm border border-purple-100">
                    <h4 className="font-bold text-lg mb-4 flex items-center space-x-2">
                      <i className="ri-hammer-line text-purple-600"></i>
                      <span>강화재료 설정</span>
                    </h4>
                    <div className="space-y-4">
                      {enhancementSettings[0].enhancement_setting_materials?.map((materialSetting) => {
                        const material = availableMaterials.find(m => m.room_items.id === materialSetting.material_id);
                        const maxQuantity = getMaxMaterialQuantity(materialSetting.material_id);
                        const currentQuantity = selectedMaterials[materialSetting.material_id] || materialSetting.required_quantity;
                        const baseBonus = materialSetting.enhancement_materials.base_success_bonus;
                        const additionalBonus = materialSetting.bonus_rate;
                        const totalBonus = (baseBonus + additionalBonus) * currentQuantity;
                        
                        return (
                          <div key={materialSetting.material_id} className="bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl p-4 border border-gray-200">
                            <div className="flex items-center space-x-4 mb-3">
                              <img
                                src={materialSetting.enhancement_materials.image_url}
                                alt={materialSetting.enhancement_materials.name}
                                className="w-12 h-12 rounded-lg object-cover shadow-md"
                              />
                              <div className="flex-1">
                                <h5 className="font-bold text-gray-800">{materialSetting.enhancement_materials.name}</h5>
                                <div className="flex items-center space-x-4 mt-1">
                                  <span className="text-sm text-gray-600">
                                    필요: <span className="font-semibold text-red-600">{materialSetting.required_quantity}개</span>
                                  </span>
                                  <span className="text-sm text-gray-600">
                                    보유: <span className="font-semibold text-blue-600">{maxQuantity}개</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">사용 개수</label>
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="range"
                                    min={materialSetting.required_quantity}
                                    max={maxQuantity}
                                    value={currentQuantity}
                                    onChange={(e) => setSelectedMaterials(prev => ({
                                      ...prev,
                                      [materialSetting.material_id]: parseInt(e.target.value)
                                    }))}
                                    className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                                  />
                                  <input
                                    type="number"
                                    min={materialSetting.required_quantity}
                                    max={maxQuantity}
                                    value={currentQuantity}
                                    onChange={(e) => setSelectedMaterials(prev => ({
                                      ...prev,
                                      [materialSetting.material_id]: parseInt(e.target.value) || materialSetting.required_quantity
                                    }))}
                                    className="w-16 px-2 py-1 border border-gray-300 rounded-lg text-sm text-center font-semibold"
                                  />
                                </div>
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">성공률 보너스</label>
                                <div className="bg-green-100 rounded-lg p-3">
                                  <div className="text-sm text-green-700">
                                    기본: <span className="font-semibold">+{baseBonus}%</span> × {currentQuantity}개
                                  </div>
                                  <div className="text-sm text-green-700">
                                    추가: <span className="font-semibold">+{additionalBonus}%</span> × {currentQuantity}개
                                  </div>
                                  <div className="text-lg font-bold text-green-800 mt-1">
                                    총 보너스: +{totalBonus}%
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 강화 실행 버튼 */}
                  <div className="space-y-3">
                    <button
                      onClick={handleEnhancement}
                      disabled={!canEnhance() || enhancing}
                      className="w-full bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600 text-white py-4 rounded-xl font-bold text-lg hover:from-purple-700 hover:via-blue-700 hover:to-indigo-700 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-lg hover:shadow-xl transform hover:scale-[1.02]"
                      type="button"
                    >
                      {enhancing ? (
                        <div className="flex items-center justify-center space-x-3">
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                          <span>강화 진행 중...</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center space-x-2">
                          <i className="ri-flashlight-line text-xl"></i>
                          <span>✨ 강화 실행 ({calculateSuccessRate()}% 성공률)</span>
                        </div>
                      )}
                    </button>

                    {!canEnhance() && !enhancing && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <div className="flex items-center space-x-2">
                          <i className="ri-error-warning-line text-red-500"></i>
                          <p className="text-sm text-red-600 font-medium">
                            {currentCurrency < calculateTotalCost() 
                              ? '골드가 부족합니다.' 
                              : '필요한 재료가 부족합니다.'
                            }
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ItemEnhancementModal;
