import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface ItemDecomposeModalProps {
  roomId: string;
  participantId: string;
  onClose: () => void;
  onDecomposeComplete?: () => void;
}

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity?: string;
  rarity_color?: string;
  level?: number;
  is_decomposable?: boolean;
  decompose_materials?: Array<{ item_id: string; quantity: number }>;
}

interface InventoryItem {
  id: string;
  item_id: string;
  quantity: number;
  enhancement_level: number;
  room_items: RoomItem;
}

interface DecomposeResult {
  item_id: string;
  item_name: string;
  item_image: string;
  quantity: number;
}

const ItemDecomposeModal = ({
  roomId,
  participantId,
  onClose,
  onDecomposeComplete,
}: ItemDecomposeModalProps) => {
  const [decomposableItems, setDecomposableItems] = useState<InventoryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [decomposeQuantity, setDecomposeQuantity] = useState(1);
  const [previewResults, setPreviewResults] = useState<DecomposeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [allItems, setAllItems] = useState<RoomItem[]>([]);

  useEffect(() => {
    fetchAllItems();
    fetchDecomposableItems();
  }, [roomId, participantId]);

  useEffect(() => {
    if (selectedItem && selectedItem.room_items.decompose_materials) {
      calculatePreviewResults();
    } else {
      setPreviewResults([]);
    }
  }, [selectedItem, decomposeQuantity, allItems]);

  const fetchAllItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId);

      if (error) throw error;
      setAllItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const fetchDecomposableItems = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          *,
          room_items!inner (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color,
            level,
            is_decomposable,
            decompose_materials
          )
        `)
        .eq('participant_id', participantId)
        .eq('room_items.is_decomposable', true)
        .gt('quantity', 0);

      if (error) throw error;
      setDecomposableItems(data || []);
    } catch (error) {
      console.error('분해 가능한 아이템 로드 실패:', error);
    }
  };

  const calculatePreviewResults = () => {
    if (!selectedItem?.room_items.decompose_materials) return;

    const results: DecomposeResult[] = [];
    
    selectedItem.room_items.decompose_materials.forEach((material) => {
      const materialItem = allItems.find(item => item.id === material.item_id);
      if (materialItem) {
        results.push({
          item_id: material.item_id,
          item_name: materialItem.name,
          item_image: materialItem.image_url,
          quantity: material.quantity * decomposeQuantity
        });
      }
    });

    setPreviewResults(results);
  };

  const executeDecompose = async () => {
    if (!selectedItem || decomposeQuantity <= 0) {
      alert('분해할 아이템과 수량을 확인해주세요.');
      return;
    }

    if (decomposeQuantity > selectedItem.quantity) {
      alert('보유 수량보다 많이 분해할 수 없습니다.');
      return;
    }

    if (!selectedItem.room_items.decompose_materials || selectedItem.room_items.decompose_materials.length === 0) {
      alert('이 아이템은 분해 결과물이 설정되지 않았습니다.');
      return;
    }

    try {
      setLoading(true);

      // 분해할 아이템 수량 감소
      const newQuantity = selectedItem.quantity - decomposeQuantity;
      
      if (newQuantity <= 0) {
        // 아이템 완전 제거
        const { error: deleteError } = await supabase
          .from('participant_inventory')
          .delete()
          .eq('id', selectedItem.id);

        if (deleteError) throw deleteError;
      } else {
        // 수량만 감소
        const { error: updateError } = await supabase
          .from('participant_inventory')
          .update({ quantity: newQuantity })
          .eq('id', selectedItem.id);

        if (updateError) throw updateError;
      }

      // 분해 결과물 지급
      for (const material of selectedItem.room_items.decompose_materials) {
        const totalQuantity = material.quantity * decomposeQuantity;
        
        // 기존 아이템 확인
        const { data: existingItems, error: selectError } = await supabase
          .from('participant_inventory')
          .select('*')
          .eq('participant_id', participantId)
          .eq('item_id', material.item_id)
          .eq('enhancement_level', 0);

        if (selectError) throw selectError;

        const existingItem = existingItems && existingItems.length > 0 ? existingItems[0] : null;

        if (existingItem) {
          // 기존 아이템 수량 증가
          const { error: updateError } = await supabase
            .from('participant_inventory')
            .update({ 
              quantity: existingItem.quantity + totalQuantity,
              received_at: new Date().toISOString()
            })
            .eq('id', existingItem.id);

          if (updateError) throw updateError;
        } else {
          // 새 아이템 추가
          const { error: insertError } = await supabase
            .from('participant_inventory')
            .insert({
              participant_id: participantId,
              item_id: material.item_id,
              quantity: totalQuantity,
              enhancement_level: 0,
              received_at: new Date().toISOString()
            });

          if (insertError) throw insertError;
        }
      }

      alert(`${selectedItem.room_items.name} ${decomposeQuantity}개를 성공적으로 분해했습니다!`);
      
      // 상태 초기화
      setSelectedItem(null);
      setDecomposeQuantity(1);
      setPreviewResults([]);
      
      // 데이터 새로고침
      fetchDecomposableItems();
      
      if (onDecomposeComplete) {
        onDecomposeComplete();
      }
    } catch (error) {
      console.error('아이템 분해 실패:', error);
      alert('아이템 분해에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-orange-600 to-red-700 text-white p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold flex items-center">
                <i className="ri-recycle-line mr-3"></i>
                아이템 분해
              </h2>
              <p className="text-orange-100 text-sm mt-1">불필요한 아이템을 유용한 재료로 변환하세요</p>
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center text-white hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* 분해 가능한 아이템 목록 */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-gray-800 flex items-center">
              <i className="ri-hammer-line mr-2"></i>
              분해 가능한 아이템
            </h3>

            {decomposableItems.length === 0 ? (
              <div className="text-center py-8">
                <i className="ri-recycle-line text-6xl text-gray-300 mb-4 block"></i>
                <p className="text-gray-500 text-lg font-medium mb-2">분해 가능한 아이템이 없습니다</p>
                <p className="text-gray-400 text-sm">분해 가능한 아이템을 획득한 후 다시 시도해주세요</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {decomposableItems.map((item) => (
                  <div
                    key={item.id}
                    className={`border-2 rounded-xl p-4 cursor-pointer transition-all duration-200 ${
                      selectedItem?.id === item.id
                        ? 'border-orange-500 bg-orange-50 shadow-lg transform scale-105'
                        : 'border-gray-200 hover:border-orange-300 hover:bg-orange-50'
                    }`}
                    onClick={() => {
                      setSelectedItem(item);
                      setDecomposeQuantity(1);
                    }}
                  >
                    <div className="flex items-center space-x-3">
                      {item.room_items.image_url && (
                        <div className="relative">
                          <img
                            src={item.room_items.image_url}
                            alt={item.room_items.name}
                            className="w-12 h-12 object-cover rounded-lg border-2 border-white shadow-md"
                          />
                          <div className="absolute -top-1 -right-1 w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center">
                            <i className="ri-recycle-line text-white text-xs"></i>
                          </div>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4
                          className="font-bold text-sm truncate"
                          style={{ color: item.room_items.rarity_color || '#374151' }}
                        >
                          {item.room_items.name}
                          {item.enhancement_level > 0 && (
                            <span className="ml-1 text-yellow-600 font-bold">+{item.enhancement_level}</span>
                          )}
                        </h4>
                        <p className="text-xs text-gray-600 mb-1">{item.room_items.description}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-orange-600">보유: {item.quantity}개</span>
                          {item.room_items.rarity && (
                            <span
                              className="px-2 py-1 rounded-full text-xs font-bold text-white"
                              style={{ backgroundColor: item.room_items.rarity_color || '#6B7280' }}
                            >
                              {item.room_items.rarity}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 분해 설정 */}
          {selectedItem && (
            <div className="bg-gradient-to-r from-orange-50 to-red-50 border border-orange-200 rounded-xl p-6">
              <h3 className="text-lg font-bold text-orange-800 mb-4 flex items-center">
                <i className="ri-settings-line mr-2"></i>
                분해 설정
              </h3>

              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <label className="text-sm font-semibold text-orange-700">분해 수량:</label>
                    <input
                      type="number"
                      value={decomposeQuantity}
                      onChange={(e) => setDecomposeQuantity(Math.max(1, Math.min(selectedItem.quantity, parseInt(e.target.value) || 1)))}
                      min="1"
                      max={selectedItem.quantity}
                      className="w-20 px-3 py-2 border border-orange-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                    />
                    <span className="text-sm text-orange-600">/ {selectedItem.quantity}개</span>
                  </div>
                </div>

                {/* 분해 결과 미리보기 */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-orange-700 flex items-center">
                    <i className="ri-eye-line mr-2"></i>
                    분해 결과 미리보기
                  </h4>
                  
                  {previewResults.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {previewResults.map((result, index) => (
                        <div key={index} className="flex items-center space-x-3 bg-white border border-orange-200 rounded-lg p-3">
                          {result.item_image && (
                            <img
                              src={result.item_image}
                              alt={result.item_name}
                              className="w-8 h-8 object-cover rounded border"
                            />
                          )}
                          <div className="flex-1">
                            <p className="font-medium text-sm text-gray-800">{result.item_name}</p>
                            <p className="text-xs text-green-600 font-bold">+{result.quantity}개 획득</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-4 bg-white border border-orange-200 rounded-lg">
                      <p className="text-sm text-gray-500">이 아이템은 분해 결과물이 설정되지 않았습니다</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 분해 실행 버튼 */}
          {selectedItem && previewResults.length > 0 && (
            <div className="flex justify-end space-x-3">
              <button
                onClick={onClose}
                className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors cursor-pointer"
                type="button"
              >
                취소
              </button>
              <button
                onClick={executeDecompose}
                disabled={loading || decomposeQuantity <= 0}
                className={`px-8 py-3 rounded-lg font-medium transition-all duration-200 cursor-pointer flex items-center space-x-2 ${
                  loading || decomposeQuantity <= 0
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-600 hover:to-red-700 shadow-lg hover:shadow-xl transform hover:scale-105'
                }`}
                type="button"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>분해 중...</span>
                  </>
                ) : (
                  <>
                    <i className="ri-recycle-line text-lg"></i>
                    <span>아이템 분해 실행</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ItemDecomposeModal;