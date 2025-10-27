
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface CraftingRecipe {
  id: string;
  name: string;
  description: string;
  result_item_id: string;
  result_quantity: number;
  success_rate: number;
  is_active: boolean;
  required_tool_item_ids?: string[];
  recipe?: Array<{
    item_id: string;
    quantity: number;
  }>;
  required_items?: Array<{
    item_id: string;
    quantity: number;
  }>;
  recipe_items?: Array<{
    item_id: string;
    quantity: number;
  }>;
  room_items: {
    id: string;
    name: string;
    description: string;
    image_url: string;
    rarity?: string;
    rarity_color?: string;
  };
  materials: Array<{
    item_id: string;
    quantity: number;
    item_name: string;
    item_image: string;
  }>;
}

interface UserCraftingModalProps {
  roomId: string;
  participantId: string;
  onClose: () => void;
  onCraftingComplete: () => void;
}

const UserCraftingModal = ({
  roomId,
  participantId,
  onClose,
  onCraftingComplete,
}: UserCraftingModalProps) => {
  const [recipes, setRecipes] = useState<CraftingRecipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<CraftingRecipe | null>(null);
  const [loading, setLoading] = useState(false);
  const [inventory, setInventory] = useState<any[]>([]);

  useEffect(() => {
    fetchRecipes();
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          item_id,
          room_items (
            id,
            name,
            image_url
          )
        `)
        .eq('participant_id', participantId);

      if (error) throw error;
      setInventory(data || []);
    } catch (error) {
      console.error('인벤토리 로드 실패:', error);
    }
  };

  const fetchRecipes = async () => {
    try {
      // item_crafts 테이블에서 레시피 가져오기
      const { data: recipesData, error } = await supabase
        .from('item_crafts')
        .select(`
          *,
          room_items!item_crafts_result_item_id_fkey (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color
          )
        `)
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;

      const recipesWithMaterials = await Promise.all(
        (recipesData || []).map(async (recipe) => {
          let materials: Array<{
            item_id: string;
            quantity: number;
            item_name: string;
            item_image: string;
          }> = [];

          // recipe_materials 테이블에서 재료 정보 가져오기
          const { data: materialsData, error: materialsError } = await supabase
            .from('recipe_materials')
            .select(`
              material_item_id,
              quantity,
              room_items!recipe_materials_material_item_id_fkey (
                name,
                image_url
              )
            `)
            .eq('craft_id', recipe.id);

          if (!materialsError && materialsData) {
            materials = materialsData.map(material => ({
              item_id: material.material_item_id,
              quantity: material.quantity,
              item_name: material.room_items?.name || '알 수 없는 아이템',
              item_image: material.room_items?.image_url || ''
            }));
          }

          // recipe_items 필드도 확인 (백업용)
          if (materials.length === 0 && recipe.recipe_items && Array.isArray(recipe.recipe_items)) {
            const materialPromises = recipe.recipe_items.map(async (material: any) => {
              const { data: itemData } = await supabase
                .from('room_items')
                .select('name, image_url')
                .eq('id', material.item_id)
                .single();

              return {
                item_id: material.item_id,
                quantity: material.quantity || 1,
                item_name: itemData?.name || '알 수 없는 아이템',
                item_image: itemData?.image_url || ''
              };
            });

            materials = await Promise.all(materialPromises);
          }

          return {
            ...recipe,
            is_active: true, // item_crafts 테이블의 레시피는 모두 활성화된 것으로 간주
            materials
          };
        })
      );

      setRecipes(recipesWithMaterials);
    } catch (error) {
      console.error('조합 레시피 로드 실패:', error);
    }
  };

  // 도구가 있는 레시피만 필터링하는 함수
  const getAvailableRecipes = () => {
    return recipes.filter(recipe => {
      const { hasTools } = checkTools(recipe);
      return hasTools;
    });
  };

  const checkMaterials = (recipe: CraftingRecipe) => {
    const missingMaterials: string[] = [];
    const availableMaterials: { [key: string]: number } = {};

    // 인벤토리에서 보유 수량 계산
    inventory.forEach(item => {
      const itemId = item.item_id || item.room_items?.id;
      if (itemId) {
        availableMaterials[itemId] = (availableMaterials[itemId] || 0) + item.quantity;
      }
    });

    // 필요한 재료 확인
    recipe.materials.forEach(material => {
      const available = availableMaterials[material.item_id] || 0;
      if (available < material.quantity) {
        missingMaterials.push(`${material.item_name} (${available}/${material.quantity})`);
      }
    });

    return { canCraft: missingMaterials.length === 0, missingMaterials };
  };

  const checkTools = (recipe: CraftingRecipe) => {
    if (!recipe.required_tool_item_ids || recipe.required_tool_item_ids.length === 0) {
      return { hasTools: true, missingTools: [] };
    }

    const missingTools: string[] = [];
    const availableTools: { [key: string]: boolean } = {};

    // 인벤토리에서 도구 확인
    inventory.forEach(item => {
      const itemId = item.item_id || item.room_items?.id;
      if (item.quantity > 0 && itemId) {
        availableTools[itemId] = true;
      }
    });

    // 필요한 도구 확인
    for (const toolId of recipe.required_tool_item_ids) {
      if (!availableTools[toolId]) {
        // 도구 이름 가져오기
        const toolItem = inventory.find(item => {
          const itemId = item.item_id || item.room_items?.id;
          return itemId === toolId;
        });
        if (toolItem) {
          missingTools.push(toolItem.room_items?.name || '알 수 없는 도구');
        } else {
          missingTools.push('필요한 도구');
        }
      }
    }

    return { hasTools: missingTools.length === 0, missingTools };
  };

  const executeCrafting = async () => {
    if (!selectedRecipe) return;

    const { canCraft, missingMaterials } = checkMaterials(selectedRecipe);
    const { hasTools, missingTools } = checkTools(selectedRecipe);

    if (!canCraft) {
      alert(`재료가 부족합니다:\n${missingMaterials.join('\n')}`);
      return;
    }

    if (!hasTools) {
      alert(`필요한 도구가 없습니다:\n${missingTools.join('\n')}`);
      return;
    }

    setLoading(true);
    try {
      // 성공률 계산
      const isSuccess = Math.random() * 100 < selectedRecipe.success_rate;

      // 재료 소모
      for (const material of selectedRecipe.materials) {
        let remainingToConsume = material.quantity;
        
        // 해당 아이템의 모든 인벤토리 항목 찾기
        const inventoryItems = inventory.filter(item => {
          const itemId = item.item_id || item.room_items?.id;
          return itemId === material.item_id;
        }).sort((a, b) => a.quantity - b.quantity); // 수량이 적은 것부터 소모

        for (const inventoryItem of inventoryItems) {
          if (remainingToConsume <= 0) break;

          const consumeAmount = Math.min(remainingToConsume, inventoryItem.quantity);
          const newQuantity = inventoryItem.quantity - consumeAmount;
          
          if (newQuantity <= 0) {
            await supabase
              .from('participant_inventory')
              .delete()
              .eq('id', inventoryItem.id);
          } else {
            await supabase
              .from('participant_inventory')
              .update({ quantity: newQuantity })
              .eq('id', inventoryItem.id);
          }
          
          remainingToConsume -= consumeAmount;
        }
      }

      if (isSuccess) {
        // 결과 아이템 지급
        const { data: existingItem } = await supabase
          .from('participant_inventory')
          .select('id, quantity')
          .eq('participant_id', participantId)
          .eq('item_id', selectedRecipe.result_item_id)
          .single();

        if (existingItem) {
          await supabase
            .from('participant_inventory')
            .update({ quantity: existingItem.quantity + selectedRecipe.result_quantity })
            .eq('id', existingItem.id);
        } else {
          await supabase
            .from('participant_inventory')
            .insert({
              participant_id: participantId,
              item_id: selectedRecipe.result_item_id,
              quantity: selectedRecipe.result_quantity,
              received_at: new Date().toISOString()
            });
        }

        alert(`🎉 조합 성공! ${selectedRecipe.room_items.name} ${selectedRecipe.result_quantity}개를 획득했습니다!`);
      } else {
        alert(`💥 조합 실패! 재료는 소모되었습니다.`);
      }

      onCraftingComplete();
      onClose();
    } catch (error) {
      console.error('조합 실행 실패:', error);
      alert('조합 실행 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-4 md:p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 md:mb-6">
          <h2 className="text-lg md:text-xl font-bold">🔧 아이템 조합</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        {!selectedRecipe ? (
          <div>
            <h3 className="font-semibold text-sm md:text-base mb-4">사용 가능한 조합 레시피</h3>
            
            {getAvailableRecipes().length === 0 ? (
              <div className="text-center py-12">
                <i className="ri-hammer-line text-6xl text-gray-400 mb-4 block"></i>
                <p className="text-gray-600 text-lg mb-2">사용 가능한 조합 레시피가 없습니다</p>
                <p className="text-gray-500 text-sm">
                  {recipes.length === 0 
                    ? '등록된 조합 레시피가 없습니다' 
                    : '필요한 도구를 보유하지 않아 조합할 수 있는 레시피가 없습니다'
                  }
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {getAvailableRecipes().map((recipe) => {
                  const { canCraft, missingMaterials } = checkMaterials(recipe);
                  const { hasTools, missingTools } = checkTools(recipe);
                  const canExecute = canCraft && hasTools;

                  return (
                    <div
                      key={recipe.id}
                      className={`border rounded-lg p-4 cursor-pointer transition-all ${
                        canExecute 
                          ? 'border-green-200 bg-green-50 hover:bg-green-100' 
                          : 'border-gray-200 bg-gray-50'
                      }`}
                      onClick={() => setSelectedRecipe(recipe)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <img
                            src={recipe.room_items.image_url}
                            alt={recipe.room_items.name}
                            className="w-12 h-12 rounded object-cover"
                          />
                          <div>
                            <div className="flex items-center space-x-2 mb-1">
                              <h4 className="font-bold text-base">{recipe.name}</h4>
                              {recipe.room_items.rarity && (
                                <div
                                  className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                                  style={{ backgroundColor: recipe.room_items.rarity_color || '#6B7280' }}
                                >
                                  {recipe.room_items.rarity}
                                </div>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">{recipe.room_items.name} x{recipe.result_quantity}</p>
                            {recipe.description && (
                              <p className="text-sm text-gray-500 mt-1">{recipe.description}</p>
                            )}
                          </div>
                        </div>
                        <div className={`px-2 py-1 rounded text-xs font-medium ${
                          canExecute ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {canExecute ? '조합 가능' : '재료 부족'}
                        </div>
                      </div>

                      <div className="mb-3">
                        <p className="text-sm font-medium mb-2">필요 재료 ({recipe.materials.length}개)</p>
                        <div className="flex flex-wrap gap-1">
                          {recipe.materials.map((material, index) => {
                            const availableItems = inventory.filter(item => {
                              const itemId = item.item_id || item.room_items?.id;
                              return itemId === material.item_id;
                            });
                            const available = availableItems.reduce((sum, item) => sum + item.quantity, 0);
                            const hasEnough = available >= material.quantity;
                            
                            return (
                              <div 
                                key={index} 
                                className={`px-2 py-1 rounded text-xs ${
                                  hasEnough ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {material.item_name} {available}/{material.quantity}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-sm text-gray-600">
                        <span>성공률: {recipe.success_rate}%</span>
                        {recipe.required_tool_item_ids && recipe.required_tool_item_ids.length > 0 && (
                          <span className="text-green-600">
                            <i className="ri-tools-line mr-1"></i>
                            도구 보유 ({recipe.required_tool_item_ids.length}개)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div>
            <button
              onClick={() => setSelectedRecipe(null)}
              className="flex items-center text-blue-600 hover:text-blue-800 mb-4 cursor-pointer"
              type="button"
            >
              <i className="ri-arrow-left-line mr-1"></i>
              레시피 목록으로 돌아가기
            </button>

            <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
              <div className="flex items-center space-x-4 mb-4">
                <img
                  src={selectedRecipe.room_items.image_url}
                  alt={selectedRecipe.room_items.name}
                  className="w-16 h-16 rounded object-cover"
                />
                <div>
                  <h3 className="text-xl font-bold mb-1">{selectedRecipe.name}</h3>
                  <p className="text-gray-600">{selectedRecipe.room_items.name} x{selectedRecipe.result_quantity}</p>
                  {selectedRecipe.description && (
                    <p className="text-sm text-gray-500 mt-1">{selectedRecipe.description}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <h4 className="font-semibold mb-2">필요 재료</h4>
                  <div className="space-y-2">
                    {selectedRecipe.materials.map((material, index) => {
                      const availableItems = inventory.filter(item => {
                        const itemId = item.item_id || item.room_items?.id;
                        return itemId === material.item_id;
                      });
                      const available = availableItems.reduce((sum, item) => sum + item.quantity, 0);
                      const hasEnough = available >= material.quantity;
                      
                      return (
                        <div key={index} className="flex items-center justify-between">
                          <span className="text-sm">{material.item_name}</span>
                          <span className={`text-sm font-medium ${hasEnough ? 'text-green-600' : 'text-red-600'}`}>
                            {available}/{material.quantity}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">조합 정보</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>성공률:</span>
                      <span className="font-medium">{selectedRecipe.success_rate}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>결과 수량:</span>
                      <span className="font-medium">{selectedRecipe.result_quantity}개</span>
                    </div>
                    {selectedRecipe.required_tool_item_ids && selectedRecipe.required_tool_item_ids.length > 0 && (
                      <div className="flex justify-between">
                        <span>필요 도구:</span>
                        <span className="font-medium">{selectedRecipe.required_tool_item_ids.length}개</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {selectedRecipe.required_tool_item_ids && selectedRecipe.required_tool_item_ids.length > 0 && (
                <div className="mb-4">
                  <h4 className="font-semibold mb-2">필요 도구</h4>
                  <div className="flex flex-wrap gap-1">
                    {selectedRecipe.required_tool_item_ids.map((toolId, index) => {
                      const toolItem = inventory.find(item => {
                        const itemId = item.item_id || item.room_items?.id;
                        return itemId === toolId;
                      });
                      const hasTool = toolItem && toolItem.quantity > 0;
                      
                      return (
                        <div 
                          key={index} 
                          className={`px-2 py-1 rounded text-xs ${
                            hasTool ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {toolItem?.room_items?.name || '알 수 없는 도구'} {hasTool ? '✓' : '✗'}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                <h4 className="font-semibold text-yellow-800 text-sm mb-1">⚠️ 조합 주의사항</h4>
                <ul className="text-xs text-yellow-700 space-y-1">
                  <li>• 조합 시도 시 재료는 무조건 소모됩니다</li>
                  <li>• 성공률에 따라 조합이 실패할 수 있습니다</li>
                  <li>• 실패 시에도 재료는 돌려받을 수 없습니다</li>
                  <li>• 필요한 도구는 소모되지 않습니다</li>
                </ul>
              </div>

              <button
                onClick={executeCrafting}
                disabled={loading || !checkMaterials(selectedRecipe).canCraft || !checkTools(selectedRecipe).hasTools}
                className="w-full bg-orange-600 text-white py-3 rounded-lg font-medium hover:bg-orange-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer text-sm md:text-base whitespace-nowrap"
                type="button"
              >
                {loading ? '조합 중...' : '🔧 조합 실행'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserCraftingModal;
