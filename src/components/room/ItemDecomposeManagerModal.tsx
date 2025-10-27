import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface ItemDecomposeManagerModalProps {
  roomId: string;
  onClose: () => void;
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

interface DecomposeMaterial {
  item_id: string;
  quantity: number;
}

interface DecomposePreset {
  id: string;
  name: string;
  description: string;
  materials: DecomposeMaterial[];
}

const ItemDecomposeManagerModal = ({ roomId, onClose }: ItemDecomposeManagerModalProps) => {
  const [allItems, setAllItems] = useState<RoomItem[]>([]);
  const [decomposableItems, setDecomposableItems] = useState<RoomItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<RoomItem | null>(null);
  const [decomposeMaterials, setDecomposeMaterials] = useState<DecomposeMaterial[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'list' | 'edit' | 'presets' | 'stats'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRarity, setSelectedRarity] = useState<string>('all');
  const [decomposePresets, setDecomposePresets] = useState<DecomposePreset[]>([
    {
      id: 'basic_materials',
      name: '🔧 기본 재료 분해',
      description: '기본적인 제작 재료로 분해',
      materials: [
        { item_id: '', quantity: 1 },
        { item_id: '', quantity: 1 }
      ]
    },
    {
      id: 'valuable_materials',
      name: '💎 가치있는 재료 분해',
      description: '가치있는 고급 재료로 분해',
      materials: [
        { item_id: '', quantity: 2 },
        { item_id: '', quantity: 1 }
      ]
    },
    {
      id: 'rare_materials',
      name: '⭐ 희귀 재료 분해',
      description: '희귀하고 특별한 재료로 분해',
      materials: [
        { item_id: '', quantity: 3 },
        { item_id: '', quantity: 2 }
      ]
    }
  ]);
  const [sortBy, setSortBy] = useState<'name' | 'rarity' | 'level'>('name');
  const [bulkEditMode, setBulkEditMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchAllItems();
  }, [roomId]);

  const fetchAllItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      
      const items = data || [];
      setAllItems(items);
      setDecomposableItems(items.filter(item => item.is_decomposable));
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const handleItemSelect = (item: RoomItem) => {
    setSelectedItem(item);
    setDecomposeMaterials(item.decompose_materials || []);
    setActiveTab('edit');
  };

  const handleAddMaterial = () => {
    if (allItems.length === 0) return;
    
    setDecomposeMaterials([
      ...decomposeMaterials,
      { item_id: allItems[0].id, quantity: 1 }
    ]);
  };

  const handleRemoveMaterial = (index: number) => {
    setDecomposeMaterials(decomposeMaterials.filter((_, i) => i !== index));
  };

  const handleMaterialChange = (index: number, field: 'item_id' | 'quantity', value: string | number) => {
    const updated = [...decomposeMaterials];
    if (field === 'item_id') {
      updated[index].item_id = value as string;
    } else {
      updated[index].quantity = Math.max(1, parseInt(value as string) || 1);
    }
    setDecomposeMaterials(updated);
  };

  const handleSaveDecomposeSettings = async () => {
    if (!selectedItem) return;

    try {
      setLoading(true);

      const { error } = await supabase
        .from('room_items')
        .update({
          is_decomposable: true,
          decompose_materials: decomposeMaterials
        })
        .eq('id', selectedItem.id);

      if (error) throw error;

      alert('✅ 분해 설정이 저장되었습니다!');
      await fetchAllItems();
      setActiveTab('list');
      setSelectedItem(null);
      setDecomposeMaterials([]);
    } catch (error) {
      console.error('분해 설정 저장 실패:', error);
      alert('❌ 분해 설정 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveDecomposeSettings = async (itemId: string) => {
    const confirmed = confirm('⚠️ 이 아이템의 분해 설정을 제거하시겠습니까?');
    if (!confirmed) return;

    try {
      setLoading(true);

      const { error } = await supabase
        .from('room_items')
        .update({
          is_decomposable: false,
          decompose_materials: null
        })
        .eq('id', itemId);

      if (error) throw error;

      alert('✅ 분해 설정이 제거되었습니다.');
      await fetchAllItems();
    } catch (error) {
      console.error('분해 설정 제거 실패:', error);
      alert('❌ 분해 설정 제거에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkEnableDecompose = async (items: RoomItem[]) => {
    try {
      setLoading(true);

      const updates = items.map(item => ({
        id: item.id,
        is_decomposable: true,
        decompose_materials: []
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from('room_items')
          .update({
            is_decomposable: update.is_decomposable,
            decompose_materials: update.decompose_materials
          })
          .eq('id', update.id);

        if (error) throw error;
      }

      alert(`🎉 ${items.length}개의 아이템이 분해 가능하도록 설정되었습니다!\n각 아이템의 분해 결과물은 개별적으로 설정해주세요.`);
      await fetchAllItems();
    } catch (error) {
      console.error('일괄 분해 설정 실패:', error);
      alert('❌ 일괄 분해 설정에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickEnableDecompose = async (item: RoomItem) => {
    try {
      setLoading(true);

      const { error } = await supabase
        .from('room_items')
        .update({
          is_decomposable: true,
          decompose_materials: []
        })
        .eq('id', item.id);

      if (error) throw error;

      alert(`✅ ${item.name}이(가) 분해 가능하도록 설정되었습니다!\n분해 결과물은 별도로 설정해주세요.`);
      await fetchAllItems();
      
      setSelectedItem({ ...item, is_decomposable: true, decompose_materials: [] });
      setDecomposeMaterials([]);
      setActiveTab('edit');
    } catch (error) {
      console.error('분해 설정 실패:', error);
      alert('❌ 분해 설정에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyPreset = (preset: DecomposePreset) => {
    if (!selectedItem) return;
    
    const validMaterials = preset.materials
      .map(material => ({
        item_id: allItems[0]?.id || '',
        quantity: material.quantity
      }))
      .filter(material => material.item_id);
    
    setDecomposeMaterials(validMaterials);
    alert(`🎯 "${preset.name}" 프리셋이 적용되었습니다!`);
  };

  const handleBulkEdit = async () => {
    if (selectedItems.size === 0) {
      alert('⚠️ 편집할 아이템을 선택해주세요.');
      return;
    }

    const confirmed = confirm(`🔄 선택된 ${selectedItems.size}개의 아이템에 동일한 분해 설정을 적용하시겠습니까?`);
    if (!confirmed) return;

    try {
      setLoading(true);

      for (const itemId of selectedItems) {
        const { error } = await supabase
          .from('room_items')
          .update({
            is_decomposable: true,
            decompose_materials: decomposeMaterials
          })
          .eq('id', itemId);

        if (error) throw error;
      }

      alert(`🎉 ${selectedItems.size}개의 아이템에 분해 설정이 적용되었습니다!`);
      await fetchAllItems();
      setSelectedItems(new Set());
      setBulkEditMode(false);
    } catch (error) {
      console.error('일괄 편집 실패:', error);
      alert('❌ 일괄 편집에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const getItemById = (itemId: string) => {
    return allItems.find(item => item.id === itemId);
  };

  const getRarityOptions = () => {
    const rarities = [...new Set(allItems.map(item => item.rarity).filter(Boolean))];
    return rarities;
  };

  const getFilteredItems = () => {
    let filtered = allItems;

    if (searchQuery) {
      filtered = filtered.filter(item => 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedRarity !== 'all') {
      filtered = filtered.filter(item => item.rarity === selectedRarity);
    }

    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'rarity':
          return (a.rarity || '').localeCompare(b.rarity || '');
        case 'level':
          return (b.level || 0) - (a.level || 0);
        default:
          return 0;
      }
    });

    return filtered;
  };

  const getDecomposeStats = () => {
    const total = allItems.length;
    const decomposable = decomposableItems.length;
    const withMaterials = decomposableItems.filter(item => 
      item.decompose_materials && item.decompose_materials.length > 0
    ).length;
    
    return {
      total,
      decomposable,
      withMaterials,
      percentage: total > 0 ? Math.round((decomposable / total) * 100) : 0
    };
  };

  const stats = getDecomposeStats();

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-y-auto">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-orange-600 via-red-600 to-pink-600 text-white p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-3xl font-bold flex items-center mb-2">
                <i className="ri-recycle-line mr-3 text-4xl"></i>
                🔥 고급 분해 시스템 관리 3.0
              </h2>
              <p className="text-orange-100 text-base mb-3">
                아이템 분해 설정을 상세하게 관리하고 최적화하세요 - 완전히 새로워진 인터페이스!
              </p>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <div className="bg-white/20 backdrop-blur-sm px-3 py-2 rounded-lg border border-white/30">
                  <i className="ri-box-3-line mr-1"></i>
                  전체: <span className="font-bold">{stats.total}</span>개
                </div>
                <div className="bg-green-500/80 backdrop-blur-sm px-3 py-2 rounded-lg border border-green-400/50">
                  <i className="ri-recycle-line mr-1"></i>
                  분해 가능: <span className="font-bold">{stats.decomposable}</span>개
                </div>
                <div className="bg-blue-500/80 backdrop-blur-sm px-3 py-2 rounded-lg border border-blue-400/50">
                  <i className="ri-settings-line mr-1"></i>
                  설정 완료: <span className="font-bold">{stats.withMaterials}</span>개
                </div>
                <div className="bg-yellow-500/80 backdrop-blur-sm px-3 py-2 rounded-lg border border-yellow-400/50">
                  <i className="ri-bar-chart-line mr-1"></i>
                  진행률: <span className="font-bold">{stats.percentage}%</span>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-12 h-12 flex items-center justify-center text-white hover:bg-white/20 rounded-xl transition-all duration-200 cursor-pointer border border-white/30 hover:border-white/50"
              type="button"
            >
              <i className="ri-close-line text-2xl"></i>
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* 탭 네비게이션 - 5개 탭으로 확장 */}
          <div className="flex flex-wrap gap-2 mb-6 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-2 border border-gray-200">
            {[
              { id: 'overview', icon: 'ri-dashboard-line', emoji: '📊', label: '대시보드' },
              { id: 'list', icon: 'ri-list-check', emoji: '📋', label: '아이템 목록' },
              { id: 'edit', icon: 'ri-edit-line', emoji: '⚙️', label: '분해 설정' },
              { id: 'presets', icon: 'ri-magic-line', emoji: '🎯', label: '프리셋' },
              { id: 'stats', icon: 'ri-bar-chart-line', emoji: '📈', label: '통계 분석' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg font-bold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg transform scale-105'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-white/50'
                }`}
                type="button"
              >
                <i className={`${tab.icon} mr-2`}></i>
                {tab.emoji} {tab.label}
              </button>
            ))}
          </div>

          {/* 대시보드 탭 */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* 빠른 액션 버튼들 */}
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl p-6 border border-blue-200">
                <h3 className="text-2xl font-bold text-gray-800 mb-4 flex items-center">
                  <i className="ri-rocket-line mr-3 text-blue-600"></i>
                  🚀 빠른 액션
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    onClick={() => {
                      const nonDecomposableItems = allItems.filter(item => !item.is_decomposable);
                      if (nonDecomposableItems.length === 0) {
                        alert('✅ 이미 모든 아이템이 분해 가능합니다.');
                        return;
                      }
                      
                      const confirmed = confirm(`🔄 분해 불가능한 ${nonDecomposableItems.length}개의 아이템을 모두 분해 가능하도록 설정하시겠습니까?`);
                      if (confirmed) {
                        handleBulkEnableDecompose(nonDecomposableItems);
                      }
                    }}
                    className="p-6 bg-gradient-to-br from-purple-500 to-indigo-600 text-white rounded-xl hover:from-purple-600 hover:to-indigo-700 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-xl transform hover:scale-105"
                    type="button"
                  >
                    <i className="ri-magic-line text-3xl mb-3 block"></i>
                    <h4 className="font-bold text-lg mb-2">🎯 전체 활성화</h4>
                    <p className="text-sm opacity-90">모든 아이템을 분해 가능하게 설정</p>
                    <div className="mt-3 text-xs bg-white/20 px-2 py-1 rounded">
                      {allItems.filter(item => !item.is_decomposable).length}개 대상
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('edit')}
                    className="p-6 bg-gradient-to-br from-green-500 to-emerald-600 text-white rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-xl transform hover:scale-105"
                    type="button"
                  >
                    <i className="ri-edit-line text-3xl mb-3 block"></i>
                    <h4 className="font-bold text-lg mb-2">⚙️ 분해 설정</h4>
                    <p className="text-sm opacity-90">아이템별 분해 결과물 설정</p>
                    <div className="mt-3 text-xs bg-white/20 px-2 py-1 rounded">
                      상세 편집 모드
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('presets')}
                    className="p-6 bg-gradient-to-br from-orange-500 to-red-600 text-white rounded-xl hover:from-orange-600 hover:to-red-700 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-xl transform hover:scale-105"
                    type="button"
                  >
                    <i className="ri-bookmark-line text-3xl mb-3 block"></i>
                    <h4 className="font-bold text-lg mb-2">🎯 프리셋 적용</h4>
                    <p className="text-sm opacity-90">미리 설정된 분해 템플릿 사용</p>
                    <div className="mt-3 text-xs bg-white/20 px-2 py-1 rounded">
                      {decomposePresets.length}개 프리셋
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('stats')}
                    className="p-6 bg-gradient-to-br from-blue-500 to-cyan-600 text-white rounded-xl hover:from-blue-600 hover:to-cyan-700 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-xl transform hover:scale-105"
                    type="button"
                  >
                    <i className="ri-pie-chart-line text-3xl mb-3 block"></i>
                    <h4 className="font-bold text-lg mb-2">📈 통계 분석</h4>
                    <p className="text-sm opacity-90">분해 시스템 현황 분석</p>
                    <div className="mt-3 text-xs bg-white/20 px-2 py-1 rounded">
                      상세 리포트
                    </div>
                  </button>
                </div>
              </div>

              {/* 시스템 상태 */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-2xl p-6 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-blue-100 text-sm font-medium">📦 전체 아이템</p>
                      <p className="text-3xl font-bold">{stats.total}</p>
                    </div>
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                      <i className="ri-box-3-line text-2xl"></i>
                    </div>
                  </div>
                  <div className="text-xs text-blue-100">
                    게임 내 모든 아이템
                  </div>
                </div>
                
                <div className="bg-gradient-to-br from-green-500 to-green-600 text-white rounded-2xl p-6 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-green-100 text-sm font-medium">♻️ 분해 가능</p>
                      <p className="text-3xl font-bold">{stats.decomposable}</p>
                    </div>
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                      <i className="ri-recycle-line text-2xl"></i>
                    </div>
                  </div>
                  <div className="text-xs text-green-100">
                    분해 시스템 활성화됨
                  </div>
                </div>
                
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white rounded-2xl p-6 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-purple-100 text-sm font-medium">⚙️ 설정 완료</p>
                      <p className="text-3xl font-bold">{stats.withMaterials}</p>
                    </div>
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                      <i className="ri-settings-line text-2xl"></i>
                    </div>
                  </div>
                  <div className="text-xs text-purple-100">
                    분해 결과물 설정됨
                  </div>
                </div>
                
                <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-2xl p-6 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-orange-100 text-sm font-medium">📊 완성도</p>
                      <p className="text-3xl font-bold">{stats.percentage}%</p>
                    </div>
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                      <i className="ri-bar-chart-line text-2xl"></i>
                    </div>
                  </div>
                  <div className="w-full bg-white/20 rounded-full h-2 mt-2">
                    <div
                      className="bg-white h-2 rounded-full transition-all duration-500"
                      style={{ width: `${stats.percentage}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* 최근 활동 및 권장 사항 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-lg">
                  <h4 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                    <i className="ri-alert-line mr-2 text-yellow-500"></i>
                    ⚠️ 주의 필요한 아이템
                  </h4>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {decomposableItems
                      .filter(item => !item.decompose_materials || item.decompose_materials.length === 0)
                      .slice(0, 5)
                      .map(item => (
                        <div key={item.id} className="flex items-center space-x-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                          {item.image_url && (
                            <img src={item.image_url} alt={item.name} className="w-10 h-10 object-cover rounded-lg" />
                          )}
                          <div className="flex-1">
                            <p className="font-medium text-sm">{item.name}</p>
                            <p className="text-xs text-red-600">⚠️ 분해 결과물 미설정</p>
                          </div>
                          <button
                            onClick={() => {
                              setSelectedItem(item);
                              setDecomposeMaterials([]);
                              setActiveTab('edit');
                            }}
                            className="px-3 py-1 bg-blue-500 text-white rounded-lg text-xs hover:bg-blue-600 transition-colors cursor-pointer whitespace-nowrap"
                            type="button"
                          >
                            ⚙️ 설정하기
                          </button>
                        </div>
                      ))}
                    {decomposableItems.filter(item => !item.decompose_materials || item.decompose_materials.length === 0).length === 0 && (
                      <div className="text-center py-8">
                        <i className="ri-check-line text-4xl text-green-500 mb-2 block"></i>
                        <p className="text-green-600 font-medium">✅ 모든 분해 가능한 아이템이 설정되었습니다!</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-lg">
                  <h4 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                    <i className="ri-lightbulb-line mr-2 text-blue-500"></i>
                    💡 추천 작업
                  </h4>
                  <div className="space-y-4">
                    {allItems.filter(item => !item.is_decomposable).length > 0 && (
                      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <h5 className="font-bold text-blue-800 mb-2">🔧 분해 시스템 확장</h5>
                        <p className="text-sm text-blue-600 mb-3">
                          {allItems.filter(item => !item.is_decomposable).length}개의 아이템이 아직 분해 불가능 상태입니다.
                        </p>
                        <button
                          onClick={() => {
                            const nonDecomposableItems = allItems.filter(item => !item.is_decomposable);
                            handleBulkEnableDecompose(nonDecomposableItems);
                          }}
                          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer text-sm whitespace-nowrap"
                          type="button"
                        >
                          🎯 전체 활성화하기
                        </button>
                      </div>
                    )}

                    {stats.decomposable > 0 && stats.withMaterials < stats.decomposable && (
                      <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                        <h5 className="font-bold text-orange-800 mb-2">⚙️ 분해 결과물 설정</h5>
                        <p className="text-sm text-orange-600 mb-3">
                          {stats.decomposable - stats.withMaterials}개의 아이템에 분해 결과물을 설정해주세요.
                        </p>
                        <button
                          onClick={() => setActiveTab('edit')}
                          className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors cursor-pointer text-sm whitespace-nowrap"
                          type="button"
                        >
                          ⚙️ 설정하러 가기
                        </button>
                      </div>
                    )}

                    {stats.percentage === 100 && (
                      <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                        <h5 className="font-bold text-green-800 mb-2">🎉 완벽한 설정!</h5>
                        <p className="text-sm text-green-600">
                          모든 아이템의 분해 시스템이 완벽하게 설정되었습니다. 이제 플레이자들이 아이템 분해를 즐길 수 있습니다!
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 분解 아이템 목록 탭 */}
          {activeTab === 'list' && (
            <div className="space-y-6">
              {/* 필터 및 검색 */}
              <div className="bg-gray-50 rounded-xl p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">검색</label>
                    <div className="relative">
                      <i className="ri-search-line absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="아이템 이름이나 설명으로 검색..."
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">등급 필터</label>
                    <select
                      value={selectedRarity}
                      onChange={(e) => setSelectedRarity(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                    >
                      <option value="all">모든 등급</option>
                      {getRarityOptions().map(rarity => (
                        <option key={rarity} value={rarity}>{rarity}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">정렬 기준</label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'name' | 'rarity' | 'level')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                    >
                      <option value="name">이름순</option>
                      <option value="rarity">등급순</option>
                      <option value="level">레벨순</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={() => setBulkEditMode(!bulkEditMode)}
                      className={`w-full py-2 px-4 rounded-lg font-medium transition-colors cursor-pointer ${
                        bulkEditMode
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                      type="button"
                    >
                      <i className="ri-checkbox-multiple-line mr-2"></i>
                      일괄 편집
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 왼쪽: 분해 가능한 아이템 목록 */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold text-gray-800 flex items-center">
                      <i className="ri-recycle-line mr-2"></i>
                      분해 가능한 아이템 ({decomposableItems.length})
                    </h3>
                    {bulkEditMode && selectedItems.size > 0 && (
                      <div className="flex space-x-2">
                        <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                          {selectedItems.size}개 선택됨
                        </span>
                        <button
                          onClick={handleBulkEdit}
                          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                          type="button"
                        >
                          일괄 적용
                        </button>
                      </div>
                    )}
                  </div>

                  {getFilteredItems().filter(item => item.is_decomposable).length === 0 ? (
                    <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-xl">
                      <i className="ri-recycle-line text-6xl text-gray-300 mb-4 block"></i>
                      <p className="text-gray-500 text-lg font-medium mb-2">
                        {searchQuery || selectedRarity !== 'all' 
                          ? '검색 조건에 맞는 분해 가능한 아이템이 없습니다'
                          : '분해 가능한 아이템이 없습니다'
                        }
                      </p>
                      <p className="text-gray-400 text-sm">아이템을 추가하여 분해 시스템을 설정해보세요</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {getFilteredItems().filter(item => item.is_decomposable).map((item) => (
                        <div
                          key={item.id}
                          className={`border-2 rounded-xl p-4 transition-all duration-200 cursor-pointer ${
                            selectedItem?.id === item.id
                              ? 'border-blue-500 bg-blue-50'
                              : selectedItems.has(item.id) && bulkEditMode
                              ? 'border-green-500 bg-green-50'
                              : 'border-orange-300 bg-orange-50 hover:border-orange-400'
                          }`}
                          onClick={() => {
                            if (bulkEditMode) {
                              const newSelected = new Set(selectedItems);
                              if (newSelected.has(item.id)) {
                                newSelected.delete(item.id);
                              } else {
                                newSelected.add(item.id);
                              }
                              setSelectedItems(newSelected);
                            } else {
                              handleItemSelect(item);
                            }
                          }}
                        >
                          <div className="flex items-start space-x-3">
                            {bulkEditMode && (
                              <div className="flex-shrink-0 mt-1">
                                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                                  selectedItems.has(item.id)
                                    ? 'bg-green-500 border-green-500'
                                    : 'border-gray-300'
                                }`}>
                                  {selectedItems.has(item.id) && (
                                    <i className="ri-check-line text-white text-xs"></i>
                                  )}
                                </div>
                              </div>
                            )}
                            {item.image_url && (
                              <div className="relative flex-shrink-0">
                                <img
                                  src={item.image_url}
                                  alt={item.name}
                                  className="w-16 h-16 object-cover rounded-lg border-2 border-white shadow-md"
                                />
                                <div className="absolute -top-1 -right-1 w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                                  <i className="ri-recycle-line text-white text-xs"></i>
                                </div>
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <h4
                                className="font-bold text-sm truncate mb-1"
                                style={{ color: item.rarity_color || '#374151' }}
                              >
                                {item.name}
                                {item.level && (
                                  <span className="ml-2 text-gray-500 text-xs">Lv.{item.level}</span>
                                )}
                              </h4>
                              <p className="text-xs text-gray-600 mb-2 line-clamp-2">{item.description}</p>
                              
                              {/* 분해 결과물 미리보기 */}
                              {item.decompose_materials && item.decompose_materials.length > 0 ? (
                                <div className="space-y-1">
                                  <p className="text-xs font-medium text-green-600">분해 결과:</p>
                                  <div className="space-y-1">
                                    {item.decompose_materials.slice(0, 2).map((material, index) => {
                                      const materialItem = getItemById(material.item_id);
                                      return (
                                        <div key={index} className="flex items-center space-x-2">
                                          {materialItem?.image_url && (
                                            <img
                                              src={materialItem.image_url}
                                              alt={materialItem.name}
                                              className="w-4 h-4 object-cover rounded"
                                            />
                                          )}
                                          <span className="text-xs text-gray-700">
                                            {materialItem?.name} x{material.quantity}
                                          </span>
                                        </div>
                                      );
                                    })}
                                    {item.decompose_materials.length > 2 && (
                                      <p className="text-xs text-gray-500">
                                        +{item.decompose_materials.length - 2}개 더...
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <p className="text-xs text-red-500 font-medium">⚠️ 분해 결과물 미설정</p>
                              )}

                              {!bulkEditMode && (
                                <div className="flex space-x-2 mt-3">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleItemSelect(item);
                                    }}
                                    className="px-3 py-1 bg-blue-500 text-white rounded-md text-xs hover:bg-blue-600 transition-colors cursor-pointer flex items-center space-x-1"
                                    type="button"
                                  >
                                    <i className="ri-edit-line"></i>
                                    <span>편집</span>
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveDecomposeSettings(item.id);
                                    }}
                                    className="px-3 py-1 bg-red-500 text-white rounded-md text-xs hover:bg-red-600 transition-colors cursor-pointer flex items-center space-x-1"
                                    type="button"
                                  >
                                    <i className="ri-delete-bin-line"></i>
                                    <span>제거</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 오른쪽: 선택된 아이템 정보 */}
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-gray-800 flex items-center">
                    <i className="ri-information-line mr-2"></i>
                    선택된 아이템 정보
                  </h3>

                  {selectedItem ? (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
                      <div className="flex items-center space-x-4 mb-4">
                        {selectedItem.image_url && (
                          <img
                            src={selectedItem.image_url}
                            alt={selectedItem.name}
                            className="w-20 h-20 object-cover rounded-lg border-2 border-white shadow-md"
                          />
                        )}
                        <div>
                          <h4
                            className="text-xl font-bold mb-2"
                            style={{ color: selectedItem.rarity_color || '#374151' }}
                          >
                            {selectedItem.name}
                          </h4>
                          <p className="text-gray-600 text-sm">{selectedItem.description}</p>
                          {selectedItem.rarity && (
                            <span
                              className="inline-block px-3 py-1 rounded-full text-xs font-bold text-white mt-2"
                              style={{ backgroundColor: selectedItem.rarity_color || '#6B7280' }}
                            >
                              {selectedItem.rarity}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 분해 결과물 상세 정보 */}
                      {selectedItem.decompose_materials && selectedItem.decompose_materials.length > 0 ? (
                        <div className="space-y-3">
                          <h5 className="font-bold text-green-700 flex items-center">
                            <i className="ri-treasure-map-line mr-2"></i>
                            분해 결과물
                          </h5>
                          <div className="grid grid-cols-1 gap-3">
                            {selectedItem.decompose_materials.map((material, index) => {
                              const materialItem = getItemById(material.item_id);
                              return (
                                <div key={index} className="flex items-center space-x-3 bg-white border border-green-200 rounded-lg p-3">
                                  {materialItem?.image_url && (
                                    <img
                                      src={materialItem.image_url}
                                      alt={materialItem.name}
                                      className="w-10 h-10 object-cover rounded-lg border"
                                    />
                                  )}
                                  <div className="flex-1">
                                    <p className="font-medium text-sm text-gray-800">{materialItem?.name}</p>
                                    <p className="text-xs text-green-600 font-bold">획득 수량: {material.quantity}개</p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-6 bg-red-50 border border-red-200 rounded-lg">
                          <i className="ri-alert-line text-3xl text-red-400 mb-2 block"></i>
                          <p className="text-red-600 font-medium">분해 결과물이 설정되지 않았습니다</p>
                          <p className="text-red-500 text-sm">편집 탭에서 분해 결과물을 설정해주세요</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-xl">
                      <i className="ri-cursor-line text-4xl text-gray-300 mb-4 block"></i>
                      <p className="text-gray-500 font-medium">아이템을 선택해주세요</p>
                      <p className="text-gray-400 text-sm">왼쪽에서 아이템을 클릭하면 상세 정보를 확인할 수 있습니다</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 분해 설정 편집 탭 */}
          {activeTab === 'edit' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 왼쪽: 아이템 선택 */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h3 className="text-lg font-bold text-gray-800 flex items-center">
                    <i className="ri-box-3-line mr-2"></i>
                    분해할 아이템 선택
                  </h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => {
                        // 분해 불가능한 아이템들을 모두 분해 가능하도록 설정
                        const nonDecomposableItems = allItems.filter(item => !item.is_decomposable);
                        if (nonDecomposableItems.length === 0) {
                          alert('이미 모든 아이템이 분해 가능합니다.');
                          return;
                        }
                        
                        const confirmed = confirm(`분해 불가능한 ${nonDecomposableItems.length}개의 아이템을 모두 분해 가능하도록 설정하시겠습니까?\n(기본 분해 결과물은 나중에 개별 설정해야 합니다)`);
                        if (confirmed) {
                          handleBulkEnableDecompose(nonDecomposableItems);
                        }
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all duration-200 cursor-pointer flex items-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-105 font-medium text-sm whitespace-nowrap"
                      type="button"
                    >
                      <i className="ri-magic-line"></i>
                      <span>전체 활성화</span>
                    </button>
                    <button
                      onClick={() => {
                        const decomposableWithoutMaterials = decomposableItems.filter(item => 
                          !item.decompose_materials || item.decompose_materials.length === 0
                        );
                        if (decomposableWithoutMaterials.length === 0) {
                          alert('모든 분해 가능한 아이템에 결과물이 설정되어 있습니다.');
                          return;
                        }
                        
                        const confirmed = confirm(`분해 결과물이 미설정된 ${decomposableWithoutMaterials.length}개의 아이템에 기본 결과물을 설정하시겠습니까?`);
                        if (confirmed) {
                          // 기본 결과물 설정 로직
                          alert('기본 결과물 설정 기능은 개발 중입니다.');
                        }
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-lg hover:from-emerald-700 hover:to-teal-700 transition-all duration-200 cursor-pointer flex items-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-105 font-medium text-sm whitespace-nowrap"
                      type="button"
                    >
                      <i className="ri-tools-line"></i>
                      <span>자동 설정</span>
                    </button>
                  </div>
                </div>

                {/* 분해 불가능한 아이템 개수 표시 */}
                {allItems.filter(item => !item.is_decomposable).length > 0 && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div className="flex items-center space-x-2">
                      <i className="ri-alert-line text-yellow-600"></i>
                      <span className="text-sm text-yellow-800">
                        <strong>{allItems.filter(item => !item.is_decomposable).length}개</strong>의 아이템이 분해 불가능 상태입니다.
                      </span>
                    </div>
                    <p className="text-xs text-yellow-700 mt-1">
                      "전체 활성화" 버튼을 클릭하여 일괄 설정하거나, 개별 "활성화" 버튼을 사용하세요.
                    </p>
                  </div>
                )}

                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {getFilteredItems().map((item) => (
                    <div
                      key={item.id}
                      className={`border-2 rounded-xl p-3 cursor-pointer transition-all duration-200 ${
                        selectedItem?.id === item.id
                          ? 'border-blue-500 bg-blue-50'
                          : item.is_decomposable
                          ? 'border-orange-300 bg-orange-50 hover:border-orange-400'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'
                      }`}
                      onClick={() => handleItemSelect(item)}
                    >
                      <div className="flex items-center space-x-3">
                        {item.image_url && (
                          <div className="relative">
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-12 h-12 object-cover rounded-lg border-2 border-white shadow-md"
                            />
                            {item.is_decomposable ? (
                              <div className="absolute -top-1 -right-1 w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center">
                                <i className="ri-recycle-line text-white text-xs"></i>
                              </div>
                            ) : (
                              <div className="absolute -top-1 -right-1 w-5 h-5 bg-gray-400 rounded-full flex items-center justify-center">
                                <i className="ri-lock-line text-white text-xs"></i>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <h4
                            className="font-bold text-sm truncate"
                            style={{ color: item.rarity_color || '#374151' }}
                          >
                            {item.name}
                            {item.level && (
                              <span className="ml-2 text-gray-500 text-xs">Lv.{item.level}</span>
                            )}
                            {item.is_decomposable ? (
                              <span className="ml-2 text-orange-500 text-xs">
                                (분해 가능)
                              </span>
                            ) : (
                              <span className="ml-2 text-gray-400 text-xs">
                                (분해 불가)
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-gray-600 truncate">{item.description}</p>
                          {item.rarity && (
                            <span
                              className="inline-block px-2 py-1 rounded-full text-xs font-bold text-white mt-1"
                              style={{ backgroundColor: item.rarity_color || '#6B7280' }}
                            >
                              {item.rarity}
                            </span>
                          )}
                        </div>
                        {!item.is_decomposable && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleQuickEnableDecompose(item);
                            }}
                            className="px-2 py-1 bg-green-500 text-white rounded-md text-xs hover:bg-green-600 transition-colors cursor-pointer flex items-center space-x-1"
                            type="button"
                          >
                            <i className="ri-unlock-line"></i>
                            <span>활성화</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 오른쪽: 분해 결과물 설정 */}
              <div className="space-y-4">
                {selectedItem ? (
                  <>
                    {/* 선택된 아이템 정보 */}
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                      <div className="flex items-center space-x-3">
                        {selectedItem.image_url && (
                          <img
                            src={selectedItem.image_url}
                            alt={selectedItem.name}
                            className="w-12 h-12 object-cover rounded-lg border-2 border-white shadow-md"
                          />
                        )}
                        <div>
                          <h4
                            className="font-bold"
                            style={{ color: selectedItem.rarity_color || '#374151' }}
                          >
                            {selectedItem.name}
                            {selectedItem.level && (
                              <span className="ml-2 text-gray-500 text-sm">Lv.{selectedItem.level}</span>
                            )}
                          </h4>
                          <p className="text-sm text-gray-600">{selectedItem.description}</p>
                        </div>
                      </div>
                    </div>

                    {/* 분해 결과물 설정 */}
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="text-lg font-bold text-gray-800 flex items-center">
                          <i className="ri-treasure-map-line mr-2"></i>
                          분해 결과물 설정
                        </h3>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => setActiveTab('presets')}
                            className="px-3 py-1 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors cursor-pointer flex items-center space-x-1 text-sm"
                            type="button"
                          >
                            <i className="ri-magic-line"></i>
                            <span>프리셋</span>
                          </button>
                          <button
                            onClick={handleAddMaterial}
                            className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors cursor-pointer flex items-center space-x-2"
                            type="button"
                          >
                            <i className="ri-add-line"></i>
                            <span>재료 추가</span>
                          </button>
                        </div>
                      </div>

                      {decomposeMaterials.length === 0 ? (
                        <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-xl">
                          <i className="ri-treasure-map-line text-4xl text-gray-300 mb-2 block"></i>
                          <p className="text-gray-500 font-medium">분해 결과물을 추가해주세요</p>
                          <p className="text-gray-400 text-sm">이 아이템을 분해했을 때 획득할 수 있는 재료를 설정하세요</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {decomposeMaterials.map((material, index) => {
                            const materialItem = getItemById(material.item_id);
                            return (
                              <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                                {materialItem?.image_url && (
                                  <img
                                    src={materialItem.image_url}
                                    alt={materialItem.name}
                                    className="w-10 h-10 object-cover rounded-lg border"
                                  />
                                )}
                                <div className="flex-1 space-y-2">
                                  <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">재료 아이템</label>
                                    <select
                                      value={material.item_id}
                                      onChange={(e) => handleMaterialChange(index, 'item_id', e.target.value)}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                                    >
                                      {allItems.map((item) => (
                                        <option key={item.id} value={item.id}>
                                          {item.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">획득 수량</label>
                                    <input
                                      type="number"
                                      value={material.quantity}
                                      onChange={(e) => handleMaterialChange(index, 'quantity', e.target.value)}
                                      min="1"
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                                    />
                                  </div>
                                </div>
                                <button
                                  onClick={() => handleRemoveMaterial(index)}
                                  className="w-8 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  type="button"
                                >
                                  <i className="ri-delete-bin-line"></i>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* 저장 버튼 */}
                      <div className="flex justify-end space-x-3">
                        <button
                          onClick={() => {
                            setSelectedItem(null);
                            setDecomposeMaterials([]);
                            setActiveTab('list');
                          }}
                          className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors cursor-pointer"
                          type="button"
                        >
                          취소
                        </button>
                        <button
                          onClick={handleSaveDecomposeSettings}
                          disabled={loading}
                          className={`px-8 py-3 rounded-lg font-medium transition-all duration-200 cursor-pointer flex items-center space-x-2 ${
                            loading
                              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                              : 'bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-600 hover:to-red-700 shadow-lg hover:shadow-xl transform hover:scale-105'
                          }`}
                          type="button"
                        >
                          {loading ? (
                            <>
                              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                              <span>저장 중...</span>
                            </>
                          ) : (
                            <>
                              <i className="ri-save-line text-lg"></i>
                              <span>분해 설정 저장</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-xl">
                    <i className="ri-cursor-line text-4xl text-gray-300 mb-4 block"></i>
                    <p className="text-gray-500 font-medium">아이템을 선택해주세요</p>
                    <p className="text-gray-400 text-sm">왼쪽에서 아이템을 클릭하면 분해 설정을 편집할 수 있습니다</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 프리셋 관리 탭 */}
          {activeTab === 'presets' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-gray-800 flex items-center">
                  <i className="ri-magic-line mr-2"></i>
                  분해 프리셋 관리
                </h3>
                <button
                  onClick={() => {
                    const newPreset: DecomposePreset = {
                      id: `custom_${Date.now()}`,
                      name: '사용자 정의 프리셋',
                      description: '커스텀 분해 결과물 설정',
                      materials: []
                    };
                    setDecomposePresets([...decomposePresets, newPreset]);
                  }}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer flex items-center space-x-2"
                  type="button"
                >
                  <i className="ri-add-line"></i>
                  <span>프리셋 추가</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {decomposePresets.map((preset) => (
                  <div key={preset.id} className="border border-gray-200 rounded-xl p-4 hover:border-blue-300 transition-colors">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="font-bold text-gray-800">{preset.name}</h4>
                        <p className="text-sm text-gray-600">{preset.description}</p>
                      </div>
                      <div className="flex space-x-1">
                        <button
                          onClick={() => {
                            if (selectedItem) {
                              handleApplyPreset(preset);
                              setActiveTab('edit');
                            } else {
                              alert('먼저 아이템을 선택해주세요.');
                            }
                          }}
                          className="w-8 h-8 flex items-center justify-center text-blue-500 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          type="button"
                        >
                          <i className="ri-download-line"></i>
                        </button>
                        <button
                          onClick={() => {
                            const confirmed = confirm('이 프리셋을 삭제하시겠습니까?');
                            if (confirmed) {
                              setDecomposePresets(decomposePresets.filter(p => p.id !== preset.id));
                            }
                          }}
                          className="w-8 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          type="button"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-gray-700">기본 분해 결과:</p>
                      {preset.materials.length > 0 ? (
                        <div className="space-y-1">
                          {preset.materials.map((material, index) => (
                            <div key={index} className="text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded">
                              재료 {index + 1}: {material.quantity}개
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-500">결과물 미설정</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 통계 및 분석 탭 */}
          {activeTab === 'stats' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-blue-100 text-sm">전체 아이템</p>
                      <p className="text-2xl font-bold">{stats.total}</p>
                    </div>
                    <i className="ri-box-3-line text-3xl text-blue-200"></i>
                  </div>
                </div>
                
                <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-green-100 text-sm">분해 가능</p>
                      <p className="text-2xl font-bold">{stats.decomposable}</p>
                    </div>
                    <i className="ri-recycle-line text-3xl text-green-200"></i>
                  </div>
                </div>
                
                <div className="bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-purple-100 text-sm">설정 완료</p>
                      <p className="text-2xl font-bold">{stats.withMaterials}</p>
                    </div>
                    <i className="ri-settings-line text-3xl text-purple-200"></i>
                  </div>
                </div>
                
                <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-orange-100 text-sm">진행률</p>
                      <p className="text-2xl font-bold">{stats.percentage}%</p>
                    </div>
                    <i className="ri-bar-chart-line text-3xl text-orange-200"></i>
                  </div>
                </div>
              </div>

              {/* 등급별 분해 현황 */}
              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h4 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                  <i className="ri-pie-chart-line mr-2"></i>
                  등급별 분해 현황
                </h4>
                <div className="space-y-3">
                  {getRarityOptions().map(rarity => {
                    const rarityItems = allItems.filter(item => item.rarity === rarity);
                    const decomposableCount = rarityItems.filter(item => item.is_decomposable).length;
                    const percentage = rarityItems.length > 0 ? Math.round((decomposableCount / rarityItems.length) * 100) : 0;
                    
                    return (
                      <div key={rarity} className="flex items-center space-x-4">
                        <div className="w-16 text-sm font-medium text-gray-700">{rarity}</div>
                        <div className="flex-1 bg-gray-200 rounded-full h-3">
                          <div
                            className="bg-gradient-to-r from-blue-500 to-purple-500 h-3 rounded-full transition-all duration-300"
                            style={{ width: `${percentage}%` }}
                          ></div>
                        </div>
                        <div className="text-sm text-gray-600 w-20">
                          {decomposableCount}/{rarityItems.length} ({percentage}%)
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 분해 결과물 분석 */}
              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h4 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                  <i className="ri-treasure-map-line mr-2"></i>
                  분해 결과물 분석
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <h5 className="font-medium text-gray-700">가장 많이 얻을 수 있는 재료</h5>
                    <div className="space-y-2">
                      {/* 분해 결과물 통계 계산 */}
                      {(() => {
                        const materialCount: { [itemId: string]: number } = {};
                        decomposableItems.forEach(item => {
                          if (item.decompose_materials) {
                            item.decompose_materials.forEach(material => {
                              materialCount[material.item_id] = (materialCount[material.item_id] || 0) + material.quantity;
                            });
                          }
                        });
                        
                        return Object.entries(materialCount)
                          .sort(([,a], [,b]) => b - a)
                          .slice(0, 5)
                          .map(([itemId, count]) => {
                            const item = getItemById(itemId);
                            return (
                              <div key={itemId} className="flex items-center space-x-3 p-2 bg-gray-50 rounded-lg">
                                {item?.image_url && (
                                  <img src={item.image_url} alt={item.name} className="w-8 h-8 object-cover rounded" />
                                )}
                                <div className="flex-1">
                                  <p className="font-medium text-sm">{item?.name}</p>
                                  <p className="text-xs text-gray-600">총 {count}개 획득 가능</p>
                                </div>
                              </div>
                            );
                          });
                      })()}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h5 className="font-medium text-gray-700">분해 결과물 미설정 아이템</h5>
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {decomposableItems
                        .filter(item => !item.decompose_materials || item.decompose_materials.length === 0)
                        .slice(0, 10)
                        .map(item => (
                          <div key={item.id} className="flex items-center space-x-3 p-2 bg-red-50 border border-red-200 rounded-lg">
                            {item.image_url && (
                              <img src={item.image_url} alt={item.name} className="w-8 h-8 object-cover rounded" />
                            )}
                            <div className="flex-1">
                              <p className="font-medium text-sm">{item.name}</p>
                              <p className="text-xs text-red-600">분해 결과물 미설정</p>
                            </div>
                            <button
                              onClick={() => {
                                setSelectedItem(item);
                                setDecomposeMaterials([]);
                                setActiveTab('edit');
                              }}
                              className="px-2 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600 transition-colors cursor-pointer"
                              type="button"
                            >
                              설정
                            </button>
                          </div>
                        ))}
                    </div>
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

export default ItemDecomposeManagerModal;
