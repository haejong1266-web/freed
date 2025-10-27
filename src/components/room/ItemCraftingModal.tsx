
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface CraftingRecipe {
  id: string;
  recipe_name: string;
  recipe_description: string;
  result_item_id: string;
  success_rate: number;
  is_active: boolean;
  required_tool_item_ids?: string[];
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

interface DecomposeItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity?: string;
  rarity_color?: string;
  can_decompose: boolean;
  decompose_results?: Array<{
    item_id: string;
    quantity: number;
    chance: number;
  }>;
}

interface EnhancementItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity?: string;
  rarity_color?: string;
  is_enhanceable: boolean;
  max_enhancement: number;
  enhancement_success_rates?: { [key: string]: number };
  enhancement_costs?: { [key: string]: number };
  enhancement_destroy_start_level?: number;
  enhancement_destroy_chance?: number;
  allowed_enhance_materials?: string[];
  enhancement_material_settings?: { [key: string]: any };
}

interface ItemCraftingModalProps {
  roomId: string;
  participantId: string;
  onClose: () => void;
  onCraftingComplete: () => void;
}

const ItemCraftingModal = ({
  roomId,
  participantId,
  onClose,
  onCraftingComplete,
}: ItemCraftingModalProps) => {
  const [activeTab, setActiveTab] = useState<'crafting' | 'decompose'>('crafting');
  const [recipes, setRecipes] = useState<CraftingRecipe[]>([]);
  const [decomposeItems, setDecomposeItems] = useState<DecomposeItem[]>([]);
  const [enhancementItems, setEnhancementItems] = useState<EnhancementItem[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<CraftingRecipe | null>(null);
  const [selectedDecomposeItem, setSelectedDecomposeItem] = useState<DecomposeItem | null>(null);
  const [selectedEnhancementItem, setSelectedEnhancementItem] = useState<EnhancementItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [showDecomposeSettings, setShowDecomposeSettings] = useState(false);
  const [showEnhancementSettings, setShowEnhancementSettings] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<CraftingRecipe | null>(null);
  const [newRecipe, setNewRecipe] = useState({
    recipe_name: '',
    recipe_description: '',
    result_item_id: '',
    success_rate: 100,
    materials: [] as Array<{ item_id: string; quantity: number }>,
    required_tool_item_ids: [] as string[]
  });
  const [decomposeSettings, setDecomposeSettings] = useState({
    results: [] as Array<{ item_id: string; quantity: number; chance: number }>
  });
  const [enhancementSettings, setEnhancementSettings] = useState({
    max_level: 10,
    success_rates: {} as { [key: string]: number },
    costs: {} as { [key: string]: number },
    destroy_start_level: 5,
    destroy_chance: 10,
    allowed_materials: [] as string[],
    material_settings: {} as { [key: string]: any }
  });
  const [availableItems, setAvailableItems] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [rarityFilter, setRarityFilter] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  useEffect(() => {
    fetchRecipes();
    fetchAvailableItems();
    fetchDecomposeItems();
    fetchEnhancementItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchRecipes = async () => {
    try {
      const { data, error } = await supabase
        .from('item_combinations')
        .select(`
          *,
          room_items!item_combinations_result_item_id_fkey (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color
          )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const recipesWithMaterials = await Promise.all(
        (data || []).map(async (recipe) => {
          const materials = [];
          
          if (recipe.recipe && Array.isArray(recipe.recipe)) {
            for (const material of recipe.recipe) {
              const { data: itemData } = await supabase
                .from('room_items')
                .select('name, image_url')
                .eq('id', material.item_id)
                .single();
              
              materials.push({
                item_id: material.item_id,
                quantity: material.quantity,
                item_name: itemData?.name || '알 수 없음',
                item_image: itemData?.image_url || ''
              });
            }
          }

          return {
            ...recipe,
            materials
          };
        })
      );

      setRecipes(recipesWithMaterials);
    } catch (error) {
      console.error('조합 레시피 로드 실패:', error);
    }
  };

  const fetchDecomposeItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;

      const itemsWithDecomposeInfo = (data || []).map(item => ({
        ...item,
        can_decompose: item.is_decomposable || false,
        decompose_results: item.decompose_materials || []
      }));

      setDecomposeItems(itemsWithDecomposeInfo);
    } catch (error) {
      console.error('분해 아이템 목록 로드 실패:', error);
    }
  };

  const fetchAvailableItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setAvailableItems(data || []);
    } catch (error) {
      console.error('아이템 목록 로드 실패:', error);
    }
  };

  const fetchEnhancementItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;

      const itemsWithEnhancementInfo = (data || []).map(item => ({
        ...item,
        is_enhanceable: item.is_enhanceable || false,
        max_enhancement: item.max_enhancement || 0,
        enhancement_success_rates: item.enhancement_success_rates || {},
        enhancement_costs: item.enhancement_costs || {},
        enhancement_destroy_start_level: item.enhancement_destroy_start_level || 5,
        enhancement_destroy_chance: item.enhancement_destroy_chance || 10,
        allowed_enhance_materials: item.allowed_enhance_materials || [],
        enhancement_material_settings: item.enhancement_material_settings || {}
      }));

      setEnhancementItems(itemsWithEnhancementInfo);
    } catch (error) {
      console.error('강화 아이템 목록 로드 실패:', error);
    }
  };

  // 분해 관련 함수들
  const toggleDecomposeStatus = async (itemId: string, currentStatus: boolean) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_items')
        .update({ is_decomposable: !currentStatus })
        .eq('id', itemId);

      if (error) throw error;

      alert(`아이템이 ${!currentStatus ? '분해 가능' : '분해 불가능'}으로 설정되었습니다.`);
      fetchDecomposeItems();
    } catch (error) {
      console.error('분해 상태 변경 실패:', error);
      alert('분해 상태 변경 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const openDecomposeSettings = (item: DecomposeItem) => {
    setSelectedDecomposeItem(item);
    setDecomposeSettings({
      results: item.decompose_results || []
    });
    setShowDecomposeSettings(true);
  };

  const addDecomposeResult = () => {
    setDecomposeSettings(prev => ({
      ...prev,
      results: [...prev.results, { item_id: '', quantity: 1, chance: 100 }]
    }));
  };

  const removeDecomposeResult = (index: number) => {
    setDecomposeSettings(prev => ({
      ...prev,
      results: prev.results.filter((_, i) => i !== index)
    }));
  };

  const updateDecomposeResult = (index: number, field: 'item_id' | 'quantity' | 'chance', value: string | number) => {
    setDecomposeSettings(prev => ({
      ...prev,
      results: prev.results.map((result, i) =>
        i === index ? { ...result, [field]: value } : result
      )
    }));
  };

  const saveDecomposeSettings = async () => {
    if (!selectedDecomposeItem) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_items')
        .update({
          decompose_materials: decomposeSettings.results,
          is_decomposable: true
        })
        .eq('id', selectedDecomposeItem.id);

      if (error) throw error;

      alert('분해 설정이 저장되었습니다!');
      setShowDecomposeSettings(false);
      setSelectedDecomposeItem(null);
      fetchDecomposeItems();
    } catch (error) {
      console.error('분해 설정 저장 실패:', error);
      alert('분해 설정 저장 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const bulkToggleDecompose = async (enable: boolean) => {
    if (selectedItems.length === 0) {
      alert('아이템을 선택해주세요.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_items')
        .update({ is_decomposable: enable })
        .in('id', selectedItems);

      if (error) throw error;

      alert(`선택된 ${selectedItems.length}개 아이템이 ${enable ? '분해 가능' : '분해 불가'}으로 설정되었습니다.`);
      setSelectedItems([]);
      fetchDecomposeItems();
    } catch (error) {
      console.error('일괄 분해 설정 실패:', error);
      alert('일괄 분해 설정 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 강화 관련 함수들
  const toggleEnhancementStatus = async (itemId: string, currentStatus: boolean) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_items')
        .update({ is_enhanceable: !currentStatus })
        .eq('id', itemId);

      if (error) throw error;

      alert(`아이템이 ${!currentStatus ? '강화 가능' : '강화 불가능'}으로 설정되었습니다.`);
      fetchEnhancementItems();
    } catch (error) {
      console.error('강화 상태 변경 실패:', error);
      alert('강화 상태 변경 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const openEnhancementSettings = (item: EnhancementItem) => {
    setSelectedEnhancementItem(item);
    
    setEnhancementSettings({
      max_level: item.max_enhancement || 10,
      success_rates: item.enhancement_success_rates || {},
      costs: item.enhancement_costs || {},
      destroy_start_level: item.enhancement_destroy_start_level || 5,
      destroy_chance: item.enhancement_destroy_chance || 10,
      allowed_materials: item.allowed_enhance_materials || [],
      material_settings: item.enhancement_material_settings || {}
    });
    setShowEnhancementSettings(true);
  };

  const updateEnhancementRate = (level: number, rate: number) => {
    setEnhancementSettings(prev => ({
      ...prev,
      success_rates: {
        ...prev.success_rates,
        [level]: rate
      }
    }));
  };

  const updateEnhancementCost = (level: number, cost: number) => {
    setEnhancementSettings(prev => ({
      ...prev,
      costs: {
        ...prev.costs,
        [level]: cost
      }
    }));
  };

  const addEnhancementLevel = () => {
    const nextLevel = Math.max(...Object.keys(enhancementSettings.success_rates).map(Number), 0) + 1;
    setEnhancementSettings(prev => ({
      ...prev,
      success_rates: {
        ...prev.success_rates,
        [nextLevel]: 100
      },
      costs: {
        ...prev.costs,
        [nextLevel]: 1000
      }
    }));
  };

  const removeEnhancementLevel = (level: number) => {
    setEnhancementSettings(prev => {
      const newSuccessRates = { ...prev.success_rates };
      const newCosts = { ...prev.costs };
      delete newSuccessRates[level];
      delete newCosts[level];
      
      return {
        ...prev,
        success_rates: newSuccessRates,
        costs: newCosts
      };
    });
  };

  const saveEnhancementSettings = async () => {
    if (!selectedEnhancementItem) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_items')
        .update({
          is_enhanceable: true,
          max_enhancement: enhancementSettings.max_level,
          enhancement_success_rates: enhancementSettings.success_rates,
          enhancement_costs: enhancementSettings.costs,
          enhancement_destroy_start_level: enhancementSettings.destroy_start_level || 5,
          enhancement_destroy_chance: enhancementSettings.destroy_chance || 10,
          allowed_enhance_materials: enhancementSettings.allowed_materials,
          enhancement_material_settings: enhancementSettings.material_settings
        })
        .eq('id', selectedEnhancementItem.id);

      if (error) throw error;

      alert('강화 설정이 저장되었습니다!');
      setShowEnhancementSettings(false);
      setSelectedEnhancementItem(null);
      fetchEnhancementItems();
    } catch (error) {
      console.error('강화 설정 저장 실패:', error);
      alert('강화 설정 저장 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const bulkToggleEnhancement = async (enable: boolean) => {
    if (selectedItems.length === 0) {
      alert('아이템을 선택해주세요.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('room_items')
        .update({ is_enhanceable: enable })
        .in('id', selectedItems);

      if (error) throw error;

      alert(`선택된 ${selectedItems.length}개 아이템이 ${enable ? '강화 가능' : '강화 불가능'}으로 설정되었습니다.`);
      setSelectedItems([]);
      fetchEnhancementItems();
    } catch (error) {
      console.error('일괄 강화 설정 실패:', error);
      alert('일괄 강화 설정 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 기존 조합 관련 함수들
  const addMaterial = () => {
    setNewRecipe(prev => ({
      ...prev,
      materials: [...prev.materials, { item_id: '', quantity: 1 }]
    }));
  };

  const removeMaterial = (index: number) => {
    setNewRecipe(prev => ({
      ...prev,
      materials: prev.materials.filter((_, i) => i !== index)
    }));
  };

  const updateMaterial = (index: number, field: 'item_id' | 'quantity', value: string | number) => {
    setNewRecipe(prev => ({
      ...prev,
      materials: prev.materials.map((material, i) =>
        i === index ? { ...material, [field]: value } : material
      )
    }));
  };

  const addTool = () => {
    setNewRecipe(prev => ({
      ...prev,
      required_tool_item_ids: [...prev.required_tool_item_ids, '']
    }));
  };

  const removeTool = (index: number) => {
    setNewRecipe(prev => ({
      ...prev,
      required_tool_item_ids: prev.required_tool_item_ids.filter((_, i) => i !== index)
    }));
  };

  const updateTool = (index: number, value: string) => {
    setNewRecipe(prev => ({
      ...prev,
      required_tool_item_ids: prev.required_tool_item_ids.map((toolId, i) =>
        i === index ? value : toolId
      )
    }));
  };

  const saveNewRecipe = async () => {
    if (!newRecipe.recipe_name || !newRecipe.result_item_id || newRecipe.materials.length === 0) {
      alert('레시피 이름, 결과 아이템, 재료를 모두 입력해주세요.');
      return;
    }

    const invalidMaterials = newRecipe.materials.filter(m => !m.item_id || m.quantity <= 0);
    if (invalidMaterials.length > 0) {
      alert('모든 재료의 아이템과 수량을 올바르게 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      const recipeData = newRecipe.materials.map(material => ({
        item_id: material.item_id,
        quantity: material.quantity
      }));

      const requiredItemsData = newRecipe.materials.map(material => ({
        item_id: material.item_id,
        quantity: material.quantity
      }));

      if (editingRecipe) {
        const { error } = await supabase
          .from('item_combinations')
          .update({
            recipe_name: newRecipe.recipe_name,
            recipe_description: newRecipe.recipe_description,
            result_item_id: newRecipe.result_item_id,
            success_rate: newRecipe.success_rate,
            recipe: recipeData,
            required_items: requiredItemsData,
            required_tool_item_ids: newRecipe.required_tool_item_ids.length > 0 ? newRecipe.required_tool_item_ids : null,
          })
          .eq('id', editingRecipe.id);

        if (error) throw error;
        alert('조합 레시피가 수정되었습니다!');
      } else {
        const { error } = await supabase
          .from('item_combinations')
          .insert({
            room_id: roomId,
            recipe_name: newRecipe.recipe_name,
            recipe_description: newRecipe.recipe_description,
            result_item_id: newRecipe.result_item_id,
            success_rate: newRecipe.success_rate,
            recipe: recipeData,
            required_items: requiredItemsData,
            required_tool_item_ids: newRecipe.required_tool_item_ids.length > 0 ? newRecipe.required_tool_item_ids : null,
            is_active: true
          });

        if (error) throw error;
        alert('새 조합 레시피가 추가되었습니다!');
      }

      setShowAddRecipe(false);
      setEditingRecipe(null);
      setNewRecipe({
        recipe_name: '',
        recipe_description: '',
        result_item_id: '',
        success_rate: 100,
        materials: [],
        required_tool_item_ids: []
      });
      fetchRecipes();
    } catch (error) {
      console.error('레시피 저장 실패:', error);
      alert('레시피 저장 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const editRecipe = (recipe: CraftingRecipe) => {
    setEditingRecipe(recipe);
    setNewRecipe({
      recipe_name: recipe.recipe_name,
      recipe_description: recipe.recipe_description || '',
      result_item_id: recipe.result_item_id,
      success_rate: recipe.success_rate,
      materials: recipe.materials.map(m => ({ item_id: m.item_id, quantity: m.quantity })),
      required_tool_item_ids: recipe.required_tool_item_ids || []
    });
    setShowAddRecipe(true);
  };

  const deleteRecipe = async (recipeId: string) => {
    if (!confirm('이 조합 레시피를 삭제하시겠습니까?')) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('item_combinations')
        .delete()
        .eq('id', recipeId);

      if (error) throw error;
      alert('조합 레시피가 삭제되었습니다.');
      fetchRecipes();
    } catch (error) {
      console.error('레시피 삭제 실패:', error);
      alert('레시피 삭제 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const toggleRecipeStatus = async (recipeId: string, currentStatus: boolean) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('item_combinations')
        .update({ is_active: !currentStatus })
        .eq('id', recipeId);

      if (error) throw error;
      alert(`레시피가 ${!currentStatus ? '활성' : '비활성'}되었습니다.`);
      fetchRecipes();
    } catch (error) {
      console.error('레시피 상태 변경 실패:', error);
      alert('레시피 상태 변경 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 필터링된 분해 아이템 목록
  const filteredDecomposeItems = decomposeItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRarity = !rarityFilter || item.rarity === rarityFilter;
    return matchesSearch && matchesRarity;
  });

  const uniqueRarities = [...new Set(decomposeItems.map(item => item.rarity).filter(Boolean))];
  const decomposeStats = {
    total: decomposeItems.length,
    canDecompose: decomposeItems.filter(item => item.can_decompose).length,
    hasResults: decomposeItems.filter(item => item.can_decompose && item.decompose_results && item.decompose_results.length > 0).length
  };

  // 필터링된 강화 아이템 목록
  const filteredEnhancementItems = enhancementItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRarity = !rarityFilter || item.rarity === rarityFilter;
    return matchesSearch && matchesRarity;
  });

  const enhancementStats = {
    total: enhancementItems.length,
    canEnhance: enhancementItems.filter(item => item.is_enhanceable).length,
    hasSettings: enhancementItems.filter(item => 
      item.is_enhanceable && 
      item.enhancement_success_rates && 
      Object.keys(item.enhancement_success_rates).length > 0
    ).length
  };

  // 강화 설정 모달
  if (showEnhancementSettings && selectedEnhancementItem) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-4 md:p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h2 className="text-lg md:text-xl font-bold">
              ⚡ {selectedEnhancementItem.name} 강화 설정
            </h2>
            <button
              onClick={() => {
                setShowEnhancementSettings(false);
                setSelectedEnhancementItem(null);
              }}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <img
                src={selectedEnhancementItem.image_url}
                alt={selectedEnhancementItem.name}
                className="w-12 h-12 rounded object-cover"
              />
              <div>
                <h3 className="font-bold">{selectedEnhancementItem.name}</h3>
                <p className="text-sm text-gray-600">{selectedEnhancementItem.description}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium mb-2">최대 강화 레벨</label>
              <input
                type="number"
                min="1"
                max="50"
                value={enhancementSettings.max_level}
                onChange={(e) => setEnhancementSettings(prev => ({ 
                  ...prev, 
                  max_level: parseInt(e.target.value) || 10 
                }))}
                className="w-full p-2 border border-gray-300 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">파괴 시작 레벨</label>
              <input
                type="number"
                min="1"
                max="50"
                value={enhancementSettings.destroy_start_level}
                onChange={(e) => setEnhancementSettings(prev => ({ 
                  ...prev, 
                  destroy_start_level: parseInt(e.target.value) || 5 
                }))}
                className="w-full p-2 border border-gray-300 rounded text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">이 레벨부터 실패 시 파괴 가능</p>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">파괴 확률 (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={enhancementSettings.destroy_chance}
                onChange={(e) => setEnhancementSettings(prev => ({ 
                  ...prev, 
                  destroy_chance: parseInt(e.target.value) || 10 
                }))}
                className="w-full p-2 border border-gray-300 rounded text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">강화 실패 시 파괴될 확률</p>
            </div>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <p className="text-sm text-red-800 font-medium mb-1">⚠️ 파괴 시스템 안내</p>
            <p className="text-xs text-red-700">• +{enhancementSettings.destroy_start_level} 이상에서 강화 실패 시 {enhancementSettings.destroy_chance}% 확률로 아이템이 파괴됩니다</p>
            <p className="text-xs text-red-700">• 파괴된 아이템은 복구할 수 없으니 신중하게 설정하세요</p>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-medium">강화 레벨별 설정</label>
              <button
                onClick={addEnhancementLevel}
                className="bg-blue-500 text-white px-3 py-1 rounded text-sm hover:bg-blue-600 cursor-pointer"
                type="button"
              >
                레벨 추가
              </button>
            </div>
            
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {Object.keys(enhancementSettings.success_rates).sort((a, b) => Number(a) - Number(b)).map((level) => (
                <div key={level} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-bold text-lg">레벨 {level}</h4>
                    <button
                      onClick={() => removeEnhancementLevel(Number(level))}
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-delete-bin-line"></i>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">성공률 (%)</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={enhancementSettings.success_rates[level] || 100}
                        onChange={(e) => updateEnhancementRate(Number(level), parseInt(e.target.value) || 100)}
                        className="w-full p-2 border border-gray-300 rounded text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">골드 비용</label>
                      <input
                        type="number"
                        min="0"
                        value={enhancementSettings.costs[level] || 1000}
                        onChange={(e) => updateEnhancementCost(Number(level), parseInt(e.target.value) || 1000)}
                        className="w-full p-2 border border-gray-300 rounded text-sm"
                      />
                    </div>
                  </div>

                  {Number(level) >= enhancementSettings.destroy_start_level && (
                    <div className="bg-red-50 border border-red-200 rounded p-2 mb-3">
                      <p className="text-xs text-red-700 font-medium">
                        ⚠️ 이 레벨에서는 실패 시 {enhancementSettings.destroy_chance}% 확률로 아이템이 파괴됩니다
                      </p>
                    </div>
                  )}
                </div>
              ))}
              {Object.keys(enhancementSettings.success_rates).length === 0 && (
                <p className="text-gray-500 text-sm text-center py-8">강화 레벨을 추가해주세요</p>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={() => {
                setShowEnhancementSettings(false);
                setSelectedEnhancementItem(null);
              }}
              className="flex-1 bg-gray-500 text-white py-2 md:py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm md:text-base"
              type="button"
            >
              취소
            </button>
            <button
              onClick={saveEnhancementSettings}
              disabled={loading}
              className="flex-1 bg-green-600 text-white py-2 md:py-3 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer text-sm md:text-base"
              type="button"
            >
              {loading ? '저장 중...' : '강화 설정 저장'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 분해 설정 모달
  if (showDecomposeSettings && selectedDecomposeItem) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-4 md:p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h2 className="text-lg md:text-xl font-bold">
              🔧 {selectedDecomposeItem.name} 분해 설정
            </h2>
            <button
              onClick={() => {
                setShowDecomposeSettings(false);
                setSelectedDecomposeItem(null);
              }}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <img
                src={selectedDecomposeItem.image_url}
                alt={selectedDecomposeItem.name}
                className="w-12 h-12 rounded object-cover"
              />
              <div>
                <h3 className="font-bold">{selectedDecomposeItem.name}</h3>
                <p className="text-sm text-gray-600">{selectedDecomposeItem.description}</p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-medium">분해 결과물</label>
              <button
                onClick={addDecomposeResult}
                className="bg-blue-500 text-white px-3 py-1 rounded text-sm hover:bg-blue-600 cursor-pointer"
                type="button"
              >
                결과물 추가
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {decomposeSettings.results.map((result, index) => (
                <div key={index} className="flex gap-2 items-center p-2 bg-gray-50 rounded">
                  <select
                    value={result.item_id}
                    onChange={(e) => updateDecomposeResult(index, 'item_id', e.target.value)}
                    className="flex-1 p-2 border border-gray-300 rounded text-sm pr-8"
                  >
                    <option value="">아이템 선택</option>
                    {availableItems.map(item => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={result.quantity}
                    onChange={(e) => updateDecomposeResult(index, 'quantity', parseInt(e.target.value) || 1)}
                    className="w-20 p-2 border border-gray-300 rounded text-sm"
                    placeholder="수량"
                  />
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={result.chance}
                    onChange={(e) => updateDecomposeResult(index, 'chance', parseInt(e.target.value) || 100)}
                    className="w-20 p-2 border border-gray-300 rounded text-sm"
                    placeholder="확률%"
                  />
                  <button
                    onClick={() => removeDecomposeResult(index)}
                    className="w-8 h-8 flex items-center justify-center text-red-500 hover:text-red-700 cursor-pointer"
                    type="button"
                  >
                    <i className="ri-delete-bin-line"></i>
                  </button>
                </div>
              ))}
              {decomposeSettings.results.length === 0 && (
                <p className="text-gray-500 text-sm text-center py-4">분해 결과물을 추가해주세요</p>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={() => {
                setShowDecomposeSettings(false);
                setSelectedDecomposeItem(null);
              }}
              className="flex-1 bg-gray-500 text-white py-2 md:py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm md:text-base"
              type="button"
            >
              취소
            </button>
            <button
              onClick={saveDecomposeSettings}
              disabled={loading}
              className="flex-1 bg-green-600 text-white py-2 md:py-3 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer text-sm md:text-base"
              type="button"
            >
              {loading ? '저장 중...' : '분해 설정 저장'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 조합 레시피 추가/수정 모달
  if (showAddRecipe) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-4 md:p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h2 className="text-lg md:text-xl font-bold">
              {editingRecipe ? '✏️ 조합 레시피 수정' : '➕ 새 조합 레시피 추가'}
            </h2>
            <button
              onClick={() => {
                setShowAddRecipe(false);
                setEditingRecipe(null);
                setNewRecipe({
                  recipe_name: '',
                  recipe_description: '',
                  result_item_id: '',
                  success_rate: 100,
                  materials: [],
                  required_tool_item_ids: []
                });
              }}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="space-y-4">
            {/* 레시피 기본 정보 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">레시피 이름 *</label>
                <input
                  type="text"
                  value={newRecipe.recipe_name}
                  onChange={(e) => setNewRecipe(prev => ({ ...prev, recipe_name: e.target.value }))}
                  className="w-full p-2 border border-gray-300 rounded-lg text-sm"
                  placeholder="레시피 이름을 입력하세요"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">성공률 (*)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={newRecipe.success_rate}
                  onChange={(e) => setNewRecipe(prev => ({ ...prev, success_rate: parseInt(e.target.value) || 100 }))}
                  className="w-full p-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">레시피 설명</label>
              <textarea
                value={newRecipe.recipe_description}
                onChange={(e) => setNewRecipe(prev => ({ ...prev, recipe_description: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded-lg text-sm"
                rows={2}
                placeholder="레시피에 대한 설명을 입력하세요"
              />
            </div>

            {/* 결과 아이템 */}
            <div>
              <label className="block text-sm font-medium mb-2">결과 아이템 *</label>
              <select
                value={newRecipe.result_item_id}
                onChange={(e) => setNewRecipe(prev => ({ ...prev, result_item_id: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded-lg text-sm pr-8"
              >
                <option value="">결과 아이템을 선택하세요</option>
                {availableItems.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>

            {/* 필요 재료 */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium">필요 재료 *</label>
                <button
                  onClick={addMaterial}
                  className="bg-blue-500 text-white px-3 py-1 rounded text-sm hover:bg-blue-600 cursor-pointer"
                  type="button"
                >
                  재료 추가
                </button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {newRecipe.materials.map((material, index) => (
                  <div key={index} className="flex gap-2 items-center">
                    <select
                      value={material.item_id}
                      onChange={(e) => updateMaterial(index, 'item_id', e.target.value)}
                      className="flex-1 p-2 border border-gray-300 rounded text-sm pr-8"
                    >
                      <option value="">아이템 선택</option>
                      {availableItems.map(item => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={material.quantity}
                      onChange={(e) => updateMaterial(index, 'quantity', parseInt(e.target.value) || 1)}
                      className="w-20 p-2 border border-gray-300 rounded text-sm"
                      placeholder="수량"
                    />
                    <button
                      onClick={() => removeMaterial(index)}
                      className="w-8 h-8 flex items-center justify-center text-red-500 hover:text-red-700 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-delete-bin-line"></i>
                    </button>
                  </div>
                ))}
                {newRecipe.materials.length === 0 && (
                  <p className="text-gray-500 text-sm text-center py-4">재료를 추가해주세요</p>
                )}
              </div>
            </div>

            {/* 필요 도구 */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium">필요 도구 (선택사항)</label>
                <button
                  onClick={addTool}
                  className="bg-orange-500 text-white px-3 py-1 rounded text-sm hover:bg-orange-600 cursor-pointer"
                  type="button"
                >
                  도구 추가
                </button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {newRecipe.required_tool_item_ids.map((toolId, index) => (
                  <div key={index} className="flex gap-2 items-center">
                    <select
                      value={toolId}
                      onChange={(e) => updateTool(index, e.target.value)}
                      className="flex-1 p-2 border border-gray-300 rounded text-sm pr-8"
                    >
                      <option value="">도구 선택</option>
                      {availableItems.map(item => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => removeTool(index)}
                      className="w-8 h-8 flex items-center justify-center text-red-500 hover:text-red-700 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-delete-bin-line"></i>
                    </button>
                  </div>
                ))}
                {newRecipe.required_tool_item_ids.length === 0 && (
                  <p className="text-gray-500 text-sm text-center py-4">필요한 도구를 추가해주세요</p>
                )}
              </div>
            </div>

            {/* 저장 버튼 */}
            <div className="flex gap-3 pt-4">
              <button
                onClick={() => {
                  setShowAddRecipe(false);
                  setEditingRecipe(null);
                  setNewRecipe({
                    recipe_name: '',
                    recipe_description: '',
                    result_item_id: '',
                    success_rate: 100,
                    materials: [],
                    required_tool_item_ids: []
                  });
                }}
                className="flex-1 bg-gray-500 text-white py-2 md:py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm md:text-base"
                type="button"
              >
                취소
              </button>
              <button
                onClick={saveNewRecipe}
                disabled={loading}
                className="flex-1 bg-green-600 text-white py-2 md:py-3 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer text-sm md:text-base"
                type="button"
              >
                {loading ? '저장 중...' : (editingRecipe ? '레시피 수정' : '레시피 저장')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 메인 모달
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-4 md:p-6 max-w-6xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 md:mb-6">
          <h2 className="text-lg md:text-xl font-bold">🔨 조합 & 분해 & 강화 관리</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        {/* 탭 네비게이션 */}
        <div className="flex mb-6 border-b">
          <button
            onClick={() => setActiveTab('crafting')}
            className={`px-6 py-3 font-medium transition-colors cursor-pointer ${
              activeTab === 'crafting'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
            type="button"
          >
            🔨 조합 관리
          </button>
          <button
            onClick={() => setActiveTab('decompose')}
            className={`px-6 py-3 font-medium transition-colors cursor-pointer ${
              activeTab === 'decompose'
                ? 'text-purple-600 border-b-2 border-purple-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
            type="button"
          >
            ⚡ 분해 관리
          </button>
        </div>

        {/* 강화 관리 탭 */}
        {activeTab === 'enhancement' && (
          <div>
            {/* 강화 통계 대시보드 */}
            <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white p-6 rounded-xl mb-6">
              <h3 className="text-xl font-bold mb-4">⭐ 강화 시스템 현황</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-2xl font-bold">{enhancementStats.total}</div>
                  <div className="text-sm opacity-90">전체 아이템</div>
                </div>
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-2xl font-bold">{enhancementStats.canEnhance}</div>
                  <div className="text-sm opacity-90">강화 가능</div>
                </div>
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-2xl font-bold">{enhancementStats.hasSettings}</div>
                  <div className="text-sm opacity-90">설정 완료</div>
                </div>
              </div>
            </div>

            {/* 검색 및 필터 */}
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="아이템 이름 또는 설명으로 검색..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <select
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value)}
                className="p-3 border border-gray-300 rounded-lg text-sm pr-8"
              >
                <option value="">모든 등급</option>
                {[...new Set(enhancementItems.map(item => item.rarity).filter(Boolean))].map(rarity => (
                  <option key={rarity} value={rarity}>{rarity}</option>
                ))}
              </select>
            </div>

            {/* 일괄 작업 버튼 */}
            <div className="flex flex-wrap gap-3 mb-6">
              <button
                onClick={() => bulkToggleEnhancement(true)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors cursor-pointer flex items-center gap-2"
                type="button"
              >
                <i className="ri-check-line"></i>
                선택 항목 강화 활성화
              </button>
              <button
                onClick={() => bulkToggleEnhancement(false)}
                className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700 transition-colors cursor-pointer flex items-center gap-2"
                type="button"
              >
                <i className="ri-close-line"></i>
                선택 항목 강화 비활성화
              </button>
              <div className="text-sm text-gray-600 flex items-center">
                선택된 아이템: {selectedItems.length}개
              </div>
            </div>

            {/* 강화 아이템 목록 */}
            {filteredEnhancementItems.length === 0 ? (
              <div className="text-center py-12">
                <i className="ri-star-line text-6xl text-gray-400 mb-4 block"></i>
                <p className="text-gray-600 text-lg mb-2">
                  {searchTerm || rarityFilter ? '검색 조건에 맞는 아이템이 없습니다' : '아이템이 없습니다'}
                </p>
                <p className="text-gray-500 text-sm">아이템을 추가하거나 검색 조건을 변경해보세요</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredEnhancementItems.map((item) => (
                  <div
                    key={item.id}
                    className={`border rounded-lg p-4 transition-all ${
                      item.is_enhanceable
                        ? 'border-orange-200 bg-orange-50'
                        : 'border-gray-200 bg-gray-50'
                    } ${selectedItems.includes(item.id) ? 'ring-2 ring-blue-500' : ''}`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(item.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedItems(prev => [...prev, item.id]);
                            } else {
                              setSelectedItems(prev => prev.filter(id => id !== item.id));
                            }
                          }}
                          className="w-4 h-4 text-blue-600 cursor-pointer"
                        />
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-12 h-12 rounded object-cover"
                        />
                        <div>
                          <div className="flex items-center space-x-2 mb-1">
                            <h4 className="font-bold text-sm">{item.name}</h4>
                            {item.rarity && (
                              <div
                                className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                                style={{ backgroundColor: item.rarity_color || '#6B7280' }}
                              >
                                {item.rarity}
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 line-clamp-2">{item.description}</p>
                        </div>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs font-medium ${
                        item.is_enhanceable
                          ? 'bg-orange-100 text-orange-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {item.is_enhanceable ? '강화 가능' : '강화 불가'}
                      </div>
                    </div>

                    {item.is_enhanceable && (
                      <div className="mb-3">
                        <div className="flex justify-between items-center text-xs text-gray-600 mb-2">
                          <span>최대 레벨: +{item.max_enhancement}</span>
                          <span>설정된 레벨: {Object.keys(item.enhancement_success_rates || {}).length}개</span>
                        </div>
                        {item.enhancement_success_rates && Object.keys(item.enhancement_success_rates).length > 0 && (
                          <div className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs">
                            레벨 1~{Math.max(...Object.keys(item.enhancement_success_rates).map(Number))} 설정됨
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => toggleEnhancementStatus(item.id, item.is_enhanceable)}
                        className={`flex-1 py-2 rounded text-xs transition-colors cursor-pointer ${
                          item.is_enhanceable
                            ? 'bg-yellow-500 text-white hover:bg-yellow-600'
                            : 'bg-orange-500 text-white hover:bg-orange-600'
                        }`}
                        type="button"
                      >
                        <i className={`${item.is_enhanceable ? 'ri-pause-line' : 'ri-play-line'} mr-1`}></i>
                        {item.is_enhanceable ? '비활성화' : '활성화'}
                      </button>
                      <button
                        onClick={() => openEnhancementSettings(item)}
                        className="bg-blue-500 text-white px-3 py-2 rounded text-xs hover:bg-blue-600 transition-colors cursor-pointer"
                        type="button"
                      >
                        <i className="ri-settings-line"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 조합 관리 탭 */}
        {activeTab === 'crafting' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-sm md:text-base">조합 레시피 목록</h3>
              <button
                onClick={() => setShowAddRecipe(true)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors cursor-pointer flex items-center gap-2"
                type="button"
              >
                <i className="ri-add-line"></i>
                새 레시피 추가
              </button>
            </div>

            {recipes.length === 0 ? (
              <div className="text-center py-12">
                <i className="ri-tools-line text-6xl text-gray-400 mb-4 block"></i>
                <p className="text-gray-600 text-lg mb-2">등록된 조합 레시피가 없습니다</p>
                <p className="text-gray-500 text-sm mb-4">새 레시피를 추가해보세요</p>
                <button
                  onClick={() => setShowAddRecipe(true)}
                  className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors cursor-pointer"
                  type="button"
                >
                  첫 번째 레시피 추가하기
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recipes.map((recipe) => (
                  <div
                    key={recipe.id}
                    className={`border rounded-lg p-4 ${recipe.is_active ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}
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
                            <h4 className="font-bold text-base">{recipe.recipe_name}</h4>
                            {recipe.room_items.rarity && (
                              <div
                                className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                                style={{ backgroundColor: recipe.room_items.rarity_color || '#6B7280' }}
                              >
                                {recipe.room_items.rarity}
                              </div>
                            )}
                          </div>
                          <p className="text-sm text-gray-600">{recipe.room_items.name}</p>
                          {recipe.recipe_description && (
                            <p className="text-sm text-gray-500 mt-1">{recipe.recipe_description}</p>
                          )}
                        </div>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs font-medium ${recipe.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                        {recipe.is_active ? '활성' : '비활성'}
                      </div>
                    </div>

                    <div className="mb-3">
                      <p className="text-sm font-medium mb-2">필요 재료 ({recipe.materials.length}개)</p>
                      <div className="flex flex-wrap gap-1">
                        {recipe.materials.map((material, index) => (
                          <div key={index} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                            {material.item_name} x{material.quantity}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-sm text-gray-600 mb-3">
                      <span>성공률: {recipe.success_rate}%</span>
                      {recipe.required_tool_item_ids && recipe.required_tool_item_ids.length > 0 && (
                        <span className="text-orange-600">
                          <i className="ri-tools-line mr-1"></i>
                          도구 필요 ({recipe.required_tool_item_ids.length}개)
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => editRecipe(recipe)}
                        className="flex-1 bg-blue-500 text-white py-2 rounded text-sm hover:bg-blue-600 transition-colors cursor-pointer"
                        type="button"
                      >
                        <i className="ri-edit-line mr-1"></i>
                        수정
                      </button>
                      <button
                        onClick={() => toggleRecipeStatus(recipe.id, recipe.is_active)}
                        className={`flex-1 py-2 rounded text-sm transition-colors cursor-pointer ${
                          recipe.is_active
                            ? 'bg-yellow-500 text-white hover:bg-yellow-600'
                            : 'bg-green-500 text-white hover:bg-green-600'
                        }`}
                        type="button"
                      >
                        <i className={`${recipe.is_active ? 'ri-pause-line' : 'ri-play-line'} mr-1`}></i>
                        {recipe.is_active ? '비활성화' : '활성화'}
                      </button>
                      <button
                        onClick={() => deleteRecipe(recipe.id)}
                        className="bg-red-500 text-white px-3 py-2 rounded text-sm hover:bg-red-600 transition-colors cursor-pointer"
                        type="button"
                      >
                        <i className="ri-delete-bin-line"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 분해 관리 탭 */}
        {activeTab === 'decompose' && (
          <div>
            {/* 분해 통계 대시보드 */}
            <div className="bg-gradient-to-r from-purple-500 to-pink-500 text-white p-6 rounded-xl mb-6">
              <h3 className="text-xl font-bold mb-4">📊 분해 시스템 현황</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-2xl font-bold">{decomposeStats.total}</div>
                  <div className="text-sm opacity-90">전체 아이템</div>
                </div>
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-2xl font-bold">{decomposeStats.canDecompose}</div>
                  <div className="text-sm opacity-90">분해 가능</div>
                </div>
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-2xl font-bold">{decomposeStats.hasResults}</div>
                  <div className="text-sm opacity-90">설정 완료</div>
                </div>
              </div>
            </div>

            {/* 검색 및 필터 */}
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="아이템 이름 또는 설명으로 검색..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <select
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value)}
                className="p-3 border border-gray-300 rounded-lg text-sm pr-8"
              >
                <option value="">모든 등급</option>
                {uniqueRarities.map(rarity => (
                  <option key={rarity} value={rarity}>{rarity}</option>
                ))}
              </select>
            </div>

            {/* 일괄 작업 버튼 */}
            <div className="flex flex-wrap gap-3 mb-6">
              <button
                onClick={() => bulkToggleDecompose(true)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors cursor-pointer flex items-center gap-2"
                type="button"
              >
                <i className="ri-check-line"></i>
                선택 항목 분해 활성화
              </button>
              <button
                onClick={() => bulkToggleDecompose(false)}
                className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700 transition-colors cursor-pointer flex items-center gap-2"
                type="button"
              >
                <i className="ri-close-line"></i>
                선택 항목 분해 비활성화
              </button>
              <div className="text-sm text-gray-600 flex items-center">
                선택된 아이템: {selectedItems.length}개
              </div>
            </div>

            {/* 분해 아이템 목록 */}
            {filteredDecomposeItems.length === 0 ? (
              <div className="text-center py-12">
                <i className="ri-hammer-line text-6xl text-gray-400 mb-4 block"></i>
                <p className="text-gray-600 text-lg mb-2">
                  {searchTerm || rarityFilter ? '검색 조건에 맞는 아이템이 없습니다' : '아이템이 없습니다'}
                </p>
                <p className="text-gray-500 text-sm">아이템을 추가하거나 검색 조건을 변경해보세요</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDecomposeItems.map((item) => (
                  <div
                    key={item.id}
                    className={`border rounded-lg p-4 transition-all ${
                      item.can_decompose
                        ? 'border-purple-200 bg-purple-50'
                        : 'border-gray-200 bg-gray-50'
                    } ${selectedItems.includes(item.id) ? 'ring-2 ring-blue-500' : ''}`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(item.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedItems(prev => [...prev, item.id]);
                            } else {
                              setSelectedItems(prev => prev.filter(id => id !== item.id));
                            }
                          }}
                          className="w-4 h-4 text-blue-600 cursor-pointer"
                        />
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-12 h-12 rounded object-cover"
                        />
                        <div>
                          <div className="flex items-center space-x-2 mb-1">
                            <h4 className="font-bold text-sm">{item.name}</h4>
                            {item.rarity && (
                              <div
                                className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                                style={{ backgroundColor: item.rarity_color || '#6B7280' }}
                              >
                                {item.rarity}
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 line-clamp-2">{item.description}</p>
                        </div>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs font-medium ${
                        item.can_decompose
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {item.can_decompose ? '분해 가능' : '분해 불가'}
                      </div>
                    </div>

                    {item.can_decompose && item.decompose_results && item.decompose_results.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs font-medium mb-2">분해 결과물 ({item.decompose_results.length}개)</p>
                        <div className="flex flex-wrap gap-1">
                          {item.decompose_results.slice(0, 3).map((result, index) => {
                            const resultItem = availableItems.find(ai => ai.id === result.item_id);
                            return (
                              <div key={index} className="bg-orange-100 text-orange-800 px-2 py-1 rounded text-xs">
                                {resultItem?.name || '알 수 없음'} x{result.quantity} ({result.chance}%)
                              </div>
                            );
                          })}
                          {item.decompose_results.length > 3 && (
                            <div className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs">
                              +{item.decompose_results.length - 3}개 더
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => toggleDecomposeStatus(item.id, item.can_decompose)}
                        className={`flex-1 py-2 rounded text-xs transition-colors cursor-pointer ${
                          item.can_decompose
                            ? 'bg-yellow-500 text-white hover:bg-yellow-600'
                            : 'bg-purple-500 text-white hover:bg-purple-600'
                        }`}
                        type="button"
                      >
                        <i className={`${item.can_decompose ? 'ri-pause-line' : 'ri-play-line'} mr-1`}></i>
                        {item.can_decompose ? '비활성화' : '활성화'}
                      </button>
                      <button
                        onClick={() => openDecomposeSettings(item)}
                        className="bg-blue-500 text-white px-3 py-2 rounded text-xs hover:bg-blue-600 transition-colors cursor-pointer"
                        type="button"
                      >
                        <i className="ri-settings-line"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ItemCraftingModal;
