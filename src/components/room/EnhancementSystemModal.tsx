
import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface EnhancementSystemModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
}

interface Item {
  id: string;
  name: string;
  image_url?: string;
  category_id: string;
}

interface EnhancementMaterial {
  id: string;
  name: string;
  image_url?: string;
  success_rate_bonus: number;
}

interface MaterialRequirement {
  materialId: string;
  count: number;
  bonusRate: number;
}

interface EnhancementLevel {
  level: number;
  baseSuccessRate: number;
  destructionRate: number;
  goldCost: number;
  materials: MaterialRequirement[];
}

interface EnhancementSetting {
  id: string;
  itemId: string;
  itemName: string;
  itemImage: string;
  maxLevel: number;
  levels: EnhancementLevel[];
  allowedMaterials: string[];
  protectionScrollEnabled: boolean;
  levelDownEnabled: boolean;
  createdAt: string;
}

const EnhancementSystemModal: React.FC<EnhancementSystemModalProps> = ({
  isOpen,
  onClose,
  roomId,
}) => {
  const [activeTab, setActiveTab] = useState<'settings' | 'add' | 'materials'>('settings');
  const [items, setItems] = useState<Item[]>([]);
  const [materials, setMaterials] = useState<EnhancementMaterial[]>([]);
  const [enhancementSettings, setEnhancementSettings] = useState<EnhancementSetting[]>([]);
  const [loading, setLoading] = useState(false);

  // 강화 설정 추가 상태
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [settingMode, setSettingMode] = useState<'auto' | 'manual'>('manual');
  const [maxLevel, setMaxLevel] = useState(10);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [protectionScrollEnabled, setProtectionScrollEnabled] = useState(false);
  const [levelDownEnabled, setLevelDownEnabled] = useState(true);
  const [customLevels, setCustomLevels] = useState<EnhancementLevel[]>([]);

  // 재료 관리 상태
  const [newMaterial, setNewMaterial] = useState({
    name: '',
    successRateBonus: 5,
  });
  const [materialCreationMode, setMaterialCreationMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingItem, setSelectedExistingItem] = useState<Item | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, roomId]);

  const loadData = async () => {
    setLoading(true);
    try {
      // 아이템 로드
      const { data: itemsData } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      // 강화재료 로드
      const { data: materialsData } = await supabase
        .from('enhancement_materials')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      setItems(itemsData || []);
      setMaterials(materialsData || []);
    } catch (error) {
      console.error('데이터 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const initializeCustomLevels = () => {
    const levels: EnhancementLevel[] = [];
    for (let i = 1; i <= maxLevel; i++) {
      const baseSuccessRate = Math.max(20, 90 - (i - 1) * 5);
      const destructionRate = Math.min(30, (i - 1) * 2);
      const goldCost = i * 1000;

      const materialRequirements: MaterialRequirement[] = selectedMaterials.map(materialId => ({
        materialId,
        count: 1,
        bonusRate: 0,
      }));

      levels.push({
        level: i,
        baseSuccessRate,
        destructionRate,
        goldCost,
        materials: materialRequirements,
      });
    }
    setCustomLevels(levels);
  };

  const updateLevelSetting = (levelIndex: number, field: keyof EnhancementLevel, value: any) => {
    const updatedLevels = [...customLevels];
    (updatedLevels[levelIndex] as any)[field] = value;
    setCustomLevels(updatedLevels);
  };

  const updateMaterialRequirement = (levelIndex: number, materialIndex: number, field: keyof MaterialRequirement, value: any) => {
    const updatedLevels = [...customLevels];
    (updatedLevels[levelIndex].materials[materialIndex] as any)[field] = value;
    setCustomLevels(updatedLevels);
  };

  const calculateFinalSuccessRate = (level: EnhancementLevel): number => {
    let totalBonus = 0;
    level.materials.forEach(req => {
      const material = materials.find(m => m.id === req.materialId);
      if (material && req.count > 0) {
        const materialBonus = (material.success_rate_bonus + req.bonusRate) * req.count;
        totalBonus += materialBonus;
      }
    });
    return Math.min(100, level.baseSuccessRate + totalBonus);
  };

  const addMaterial = async () => {
    if (materialCreationMode === 'new') {
      if (!newMaterial.name.trim()) return;

      try {
        const { data, error } = await supabase
          .from('enhancement_materials')
          .insert([{
            room_id: roomId,
            material_name: newMaterial.name,
            bonus_success_rate: newMaterial.successRateBonus,
            base_success_rate: 50,
            is_active: true,
            image_url: `https://readdy.ai/api/search-image?query=fantasy%20enhancement%20material%20$%7BnewMaterial.name%7D%20magical%20crystal%20gem%20stone%20glowing%20effect%20simple%20background&width=100&height=100&seq=${Date.now()}&orientation=squarish`,
            material_type: 'custom',
            cost_multiplier: 1.0,
            max_stack: 99,
            base_rate_enabled: true,
            bonus_rate_enabled: true
          }])
          .select()
          .single();

        if (error) throw error;

        setMaterials([...materials, data]);
        setNewMaterial({ name: '', successRateBonus: 5 });
      } catch (error) {
        console.error('재료 추가 실패:', error);
      }
    } else if (materialCreationMode === 'existing' && selectedExistingItem) {
      try {
        const { data, error } = await supabase
          .from('enhancement_materials')
          .insert([{
            room_id: roomId,
            source_item_id: selectedExistingItem.id,
            material_name: selectedExistingItem.name,
            bonus_success_rate: newMaterial.successRateBonus,
            base_success_rate: 50,
            is_active: true,
            image_url: selectedExistingItem.image_url,
            material_type: 'item_based',
            cost_multiplier: 1.0,
            max_stack: 99,
            base_rate_enabled: true,
            bonus_rate_enabled: true
          }])
          .select()
          .single();

        if (error) throw error;

        setMaterials([...materials, data]);
        setSelectedExistingItem(null);
        setNewMaterial({ name: '', successRateBonus: 5 });
      } catch (error) {
        console.error('재료 추가 실패:', error);
      }
    }
  };

  const deleteMaterial = async (materialId: string) => {
    try {
      const { error } = await supabase
        .from('enhancement_materials')
        .delete()
        .eq('id', materialId);

      if (error) throw error;

      setMaterials(materials.filter(m => m.id !== materialId));
    } catch (error) {
      console.error('재료 삭제 실패:', error);
    }
  };

  const saveEnhancementSetting = () => {
    if (!selectedItem) return;

    const newSetting: EnhancementSetting = {
      id: Date.now().toString(),
      itemId: selectedItem.id,
      itemName: selectedItem.name,
      itemImage: selectedItem.image_url || `https://readdy.ai/api/search-image?query=fantasy%20game%20item%20$%7BselectedItem.name%7D%20equipment%20weapon%20armor&width=64&height=64&seq=${selectedItem.id}&orientation=squarish`,
      maxLevel,
      levels: customLevels,
      allowedMaterials: selectedMaterials,
      protectionScrollEnabled,
      levelDownEnabled,
      createdAt: new Date().toISOString(),
    };

    setEnhancementSettings([...enhancementSettings, newSetting]);
    
    // 초기화
    resetAddForm();
  };

  const resetAddForm = () => {
    setCurrentStep(1);
    setSelectedItem(null);
    setSettingMode('manual');
    setMaxLevel(10);
    setSelectedMaterials([]);
    setCustomLevels([]);
    setProtectionScrollEnabled(false);
    setLevelDownEnabled(true);
  };

  const deleteEnhancementSetting = (settingId: string) => {
    setEnhancementSettings(enhancementSettings.filter(s => s.id !== settingId));
  };

  const nextStep = () => {
    if (currentStep === 3 && settingMode === 'manual' && selectedMaterials.length > 0) {
      initializeCustomLevels();
    }
    setCurrentStep(currentStep + 1);
  };

  const prevStep = () => {
    setCurrentStep(currentStep - 1);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white p-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-3xl font-bold mb-2">⚔️ 강화 시스템 관리</h2>
              <p className="text-white/80">아이템 강화 시스템을 설정하고 관리하세요</p>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
            >
              <i className="ri-close-line text-2xl"></i>
            </button>
          </div>
          
          {/* 탭 네비게이션 */}
          <div className="flex space-x-2 mt-6">
            {[
              { key: 'settings', label: '강화 설정 목록', icon: 'ri-list-settings-line' },
              { key: 'add', label: '새 강화 설정', icon: 'ri-add-circle-line' },
              { key: 'materials', label: '강화재료 관리', icon: 'ri-flask-line' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  setActiveTab(tab.key as any);
                  if (tab.key === 'add') resetAddForm();
                }}
                className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center ${
                  activeTab === tab.key
                    ? 'bg-white text-indigo-600 shadow-lg transform scale-105'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <i className={`${tab.icon} mr-2 text-lg`}></i>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 콘텐츠 */}
        <div className="p-8 overflow-y-auto max-h-[calc(95vh-180px)]">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
              <span className="ml-4 text-gray-600 text-lg">로딩 중...</span>
            </div>
          ) : (
            <>
              {/* 강화 설정 목록 탭 */}
              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-2xl font-bold text-gray-800">등록된 강화 설정</h3>
                    <div className="flex items-center space-x-4">
                      <span className="text-gray-500">총 {enhancementSettings.length}개 설정</span>
                      <button
                        onClick={() => setActiveTab('add')}
                        className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-4 py-2 rounded-lg hover:shadow-lg transition-all"
                      >
                        <i className="ri-add-line mr-2"></i>
                        새 설정 추가
                      </button>
                    </div>
                  </div>

                  {enhancementSettings.length === 0 ? (
                    <div className="text-center py-20 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl">
                      <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-full flex items-center justify-center">
                        <i className="ri-tools-line text-4xl text-indigo-600"></i>
                      </div>
                      <h4 className="text-xl font-bold text-gray-800 mb-2">강화 설정이 없습니다</h4>
                      <p className="text-gray-500 mb-6">첫 번째 강화 설정을 추가해보세요!</p>
                      <button
                        onClick={() => setActiveTab('add')}
                        className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-8 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105"
                      >
                        <i className="ri-add-circle-line mr-2"></i>
                        강화 설정 추가하기
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-6">
                      {enhancementSettings.map((setting) => (
                        <div key={setting.id} className="bg-gradient-to-r from-white to-gray-50 rounded-2xl p-6 border border-gray-200 shadow-lg hover:shadow-xl transition-all">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-4">
                              <img
                                src={setting.itemImage}
                                alt={setting.itemName}
                                className="w-16 h-16 rounded-xl object-cover border-2 border-indigo-200"
                              />
                              <div>
                                <h4 className="text-xl font-bold text-gray-800 mb-2">{setting.itemName}</h4>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                  <div className="flex items-center">
                                    <i className="ri-arrow-up-line text-indigo-600 mr-2"></i>
                                    <span className="text-gray-500">최대 레벨:</span>
                                    <span className="ml-2 font-bold text-indigo-600">+{setting.maxLevel}</span>
                                  </div>
                                  <div className="flex items-center">
                                    <i className="ri-flask-line text-purple-600 mr-2"></i>
                                    <span className="text-gray-500">허용 재료:</span>
                                    <span className="ml-2 font-bold text-purple-600">{setting.allowedMaterials.length}개</span>
                                  </div>
                                  <div className="flex items-center">
                                    <i className="ri-shield-line text-green-600 mr-2"></i>
                                    <span className="text-gray-500">보호 주문서:</span>
                                    <span className="ml-2 font-bold text-green-600">{setting.protectionScrollEnabled ? '사용' : '미사용'}</span>
                                  </div>
                                  <div className="flex items-center">
                                    <i className="ri-arrow-down-line text-red-600 mr-2"></i>
                                    <span className="text-gray-500">레벨 하락:</span>
                                    <span className="ml-2 font-bold text-red-600">{setting.levelDownEnabled ? '가능' : '불가능'}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => deleteEnhancementSetting(setting.id)}
                              className="text-red-500 hover:text-red-700 transition-colors p-2 hover:bg-red-50 rounded-lg"
                            >
                              <i className="ri-delete-bin-line text-xl"></i>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 새 강화 설정 탭 */}
              {activeTab === 'add' && (
                <div className="space-y-8">
                  {/* 진행 단계 표시 */}
                  <div className="flex items-center justify-center space-x-4 mb-8">
                    {[1, 2, 3, 4].map((step) => (
                      <div key={step} className="flex items-center">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
                          currentStep >= step
                            ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                            : 'bg-gray-200 text-gray-500'
                        }`}>
                          {step}
                        </div>
                        {step < 4 && (
                          <div className={`w-16 h-1 mx-2 transition-all ${
                            currentStep > step ? 'bg-gradient-to-r from-indigo-600 to-purple-600' : 'bg-gray-200'
                          }`}></div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* 1단계: 아이템 선택 */}
                  {currentStep === 1 && (
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-8 border border-blue-200">
                      <h4 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                        <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white w-10 h-10 rounded-full flex items-center justify-center text-lg mr-4">1</span>
                        강화할 아이템을 선택하세요
                      </h4>
                      
                      {items.length === 0 ? (
                        <div className="text-center py-12">
                          <i className="ri-inbox-line text-6xl text-gray-300 mb-4"></i>
                          <p className="text-gray-500 text-lg">등록된 아이템이 없습니다.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
                          {items.map((item) => (
                            <div
                              key={item.id}
                              onClick={() => setSelectedItem(item)}
                              className={`cursor-pointer rounded-2xl border-3 p-6 text-center transition-all hover:shadow-xl transform hover:scale-105 ${
                                selectedItem?.id === item.id
                                  ? 'border-blue-500 bg-blue-50 shadow-xl scale-105'
                                  : 'border-gray-200 hover:border-blue-300 bg-white'
                              }`}
                            >
                              <img
                                src={item.image_url || `https://readdy.ai/api/search-image?query=fantasy%20game%20item%20$%7Bitem.name%7D%20equipment%20weapon%20armor%20magical&width=80&height=80&seq=${item.id}&orientation=squarish`}
                                alt={item.name}
                                className="w-16 h-16 mx-auto mb-3 rounded-xl object-cover"
                              />
                              <p className="font-bold text-gray-800 text-sm">{item.name}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {selectedItem && (
                        <div className="mt-8 flex justify-end">
                          <button
                            onClick={nextStep}
                            className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-8 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105"
                          >
                            다음 단계
                            <i className="ri-arrow-right-line ml-2"></i>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2단계: 설정 방식 및 최대 레벨 */}
                  {currentStep === 2 && (
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-8 border border-green-200">
                      <h4 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                        <span className="bg-gradient-to-r from-green-600 to-emerald-600 text-white w-10 h-10 rounded-full flex items-center justify-center text-lg mr-4">2</span>
                        강화 설정 방식을 선택하세요
                      </h4>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                        <div
                          onClick={() => setSettingMode('auto')}
                          className={`cursor-pointer rounded-2xl border-3 p-8 transition-all hover:shadow-xl ${
                            settingMode === 'auto'
                              ? 'border-green-500 bg-green-50 shadow-xl'
                              : 'border-gray-200 hover:border-green-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center mb-4">
                            <i className="ri-magic-line text-3xl text-green-600 mr-4"></i>
                            <h5 className="text-xl font-bold text-gray-800">자동 설정</h5>
                          </div>
                          <p className="text-gray-600 mb-4">레벨별 성공률과 비용이 자동으로 계산됩니다.</p>
                          <div className="text-sm text-green-600 bg-green-100 p-3 rounded-lg">
                            ✓ 빠른 설정<br/>
                            ✓ 균형잡힌 난이도<br/>
                            ✓ 초보자 추천
                          </div>
                        </div>
                        
                        <div
                          onClick={() => setSettingMode('manual')}
                          className={`cursor-pointer rounded-2xl border-3 p-8 transition-all hover:shadow-xl ${
                            settingMode === 'manual'
                              ? 'border-green-500 bg-green-50 shadow-xl'
                              : 'border-gray-200 hover:border-green-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center mb-4">
                            <i className="ri-settings-3-line text-3xl text-green-600 mr-4"></i>
                            <h5 className="text-xl font-bold text-gray-800">수동 설정</h5>
                          </div>
                          <p className="text-gray-600 mb-4">레벨별 성공률과 재료를 직접 설정합니다.</p>
                          <div className="text-sm text-green-600 bg-green-100 p-3 rounded-lg">
                            ✓ 세밀한 조정<br/>
                            ✓ 재료별 개수/확률 설정<br/>
                            ✓ 고급 사용자 추천
                          </div>
                        </div>
                      </div>

                      <div className="bg-white rounded-xl p-6 border border-gray-200">
                        <label className="block text-lg font-bold text-gray-800 mb-3">최대 강화 레벨</label>
                        <div className="flex items-center space-x-4">
                          <input
                            type="range"
                            min="5"
                            max="20"
                            value={maxLevel}
                            onChange={(e) => setMaxLevel(parseInt(e.target.value))}
                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                          />
                          <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-4 py-2 rounded-lg font-bold text-lg min-w-[80px] text-center">
                            +{maxLevel}
                          </div>
                        </div>
                        <p className="text-sm text-gray-500 mt-2">권장: 10~15 레벨 (너무 높으면 게임 밸런스가 깨질 수 있습니다)</p>
                      </div>

                      <div className="mt-8 flex justify-between">
                        <button
                          onClick={prevStep}
                          className="bg-gray-500 text-white px-8 py-3 rounded-xl hover:bg-gray-600 transition-all"
                        >
                          <i className="ri-arrow-left-line mr-2"></i>
                          이전 단계
                        </button>
                        <button
                          onClick={nextStep}
                          className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-8 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105"
                        >
                          다음 단계
                          <i className="ri-arrow-right-line ml-2"></i>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3단계: 허용 재료 선택 */}
                  {currentStep === 3 && (
                    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-8 border border-purple-200">
                      <h4 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                        <span className="bg-gradient-to-r from-purple-600 to-pink-600 text-white w-10 h-10 rounded-full flex items-center justify-center text-lg mr-4">3</span>
                        강화에 사용할 재료를 선택하세요
                      </h4>
                      
                      {materials.length === 0 ? (
                        <div className="text-center py-12">
                          <i className="ri-flask-line text-6xl text-gray-300 mb-4"></i>
                          <p className="text-gray-500 text-lg mb-6">등록된 강화재료가 없습니다.</p>
                          <button
                            onClick={() => setActiveTab('materials')}
                            className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-6 py-3 rounded-xl hover:shadow-lg transition-all"
                          >
                            <i className="ri-add-line mr-2"></i>
                            강화재료 추가하기
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6 mb-8">
                            {materials.map((material) => (
                              <div
                                key={material.id}
                                onClick={() => {
                                  const newSelected = selectedMaterials.includes(material.id)
                                    ? selectedMaterials.filter(id => id !== material.id)
                                    : [...selectedMaterials, material.id];
                                  setSelectedMaterials(newSelected);
                                }}
                                className={`cursor-pointer rounded-2xl border-3 p-6 text-center transition-all hover:shadow-xl transform hover:scale-105 ${
                                  selectedMaterials.includes(material.id)
                                    ? 'border-purple-500 bg-purple-50 shadow-xl scale-105'
                                    : 'border-gray-200 hover:border-purple-300 bg-white'
                                }`}
                              >
                                <img
                                  src={material.image_url}
                                  alt={material.name}
                                  className="w-16 h-16 mx-auto mb-3 rounded-xl object-cover"
                                />
                                <p className="font-bold text-gray-800 text-sm mb-1">{material.name}</p>
                                <p className="text-xs text-purple-600 font-medium">기본 +{material.success_rate_bonus}%</p>
                                {selectedMaterials.includes(material.id) && (
                                  <div className="mt-2">
                                    <i className="ri-check-line text-purple-600 text-xl"></i>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="bg-white rounded-xl p-6 border border-gray-200">
                            <h5 className="font-bold text-gray-800 mb-3">선택된 재료 ({selectedMaterials.length}개)</h5>
                            {selectedMaterials.length === 0 ? (
                              <p className="text-gray-500">재료를 선택해주세요.</p>
                            ) : (
                              <div className="flex flex-wrap gap-3">
                                {selectedMaterials.map(materialId => {
                                  const material = materials.find(m => m.id === materialId);
                                  return (
                                    <div key={materialId} className="flex items-center bg-purple-100 px-3 py-2 rounded-lg">
                                      <img
                                        src={material?.image_url}
                                        alt={material?.name}
                                        className="w-6 h-6 rounded mr-2"
                                      />
                                      <span className="text-sm font-medium">{material?.name}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      {selectedMaterials.length > 0 && (
                        <div className="mt-8 flex justify-between">
                          <button
                            onClick={prevStep}
                            className="bg-gray-500 text-white px-8 py-3 rounded-xl hover:bg-gray-600 transition-all"
                          >
                            <i className="ri-arrow-left-line mr-2"></i>
                            이전 단계
                          </button>
                          <button
                            onClick={nextStep}
                            className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-8 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105"
                          >
                            다음 단계
                            <i className="ri-arrow-right-line ml-2"></i>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4단계: 상세 설정 */}
                  {currentStep === 4 && (
                    <div className="space-y-8">
                      {/* 추가 옵션 */}
                      <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-2xl p-8 border border-orange-200">
                        <h4 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                          <span className="bg-gradient-to-r from-orange-600 to-red-600 text-white w-10 h-10 rounded-full flex items-center justify-center text-lg mr-4">4</span>
                          추가 옵션 설정
                        </h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="bg-white rounded-xl p-6 border border-gray-200">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="text-lg font-bold text-gray-800 mb-2">🛡️ 보호 주문서 사용</h5>
                                <p className="text-gray-600">실패 시 아이템 파괴를 방지합니다</p>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={protectionScrollEnabled}
                                  onChange={(e) => setProtectionScrollEnabled(e.target.checked)}
                                  className="sr-only peer"
                                />
                                <div className="w-14 h-8 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-orange-300 rounded-full peer peer-checked:after:translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-7 after:w-7 after:transition-all peer-checked:bg-orange-600"></div>
                              </label>
                            </div>
                          </div>
                          
                          <div className="bg-white rounded-xl p-6 border border-gray-200">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="text-lg font-bold text-gray-800 mb-2">⬇️ 레벨 하락 허용</h5>
                                <p className="text-gray-600">실패 시 강화 레벨이 감소할 수 있습니다</p>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={levelDownEnabled}
                                  onChange={(e) => setLevelDownEnabled(e.target.checked)}
                                  className="sr-only peer"
                                />
                                <div className="w-14 h-8 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-red-300 rounded-full peer peer-checked:after:translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-7 after:w-7 after:transition-all peer-checked:bg-red-600"></div>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 수동 설정 모드일 때 레벨별 상세 설정 */}
                      {settingMode === 'manual' && customLevels.length > 0 && (
                        <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl p-8 border border-indigo-200">
                          <h4 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                            <i className="ri-settings-line text-indigo-600 mr-3 text-2xl"></i>
                            레벨별 상세 설정
                          </h4>
                          
                          <div className="bg-white rounded-xl overflow-hidden shadow-lg">
                            <div className="overflow-x-auto">
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white">
                                    <th className="px-6 py-4 text-left font-bold">레벨</th>
                                    <th className="px-6 py-4 text-left font-bold">기본 성공률</th>
                                    <th className="px-6 py-4 text-left font-bold">파괴율</th>
                                    <th className="px-6 py-4 text-left font-bold">골드 비용</th>
                                    {selectedMaterials.map(materialId => {
                                      const material = materials.find(m => m.id === materialId);
                                      return (
                                        <th key={materialId} className="px-6 py-4 text-left font-bold min-w-[250px]">
                                          <div className="flex items-center">
                                            <img
                                              src={material?.image_url}
                                              alt={material?.name}
                                              className="w-8 h-8 rounded-lg mr-3"
                                            />
                                            <div>
                                              <div className="font-bold">{material?.name}</div>
                                              <div className="text-xs text-blue-200">기본 +{material?.success_rate_bonus}%</div>
                                            </div>
                                          </div>
                                        </th>
                                      );
                                    })}
                                    <th className="px-6 py-4 text-left font-bold">최종 성공률</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {customLevels.map((level, levelIndex) => (
                                    <tr key={level.level} className={levelIndex % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                                      <td className="px-6 py-4">
                                        <span className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-3 py-1 rounded-lg font-bold">
                                          +{level.level}
                                        </span>
                                      </td>
                                      <td className="px-6 py-4">
                                        <input
                                          type="number"
                                          min="10"
                                          max="95"
                                          value={level.baseSuccessRate}
                                          onChange={(e) => updateLevelSetting(levelIndex, 'baseSuccessRate', parseInt(e.target.value) || 10)}
                                          className="w-20 px-3 py-2 border border-gray-300 rounded-lg text-center font-medium focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <span className="ml-1 text-gray-500">%</span>
                                      </td>
                                      <td className="px-6 py-4">
                                        <input
                                          type="number"
                                          min="0"
                                          max="50"
                                          value={level.destructionRate}
                                          onChange={(e) => updateLevelSetting(levelIndex, 'destructionRate', parseInt(e.target.value) || 0)}
                                          className="w-20 px-3 py-2 border border-gray-300 rounded-lg text-center font-medium focus:ring-2 focus:ring-red-5"
                                        />
                                        <span className="ml-1 text-gray-500">%</span>
                                      </td>
                                      <td className="px-6 py-4">
                                        <input
                                          type="number"
                                          min="0"
                                          step="100"
                                          value={level.goldCost}
                                          onChange={(e) => updateLevelSetting(levelIndex, 'goldCost', parseInt(e.target.value) || 0)}
                                          className="w-28 px-3 py-2 border border-gray-300 rounded-lg text-center font-medium focus:ring-2 focus:ring-yellow-500"
                                        />
                                        <span className="ml-1 text-gray-500">G</span>
                                      </td>
                                      {level.materials.map((materialReq, materialIndex) => {
                                        const material = materials.find(m => m.id === materialReq.materialId);
                                        return (
                                          <td key={materialReq.materialId} className="px-6 py-4">
                                            <div className="space-y-3">
                                              <div className="bg-gray-100 rounded-lg p-3">
                                                <div className="flex items-center justify-between mb-2">
                                                  <span className="text-sm font-medium text-gray-700">필요 개수</span>
                                                  <input
                                                    type="number"
                                                    min="0"
                                                    max="99"
                                                    value={materialReq.count}
                                                    onChange={(e) => updateMaterialRequirement(levelIndex, materialIndex, 'count', parseInt(e.target.value) || 0)}
                                                    className="w-16 px-2 py-1 border border-gray-300 rounded text-center text-sm font-bold focus:ring-2 focus:ring-purple-500"
                                                  />
                                                </div>
                                                <div className="flex items-center justify-between">
                                                  <span className="text-sm font-medium text-gray-700">부가 확률</span>
                                                  <div className="flex items-center">
                                                    <input
                                                      type="number"
                                                      min="0"
                                                      max="50"
                                                      value={materialReq.bonusRate}
                                                      onChange={(e) => updateMaterialRequirement(levelIndex, materialIndex, 'bonusRate', parseInt(e.target.value) || 0)}
                                                      className="w-16 px-2 py-1 border border-gray-300 rounded text-center text-sm font-bold focus:ring-2 focus:ring-green-500"
                                                    />
                                                    <span className="ml-1 text-xs text-gray-500">%</span>
                                                  </div>
                                                </div>
                                              </div>
                                              <div className="text-xs text-center">
                                                <span className="text-gray-500">총 보너스: </span>
                                                <span className="font-bold text-green-600">
                                                  +{((material?.success_rate_bonus || 0) + materialReq.bonusRate) * materialReq.count}%
                                                </span>
                                              </div>
                                            </div>
                                          </td>
                                        );
                                      })}
                                      <td className="px-6 py-4">
                                        <div className="text-center">
                                          <div className="text-2xl font-bold text-green-600 mb-1">
                                            {calculateFinalSuccessRate(level).toFixed(1)}%
                                          </div>
                                          <div className="text-xs text-gray-500">
                                            기본 {level.baseSuccessRate}% + 재료 보너스
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 설정 완료 */}
                      <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-8 border border-green-200">
                        <h4 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                          <i className="ri-check-line text-green-600 mr-3 text-2xl"></i>
                          설정 완료
                        </h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                          <div className="bg-white rounded-xl p-6 border border-gray-200 text-center">
                            <img
                              src={selectedItem?.image_url || `https://readdy.ai/api/search-image?query=fantasy%20game%20item%20$%7BselectedItem%3F.name%7D%20equipment%20weapon%20armor%20magical&width=64&height=64&seq=${selectedItem?.id}&orientation=squarish`}
                              alt={selectedItem?.name}
                              className="w-16 h-16 mx-auto mb-3 rounded-xl object-cover"
                            />
                            <h5 className="font-bold text-gray-800">{selectedItem?.name}</h5>
                            <p className="text-sm text-gray-500">강화 대상 아이템</p>
                          </div>
                          
                          <div className="bg-white rounded-xl p-6 border border-gray-200 text-center">
                            <div className="text-3xl font-bold text-indigo-600 mb-2">+{maxLevel}</div>
                            <h5 className="font-bold text-gray-800">최대 레벨</h5>
                            <p className="text-sm text-gray-500">{settingMode === 'auto' ? '자동 설정' : '수동 설정'}</p>
                          </div>
                          
                          <div className="bg-white rounded-xl p-6 border border-gray-200 text-center">
                            <div className="text-3xl font-bold text-purple-600 mb-2">{selectedMaterials.length}</div>
                            <h5 className="font-bold text-gray-800">허용 재료</h5>
                            <p className="text-sm text-gray-500">강화 재료 종류</p>
                          </div>
                        </div>

                        <div className="flex justify-between">
                          <button
                            onClick={prevStep}
                            className="bg-gray-500 text-white px-8 py-3 rounded-xl hover:bg-gray-600 transition-all"
                          >
                            <i className="ri-arrow-left-line mr-2"></i>
                            이전 단계
                          </button>
                          <div className="space-x-4">
                            <button
                              onClick={resetAddForm}
                              className="bg-gray-300 text-gray-700 px-8 py-3 rounded-xl hover:bg-gray-400 transition-all"
                            >
                              <i className="ri-refresh-line mr-2"></i>
                              초기화
                            </button>
                            <button
                              onClick={saveEnhancementSetting}
                              className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-8 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105"
                            >
                              <i className="ri-save-line mr-2"></i>
                              강화 설정 저장
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 강화재료 관리 탭 */}
              {activeTab === 'materials' && (
                <div className="space-y-8">
                  <div className="flex justify-between items-center">
                    <h3 className="text-2xl font-bold text-gray-800">강화재료 관리</h3>
                    <span className="bg-gradient-to-r from-purple-100 to-pink-100 text-purple-800 px-4 py-2 rounded-lg font-medium">
                      총 {materials.length}개 재료
                    </span>
                  </div>

                  {/* 새 재료 추가 */}
                  <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-8 border border-green-200">
                    <h4 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
                      <i className="ri-add-circle-line text-green-600 mr-3 text-2xl"></i>
                      새 강화재료 추가
                    </h4>
                    
                    {/* 재료 생성 방식 선택 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                      <div
                        onClick={() => setMaterialCreationMode('new')}
                        className={`cursor-pointer rounded-2xl border-3 p-6 transition-all hover:shadow-xl ${
                          materialCreationMode === 'new'
                            ? 'border-green-500 bg-green-50 shadow-xl'
                            : 'border-gray-200 hover:border-green-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center mb-4">
                          <i className="ri-add-box-line text-3xl text-green-600 mr-4"></i>
                          <h5 className="text-xl font-bold text-gray-800">새 재료 생성</h5>
                        </div>
                        <p className="text-gray-600 mb-4">완전히 새로운 강화재료를 만듭니다.</p>
                        <div className="text-sm text-green-600 bg-green-100 p-3 rounded-lg">
                          ✓ 커스텀 이름과 이미지<br/>
                          ✓ 원하는 성공률 보너스 설정<br/>
                          ✓ 독창적인 재료 생성
                        </div>
                      </div>
                      
                      <div
                        onClick={() => setMaterialCreationMode('existing')}
                        className={`cursor-pointer rounded-2xl border-3 p-6 transition-all hover:shadow-xl ${
                          materialCreationMode === 'existing'
                            ? 'border-green-500 bg-green-50 shadow-xl'
                            : 'border-gray-200 hover:border-green-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center mb-4">
                          <i className="ri-archive-line text-3xl text-green-600 mr-4"></i>
                          <h5 className="text-xl font-bold text-gray-800">기존 아이템 활용</h5>
                        </div>
                        <p className="text-gray-600 mb-4">등록된 아이템을 강화재료로 변환합니다.</p>
                        <div className="text-sm text-green-600 bg-green-100 p-3 rounded-lg">
                          ✓ 기존 아이템 이름과 이미지 유지<br/>
                          ✓ 성공률 보너스만 설정<br/>
                          ✓ 빠른 재료 등록
                        </div>
                      </div>
                    </div>

                    {materialCreationMode === 'new' ? (
                      /* 새 재료 생성 폼 */
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-3">재료 이름</label>
                          <input
                            type="text"
                            value={newMaterial.name}
                            onChange={(e) => setNewMaterial({ ...newMaterial, name: e.target.value })}
                            placeholder="예: 마법의 강화석"
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-lg"
                          />
                        </div>
                        
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-3">기본 성공률 보너스 (%)</label>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={newMaterial.successRateBonus}
                            onChange={(e) => setNewMaterial({ ...newMaterial, successRateBonus: parseInt(e.target.value) || 1 })}
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-lg"
                          />
                        </div>
                        
                        <div className="flex items-end">
                          <button
                            onClick={addMaterial}
                            disabled={!newMaterial.name.trim()}
                            className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                          >
                            <i className="ri-add-line mr-2"></i>
                            재료 추가
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* 기존 아이템 선택 폼 */
                      <div className="space-y-6">
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-3">강화재료로 사용할 아이템 선택</label>
                          {items.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                              <i className="ri-inbox-line text-6xl text-gray-300 mb-4"></i>
                              <p className="text-gray-500 text-lg">등록된 아이템이 없습니다.</p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 max-h-80 overflow-y-auto bg-white rounded-xl border border-gray-200 p-4">
                              {items.map((item) => (
                                <div
                                  key={item.id}
                                  onClick={() => setSelectedExistingItem(item)}
                                  className={`cursor-pointer rounded-xl border-2 p-4 text-center transition-all hover:shadow-lg transform hover:scale-105 ${
                                    selectedExistingItem?.id === item.id
                                      ? 'border-green-500 bg-green-50 shadow-lg scale-105'
                                      : 'border-gray-200 hover:border-green-300 bg-white'
                                  }`}
                                >
                                  <img
                                    src={item.image_url || `https://readdy.ai/api/search-image?query=fantasy%20game%20item%20$%7Bitem.name%7D%20equipment%20weapon%20armor%20magical&width=64&height=64&seq=${item.id}&orientation=squarish`}
                                    alt={item.name}
                                    className="w-12 h-12 mx-auto mb-2 rounded-lg object-cover"
                                  />
                                  <p className="font-medium text-gray-800 text-xs">{item.name}</p>
                                  {selectedExistingItem?.id === item.id && (
                                    <div className="mt-2">
                                      <i className="ri-check-line text-green-600 text-lg"></i>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {selectedExistingItem && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-white rounded-xl p-6 border border-gray-200">
                              <h5 className="text-lg font-bold text-gray-800 mb-4">선택된 아이템</h5>
                              <div className="flex items-center space-x-4">
                                <img
                                  src={selectedExistingItem.image_url || `https://readdy.ai/api/search-image?query=fantasy%20game%20item%20$%7BselectedExistingItem.name%7D%20equipment%20weapon%20armor%20magical&width=64&height=64&seq=${selectedExistingItem.id}&orientation=squarish`}
                                  alt={selectedExistingItem.name}
                                  className="w-16 h-16 rounded-xl object-cover border-2 border-green-200"
                                />
                                <div>
                                  <p className="font-bold text-gray-800 text-lg">{selectedExistingItem.name}</p>
                                  <p className="text-sm text-gray-500">이 아이템이 강화재료로 등록됩니다</p>
                                </div>
                              </div>
                            </div>

                            <div className="bg-white rounded-xl p-6 border border-gray-200">
                              <label className="block text-sm font-bold text-gray-700 mb-3">기본 성공률 보너스 (%)</label>
                              <input
                                type="number"
                                min="1"
                                max="50"
                                value={newMaterial.successRateBonus}
                                onChange={(e) => setNewMaterial({ ...newMaterial, successRateBonus: parseInt(e.target.value) || 1 })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-lg"
                              />
                              <p className="text-sm text-gray-500 mt-2">이 아이템을 강화재료로 사용할 때의 성공률 보너스</p>
                            </div>
                          </div>
                        )}

                        {selectedExistingItem && (
                          <div className="flex justify-end">
                            <button
                              onClick={addMaterial}
                              className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-8 py-3 rounded-xl hover:shadow-lg transition-all transform hover:scale-105"
                            >
                              <i className="ri-add-line mr-2"></i>
                              강화재료로 등록
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 재료 목록 */}
                  <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-lg">
                    <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-8 py-6">
                      <h4 className="text-xl font-bold">등록된 강화재료</h4>
                    </div>
                    
                    {materials.length === 0 ? (
                      <div className="text-center py-20">
                        <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center">
                          <i className="ri-flask-line text-4xl text-purple-600"></i>
                        </div>
                        <h4 className="text-xl font-bold text-gray-800 mb-2">강화재료가 없습니다</h4>
                        <p className="text-gray-500">첫 번째 강화재료를 추가해보세요!</p>
                      </div>
                    ) : (
                      <div className="p-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {materials.map((material) => (
                            <div key={material.id} className="bg-gradient-to-br from-white to-gray-50 rounded-2xl p-6 border border-gray-200 shadow-lg hover:shadow-xl transition-all transform hover:scale-105">
                              <div className="flex items-center justify-between mb-4">
                                <img
                                  src={material.image_url}
                                  alt={material.name}
                                  className="w-16 h-16 rounded-xl object-cover border-2 border-purple-200"
                                />
                                <button
                                  onClick={() => deleteMaterial(material.id)}
                                  className="text-red-500 hover:text-red-700 transition-colors p-2 hover:bg-red-50 rounded-lg"
                                >
                                  <i className="ri-delete-bin-line text-xl"></i>
                                </button>
                              </div>
                              <h5 className="text-lg font-bold text-gray-800 mb-2">{material.name}</h5>
                              <div className="bg-gradient-to-r from-green-100 to-emerald-100 px-3 py-2 rounded-lg">
                                <p className="text-sm font-bold text-green-700">
                                  기본 보너스: +{material.success_rate_bonus}%
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default EnhancementSystemModal;
