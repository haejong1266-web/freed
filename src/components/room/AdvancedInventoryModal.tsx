
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity?: string;
  rarity_color?: string;
  level?: number;
  is_enhanceable?: boolean;
  max_enhancement?: number;
  category_id?: string;
  max_stack?: number;
}

interface InventoryItem {
  id: string;
  item_id: string;
  quantity: number;
  enhancement_level: number;
  received_at: string;
  name?: string;
  image_url?: string;
  rarity?: string;
  rarity_color?: string;
}

interface AdvancedInventoryModalProps {
  roomId: string;
  participants: Participant[];
  onClose: () => void;
}

// 전체 인벤토리 보기 모달 컴포넌트
interface FullInventoryModalProps {
  participant: Participant;
  inventory: InventoryItem[];
  currency: number;
  onClose: () => void;
  onRefresh: () => void;
}

const FullInventoryModal = ({ participant, inventory, currency, onClose, onRefresh }: FullInventoryModalProps) => {
  const [filterType, setFilterType] = useState<'all' | 'enhanced' | 'normal'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'enhancement' | 'quantity' | 'rarity' | 'time'>('name');
  const [searchTerm, setSearchTerm] = useState('');

  // 필터링된 인벤토리
  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.name?.toLowerCase().includes(searchTerm.toLowerCase()) || false;
    const matchesFilter = (() => {
      switch (filterType) {
        case 'enhanced':
          return item.enhancement_level > 0;
        case 'normal':
          return item.enhancement_level === 0;
        default:
          return true;
      }
    })();
    return matchesSearch && matchesFilter;
  });

  // 정렬된 인벤토리
  const sortedInventory = [...filteredInventory].sort((a, b) => {
    switch (sortBy) {
      case 'enhancement':
        return b.enhancement_level - a.enhancement_level;
      case 'quantity':
        return b.quantity - a.quantity;
      case 'time':
        return new Date(b.received_at).getTime() - new Date(a.received_at).getTime();
      case 'rarity':
        return (a.rarity || '').localeCompare(b.rarity || '');
      default:
        return (a.name || '').localeCompare(b.name || '');
    }
  });

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-700 px-8 py-6 text-white">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border-4 border-white/30 shadow-lg">
                {participant.profile_image ? (
                  <img 
                    src={participant.profile_image} 
                    alt={participant.nickname}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center">
                    <i className="ri-user-line text-2xl text-white"></i>
                  </div>
                )}
              </div>
              <div>
                <h2 className="text-2xl font-bold flex items-center">
                  <i className="ri-treasure-map-line mr-3"></i>
                  {participant.nickname}의 전체 인벤토리
                </h2>
                <p className="text-indigo-100 text-sm mt-1">모든 보유 아이템을 확인하고 관리하세요</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white text-3xl font-bold transition-colors hover:bg-white/10 rounded-full w-12 h-12 flex items-center justify-center"
              type="button"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* 통계 대시보드 */}
          <div className="bg-gradient-to-r from-gray-50 to-slate-50 p-6 border-b border-gray-200">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-yellow-50 to-amber-50 border border-yellow-200 rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-amber-600 rounded-full flex items-center justify-center mx-auto mb-2">
                  <i className="ri-coins-line text-white text-xl"></i>
                </div>
                <div className="text-2xl font-bold text-yellow-600">{currency.toLocaleString()}</div>
                <div className="text-sm text-yellow-700">보유 골드</div>
              </div>
              
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center mx-auto mb-2">
                  <i className="ri-box-3-line text-white text-xl"></i>
                </div>
                <div className="text-2xl font-bold text-blue-600">{inventory.length}</div>
                <div className="text-sm text-blue-700">총 아이템 종류</div>
              </div>
              
              <div className="bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200 rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-violet-600 rounded-full flex items-center justify-center mx-auto mb-2">
                  <i className="ri-magic-line text-white text-xl"></i>
                </div>
                <div className="text-2xl font-bold text-purple-600">
                  {inventory.filter(item => item.enhancement_level > 0).length}
                </div>
                <div className="text-sm text-purple-700">강화된 아이템</div>
              </div>

              <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                  <i className="ri-stack-line text-white text-xl"></i>
                </div>
                <div className="text-2xl font-bold text-green-600">
                  {inventory.reduce((sum, item) => sum + item.quantity, 0)}
                </div>
                <div className="text-sm text-green-700">총 아이템 개수</div>
              </div>
            </div>
          </div>

          {/* 검색 및 필터 */}
          <div className="bg-white p-6 border-b border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* 검색 */}
              <div className="flex items-center space-x-4 flex-1 min-w-0">
                <div className="relative flex-1 max-w-md">
                  <i className="ri-search-line absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="아이템 이름으로 검색..."
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* 필터 */}
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <i className="ri-filter-line text-gray-600"></i>
                  <span className="text-sm font-medium text-gray-700">필터:</span>
                </div>
                <div className="flex space-x-2">
                  <button 
                    onClick={() => setFilterType('all')}
                    className={`px-3 py-1 border rounded-lg text-sm transition-colors ${
                      filterType === 'all' 
                        ? 'bg-indigo-500 text-white border-indigo-500' 
                        : 'bg-white border-gray-300 hover:bg-indigo-50 hover:border-indigo-300'
                    }`} 
                    type="button"
                  >
                    전체 ({inventory.length})
                  </button>
                  <button 
                    onClick={() => setFilterType('enhanced')}
                    className={`px-3 py-1 border rounded-lg text-sm transition-colors ${
                      filterType === 'enhanced' 
                        ? 'bg-purple-500 text-white border-purple-500' 
                        : 'bg-white border-gray-300 hover:bg-purple-50 hover:border-purple-300'
                    }`} 
                    type="button"
                  >
                    강화됨 ({inventory.filter(item => item.enhancement_level > 0).length})
                  </button>
                  <button 
                    onClick={() => setFilterType('normal')}
                    className={`px-3 py-1 border rounded-lg text-sm transition-colors ${
                      filterType === 'normal' 
                        ? 'bg-blue-500 text-white border-blue-500' 
                        : 'bg-white border-gray-300 hover:bg-blue-50 hover:border-blue-300'
                    }`} 
                    type="button"
                  >
                    일반 ({inventory.filter(item => item.enhancement_level === 0).length})
                  </button>
                </div>
              </div>

              {/* 정렬 */}
              <div className="flex items-center space-x-2">
                <i className="ri-sort-desc text-gray-600"></i>
                <span className="text-sm font-medium text-gray-700">정렬:</span>
                <select 
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="px-3 py-1 bg-white border border-gray-300 rounded-lg text-sm pr-8"
                >
                  <option value="name">이름순</option>
                  <option value="enhancement">강화 레벨순</option>
                  <option value="quantity">수량순</option>
                  <option value="rarity">등급순</option>
                  <option value="time">획득 시간순</option>
                </select>
              </div>
            </div>
          </div>

          {/* 아이템 그리드 */}
          <div className="p-6">
            {sortedInventory.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
                  <i className="ri-search-line text-4xl text-gray-400"></i>
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">
                  {searchTerm ? '검색 결과가 없습니다' : '해당 조건의 아이템이 없습니다'}
                </h3>
                <p className="text-gray-500">
                  {searchTerm ? '다른 검색어를 시도해보세요' : '다른 필터를 선택해보세요'}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-gray-800 flex items-center">
                    <i className="ri-grid-line mr-2"></i>
                    아이템 목록 ({sortedInventory.length}개)
                  </h3>
                  <div className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                    총 {sortedInventory.reduce((sum, item) => sum + item.quantity, 0)}개 보유
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {sortedInventory.map((item, index) => (
                    <div key={`${item.item_id}-${item.enhancement_level}-${index}`} className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-xl transition-all duration-300 hover:border-indigo-300 group hover:transform hover:scale-105">
                      {/* 아이템 이미지 */}
                      <div className="relative mb-3">
                        <img
                          src={item.image_url || `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28item.name%20%7C%7C%20item%29%7D%20game%20icon&width=80&height=80&seq=${index}&orientation=squarish`}
                          alt={item.name}
                          className="w-full h-20 object-cover rounded-lg border-2 border-gray-200 group-hover:border-indigo-300 transition-colors"
                        />
                        {item.enhancement_level > 0 && (
                          <div className="absolute -top-2 -right-2 w-6 h-6 bg-gradient-to-br from-purple-500 to-violet-600 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-lg">
                            +{item.enhancement_level}
                          </div>
                        )}
                      </div>

                      {/* 아이템 정보 */}
                      <div className="space-y-2">
                        <h4 className="font-bold text-gray-800 text-sm truncate" title={item.name}>
                          {item.name}
                        </h4>
                        
                        {/* 등급 및 강화 레벨 */}
                        <div className="flex flex-wrap gap-1">
                          {item.rarity && (
                            <span
                              className="text-xs font-bold px-2 py-1 rounded-full text-white"
                              style={{ backgroundColor: item.rarity_color || '#6B7280' }}
                            >
                              {item.rarity}
                            </span>
                          )}
                          {item.enhancement_level > 0 && (
                            <span className="text-xs font-bold px-2 py-1 rounded-full bg-gradient-to-r from-purple-500 to-violet-600 text-white">
                              +{item.enhancement_level}
                            </span>
                          )}
                        </div>

                        {/* 수량 및 획득 시간 */}
                        <div className="bg-gray-50 rounded-lg p-2 space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-gray-500">수량</span>
                            <span className="text-sm font-bold text-gray-800">{item.quantity}개</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-gray-500">획득</span>
                            <span className="text-xs text-gray-600">
                              {new Date(item.received_at).toLocaleDateString('ko-KR', {
                                month: 'short',
                                day: 'numeric'
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 페이지 정보 */}
                {sortedInventory.length > 0 && (
                  <div className="text-center mt-8">
                    <div className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-gray-100 to-slate-100 rounded-lg text-sm text-gray-600 border border-gray-200">
                      <i className="ri-information-line mr-2"></i>
                      총 {sortedInventory.length}개의 아이템이 표시되었습니다
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
          <div className="flex justify-between items-center">
            <button
              onClick={onRefresh}
              className="px-4 py-2 bg-gradient-to-r from-teal-500 to-green-600 text-white rounded-lg font-medium hover:from-teal-600 hover:to-green-700 flex items-center space-x-2 transition-all"
              type="button"
            >
              <i className="ri-refresh-line"></i>
              <span>새로고침</span>
            </button>
            <button
              onClick={onClose}
              className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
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

const AdvancedInventoryModal = ({
  roomId,
  participants,
  onClose,
}: AdvancedInventoryModalProps) => {
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [participantInventory, setParticipantInventory] = useState<InventoryItem[]>([]);
  const [participantCurrency, setParticipantCurrency] = useState(0);
  const [items, setItems] = useState<RoomItem[]>([]);
  const [showGiveItemForm, setShowGiveItemForm] = useState(false);
  const [showFullInventory, setShowFullInventory] = useState(false);
  const [giveItemData, setGiveItemData] = useState({
    item_id: '',
    quantity: 1,
    enhancement_level: 0,
  });
  const [filterType, setFilterType] = useState<'all' | 'enhanced' | 'normal'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'enhancement' | 'quantity' | 'rarity' | 'time'>('name');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchItems();
  }, [roomId]);

  useEffect(() => {
    if (selectedParticipant) {
      fetchParticipantInventory(selectedParticipant.id);
    }
  }, [selectedParticipant]);

  const fetchItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const fetchParticipantInventory = async (participantId: string) => {
    try {
      setLoading(true);
      
      // 인벤토리 데이터 가져오기
      const { data: inventoryData, error: inventoryError } = await supabase
        .from('participant_inventory')
        .select(`
          *,
          room_items(name, image_url, rarity, rarity_color, description)
        `)
        .eq('participant_id', participantId);

      if (inventoryError) throw inventoryError;

      // 화폐 데이터 가져오기
      const { data: currencyData, error: currencyError } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', participantId)
        .single();

      if (currencyError && currencyError.code !== 'PGRST116') {
        throw currencyError;
      }

      // 인벤토리 데이터 가공
      const processedInventory = inventoryData?.map(item => ({
        ...item,
        name: item.room_items?.name || '알 수 없는 아이템',
        image_url: item.room_items?.image_url || '',
        rarity: item.room_items?.rarity || '',
        rarity_color: item.room_items?.rarity_color || '#6B7280',
        description: item.room_items?.description || ''
      })) || [];

      setParticipantInventory(processedInventory);
      setParticipantCurrency(currencyData?.amount || 0);
    } catch (error) {
      console.error('참가자 인벤토리 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const giveItemToParticipant = async () => {
    if (!selectedParticipant || !giveItemData.item_id) {
      alert('참가자와 아이템을 선택해주세요.');
      return;
    }

    try {
      setLoading(true);
      
      // 기존 인벤토리 확인
      const { data: existingItem, error: checkError } = await supabase
        .from('participant_inventory')
        .select('*')
        .eq('participant_id', selectedParticipant.id)
        .eq('item_id', giveItemData.item_id)
        .eq('enhancement_level', giveItemData.enhancement_level)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingItem) {
        // 기존 아이템 수량 업데이트
        const { error } = await supabase
          .from('participant_inventory')
          .update({
            quantity: existingItem.quantity + giveItemData.quantity
          })
          .eq('id', existingItem.id);

        if (error) throw error;
      } else {
        // 새 아이템 추가
        const { error } = await supabase
          .from('participant_inventory')
          .insert({
            participant_id: selectedParticipant.id,
            item_id: giveItemData.item_id,
            quantity: giveItemData.quantity,
            enhancement_level: giveItemData.enhancement_level,
          });

        if (error) throw error;
      }

      alert('아이템이 지급되었습니다!');
      setShowGiveItemForm(false);
      setGiveItemData({
        item_id: '',
        quantity: 1,
        enhancement_level: 0,
      });
      fetchParticipantInventory(selectedParticipant.id);
    } catch (error) {
      console.error('아이템 지급 실패:', error);
      alert('아이템 지급에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const removeItemFromParticipant = async (itemId: string, enhancementLevel: number) => {
    if (!selectedParticipant) return;

    const confirmed = confirm('이 아이템을 제거하시겠습니까?');
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('participant_inventory')
        .delete()
        .eq('participant_id', selectedParticipant.id)
        .eq('item_id', itemId)
        .eq('enhancement_level', enhancementLevel);

      if (error) throw error;

      alert('아이템이 제거되었습니다.');
      fetchParticipantInventory(selectedParticipant.id);
    } catch (error) {
      console.error('아이템 제거 실패:', error);
      alert('아이템 제거에 실패했습니다.');
    }
  };

  // 필터링된 인벤토리
  const filteredInventory = participantInventory.filter(item => {
    switch (filterType) {
      case 'enhanced':
        return item.enhancement_level > 0;
      case 'normal':
        return item.enhancement_level === 0;
      default:
        return true;
    }
  });

  // 정렬된 인벤토리
  const sortedInventory = [...filteredInventory].sort((a, b) => {
    switch (sortBy) {
      case 'enhancement':
        return b.enhancement_level - a.enhancement_level;
      case 'quantity':
        return b.quantity - a.quantity;
      case 'time':
        return new Date(b.received_at).getTime() - new Date(a.received_at).getTime();
      case 'rarity':
        return (a.rarity || '').localeCompare(b.rarity || '');
      default:
        return (a.name || '').localeCompare(b.name || '');
    }
  });

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl max-h-[90vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="bg-gradient-to-r from-teal-600 to-green-700 px-6 py-4 text-white">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold flex items-center">
                <i className="ri-treasure-map-line mr-3"></i>
                고급 인벤토리 관리
              </h2>
              <button
                onClick={onClose}
                className="text-white/80 hover:text-white text-2xl font-bold transition-colors"
                type="button"
              >
                ×
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* 참가자 선택 - 카드 형태로 개선 */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
                <h4 className="font-bold text-gray-800 flex items-center">
                  <i className="ri-team-line mr-2"></i>
                  참가자 선택
                  <span className="ml-2 px-3 py-1 bg-teal-100 text-teal-800 rounded-full text-sm font-medium">
                    {participants.length}명
                  </span>
                </h4>
              </div>

              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {participants.map((participant) => (
                    <div 
                      key={participant.id}
                      onClick={() => setSelectedParticipant(participant)}
                      className={`border rounded-xl p-4 cursor-pointer transition-all duration-300 hover:shadow-xl transform hover:scale-105 ${
                        selectedParticipant?.id === participant.id 
                          ? 'border-teal-500 bg-gradient-to-br from-teal-50 to-green-50 shadow-xl ring-2 ring-teal-200' 
                          : 'border-gray-200 hover:border-teal-300 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex flex-col items-center space-y-3">
                        <div className="relative">
                          {participant.profile_image ? (
                            <img 
                              src={participant.profile_image} 
                              alt={participant.nickname}
                              className="w-16 h-16 rounded-full object-cover border-4 border-white shadow-lg"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center border-4 border-white shadow-lg">
                              <i className="ri-user-line text-2xl text-white"></i>
                            </div>
                          )}
                          {selectedParticipant?.id === participant.id && (
                            <div className="absolute -top-1 -right-1 w-6 h-6 bg-teal-500 rounded-full flex items-center justify-center shadow-lg">
                              <i className="ri-check-line text-white text-sm"></i>
                            </div>
                          )}
                        </div>
                        <div className="text-center">
                          <h5 className="font-bold text-gray-800 text-lg">{participant.nickname}</h5>
                          <div className="flex items-center justify-center space-x-2 mt-1">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              participant.is_banned 
                                ? 'bg-red-100 text-red-700' 
                                : 'bg-green-100 text-green-700'
                            }`}>
                              {participant.is_banned ? '차단됨' : '활성'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 선택된 참가자의 인벤토리 표시 */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-gray-800 flex items-center">
                    <i className="ri-treasure-map-line mr-2"></i>
                    {selectedParticipant ? `${selectedParticipant.nickname}의 인벤토리` : '인벤토리 상세 보기'}
                  </h4>
                  {selectedParticipant && (
                    <div className="flex space-x-2">
                      <button
                        onClick={() => setShowFullInventory(true)}
                        className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-lg font-medium hover:from-indigo-600 hover:to-purple-700 flex items-center space-x-2 transition-all duration-300 hover:shadow-lg"
                        type="button"
                      >
                        <i className="ri-fullscreen-line"></i>
                        <span>인벤토리 전체보기</span>
                      </button>
                      <button
                        onClick={() => setShowGiveItemForm(true)}
                        className="px-4 py-2 bg-gradient-to-r from-teal-500 to-green-600 text-white rounded-lg font-medium hover:from-teal-600 hover:to-green-700 flex items-center space-x-2 transition-all duration-300 hover:shadow-lg"
                        type="button"
                      >
                        <i className="ri-gift-line"></i>
                        <span>아이템 지급</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6">
                {!selectedParticipant ? (
                  <div className="text-center py-16">
                    <div className="w-24 h-24 bg-gradient-to-br from-teal-100 to-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                      <i className="ri-treasure-map-line text-4xl text-teal-600"></i>
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">참가자를 선택해주세요</h3>
                    <p className="text-gray-500 text-lg">위에서 참가자를 클릭하면 인벤토리를 확인할 수 있습니다.</p>
                    <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg max-w-md mx-auto">
                      <p className="text-blue-700 text-sm font-medium">💡 고급 인벤토리 관리 기능</p>
                      <ul className="text-blue-600 text-xs mt-2 space-y-1 text-left">
                        <li>• 참가자별 보유 아이템 전체 확인</li>
                        <li>• 골드 및 강화 아이템 통계</li>
                        <li>• 아이템 지급 및 제거</li>
                        <li>• 강화 레벨별 아이템 관리</li>
                        <li>• 모든 아이템 개별 표시</li>
                        <li>• 실시간 필터링 및 정렬</li>
                        <li>• 상세한 아이템 정보 표시</li>
                        <li>• 인벤토리 전체보기 모드</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 골드 및 통계 정보 - 4개 카드로 분리 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                      <div className="bg-gradient-to-br from-yellow-50 to-amber-50 border border-yellow-200 rounded-xl p-4 hover:shadow-lg transition-all duration-300">
                        <div className="flex items-center space-x-3">
                          <div className="w-14 h-14 bg-gradient-to-br from-yellow-500 to-amber-600 rounded-full flex items-center justify-center shadow-lg">
                            <i className="ri-coins-line text-white text-2xl"></i>
                          </div>
                          <div>
                            <h5 className="font-bold text-yellow-800 text-sm">보유 골드</h5>
                            <p className="text-2xl font-bold text-yellow-600">{participantCurrency.toLocaleString()}</p>
                            <p className="text-xs text-yellow-500">Gold</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 hover:shadow-lg transition-all duration-300">
                        <div className="flex items-center space-x-3">
                          <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-lg">
                            <i className="ri-box-3-line text-white text-2xl"></i>
                          </div>
                          <div>
                            <h5 className="font-bold text-blue-800 text-sm">총 아이템</h5>
                            <p className="text-2xl font-bold text-blue-600">{participantInventory.length}</p>
                            <p className="text-xs text-blue-500">종류</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200 rounded-xl p-4 hover:shadow-lg transition-all duration-300">
                        <div className="flex items-center space-x-3">
                          <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-violet-600 rounded-full flex items-center justify-center shadow-lg">
                            <i className="ri-magic-line text-white text-2xl"></i>
                          </div>
                          <div>
                            <h5 className="font-bold text-purple-800 text-sm">강화 아이템</h5>
                            <p className="text-2xl font-bold text-purple-600">
                              {participantInventory.filter(item => item.enhancement_level > 0).length}
                            </p>
                            <p className="text-xs text-purple-500">개</p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4 hover:shadow-lg transition-all duration-300">
                        <div className="flex items-center space-x-3">
                          <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center shadow-lg">
                            <i className="ri-stack-line text-white text-2xl"></i>
                          </div>
                          <div>
                            <h5 className="font-bold text-green-800 text-sm">총 수량</h5>
                            <p className="text-2xl font-bold text-green-600">
                              {participantInventory.reduce((sum, item) => sum + item.quantity, 0)}
                            </p>
                            <p className="text-xs text-green-500">개</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {participantInventory.length === 0 ? (
                      <div className="text-center py-16">
                        <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
                          <i className="ri-inbox-line text-4xl text-gray-400"></i>
                        </div>
                        <h3 className="text-xl font-bold text-gray-800 mb-2">인벤토리가 비어있습니다</h3>
                        <p className="text-gray-500 text-lg mb-6">아이템을 지급해서 인벤토리를 채워보세요!</p>
                        <button
                          onClick={() => setShowGiveItemForm(true)}
                          className="px-8 py-4 bg-gradient-to-r from-teal-500 to-green-600 text-white rounded-xl font-bold hover:from-teal-600 hover:to-green-700 flex items-center space-x-3 mx-auto transition-all duration-300 hover:shadow-lg transform hover:scale-105"
                          type="button"
                        >
                          <i className="ri-gift-line text-xl"></i>
                          <span>첫 아이템 지급하기</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* 인벤토리 필터 및 정렬 */}
                        <div className="bg-gradient-to-r from-gray-50 to-slate-50 rounded-xl p-4 mb-6 border border-gray-200">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center space-x-4">
                              <div className="flex items-center space-x-2">
                                <i className="ri-filter-line text-gray-600"></i>
                                <span className="text-sm font-medium text-gray-700">필터:</span>
                              </div>
                              <div className="flex space-x-2">
                                <button 
                                  onClick={() => setFilterType('all')}
                                  className={`px-3 py-1 border rounded-lg text-sm transition-colors shadow-sm ${
                                    filterType === 'all' 
                                      ? 'bg-teal-500 text-white border-teal-500' 
                                      : 'bg-white border-gray-300 hover:bg-teal-50 hover:border-teal-300'
                                  }`} 
                                  type="button"
                                >
                                  전체 ({participantInventory.length})
                                </button>
                                <button 
                                  onClick={() => setFilterType('enhanced')}
                                  className={`px-3 py-1 border rounded-lg text-sm transition-colors shadow-sm ${
                                    filterType === 'enhanced' 
                                      ? 'bg-purple-500 text-white border-purple-500' 
                                      : 'bg-white border-gray-300 hover:bg-purple-50 hover:border-purple-300'
                                  }`} 
                                  type="button"
                                >
                                  강화됨 ({participantInventory.filter(item => item.enhancement_level > 0).length})
                                </button>
                                <button 
                                  onClick={() => setFilterType('normal')}
                                  className={`px-3 py-1 border rounded-lg text-sm transition-colors shadow-sm ${
                                    filterType === 'normal' 
                                      ? 'bg-blue-500 text-white border-blue-500' 
                                      : 'bg-white border-gray-300 hover:bg-blue-50 hover:border-blue-300'
                                  }`} 
                                  type="button"
                                >
                                  일반 ({participantInventory.filter(item => item.enhancement_level === 0).length})
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <i className="ri-sort-desc text-gray-600"></i>
                              <span className="text-sm font-medium text-gray-700">정렬:</span>
                              <select 
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as any)}
                                className="px-3 py-1 bg-white border border-gray-300 rounded-lg text-sm pr-8 shadow-sm hover:border-gray-400 transition-colors"
                              >
                                <option value="name">이름순</option>
                                <option value="enhancement">강화 레벨순</option>
                                <option value="quantity">수량순</option>
                                <option value="rarity">등급순</option>
                                <option value="time">획득 시간순</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        {/* 전체 인벤토리 그리드 - 모든 아이템 표시 */}
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h5 className="text-lg font-bold text-gray-800 flex items-center">
                              <i className="ri-grid-line mr-2"></i>
                              아이템 목록 ({sortedInventory.length}개)
                            </h5>
                            <div className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                              총 {sortedInventory.reduce((sum, item) => sum + item.quantity, 0)}개 보유
                            </div>
                          </div>
                          
                          {loading ? (
                            <div className="text-center py-8">
                              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
                              <p className="mt-2 text-gray-500">로딩 중...</p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                              {sortedInventory.map((item, index) => (
                                <div key={`${item.item_id}-${item.enhancement_level}-${index}`} className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-xl transition-all duration-300 hover:border-teal-300 group hover:transform hover:scale-105">
                                  {/* 아이템 헤더 */}
                                  <div className="flex items-start space-x-3 mb-3">
                                    <div className="relative flex-shrink-0">
                                      <img
                                        src={item.image_url || `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28item.name%20%7C%7C%20item%29%7D%20game%20icon&width=64&height=64&seq=${index}&orientation=squarish`}
                                        alt={item.name}
                                        className="w-16 h-16 object-cover rounded-xl border-2 border-gray-200 group-hover:border-teal-300 transition-colors shadow-md"
                                      />
                                      {item.enhancement_level > 0 && (
                                        <div className="absolute -top-2 -right-2 w-6 h-6 bg-gradient-to-br from-purple-500 to-violet-600 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-lg">
                                          +{item.enhancement_level}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <h6 className="font-bold text-gray-800 text-sm truncate">
                                        {item.name}
                                      </h6>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {item.rarity && (
                                          <span
                                            className="text-xs font-bold px-2 py-1 rounded-full text-white shadow-sm"
                                            style={{ backgroundColor: item.rarity_color || '#6B7280' }}
                                          >
                                            {item.rarity}
                                          </span>
                                        )}
                                        {item.enhancement_level > 0 && (
                                          <span className="text-xs font-bold px-2 py-1 rounded-full bg-gradient-to-r from-purple-500 to-violet-600 text-white shadow-sm">
                                            +{item.enhancement_level}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  
                                  {/* 아이템 상세 정보 */}
                                  <div className="space-y-2 mb-3">
                                    <div className="bg-gradient-to-r from-gray-50 to-slate-50 rounded-lg p-3 border border-gray-100">
                                      <div className="grid grid-cols-2 gap-3 text-center">
                                        <div>
                                          <div className="text-lg font-bold text-teal-600">{item.quantity}</div>
                                          <div className="text-xs text-gray-500">수량</div>
                                        </div>
                                        <div>
                                          <div className="text-lg font-bold text-purple-600">
                                            {item.enhancement_level > 0 ? `+${item.enhancement_level}` : '0'}
                                          </div>
                                          <div className="text-xs text-gray-500">강화</div>
                                        </div>
                                      </div>
                                    </div>
                                    
                                    {/* 획득 시간 */}
                                    <div className="flex items-center justify-between text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded">
                                      <span className="flex items-center">
                                        <i className="ri-time-line mr-1"></i>
                                        획득:
                                      </span>
                                      <span>{new Date(item.received_at).toLocaleDateString('ko-KR', {
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })}</span>
                                    </div>
                                  </div>
                                  
                                  {/* 액션 버튼 */}
                                  <div className="flex space-x-1">
                                    <button
                                      onClick={() => {
                                        setGiveItemData({
                                          item_id: item.item_id,
                                          quantity: 1,
                                          enhancement_level: item.enhancement_level
                                        });
                                        setShowGiveItemForm(true);
                                      }}
                                      className="flex-1 px-2 py-1 bg-gradient-to-r from-teal-500 to-green-600 text-white rounded-lg text-xs font-medium hover:from-teal-600 hover:to-green-700 flex items-center justify-center space-x-1 transition-all duration-300 hover:shadow-lg"
                                      type="button"
                                    >
                                      <i className="ri-add-line"></i>
                                      <span>추가</span>
                                    </button>
                                    <button
                                      onClick={() => removeItemFromParticipant(item.item_id, item.enhancement_level)}
                                      className="flex-1 px-2 py-1 bg-gradient-to-r from-red-500 to-pink-600 text-white rounded-lg text-xs font-medium hover:from-red-600 hover:to-pink-700 flex items-center justify-center space-x-1 transition-all duration-300 hover:shadow-lg"
                                      type="button"
                                    >
                                      <i className="ri-delete-bin-line"></i>
                                      <span>제거</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          
                          {/* 페이지네이션 또는 더보기 버튼 (필요시) */}
                          {sortedInventory.length > 20 && (
                            <div className="text-center mt-6">
                              <div className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-gray-100 to-slate-100 rounded-lg text-sm text-gray-600 border border-gray-200">
                                <i className="ri-information-line mr-2"></i>
                                총 {sortedInventory.length}개의 아이템이 모두 표시되었습니다
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 아이템 지급 폼 - 2열 레이아웃으로 개선 */}
          {showGiveItemForm && selectedParticipant && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <div className="bg-gradient-to-r from-teal-500 to-green-600 px-8 py-6 rounded-t-2xl">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xl font-bold text-white flex items-center">
                      <i className="ri-gift-line mr-3 text-2xl"></i>
                      {selectedParticipant.nickname}에게 아이템 지급
                    </h3>
                    <button
                      onClick={() => {
                        setShowGiveItemForm(false);
                        setGiveItemData({
                          item_id: '',
                          quantity: 1,
                          enhancement_level: 0,
                        });
                      }}
                      className="text-white/80 hover:text-white text-2xl font-bold transition-colors"
                      type="button"
                    >
                      ×
                    </button>
                  </div>
                </div>

                <div className="p-8">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* 왼쪽: 아이템 선택 및 설정 */}
                    <div className="space-y-6">
                      {/* 아이템 선택 */}
                      <div className="space-y-4">
                        <label className="block text-lg font-bold text-gray-700">
                          <i className="ri-box-3-line mr-2"></i>
                          지급할 아이템 선택 *
                        </label>
                        <select
                          value={giveItemData.item_id}
                          onChange={(e) => setGiveItemData({ ...giveItemData, item_id: e.target.value })}
                          className="w-full px-4 py-4 border-2 border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 pr-8"
                        >
                          <option value="">아이템을 선택해주세요</option>
                          {items.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} {item.rarity && `(${item.rarity})`}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 수량 및 강화 레벨 */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-4">
                          <label className="block text-lg font-bold text-gray-700">
                            <i className="ri-stack-line mr-2"></i>
                            지급 수량
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              value={giveItemData.quantity}
                              onChange={(e) => setGiveItemData({ ...giveItemData, quantity: Math.max(1, parseInt(e.target.value) || 1) })}
                              min="1"
                              max="999"
                              className="w-full px-4 py-4 border-2 border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                            />
                            <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                              개
                            </div>
                          </div>
                        </div>
                        <div className="space-y-4">
                          <label className="block text-lg font-bold text-gray-700">
                            <i className="ri-magic-line mr-2"></i>
                            강화 레벨
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              value={giveItemData.enhancement_level}
                              onChange={(e) => setGiveItemData({ ...giveItemData, enhancement_level: Math.max(0, Math.min(50, parseInt(e.target.value) || 0)) })}
                              min="0"
                              max="50"
                              className="w-full px-4 py-4 border-2 border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                            />
                            <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                              +
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 오른쪽: 선택된 아이템 미리보기 */}
                    <div className="space-y-6">
                      {/* 선택된 아이템 미리보기 */}
                      {giveItemData.item_id && (
                        <div className="bg-gradient-to-br from-gray-50 to-slate-50 rounded-xl border border-gray-200 p-6">
                          <h6 className="font-bold text-gray-800 mb-4 flex items-center text-lg">
                            <i className="ri-eye-line mr-2"></i>
                            선택된 아이템
                          </h6>
                          {(() => {
                            const selectedItem = items.find(item => item.id === giveItemData.item_id);
                            return selectedItem ? (
                              <div className="flex items-center space-x-4">
                                <img 
                                  src={selectedItem.image_url} 
                                  alt={selectedItem.name}
                                  className="w-20 h-20 object-cover rounded-xl border-2 border-gray-300 shadow-md"
                                />
                                <div className="flex-1">
                                  <h6 className="font-bold text-gray-800 text-xl">{selectedItem.name}</h6>
                                  <p className="text-sm text-gray-600 mt-1">{selectedItem.description}</p>
                                  {selectedItem.rarity && (
                                    <span
                                      className="text-sm font-bold px-3 py-1 rounded-full text-white mt-2 inline-block"
                                      style={{ backgroundColor: selectedItem.rarity_color || '#6B7280' }}
                                    >
                                      {selectedItem.rarity}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : null;
                          })()}
                        </div>
                      )}

                      {/* 지급 미리보기 */}
                      {giveItemData.item_id && (
                        <div className="bg-gradient-to-br from-teal-50 to-green-50 border-2 border-teal-200 rounded-xl p-6">
                          <h6 className="font-bold text-teal-800 mb-4 flex items-center text-lg">
                            <i className="ri-gift-2-line mr-2"></i>
                            지급 미리보기
                          </h6>
                          <div className="grid grid-cols-1 gap-4 text-center">
                            <div className="bg-white rounded-lg p-4 shadow-sm">
                              <div className="text-2xl font-bold text-teal-600">{items.find(item => item.id === giveItemData.item_id)?.name}</div>
                              <div className="text-sm text-gray-500">아이템</div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="bg-white rounded-lg p-4 shadow-sm">
                                <div className="text-2xl font-bold text-green-600">{giveItemData.quantity}개</div>
                                <div className="text-sm text-gray-500">수량</div>
                              </div>
                              <div className="bg-white rounded-lg p-4 shadow-sm">
                                <div className="text-2xl font-bold text-purple-600">
                                  {giveItemData.enhancement_level > 0 ? `+${giveItemData.enhancement_level}` : '일반'}
                                </div>
                                <div className="text-sm text-gray-500">강화 레벨</div>
                              </div>
                            </div>
                          </div>
                          <div className="mt-4 p-3 bg-teal-100 rounded-lg">
                            <p className="text-sm text-teal-700 font-medium">
                              💡 동일한 아이템과 강화 레벨이 이미 있다면 수량이 합산됩니다.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 버튼 */}
                  <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200 mt-8">
                    <button
                      onClick={() => {
                        setShowGiveItemForm(false);
                        setGiveItemData({
                          item_id: '',
                          quantity: 1,
                          enhancement_level: 0,
                        });
                      }}
                      className="px-8 py-4 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={giveItemToParticipant}
                      disabled={!giveItemData.item_id || loading}
                      className="px-10 py-4 bg-gradient-to-r from-teal-500 to-green-600 text-white rounded-xl font-bold hover:from-teal-600 hover:to-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center space-x-2 hover:shadow-lg"
                      type="button"
                    >
                      <i className="ri-gift-line text-xl"></i>
                      <span>{loading ? '지급 중...' : '지급하기'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 전체 인벤토리 모달 */}
      {showFullInventory && selectedParticipant && (
        <FullInventoryModal
          participant={selectedParticipant}
          inventory={participantInventory}
          currency={participantCurrency}
          onClose={() => setShowFullInventory(false)}
          onRefresh={() => fetchParticipantInventory(selectedParticipant.id)}
        />
      )}
    </>
  );
};

export default AdvancedInventoryModal;
