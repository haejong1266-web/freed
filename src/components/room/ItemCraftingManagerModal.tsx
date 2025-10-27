
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';

interface ItemCraftingManagerModalProps {
  roomId: string;
  onClose: () => void;
}

interface Recipe {
  id: string;
  name: string;
  description: string;
  result_item_id: string;
  result_quantity: number;
  success_rate: number;
  required_tool_item_ids?: string[];
  created_at: string;
  room_items?: {
    name: string;
    description: string;
    image_url: string;
  };
}

interface RecipeMaterial {
  id: string;
  craft_id: string;
  material_item_id: string;
  quantity: number;
  room_items?: {
    name: string;
    description: string;
    image_url: string;
  };
}

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
}

const ItemCraftingManagerModal = ({ roomId, onClose }: ItemCraftingManagerModalProps): JSX.Element => {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeMaterials, setRecipeMaterials] = useState<{ [key: string]: RecipeMaterial[] }>({});
  const [roomItems, setRoomItems] = useState<RoomItem[]>([]);
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentParticipantId, setCurrentParticipantId] = useState<string>('');

  // 새 레시피/편집 폼 상태
  const [recipeName, setRecipeName] = useState('');
  const [recipeDescription, setRecipeDescription] = useState('');
  const [selectedResultItem, setSelectedResultItem] = useState('');
  const [resultQuantity, setResultQuantity] = useState(1);
  const [successRate, setSuccessRate] = useState(100);
  const [materials, setMaterials] = useState<{ itemId: string; quantity: number }[]>([]);
  const [requiredTools, setRequiredTools] = useState<string[]>([]);

  useEffect(() => {
    void fetchData();
    void getCurrentParticipant();
  }, [roomId]);

  const getCurrentParticipant = async (): Promise<void> => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('room_participants')
        .select('id')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      if (data) {
        setCurrentParticipantId(data.id);
      }
    } catch (error) {
      console.error('참가자 정보 조회 실패:', error);
    }
  };

  const fetchData = async (): Promise<void> => {
    try {
      setLoading(true);
      
      // 방 아이템 목록 가져오기
      const { data: itemsData, error: itemsError } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (itemsError) throw itemsError;
      setRoomItems(itemsData || []);

      // 레시피 목록 가져오기 (item_crafts 테이블 사용)
      const { data: recipesData, error: recipesError } = await supabase
        .from('item_crafts')
        .select(`
          *,
          room_items!item_crafts_result_item_id_fkey (
            name,
            description,
            image_url
          )
        `)
        .eq('room_id', roomId)
        .order('name');

      if (recipesError) throw recipesError;
      setRecipes(recipesData || []);

      // 각 레시피의 재료 가져오기
      if (recipesData && recipesData.length > 0) {
        const materialsData: { [key: string]: RecipeMaterial[] } = {};
        
        for (const recipe of recipesData) {
          const { data: materials, error: materialsError } = await supabase
            .from('recipe_materials')
            .select(`
              *,
              room_items!recipe_materials_material_item_id_fkey (
                name,
                description,
                image_url
              )
            `)
            .eq('craft_id', recipe.id);

          if (!materialsError && materials) {
            materialsData[recipe.id] = materials;
          }
        }
        
        setRecipeMaterials(materialsData);
      }
    } catch (error) {
      console.error('데이터 로드 실패:', error);
      alert('데이터를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = (): void => {
    setRecipeName('');
    setRecipeDescription('');
    setSelectedResultItem('');
    setResultQuantity(1);
    setSuccessRate(100);
    setMaterials([]);
    setRequiredTools([]);
    setEditingRecipe(null);
  };

  const handleAddMaterial = (): void => {
    setMaterials([...materials, { itemId: '', quantity: 1 }]);
  };

  const handleRemoveMaterial = (index: number): void => {
    setMaterials(materials.filter((_, i) => i !== index));
  };

  const handleMaterialChange = (index: number, field: 'itemId' | 'quantity', value: string | number): void => {
    const updatedMaterials = [...materials];
    updatedMaterials[index] = {
      ...updatedMaterials[index],
      [field]: value
    };
    setMaterials(updatedMaterials);
  };

  const handleAddTool = (): void => {
    setRequiredTools([...requiredTools, '']);
  };

  const handleRemoveTool = (index: number): void => {
    setRequiredTools(requiredTools.filter((_, i) => i !== index));
  };

  const handleToolChange = (index: number, value: string): void => {
    const updatedTools = [...requiredTools];
    updatedTools[index] = value;
    setRequiredTools(updatedTools);
  };

  const handleEditRecipe = (recipe: Recipe): void => {
    setEditingRecipe(recipe);
    setRecipeName(recipe.name);
    setRecipeDescription(recipe.description || '');
    setSelectedResultItem(recipe.result_item_id);
    setResultQuantity(recipe.result_quantity);
    setSuccessRate(recipe.success_rate || 100);
    setRequiredTools(recipe.required_tool_item_ids || []);
    
    // 기존 재료 로드
    const existingMaterials = recipeMaterials[recipe.id] || [];
    setMaterials(existingMaterials.map(m => ({
      itemId: m.material_item_id,
      quantity: m.quantity
    })));
    
    setShowAddRecipe(true);
  };

  const handleCreateOrUpdateRecipe = async (): Promise<void> => {
    if (!recipeName.trim() || !selectedResultItem || materials.length === 0) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    if (!currentParticipantId) {
      alert('참가자 정보를 찾을 수 없습니다.');
      return;
    }

    // 재료 검증
    const invalidMaterials = materials.filter(m => !m.itemId || m.quantity <= 0);
    if (invalidMaterials.length > 0) {
      alert('모든 재료의 아이템과 수량을 올바르게 설정해주세요.');
      return;
    }

    // 도구 검증
    const validTools = requiredTools.filter(tool => tool.trim() !== '');

    try {
      const recipeData = {
        room_id: roomId,
        participant_id: currentParticipantId,
        name: recipeName.trim(),
        description: recipeDescription.trim(),
        result_item_id: selectedResultItem,
        result_quantity: resultQuantity,
        success_rate: successRate,
        required_tool_item_ids: validTools.length > 0 ? validTools : null,
        recipe_items: materials.map(m => ({
          item_id: m.itemId,
          quantity: m.quantity
        }))
      };

      let craftId: string;

      if (editingRecipe) {
        // 레시피 업데이트
        const { data: craftData, error: craftError } = await supabase
          .from('item_crafts')
          .update(recipeData)
          .eq('id', editingRecipe.id)
          .select()
          .single();

        if (craftError) throw craftError;
        craftId = craftData.id;

        // 기존 재료 삭제
        const { error: deleteMaterialsError } = await supabase
          .from('recipe_materials')
          .delete()
          .eq('craft_id', editingRecipe.id);

        if (deleteMaterialsError) throw deleteMaterialsError;
      } else {
        // 새 레시피 생성
        const { data: craftData, error: craftError } = await supabase
          .from('item_crafts')
          .insert(recipeData)
          .select()
          .single();

        if (craftError) throw craftError;
        craftId = craftData.id;
      }

      // 재료들 추가
      const materialInserts = materials.map(material => ({
        craft_id: craftId,
        material_item_id: material.itemId,
        quantity: material.quantity,
      }));

      const { error: materialsError } = await supabase
        .from('recipe_materials')
        .insert(materialInserts);

      if (materialsError) throw materialsError;

      // 폼 초기화
      resetForm();
      setShowAddRecipe(false);

      // 데이터 새로고침
      await fetchData();
      alert(editingRecipe ? '레시피가 성공적으로 수정되었습니다!' : '레시피가 성공적으로 추가되었습니다!');
    } catch (error) {
      console.error('레시피 생성/수정 실패:', error);
      alert('레시피 생성/수정에 실패했습니다.');
    }
  };

  const handleDeleteRecipe = async (recipeId: string, recipeName: string): Promise<void> => {
    const confirmed = confirm(`"${recipeName}" 레시피를 삭제하시겠습니까?`);
    if (!confirmed) return;

    try {
      // 재료 먼저 삭제
      const { error: materialsError } = await supabase
        .from('recipe_materials')
        .delete()
        .eq('craft_id', recipeId);

      if (materialsError) throw materialsError;

      // 레시피 삭제
      const { error: recipeError } = await supabase
        .from('item_crafts')
        .delete()
        .eq('id', recipeId);

      if (recipeError) throw recipeError;

      await fetchData();
      alert('레시피가 삭제되었습니다.');
    } catch (error) {
      console.error('레시피 삭제 실패:', error);
      alert('레시피 삭제에 실패했습니다.');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 max-w-4xl w-full mx-4 max-h-[80vh] overflow-y-auto">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2">로딩 중...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 max-w-4xl w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold flex items-center">
            <i className="ri-hammer-line mr-2 text-blue-600"></i>
            제조 관리
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        {!showAddRecipe ? (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">제조 레시피 목록</h3>
              <button
                onClick={() => {
                  resetForm();
                  setShowAddRecipe(true);
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 cursor-pointer whitespace-nowrap flex items-center"
                type="button"
              >
                <i className="ri-add-line mr-2"></i>
                레시피 추가
              </button>
            </div>

            {recipes.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <i className="ri-hammer-line text-4xl mb-4 block"></i>
                <p>등록된 제조 레시피가 없습니다.</p>
                <p className="text-sm">새 레시피를 추가해보세요!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recipes.map((recipe) => (
                  <div key={recipe.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <h4 className="font-semibold text-lg">{recipe.name}</h4>
                        {recipe.description && (
                          <p className="text-gray-600 text-sm mt-1">{recipe.description}</p>
                        )}
                        <div className="flex items-center space-x-4 mt-2 text-sm text-gray-600">
                          <span>성공률: {recipe.success_rate || 100}%</span>
                          {recipe.required_tool_item_ids && recipe.required_tool_item_ids.length > 0 && (
                            <span className="flex items-center">
                              <i className="ri-tools-line mr-1"></i>
                              필요 도구: {recipe.required_tool_item_ids.length}개
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEditRecipe(recipe)}
                          className="text-blue-500 hover:text-blue-700 p-1 cursor-pointer"
                          title="레시피 편집"
                          type="button"
                        >
                          <i className="ri-edit-line"></i>
                        </button>
                        <button
                          onClick={() => handleDeleteRecipe(recipe.id, recipe.name)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          title="레시피 삭제"
                          type="button"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* 재료 */}
                      <div>
                        <h5 className="font-medium text-gray-700 mb-2 flex items-center">
                          <i className="ri-list-check mr-2"></i>
                          필요 재료
                        </h5>
                        <div className="space-y-2">
                          {recipeMaterials[recipe.id]?.map((material) => (
                            <div key={material.id} className="flex items-center space-x-3 p-2 bg-gray-50 rounded">
                              <img
                                src={material.room_items?.image_url || 'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20gray%20background%20minimalist%20design&width=40&height=40&seq=item-placeholder&orientation=squarish'}
                                alt={material.room_items?.name}
                                className="w-8 h-8 rounded object-cover"
                              />
                              <div className="flex-1">
                                <p className="font-medium text-sm">{material.room_items?.name}</p>
                                <p className="text-xs text-gray-500">수량: {material.quantity}개</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 결과물 */}
                      <div>
                        <h5 className="font-medium text-gray-700 mb-2 flex items-center">
                          <i className="ri-gift-line mr-2"></i>
                          제조 결과
                        </h5>
                        <div className="flex items-center space-x-3 p-3 bg-green-50 rounded border border-green-200">
                          <img
                            src={recipe.room_items?.image_url || 'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder%20gray%20background%20minimalist%20design&width=40&height=40&seq=item-placeholder&orientation=squarish'}
                            alt={recipe.room_items?.name}
                            className="w-10 h-10 rounded object-cover"
                          />
                          <div className="flex-1">
                            <p className="font-medium">{recipe.room_items?.name}</p>
                            <p className="text-sm text-gray-600">수량: {recipe.result_quantity}개</p>
                            {recipe.room_items?.description && (
                              <p className="text-xs text-gray-500 mt-1">{recipe.room_items.description}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 필요 도구 표시 */}
                    {recipe.required_tool_item_ids && recipe.required_tool_item_ids.length > 0 && (
                      <div className="mt-4">
                        <h5 className="font-medium text-gray-700 mb-2 flex items-center">
                          <i className="ri-tools-line mr-2"></i>
                          필요 도구
                        </h5>
                        <div className="flex flex-wrap gap-2">
                          {recipe.required_tool_item_ids.map((toolId, index) => {
                            const toolItem = roomItems.find(item => item.id === toolId);
                            return (
                              <div key={index} className="flex items-center space-x-2 p-2 bg-blue-50 rounded border border-blue-200">
                                <img
                                  src={toolItem?.image_url || 'https://readdy.ai/api/search-image?query=simple%20tool%20icon%20placeholder%20gray%20background%20minimalist%20design&width=32&height=32&seq=tool-placeholder&orientation=squarish'}
                                  alt={toolItem?.name}
                                  className="w-6 h-6 rounded object-cover"
                                />
                                <span className="text-sm font-medium">{toolItem?.name || '알 수 없는 도구'}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">
                {editingRecipe ? '제조 레시피 편집' : '새 제조 레시피 추가'}
              </h3>
              <button
                onClick={() => {
                  resetForm();
                  setShowAddRecipe(false);
                }}
                className="text-gray-500 hover:text-gray-700 cursor-pointer"
                type="button"
              >
                <i className="ri-arrow-left-line mr-1"></i>
                목록으로
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">레시피 이름</label>
                  <input
                    type="text"
                    value={recipeName}
                    onChange={(e) => setRecipeName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    placeholder="예: 강화된 검"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">설명 (선택사항)</label>
                  <input
                    type="text"
                    value={recipeDescription}
                    onChange={(e) => setRecipeDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    placeholder="레시피에 대한 설명"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">결과 아이템</label>
                  <select
                    value={selectedResultItem}
                    onChange={(e) => setSelectedResultItem(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  >
                    <option value="">아이템 선택</option>
                    {roomItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">결과 수량</label>
                  <input
                    type="number"
                    value={resultQuantity}
                    onChange={(e) => setResultQuantity(parseInt(e.target.value) || 1)}
                    min="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">성공률 (%)</label>
                  <input
                    type="number"
                    value={successRate}
                    onChange={(e) => setSuccessRate(Math.max(1, Math.min(100, parseInt(e.target.value) || 100)))}
                    min="1"
                    max="100"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="block text-sm font-medium">필요 재료</label>
                  <button
                    onClick={handleAddMaterial}
                    className="text-blue-600 hover:text-blue-700 cursor-pointer text-sm flex items-center"
                    type="button"
                  >
                    <i className="ri-add-line mr-1"></i>
                    재료 추가
                  </button>
                </div>
                
                {materials.length === 0 ? (
                  <div className="text-center py-4 text-gray-500 border-2 border-dashed border-gray-300 rounded-lg">
                    <p>재료를 추가해주세요</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {materials.map((material, index) => (
                      <div key={index} className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg">
                        <select
                          value={material.itemId}
                          onChange={(e) => handleMaterialChange(index, 'itemId', e.target.value)}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        >
                          <option value="">아이템 선택</option>
                          {roomItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          value={material.quantity}
                          onChange={(e) => handleMaterialChange(index, 'quantity', parseInt(e.target.value) || 1)}
                          min="1"
                          className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          placeholder="수량"
                        />
                        <button
                          onClick={() => handleRemoveMaterial(index)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          type="button"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="block text-sm font-medium">필요 도구 (선택사항)</label>
                  <button
                    onClick={handleAddTool}
                    className="text-green-600 hover:text-green-700 cursor-pointer text-sm flex items-center"
                    type="button"
                  >
                    <i className="ri-add-line mr-1"></i>
                    도구 추가
                  </button>
                </div>
                
                {requiredTools.length === 0 ? (
                  <div className="text-center py-4 text-gray-500 border-2 border-dashed border-gray-300 rounded-lg">
                    <p>필요한 도구가 없으면 비워두세요</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {requiredTools.map((tool, index) => (
                      <div key={index} className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg">
                        <select
                          value={tool}
                          onChange={(e) => handleToolChange(index, e.target.value)}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        >
                          <option value="">도구 선택</option>
                          {roomItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleRemoveTool(index)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          type="button"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleCreateOrUpdateRecipe}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                  type="button"
                >
                  {editingRecipe ? '레시피 수정' : '레시피 생성'}
                </button>
                <button
                  onClick={() => {
                    resetForm();
                    setShowAddRecipe(false);
                  }}
                  className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-medium hover:bg-gray-600 cursor-pointer whitespace-nowrap"
                  type="button"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ItemCraftingManagerModal;
