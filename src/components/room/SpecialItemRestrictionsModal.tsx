
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity: string;
  rarity_color: string;
}

interface SpecialItemRestriction {
  id: string;
  room_id: string;
  feature_name: string;
  required_item_ids: string[];
  condition_type: 'any' | 'all';
  is_active: boolean;
  created_at: string;
}

interface SpecialItemRestrictionsModalProps {
  roomId: string;
  onClose: () => void;
}

const SpecialItemRestrictionsModal = ({
  roomId,
  onClose,
}: SpecialItemRestrictionsModalProps) => {
  const [restrictions, setRestrictions] = useState<SpecialItemRestriction[]>([]);
  const [availableItems, setAvailableItems] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  // 기능별 제한 설정 상태
  const [featureRestrictions, setFeatureRestrictions] = useState<{
    [key: string]: {
      isActive: boolean;
      requiredItems: string[];
      conditionType: 'any' | 'all';
    };
  }>({});

  const features = [
    { id: 'item_enhancement', name: '아이템 강화', description: '아이템을 강화하는 기능' },
    { id: 'item_crafting', name: '아이템 조합', description: '아이템을 조합하는 기능' },
    { id: 'shop_access', name: '상점 접근', description: '상점에 접근하는 기능' },
    { id: 'item_trade', name: '아이템 거래', description: '다른 참가자와 아이템을 거래하는 기능' },
    { id: 'item_decompose', name: '아이템 분해', description: '아이템을 분해하는 기능' },
    { id: 'skill_access', name: '스킬 기능', description: '스킬을 사용하고 관리하는 기능' },
    { id: 'gacha_access', name: '뽑기 기능', description: '가챠를 이용하는 기능' },
    { id: 'attendance_check', name: '출석체크', description: '출석체크를 하는 기능' },
    { id: 'coupon_usage', name: '쿠폰 사용', description: '쿠폰을 사용하는 기능' }
  ];

  useEffect(() => {
    if (roomId && !initialized) {
      fetchInitialData();
    }
  }, [roomId, initialized]);

  const fetchInitialData = async () => {
    try {
      setError(null);
      
      // 제한 설정과 아이템을 동시에 로드
      const [restrictionsResult, itemsResult] = await Promise.all([
        supabase
          .from('special_item_restrictions')
          .select('*')
          .eq('room_id', roomId),
        supabase
          .from('room_items')
          .select('id, name, description, image_url, rarity, rarity_color')
          .eq('room_id', roomId)
          .order('name')
      ]);

      if (restrictionsResult.error) {
        console.error('제한 설정 로드 오류:', restrictionsResult.error);
        setError('제한 설정을 불러오는데 실패했습니다.');
        return;
      }

      if (itemsResult.error) {
        console.error('아이템 로드 오류:', itemsResult.error);
      }

      setRestrictions(restrictionsResult.data || []);
      setAvailableItems(itemsResult.data || []);

      // 기능별 제한 상태 초기화 - 한 번만 실행
      const restrictionMap: { [key: string]: any } = {};
      
      features.forEach(feature => {
        const restriction = restrictionsResult.data?.find(r => r.feature_name === feature.id);
        restrictionMap[feature.id] = {
          isActive: restriction?.is_active || false,
          requiredItems: restriction?.required_item_ids || [],
          conditionType: restriction?.condition_type || 'any',
        };
      });

      setFeatureRestrictions(restrictionMap);
      setInitialized(true);

    } catch (error) {
      console.error('초기 데이터 로드 실패:', error);
      setError('데이터를 불러오는데 실패했습니다.');
    }
  };

  const toggleFeatureActive = async (featureKey: string) => {
    if (loading) return;
    
    const currentRestriction = featureRestrictions[featureKey];
    const newIsActive = !currentRestriction.isActive;

    // 즉시 UI 업데이트 (낙관적 업데이트)
    setFeatureRestrictions(prev => ({
      ...prev,
      [featureKey]: {
        ...prev[featureKey],
        isActive: newIsActive
      }
    }));

    try {
      setLoading(true);
      setError(null);

      const existingRestriction = restrictions.find(r => r.feature_name === featureKey);

      if (existingRestriction) {
        // 기존 제한 업데이트
        const { data, error } = await supabase
          .from('special_item_restrictions')
          .update({ 
            is_active: newIsActive,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingRestriction.id)
          .eq('room_id', roomId)
          .select();

        if (error) {
          console.error('제한 업데이트 오류:', error);
          // 실패 시 원래 상태로 되돌리기
          setFeatureRestrictions(prev => ({
            ...prev,
            [featureKey]: {
              ...prev[featureKey],
              isActive: currentRestriction.isActive
            }
          }));
          throw new Error(`제한 설정 업데이트에 실패했습니다: ${error.message}`);
        }

        // 성공 시 restrictions 배열만 업데이트
        if (data && data[0]) {
          setRestrictions(prev => 
            prev.map(r => r.id === existingRestriction.id ? data[0] : r)
          );
        }
      } else if (newIsActive) {
        // 새 제한 생성 (활성화할 때만)
        const { data, error } = await supabase
          .from('special_item_restrictions')
          .insert({
            room_id: roomId,
            feature_name: featureKey,
            required_item_ids: [],
            condition_type: 'any',
            is_active: true,
          })
          .select();

        if (error) {
          console.error('제한 생성 오류:', error);
          // 실패 시 원래 상태로 되돌리기
          setFeatureRestrictions(prev => ({
            ...prev,
            [featureKey]: {
              ...prev[featureKey],
              isActive: currentRestriction.isActive
            }
          }));
          throw new Error(`새 제한 설정 생성에 실패했습니다: ${error.message}`);
        }

        // 성공 시 restrictions 배열에 추가
        if (data && data[0]) {
          setRestrictions(prev => [...prev, data[0]]);
        }
      }
      
    } catch (error) {
      console.error('제한 활성화/비활성화 실패:', error);
      setError(error instanceof Error ? error.message : '설정 변경에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const saveFeatureRestriction = async (featureKey: string) => {
    if (loading) return;
    
    const currentRestriction = featureRestrictions[featureKey];
    
    try {
      setLoading(true);
      setError(null);

      const existingRestriction = restrictions.find(r => r.feature_name === featureKey);

      if (existingRestriction) {
        // 기존 제한 업데이트
        const { data, error } = await supabase
          .from('special_item_restrictions')
          .update({ 
            required_item_ids: currentRestriction.requiredItems,
            condition_type: currentRestriction.conditionType,
            is_active: currentRestriction.isActive,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingRestriction.id)
          .eq('room_id', roomId)
          .select();

        if (error) {
          console.error('제한 업데이트 오류:', error);
          throw new Error(`제한 설정 저장에 실패했습니다: ${error.message}`);
        }

        // 성공 시 restrictions 배열 업데이트
        if (data && data[0]) {
          setRestrictions(prev => 
            prev.map(r => r.id === existingRestriction.id ? data[0] : r)
          );
        }
      } else {
        // 새 제한 생성
        const { data, error } = await supabase
          .from('special_item_restrictions')
          .insert({
            room_id: roomId,
            feature_name: featureKey,
            required_item_ids: currentRestriction.requiredItems,
            condition_type: currentRestriction.conditionType,
            is_active: true,
          })
          .select();

        if (error) {
          console.error('제한 생성 오류:', error);
          throw new Error(`새 제한 설정 생성에 실패했습니다: ${error.message}`);
        }

        // 성공 시 restrictions 배열에 추가 및 활성화
        if (data && data[0]) {
          setRestrictions(prev => [...prev, data[0]]);
          setFeatureRestrictions(prev => ({
            ...prev,
            [featureKey]: {
              ...prev[featureKey],
              isActive: true
            }
          }));
        }
      }

      alert('제한 설정이 저장되었습니다.');
      
    } catch (error) {
      console.error('제한 저장 실패:', error);
      setError(error instanceof Error ? error.message : '제한 설정 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const updateConditionType = (featureKey: string, conditionType: 'any' | 'all') => {
    setFeatureRestrictions(prev => ({
      ...prev,
      [featureKey]: {
        ...prev[featureKey],
        conditionType: conditionType
      }
    }));
  };

  const deleteRestriction = async (featureKey: string) => {
    if (!confirm('이 제한을 삭제하시겠습니까?')) return;
    if (loading) return;

    try {
      setLoading(true);
      setError(null);

      const existingRestriction = restrictions.find(r => r.feature_name === featureKey);
      if (existingRestriction) {
        const { error } = await supabase
          .from('special_item_restrictions')
          .delete()
          .eq('id', existingRestriction.id)
          .eq('room_id', roomId);

        if (error) {
          console.error('제한 삭제 오류:', error);
          throw new Error(`제한 삭제에 실패했습니다: ${error.message}`);
        }

        // 성공 시 restrictions 배열에서 제거
        setRestrictions(prev => prev.filter(r => r.id !== existingRestriction.id));
        
        // featureRestrictions에서도 비활성화
        setFeatureRestrictions(prev => ({
          ...prev,
          [featureKey]: {
            isActive: false,
            requiredItems: [],
            conditionType: 'any',
          }
        }));
      }

      alert('제한이 삭제되었습니다.');
      
    } catch (error) {
      console.error('제한 삭제 실패:', error);
      setError(error instanceof Error ? error.message : '제한 삭제에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleItemSelection = (featureKey: string, itemId: string, checked: boolean) => {
    const currentItems = featureRestrictions[featureKey]?.requiredItems || [];
    let newItems: string[];

    if (checked) {
      newItems = [...currentItems, itemId];
    } else {
      newItems = currentItems.filter(id => id !== itemId);
    }

    setFeatureRestrictions(prev => ({
      ...prev,
      [featureKey]: {
        ...prev[featureKey],
        requiredItems: newItems
      }
    }));
  };

  const clearError = () => {
    setError(null);
  };

  // 초기화되지 않았으면 로딩 표시
  if (!initialized) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8 shadow-2xl">
          <div className="flex items-center space-x-3">
            <i className="ri-loader-4-line animate-spin text-2xl text-blue-600"></i>
            <p className="text-lg font-medium">데이터를 불러오는 중...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-red-600 to-pink-700 px-6 py-4 text-white">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold flex items-center">
              <i className="ri-lock-line mr-3"></i>
              특수 아이템 제한 관리
            </h2>
            <button
              onClick={onClose}
              className="text-gray-300 hover:text-white text-2xl font-bold"
              type="button"
            >
              ×
            </button>
          </div>
          <p className="text-red-100 mt-2">
            특정 아이템을 보유해야만 기능을 사용할 수 있도록 제한을 설정합니다
          </p>
        </div>

        {/* 메인 컨텐츠 */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* 오류 메시지 */}
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex justify-between items-start">
                <div className="flex">
                  <i className="ri-error-warning-line text-red-500 mr-2 mt-0.5"></i>
                  <div>
                    <p className="text-red-800 font-medium">오류가 발생했습니다</p>
                    <p className="text-red-700 text-sm mt-1">{error}</p>
                  </div>
                </div>
                <button
                  onClick={clearError}
                  className="text-red-500 hover:text-red-700"
                  type="button"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
            </div>
          )}

          {/* 로딩 상태 */}
          {loading && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-blue-700 text-sm flex items-center">
                <i className="ri-loader-4-line animate-spin mr-2"></i>
                설정을 저장하고 있습니다...
              </p>
            </div>
          )}
          
          <div className="grid gap-6">
            {features.map(feature => {
              const restriction = featureRestrictions[feature.id] || {
                isActive: false,
                requiredItems: [],
                conditionType: 'any' as const,
              };

              return (
                <div
                  key={feature.id}
                  className={`border rounded-xl p-6 transition-all ${
                    restriction.isActive
                      ? 'border-red-300 bg-red-50'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  {/* 기능 헤더 */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        restriction.isActive ? 'bg-red-100' : 'bg-gray-100'
                      }`}>
                        <i className={`ri-tools-line text-lg ${
                          restriction.isActive ? 'text-red-600' : 'text-gray-500'
                        }`}></i>
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-800">{feature.name}</h3>
                        <p className="text-sm text-gray-500">
                          {restriction.isActive ? '제한 활성화됨' : '제한 없음'}
                        </p>
                      </div>
                    </div>

                    {/* 활성화 토글 */}
                    <div className="flex items-center space-x-3">
                      <button
                        onClick={() => toggleFeatureActive(feature.id)}
                        disabled={loading}
                        className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                          restriction.isActive ? 'bg-red-600' : 'bg-gray-200'
                        }`}
                        type="button"
                      >
                        <span
                          className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                            restriction.isActive ? 'translate-x-7' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      
                      {restriction.isActive && restriction.requiredItems.length > 0 && (
                        <button
                          onClick={() => deleteRestriction(feature.id)}
                          disabled={loading}
                          className="px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          type="button"
                        >
                          삭제
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 제한 설정 */}
                  {restriction.isActive && (
                    <div className="space-y-4">
                      {/* 조건 설정 */}
                      <div className="bg-white rounded-lg p-4 border border-red-200">
                        <h4 className="font-medium text-gray-800 mb-3">조건 설정</h4>
                        <div className="flex space-x-4">
                          <label className="flex items-center cursor-pointer">
                            <input
                              type="radio"
                              name={`condition-${feature.id}`}
                              checked={restriction.conditionType === 'any'}
                              onChange={() => updateConditionType(feature.id, 'any')}
                              disabled={loading}
                              className="w-5 h-5 text-red-600 border-gray-3 0focus:ring-red-500 mr-2"
                            />
                            <span className="text-sm font-medium">하나만 있으면 됨</span>
                          </label>
                          <label className="flex items-center cursor-pointer">
                            <input
                              type="radio"
                              name={`condition-${feature.id}`}
                              checked={restriction.conditionType === 'all'}
                              onChange={() => updateConditionType(feature.id, 'all')}
                              disabled={loading}
                              className="w-5 h-5 text-red-600 border-gray-300 focus:ring-red-500 mr-2"
                            />
                            <span className="text-sm font-medium">모두 있어야 함</span>
                          </label>
                        </div>
                      </div>

                      {/* 필요 아이템 선택 */}
                      <div className="bg-white rounded-lg p-4 border border-red-200">
                        <h4 className="font-medium text-gray-800 mb-3">
                          필요 아이템 선택 ({restriction.requiredItems.length}개 선택됨)
                        </h4>
                        
                        {availableItems.length === 0 ? (
                          <p className="text-gray-500 text-sm">사용 가능한 아이템이 없습니다.</p>
                        ) : (
                          <div className="max-h-48 overflow-y-auto space-y-2">
                            {availableItems.map(item => (
                              <label
                                key={item.id}
                                className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-lg cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={restriction.requiredItems.includes(item.id)}
                                  onChange={(e) => handleItemSelection(feature.id, item.id, e.target.checked)}
                                  disabled={loading}
                                  className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                                />
                                <img
                                  src={item.image_url}
                                  alt={item.name}
                                  className="w-8 h-8 rounded object-cover"
                                />
                                <div className="flex-1">
                                  <p className="font-medium text-sm">{item.name}</p>
                                  <p className="text-xs text-gray-5 0line-clamp-1">{item.description}</p>
                                </div>
                                <span
                                  className="px-2 py-1 rounded text-xs font-medium"
                                  style={{
                                    backgroundColor: item.rarity_color + '20',
                                    color: item.rarity_color,
                                  }}
                                >
                                  {item.rarity}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* 저장 버튼 */}
                      <div className="bg-white rounded-lg p-4 border border-red-200">
                        <button
                          onClick={() => saveFeatureRestriction(feature.id)}
                          disabled={loading}
                          className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                          type="button"
                        >
                          <i className="ri-save-line"></i>
                          <span>제한 설정 저장</span>
                        </button>
                      </div>

                      {/* 현재 설정 요약 */}
                      {restriction.requiredItems.length > 0 && (
                        <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                          <h4 className="font-medium text-red-800 mb-2">현재 설정</h4>
                          <p className="text-sm text-red-700">
                            {restriction.conditionType === 'any' ? '다음 아이템 중 하나라도' : '다음 모든 아이템을'} 
                            보유해야 {feature.name} 기능을 사용할 수 있습니다:
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {restriction.requiredItems.map(itemId => {
                              const item = availableItems.find(i => i.id === itemId);
                              return item ? (
                                <span
                                  key={itemId}
                                  className="inline-flex items-center space-x-1 bg-white px-2 py-1 rounded border border-red-300 text-sm"
                                >
                                  <img src={item.image_url} alt={item.name} className="w-4 h-4 rounded" />
                                  <span>{item.name}</span>
                                </span>
                              ) : null;
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 푸터 */}
        <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-600">
              활성화된 제한: {Object.values(featureRestrictions).filter(r => r.isActive).length}개
            </p>
            <button
              onClick={onClose}
              disabled={loading}
              className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              type="button"
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SpecialItemRestrictionsModal;
