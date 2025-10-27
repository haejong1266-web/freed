
import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface GachaPool {
  id: string;
  name: string;
  description: string;
  image_url: string;
  is_active: boolean;
  ticket_cost: number;
  currency_cost: number;
  max_pulls_per_day: number;
  ticket_item_id?: string;
  ticket_item_cost?: number;
  created_at: string;
}

interface GachaItem {
  id: string;
  pool_id: string;
  item_type: 'item' | 'skill' | 'currency';
  item_id: string;
  item_name: string;
  item_image: string;
  drop_rate: number;
  min_quantity: number;
  max_quantity: number;
  is_jackpot: boolean;
}

interface GachaTicket {
  id: string;
  participant_id: string;
  ticket_type: string;
  quantity: number;
  expires_at: string;
  room_participants: {
    nickname: string;
    profile_image: string;
  };
}

interface RoomItem {
  id: string;
  name: string;
  image_url: string;
  rarity: string;
  rarity_color: string;
  item_categories?: {
    name: string;
  };
}

interface RoomSkill {
  id: string;
  name: string;
  image_url: string;
}

interface GachaMultiResult {
  id: string;
  pool_id: string;
  name: string;
  description: string;
  is_active: boolean;
  bonus_chance: number;
  max_bonus_items: number;
  gacha_pools?: {
    name: string;
  };
}

interface GachaMultiResultItem {
  id: string;
  multi_result_id: string;
  item_type: 'item' | 'skill' | 'currency';
  item_id: string;
  item_name: string;
  item_image: string;
  min_quantity: number;
  max_quantity: number;
  is_guaranteed: boolean;
  drop_chance: number;
}

interface GachaManagerModalProps {
  roomId: string;
  participants: Participant[];
  onClose: () => void;
}

// 아이템 선택 모달 컴포넌트
const ItemSelectionModal = ({
  isOpen,
  onClose,
  onSelect,
  roomItems,
  roomSkills,
  title = "아이템 선택",
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (type: 'item' | 'skill' | 'currency', id: string, name: string, image: string) => void;
  roomItems: RoomItem[];
  roomSkills: RoomSkill[];
  title?: string;
}) => {
  const [selectedType, setSelectedType] = useState<'item' | 'skill' | 'currency'>('item');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filteredItems = roomItems.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredSkills = roomSkills.filter(skill =>
    skill.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-70 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-bold">{title}</h3>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>
        </div>

        <div className="p-4">
          {/* 타입 선택 */}
          <div className="flex space-x-2 mb-4">
            <button
              onClick={() => setSelectedType('item')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                selectedType === 'item'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              type="button"
            >
              <i className="ri-package-line mr-1"></i>
              아이템
            </button>
            <button
              onClick={() => setSelectedType('skill')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                selectedType === 'skill'
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              type="button"
            >
              <i className="ri-magic-line mr-1"></i>
              스킬
            </button>
            <button
              onClick={() => {
                onSelect(
                  'currency',
                  'currency',
                  '화폐',
                  'https://readdy.ai/api/search-image?query=gold%20coins%20currency%20money%20with%20clean%20background%20modern%20design&width=64&height=64&seq=currency-icon&orientation=squarish',
                );
                onClose();
              }}
              className="px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm bg-yellow-600 text-white hover:bg-yellow-700"
              type="button"
            >
              <i className="ri-coins-line mr-1"></i>
              화폐 추가
            </button>
          </div>

          {/* 검색 */}
          {selectedType !== 'currency' && (
            <div className="mb-4">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={`${selectedType === 'item' ? '아이템' : '스킬'} 검색...`}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
              />
            </div>
          )}

          {/* 아이템/스킬 목록 */}
          <div className="max-h-96 overflow-y-auto">
            {selectedType === 'item' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredItems.map(item => (
                  <div
                    key={item.id}
                    onClick={() => {
                      onSelect('item', item.id, item.name, item.image_url);
                      onClose();
                    }}
                    className="border border-gray-200 rounded-lg p-3 hover:bg-blue-50 hover:border-blue-300 cursor-pointer transition-colors"
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-12 h-12 mx-auto rounded object-cover mb-2"
                      onError={e => {
                        const target = e.target as HTMLImageElement;
                        target.src =
                          'https://readdy.ai/api/search-image?query=default%20item%20icon%20game&width=48&height=48&seq=default-item&orientation=squarish';
                      }}
                    />
                    <p className="text-xs font-medium text-center truncate">{item.name}</p>
                    <p className="text-xs text-gray-500 text-center">{item.rarity}</p>
                  </div>
                ))}
              </div>
            )}

            {selectedType === 'skill' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredSkills.map(skill => (
                  <div
                    key={skill.id}
                    onClick={() => {
                      onSelect('skill', skill.id, skill.name, skill.image_url);
                      onClose();
                    }}
                    className="border border-gray-200 rounded-lg p-3 hover:bg-purple-50 hover:border-purple-300 cursor-pointer transition-colors"
                  >
                    <img
                      src={skill.image_url}
                      alt={skill.name}
                      className="w-12 h-12 mx-auto rounded object-cover mb-2"
                      onError={e => {
                        const target = e.target as HTMLImageElement;
                        target.src =
                          'https://readdy.ai/api/search-image?query=default%20skill%20icon%20magic&width=48&height=48&seq=default-skill&orientation=squarish';
                      }}
                    />
                    <p className="text-xs font-medium text-center truncate">{skill.name}</p>
                  </div>
                ))}
              </div>
            )}

            {selectedType === 'item' && filteredItems.length === 0 && (
              <div className="text-center py-8">
                <i className="ri-package-line text-4xl text-gray-300 mb-2 block"></i>
                <p className="text-gray-600">검색된 아이템이 없습니다.</p>
              </div>
            )}

            {selectedType === 'skill' && filteredSkills.length === 0 && (
              <div className="text-center py-8">
                <i className="ri-magic-line text-4xl text-gray-300 mb-2 block"></i>
                <p className="text-gray-600">검색된 스킬이 없습니다.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface MultiGachaItem {
  itemId: string;
  itemName: string;
  dropRate: number;
  isGuaranteed: boolean;
  minQuantity: number;
  maxQuantity: number;
  isJackpot: boolean;
}

const GachaManagerModal = ({
  roomId,
  participants,
  onClose,
}: GachaManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<'pools' | 'items' | 'tickets'>('pools');
  const [gachaPools, setGachaPools] = useState<GachaPool[]>([]);
  const [gachaItems, setGachaItems] = useState<GachaItem[]>([]);
  const [gachaTickets, setGachaTickets] = useState<GachaTicket[]>([]);
  const [gachaMultiResults, setGachaMultiResults] = useState<GachaMultiResult[]>([]);
  const [loading, setLoading] = useState(false);

  // 뽑기 풀 생성/수정 관련 상태
  const [showPoolForm, setShowPoolForm] = useState(false);
  const [editingPool, setEditingPool] = useState<GachaPool | null>(null);
  const [poolName, setPoolName] = useState('');
  const [poolDescription, setPoolDescription] = useState('');
  const [poolImage, setPoolImage] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [ticketCost, setTicketCost] = useState(1);
  const [currencyCost, setCurrencyCost] = useState(0);
  const [maxPullsPerDay, setMaxPullsPerDay] = useState(0);
  const [ticketItemId, setTicketItemId] = useState('');
  const [ticketItemCost, setTicketItemCost] = useState(1);

  // 뽑기 아이템 관리 관련 상태
  const [showItemForm, setShowItemForm] = useState(false);
  const [showBulkItemForm, setShowBulkItemForm] = useState(false);
  const [showBulkAddForm, setShowBulkAddForm] = useState(false);
  const [showEditItemForm, setShowEditItemForm] = useState(false);
  const [showMultiGachaForm, setShowMultiGachaForm] = useState(false);
  const [editingGachaItem, setEditingGachaItem] = useState<GachaItem | null>(null);
  const [selectedPool, setSelectedPool] = useState<GachaPool | null>(null);
  const [selectedPoolForView, setSelectedPoolForView] = useState<string>('all');
  const [itemType, setItemType] = useState<'item' | 'skill' | 'currency'>('item');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [dropRate, setDropRate] = useState(10);
  const [minQuantity, setMinQuantity] = useState(1);
  const [maxQuantity, setMaxQuantity] = useState(1);
  const [isJackpot, setIsJackpot] = useState(false);

  // 멀티 뽑기 관련 상태
  const [multiGachaName, setMultiGachaName] = useState('');
  const [multiGachaDescription, setMultiGachaDescription] = useState('');
  const [multiGachaBonusChance, setMultiGachaBonusChance] = useState(10);
  const [multiGachaMaxBonus, setMultiGachaMaxBonus] = useState(1);
  const [multiGachaItems, setMultiGachaItems] = useState<MultiGachaItem[]>([]);

  // 일괄 추가된 아이템 목록
  const [bulkItems, setBulkItems] = useState<{
    id: string;
    type: 'item' | 'skill' | 'currency';
    name: string;
    image: string;
    dropRate: number;
    minQuantity: number;
    maxQuantity: number;
    isJackpot: boolean;
  }[]>([]);

  // 아이템 선택 모달 상태
  const [showItemSelectionModal, setShowItemSelectionModal] = useState(false);
  const [showMultiItemSelectionModal, setShowMultiItemSelectionModal] = useState(false);

  // 아이템/스킬 목록
  const [roomItems, setRoomItems] = useState<RoomItem[]>([]);
  const [roomSkills, setRoomSkills] = useState<RoomSkill[]>([]);

  // 티켓 지급 관련 상태
  const [showTicketForm, setShowTicketForm] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState('');
  const [ticketType, setTicketType] = useState('basic');
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [ticketExpires, setTicketExpires] = useState('');

  // 새로운 아이템 추가 상태
  const [selectedItem, setSelectedItem] = useState('');
  const [newGachaItem, setNewGachaItem] = useState({
    dropRate: 10,
    minQuantity: 1,
    maxQuantity: 1,
    isGuaranteed: false,
    isJackpot: false
  });

  // 멀티 뽑기 생성 상태
  const [newMultiGacha, setNewMultiGacha] = useState({
    name: '',
    description: '',
    cost: 100,
    currencyType: 'gold'
  });

  // 멀티 아이템 선택 상태
  const [selectedMultiItem, setSelectedMultiItem] = useState('');

  // 사용 가능한 아이템 목록 (아이템 + 스킬 + 화폐)
  const availableItems = [
    ...roomItems.map(item => ({ id: item.id, name: item.name, type: 'item' as const })),
    ...roomSkills.map(skill => ({ id: skill.id, name: skill.name, type: 'skill' as const })),
    { id: 'currency', name: '화폐', type: 'currency' as const }
  ];

  // 필터링된 뽑기 아이템 목록
  const filteredGachaItems = gachaItems.filter(item => {
    if (selectedPoolForView === 'all') return true;
    return item.pool_id === selectedPoolForView;
  });

  // 뿌리기 효과
  const fetchGachaPools = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('gacha_pools')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setGachaPools(data || []);
    } catch (error) {
      console.error('가챠 풀 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchGachaItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('gacha_items')
        .select(`
          *,
          gacha_pools (
            name
          )
        `)
        .eq('room_id', roomId)
        .order('drop_rate', { ascending: false });

      if (error) throw error;
      setGachaItems(data || []);
    } catch (error) {
      console.error('가챠 아이템 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchGachaMultiResults = async () => {
    try {
      const { data, error } = await supabase
        .from('gacha_multi_results')
        .select(`
          *,
          gacha_pools (
            name
          )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setGachaMultiResults(data || []);
    } catch (error) {
      console.error('멀티 뽑기 결과 로드 실패:', error);
    }
  };

  const fetchGachaTickets = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('gacha_tickets')
        .select(`
          *,
          room_participants!gacha_tickets_participant_id_fkey (
            nickname,
            profile_image
          )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setGachaTickets(data || []);
    } catch (error) {
      console.error('가챠 티켓 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select(`
          id, 
          name, 
          image_url, 
          rarity, 
          rarity_color,
          category_id,
          item_categories (
            name
          )
        `)
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setRoomItems(data || []);
    } catch (error) {
      console.error('아이템 목록 로드 실패:', error);
    }
  };

  const fetchRoomSkills = async () => {
    try {
      const { data, error } = await supabase
        .from('room_skills')
        .select('id, name, image_url')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setRoomSkills(data || []);
    } catch (error) {
      console.error('스킬 목록 로드 실패:', error);
    }
  };

  // 컴포넌트 마운트 시 데이터 로드
  useEffect(() => {
    fetchGachaPools();
    fetchGachaItems();
    fetchGachaMultiResults();
    fetchGachaTickets();
    fetchRoomItems();
    fetchRoomSkills();
  }, [roomId]);

  // 뽑기 풀 활성화/비활성화 토글 함수
  const togglePoolActive = async (poolId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('gacha_pools')
        .update({ is_active: !currentStatus })
        .eq('id', poolId);

      if (error) throw error;

      fetchGachaPools();
      const newStatus = !currentStatus ? '활성화' : '비활성화';
      console.log(`뽑기 풀이 ${newStatus}되었습니다.`);
    } catch (error) {
      console.error('뽑기 풀 상태 변경 실패:', error);
      alert('뽑기 풀 상태 변경에 실패했습니다.');
    }
  };

  const resetPoolForm = () => {
    setPoolName('');
    setPoolDescription('');
    setPoolImage('');
    setIsActive(true);
    setTicketCost(1);
    setCurrencyCost(0);
    setMaxPullsPerDay(0);
    setTicketItemId('');
    setTicketItemCost(1);
    setEditingPool(null);
  };

  const resetItemForm = () => {
    setItemType('item');
    setSelectedItemId('');
    setDropRate(10);
    setMinQuantity(1);
    setMaxQuantity(1);
    setIsJackpot(false);
    setEditingGachaItem(null);
  };

  const resetBulkForm = () => {
    setBulkItems([]);
    setSelectedPool(null);
  };

  const resetMultiGachaForm = () => {
    setMultiGachaName('');
    setMultiGachaDescription('');
    setMultiGachaBonusChance(10);
    setMultiGachaMaxBonus(1);
    setMultiGachaItems([]);
    setSelectedPool(null);
  };

  const resetTicketForm = () => {
    setSelectedRecipient('');
    setTicketType('basic');
    setTicketQuantity(1);
    setTicketExpires('');
  };

  // 아이템 선택 핸들러
  const handleItemSelection = (
    type: 'item' | 'skill' | 'currency',
    id: string,
    name: string,
    image: string,
  ) => {
    const newItem = {
      id,
      type,
      name,
      image,
      dropRate: 10,
      minQuantity: type === 'currency' ? 100 : 1,
      maxQuantity: type === 'currency' ? 500 : 1,
      isJackpot: false,
    };

    setBulkItems(prev => [...prev, newItem]);
  };

  // 멀티 뽑기 아이템 선택 핸들러
  const handleMultiItemSelection = (
    type: 'item' | 'skill' | 'currency',
    id: string,
    name: string,
    image: string,
  ) => {
    const newItem = {
      id,
      type,
      name,
      image,
      minQuantity: type === 'currency' ? 100 : 1,
      maxQuantity: type === 'currency' ? 500 : 1,
      isGuaranteed: false,
      dropChance: 10,
    };

    setMultiGachaItems(prev => [...prev, newItem]);
  };

  // 일괄 추가 아이템 추가 함수
  const addBulkItem = () => {
    setShowItemSelectionModal(true);
  };

  // 멀티 뽑기 아이템 추가 함수 (기존 함수 수정)
  const addMultiGachaItem = () => {
    setShowMultiItemSelectionModal(true);
  };

  const updateMultiGachaItem = (index: number, field: keyof MultiGachaItem, value: any) => {
    const updatedItems = [...multiGachaItems];
    if (field === 'minQuantity' && value > updatedItems[index].maxQuantity) {
      updatedItems[index].maxQuantity = value;
    }
    updatedItems[index][field] = value;
    setMultiGachaItems(updatedItems);
  };

  const savePool = async () => {
    if (!poolName.trim()) {
      alert('가챠 풀 이름을 입력해주세요.');
      return;
    }

    try {
      const poolData = {
        room_id: roomId,
        name: poolName.trim(),
        description: poolDescription.trim() || null,
        image_url:
          poolImage ||
          `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28poolName%29%7D%20gacha%20pool%20treasure%20chest%20fantasy%20game%20with%20clean%20background%20modern%20design&width=100&height=100&seq=${Date.now()}&orientation=squarish`,
        is_active: isActive,
        ticket_cost: ticketCost,
        currency_cost: currencyCost,
        max_pulls_per_day: maxPullsPerDay || null,
        ticket_item_id: ticketItemId || null,
        ticket_item_cost: ticketItemId ? ticketItemCost : null,
      };

      if (editingPool) {
        const { error } = await supabase.from('gacha_pools').update(poolData).eq('id', editingPool.id);
        if (error) throw error;
        alert('가챠 풀이 수정되었습니다!');
      } else {
        const { error } = await supabase.from('gacha_pools').insert(poolData);
        if (error) throw error;
        alert('가챠 풀이 생성되었습니다!');
      }

      setShowPoolForm(false);
      resetPoolForm();
      fetchGachaPools();
    } catch (error) {
      console.error('가챠 풀 저장 실패:', error);
      alert('가챠 풀 저장에 실패했습니다.');
    }
  };

  const saveGachaItem = async () => {
    if (!selectedPool || (!editingGachaItem && !selectedItemId)) {
      alert('가챠 풀과 아이템을 선택해주세요.');
      return;
    }

    if (dropRate <= 0 || dropRate > 100) {
      alert('드롭률은 0.01% ~ 100% 사이여야 합니다.');
      return;
    }

    try {
      let itemName = '';
      let itemImage = '';

      if (itemType === 'item') {
        const item = roomItems.find(i => i.id === selectedItemId);
        if (item) {
          itemName = item.name;
          itemImage = item.image_url;
        }
      } else if (itemType === 'skill') {
        const skill = roomSkills.find(s => s.id === selectedItemId);
        if (skill) {
          itemName = skill.name;
          itemImage = skill.image_url;
        }
      } else if (itemType === 'currency') {
        itemName = '화폐';
        itemImage =
          'https://readdy.ai/api/search-image?query=gold%20coins%20currency%20money%20with%20clean%20background%20modern%20design&width=64&height=64&seq=currency-icon&orientation=squarish';
      }

      const itemData = {
        room_id: roomId,
        pool_id: selectedPool.id,
        item_type: itemType,
        item_id: selectedItemId || 'currency',
        item_name: itemName,
        item_image: itemImage,
        drop_rate: dropRate,
        min_quantity: minQuantity,
        max_quantity: maxQuantity,
        is_jackpot: isJackpot,
      };

      if (editingGachaItem) {
        const { error } = await supabase
          .from('gacha_items')
          .update(itemData)
          .eq('id', editingGachaItem.id);
        if (error) throw error;
        alert('가챠 아이템이 수정되었습니다!');
      } else {
        const { error } = await supabase.from('gacha_items').insert(itemData);
        if (error) throw error;
        alert('가챠 아이템이 추가되었습니다!');
      }

      setShowItemForm(false);
      setShowEditItemForm(false);
      resetItemForm();
      fetchGachaItems();
    } catch (error) {
      console.error('가챠 아이템 저장 실패:', error);
      alert('가챠 아이템 저장에 실패했습니다.');
    }
  };

  // 일괄 추가 저장 함수
  const saveBulkItems = async () => {
    if (!selectedPool || bulkItems.length === 0) {
      alert('뽑기 풀을 선택하고 최소 1개의 아이템을 추가해주세요.');
      return;
    }

    try {
      const itemsData = bulkItems.map(item => ({
        room_id: roomId,
        pool_id: selectedPool.id,
        item_type: item.type,
        item_id: item.id,
        item_name: item.name,
        item_image: item.image,
        drop_rate: item.dropRate,
        min_quantity: item.minQuantity,
        max_quantity: item.maxQuantity,
        is_jackpot: item.isJackpot,
      }));

      const { error } = await supabase.from('gacha_items').insert(itemsData);
      if (error) throw error;

      alert(`${bulkItems.length}개의 아이템이 일괄 추가되었습니다!`);
      setShowBulkItemForm(false);
      resetBulkForm();
      fetchGachaItems();
    } catch (error) {
      console.error('일괄 아이템 저장 실패:', error);
      alert('일괄 아이템 저장에 실패했습니다.');
    }
  };

  // 멀티 뽑기 저장 함수
  const saveMultiGacha = async () => {
    if (!selectedPool || !multiGachaName.trim() || multiGachaItems.length === 0) {
      alert('뽑기 풀, 멀티 뽑기 이름과 아이템을 입력해주세요.');
      return;
    }

    try {
      // 멀티 뽑기 결과 생성
      const { data: multiResultData, error: multiResultError } = await supabase
        .from('gacha_multi_results')
        .insert({
          room_id: roomId,
          pool_id: selectedPool.id,
          name: multiGachaName,
          description: multiGachaDescription,
          is_active: true,
          bonus_chance: multiGachaBonusChance,
          max_bonus_items: multiGachaMaxBonus
        })
        .select()
        .single();

      if (multiResultError) throw multiResultError;

      // 멀티 뽑기 아이템들 추가
      const multiItemsToInsert = multiGachaItems.map(item => ({
        room_id: roomId,
        multi_result_id: multiResultData.id,
        item_type: availableItems.find(ai => ai.id === item.itemId)?.type || 'item',
        item_id: item.itemId,
        item_name: item.itemName,
        item_image: item.itemId === 'currency' 
          ? 'https://readdy.ai/api/search-image?query=gold%20coins%20currency%20money%20with%20clean%20background%20modern%20design&width=64&height=64&seq=currency-icon&orientation=squarish'
          : (availableItems.find(ai => ai.id === item.itemId && ai.type === 'item')
            ? roomItems.find(i => i.id === item.itemId)?.image_url || ''
            : roomSkills.find(s => s.id === item.itemId)?.image_url || ''),
        min_quantity: item.minQuantity,
        max_quantity: item.maxQuantity,
        is_guaranteed: item.isGuaranteed,
        drop_chance: item.dropRate
      }));

      const { error: itemsError } = await supabase
        .from('gacha_multi_result_items')
        .insert(multiItemsToInsert);

      if (itemsError) throw itemsError;

      alert('멀티 뽑기가 생성되었습니다!');
      resetMultiGachaForm();
      setShowMultiGachaForm(false);
      fetchGachaMultiResults();
    } catch (error) {
      console.error('멀티 뽑기 생성 실패:', error);
      alert('멀티 뽑기 생성에 실패했습니다.');
    }
  };

  // 일괄 추가 아이템 업데이트 함수
  const updateBulkItem = (index: number, field: string, value: any) => {
    const updatedItems = [...bulkItems];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setBulkItems(updatedItems);
  };

  // 일괄 추가 아이템 삭제 함수
  const removeBulkItem = (index: number) => {
    setBulkItems(prev => prev.filter((_, i) => i !== index));
  };

  // 멀티 뽑기 아이템 삭제 함수
  const removeMultiItem = (index: number) => {
    setMultiGachaItems(prev => prev.filter((_, i) => i !== index));
  };

  // 뽑기 풀 수정 함수
  const editPool = (pool: GachaPool) => {
    setEditingPool(pool);
    setPoolName(pool.name);
    setPoolDescription(pool.description || '');
    setPoolImage(pool.image_url);
    setIsActive(pool.is_active);
    setTicketCost(pool.ticket_cost);
    setCurrencyCost(pool.currency_cost);
    setMaxPullsPerDay(pool.max_pulls_per_day || 0);
    setTicketItemId(pool.ticket_item_id || '');
    setTicketItemCost(pool.ticket_item_cost || 1);
    setShowPoolForm(true);
  };

  // 뽑기 풀 삭제 함수
  const deletePool = async (poolId: string) => {
    if (!confirm('이 뽑기 풀을 삭제하시겠습니까? 관련된 모든 아이템도 함께 삭제됩니다.')) {
      return;
    }

    try {
      // 먼저 관련 뽑기 아이템들 삭제
      const { error: itemsError } = await supabase
        .from('gacha_items')
        .delete()
        .eq('pool_id', poolId);

      if (itemsError) throw itemsError;

      // 뽑기 풀 삭제
      const { error: poolError } = await supabase
        .from('gacha_pools')
        .delete()
        .eq('id', poolId);

      if (poolError) throw poolError;

      alert('뽑기 풀이 삭제되었습니다.');
      fetchGachaPools();
      fetchGachaItems();
    } catch (error) {
      console.error('뽑기 풀 삭제 실패:', error);
      alert('뽑기 풀 삭제에 실패했습니다.');
    }
  };

  // 뽑기 아이템 수정 함수
  const editGachaItem = (item: GachaItem) => {
    setEditingGachaItem(item);
    setSelectedPool(gachaPools.find(p => p.id === item.pool_id) || null);
    setItemType(item.item_type);
    setSelectedItemId(item.item_id);
    setDropRate(item.drop_rate);
    setMinQuantity(item.min_quantity);
    setMaxQuantity(item.max_quantity);
    setIsJackpot(item.is_jackpot);
    setShowEditItemForm(true);
  };

  // 뽑기 아이템 삭제 함수
  const deleteGachaItem = async (itemId: string) => {
    if (!confirm('이 뽑기 아이템을 삭제하시겠습니까?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('gacha_items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;

      alert('뽑기 아이템이 삭제되었습니다.');
      fetchGachaItems();
    } catch (error) {
      console.error('뽑기 아이템 삭제 실패:', error);
      alert('뽑기 아이템 삭제에 실패했습니다.');
    }
  };

  // 뽑기권 지급 함수
  const giveTicket = async () => {
    if (!selectedRecipient || !ticketType || ticketQuantity <= 0) {
      alert('모든 필드를 올바르게 입력해주세요.');
      return;
    }

    try {
      const ticketData = {
        room_id: roomId,
        participant_id: selectedRecipient,
        ticket_type: ticketType,
        quantity: ticketQuantity,
        expires_at: ticketExpires || null,
      };

      const { error } = await supabase.from('gacha_tickets').insert(ticketData);
      if (error) throw error;

      alert('뽑기권이 지급되었습니다!');
      setShowTicketForm(false);
      resetTicketForm();
      fetchGachaTickets();
    } catch (error) {
      console.error('뽑기권 지급 실패:', error);
      alert('뽑기권 지급에 실패했습니다.');
    }
  };

  // 아이템 추가 함수
  const addGachaItem = () => {
    if (!selectedItem) {
      alert('아이템을 선택해주세요.');
      return;
    }

    const item = availableItems.find(item => item.id === selectedItem);
    if (!item) return;

    // 새로운 아이템을 일괄 추가 목록에 추가
    const newItem = {
      id: item.id,
      type: item.type,
      name: item.name,
      image: item.type === 'currency' 
        ? 'https://readdy.ai/api/search-image?query=gold%20coins%20currency%20money%20with%20clean%20background%20modern%20design&width=64&height=64&seq=currency-icon&orientation=squarish'
        : (item.type === 'item' 
          ? roomItems.find(i => i.id === item.id)?.image_url || ''
          : roomSkills.find(s => s.id === item.id)?.image_url || ''),
      dropRate: newGachaItem.dropRate,
      minQuantity: newGachaItem.minQuantity,
      maxQuantity: newGachaItem.maxQuantity,
      isJackpot: newGachaItem.isJackpot
    };

    setBulkItems(prev => [...prev, newItem]);
    setSelectedItem('');
    setNewGachaItem({
      dropRate: 10,
      minQuantity: 1,
      maxQuantity: 1,
      isGuaranteed: false,
      isJackpot: false
    });
  };

  // 렌더링 함수들 추가
  const renderAddItemForm = () => (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
      <h4 className="font-semibold text-blue-800 mb-3">🎁 뽑기 아이템 추가</h4>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">뽑기 풀 선택</label>
          <select
            value={selectedPool?.id || ''}
            onChange={(e) => setSelectedPool(gachaPools.find(p => p.id === e.target.value) || null)}
            className="w-full p-2 border rounded-lg text-sm pr-8"
          >
            <option value="">뽑기 풀 선택</option>
            {gachaPools.map(pool => (
              <option key={pool.id} value={pool.id}>{pool.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">아이템 선택</label>
          <select
            value={selectedItem}
            onChange={(e) => setSelectedItem(e.target.value)}
            className="w-full p-2 border rounded-lg text-sm pr-8"
          >
            <option value="">아이템 선택</option>
            {availableItems.map(item => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.type})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">드롭 확률 (%)</label>
          <input
            type="number"
            value={newGachaItem.dropRate}
            onChange={(e) => setNewGachaItem(prev => ({ ...prev, dropRate: Number(e.target.value) }))}
            min="0.01"
            max="100"
            step="0.01"
            className="w-full p-2 border rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-sm font-medium mb-2">최소 수량</label>
            <input
              type="number"
              value={newGachaItem.minQuantity}
              onChange={(e) => {
                const value = Number(e.target.value);
                setNewGachaItem(prev => ({ 
                  ...prev, 
                  minQuantity: value,
                  maxQuantity: Math.max(value, prev.maxQuantity)
                }));
              }}
              min="1"
              className="w-full p-2 border rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">최대 수량</label>
            <input
              type="number"
              value={newGachaItem.maxQuantity}
              onChange={(e) => setNewGachaItem(prev => ({ ...prev, maxQuantity: Number(e.target.value) }))}
              min={newGachaItem.minQuantity}
              className="w-full p-2 border rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="flex items-center space-x-3 cursor-pointer">
            <input
              type="checkbox"
              checked={newGachaItem.isJackpot}
              onChange={(e) => setNewGachaItem(prev => ({ ...prev, isJackpot: e.target.checked }))}
              className="w-5 h-5 text-yellow-600 bg-gray-100 border-gray-300 rounded focus:ring-yellow-500"
            />
            <span className={`text-sm font-medium ${newGachaItem.isJackpot ? 'text-yellow-700' : 'text-gray-700'}`}>
              ⭐ 잭팟 아이템
            </span>
          </label>
        </div>
      </div>

      <div className="flex gap-2 mt-4">
        <button
          onClick={() => setShowItemForm(false)}
          className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 text-sm cursor-pointer"
          type="button"
        >
          취소
        </button>
        <button
          onClick={addGachaItem}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm cursor-pointer"
          type="button"
        >
          추가
        </button>
      </div>
    </div>
  );

  const renderBulkAddForm = () => (
    <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
      <h4 className="font-semibold text-green-800 mb-3">📦 일괄 아이템 추가</h4>
      
      <div className="mb-4">
        <label className="block text-sm font-medium mb-2">뽑기 풀 선택</label>
        <select
          value={selectedPool?.id || ''}
          onChange={(e) => setSelectedPool(gachaPools.find(p => p.id === e.target.value) || null)}
          className="w-full p-2 border rounded-lg text-sm pr-8"
        >
          <option value="">뽑기 풀 선택</option>
          {gachaPools.map(pool => (
            <option key={pool.id} value={pool.id}>{pool.name}</option>
          ))}
        </select>
      </div>

      <div className="mb-4">
        <button
          onClick={addBulkItem}
          className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 text-sm cursor-pointer"
          type="button"
        >
          아이템 선택하여 추가
        </button>
      </div>

      {bulkItems.length > 0 && (
        <div className="space-y-3 mb-4">
          <h5 className="font-medium text-green-700">추가할 아이템 목록:</h5>
          {bulkItems.map((item, index) => (
            <div key={index} className="bg-white border rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <img src={item.image} alt={item.name} className="w-8 h-8 rounded object-cover" />
                  <span className="font-medium">{item.name}</span>
                  <span className="text-xs text-gray-500">({item.type})</span>
                </div>
                <button
                  onClick={() => removeBulkItem(index)}
                  className="text-red-500 hover:text-red-700 cursor-pointer"
                  type="button"
                >
                  <i className="ri-delete-bin-line"></i>
                </button>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div>
                  <label className="block text-xs font-medium mb-1">드롭률 (%)</label>
                  <input
                    type="number"
                    value={item.dropRate}
                    onChange={(e) => updateBulkItem(index, 'dropRate', Number(e.target.value))}
                    min="0.01"
                    max="100"
                    step="0.01"
                    className="w-full p-1 border rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">최소 수량</label>
                  <input
                    type="number"
                    value={item.minQuantity}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      updateBulkItem(index, 'minQuantity', value);
                      if (value > item.maxQuantity) {
                        updateBulkItem(index, 'maxQuantity', value);
                      }
                    }}
                    min="1"
                    className="w-full p-1 border rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">최대 수량</label>
                  <input
                    type="number"
                    value={item.maxQuantity}
                    onChange={(e) => updateBulkItem(index, 'maxQuantity', Number(e.target.value))}
                    min={item.minQuantity}
                    className="w-full p-1 border rounded text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center space-x-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.isJackpot}
                      onChange={(e) => updateBulkItem(index, 'isJackpot', e.target.checked)}
                      className="w-4 h-4 text-yellow-600 bg-gray-100 border-gray-300 rounded focus:ring-yellow-500"
                    />
                    <span className={`text-xs font-medium ${item.isJackpot ? 'text-yellow-700' : 'text-gray-700'}`}>
                      잭팟
                    </span>
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => {
            setShowBulkAddForm(false);
            resetBulkForm();
          }}
          className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 text-sm cursor-pointer"
          type="button"
        >
          취소
        </button>
        <button
          onClick={saveBulkItems}
          disabled={!selectedPool || bulkItems.length === 0}
          className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-gray-300 text-sm cursor-pointer"
          type="button"
        >
          일괄 저장 ({bulkItems.length}개)
        </button>
      </div>
    </div>
  );

  const renderMultiGachaForm = () => (
    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-4">
      <h4 className="font-semibold text-purple-800 mb-3">🎯 멀티 뽑기 추가</h4>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm font-medium mb-2">뽑기 풀 선택</label>
          <select
            value={selectedPool?.id || ''}
            onChange={(e) => setSelectedPool(gachaPools.find(p => p.id === e.target.value) || null)}
            className="w-full p-2 border rounded-lg text-sm pr-8"
          >
            <option value="">뽑기 풀 선택</option>
            {gachaPools.map(pool => (
              <option key={pool.id} value={pool.id}>{pool.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">멀티 뽑기 이름</label>
          <input
            type="text"
            value={multiGachaName}
            onChange={(e) => setMultiGachaName(e.target.value)}
            placeholder="예: 10연 뽑기, 프리미엄 패키지"
            className="w-full p-2 border rounded-lg text-sm"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-2">설명</label>
          <textarea
            value={multiGachaDescription}
            onChange={(e) => setMultiGachaDescription(e.target.value)}
            placeholder="멀티 뽑기에 대한 설명을 입력하세요"
            rows={2}
            className="w-full p-2 border rounded-lg text-sm resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">보너스 확률 (%)</label>
          <input
            type="number"
            value={multiGachaBonusChance}
            onChange={(e) => setMultiGachaBonusChance(Number(e.target.value))}
            min="0"
            max="100"
            className="w-full p-2 border rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">최대 보너스 아이템</label>
          <input
            type="number"
            value={multiGachaMaxBonus}
            onChange={(e) => setMultiGachaMaxBonus(Number(e.target.value))}
            min="1"
            max="10"
            className="w-full p-2 border rounded-lg text-sm"
          />
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <h5 className="font-medium text-purple-700">멀티 뽑기 아이템</h5>
          <button
            onClick={() => setShowMultiItemSelectionModal(true)}
            className="bg-purple-500 text-white px-3 py-1 rounded text-sm hover:bg-purple-600 cursor-pointer"
            type="button"
          >
            아이템 추가
          </button>
        </div>

        {multiGachaItems.length > 0 && (
          <div className="space-y-2">
            {multiGachaItems.map((item, index) => (
              <div key={index} className="bg-white border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">{item.itemName}</span>
                  <button
                    onClick={() => removeMultiItem(index)}
                    className="text-red-500 hover:text-red-700 cursor-pointer"
                    type="button"
                  >
                    <i className="ri-delete-bin-line"></i>
                  </button>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">드롭률 (%)</label>
                    <input
                      type="number"
                      value={item.dropRate}
                      onChange={(e) => updateMultiGachaItem(index, 'dropRate', Number(e.target.value))}
                      min="0.01"
                      max="100"
                      step="0.01"
                      className="w-full p-1 border rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">최소 수량</label>
                    <input
                      type="number"
                      value={item.minQuantity}
                      onChange={(e) => {
                        const value = Number(e.target.value);
                        updateMultiGachaItem(index, 'minQuantity', value);
                        if (value > item.maxQuantity) {
                          updateMultiGachaItem(index, 'maxQuantity', value);
                        }
                      }}
                      min="1"
                      className="w-full p-1 border rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">최대 수량</label>
                    <input
                      type="number"
                      value={item.maxQuantity}
                      onChange={(e) => updateMultiGachaItem(index, 'maxQuantity', Number(e.target.value))}
                      min={item.minQuantity}
                      className="w-full p-1 border rounded text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center space-x-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isGuaranteed}
                        onChange={(e) => updateMultiGachaItem(index, 'isGuaranteed', e.target.checked)}
                        className="w-4 h-4 text-green-600 bg-gray-100 border-gray-300 rounded focus:ring-green-500"
                      />
                      <span className={`text-xs font-medium ${item.isGuaranteed ? 'text-green-700' : 'text-gray-700'}`}>
                        보장
                      </span>
                    </label>
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center space-x-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isJackpot}
                        onChange={(e) => updateMultiGachaItem(index, 'isJackpot', e.target.checked)}
                        className="w-4 h-4 text-yellow-600 bg-gray-100 border-gray-300 rounded focus:ring-yellow-500"
                      />
                      <span className={`text-xs font-medium ${item.isJackpot ? 'text-yellow-700' : 'text-gray-700'}`}>
                        잭팟
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => {
            setShowMultiGachaForm(false);
            resetMultiGachaForm();
          }}
          className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 text-sm cursor-pointer"
          type="button"
        >
          취소
        </button>
        <button
          onClick={saveMultiGacha}
          disabled={!selectedPool || !multiGachaName.trim() || multiGachaItems.length === 0}
          className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:bg-gray-300 text-sm cursor-pointer"
          type="button"
        >
          멀티 뽑기 생성
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4 sm:mb-6">
            <h2 className="text-lg sm:text-xl font-bold">🎰 뽑기 관리</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 탭 메뉴 */}
          <div className="flex mb-4 bg-gray-100 rounded-lg p-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('pools')}
              className={`flex-shrink-0 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'pools'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              🎰 뽑기 풀
            </button>
            <button
              onClick={() => setActiveTab('items')}
              className={`flex-shrink-0 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'items'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              🎁 뽑기 아이템
            </button>
            <button
              onClick={() => setActiveTab('tickets')}
              className={`flex-shrink-0 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer text-sm ${
                activeTab === 'tickets'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              🎫 뽑기권
            </button>
          </div>

          {/* 뽑기 풀 탭 */}
          {activeTab === 'pools' && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">🎰 뽑기 풀 관리</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    참가자들이 사용할 수 있는 뽑기 풀을 생성하고 관리하세요
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowPoolForm(true);
                    setEditingPool(null);
                    resetPoolForm();
                  }}
                  className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-6 py-3 rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all shadow-lg font-medium flex items-center space-x-2 cursor-pointer"
                  type="button"
                >
                  <i className="ri-add-circle-line text-lg"></i>
                  <span>뽑기 풀 추가</span>
                </button>
              </div>

              {/* 뽑기 풀 목록 */}
              {gachaPools.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {gachaPools.map(pool => {
                    const poolItems = gachaItems.filter(item => item.pool_id === pool.id);
                    const totalRate = poolItems.reduce((sum, item) => sum + item.drop_rate, 0);
                    const jackpotCount = poolItems.filter(item => item.is_jackpot).length;

                    return (
                      <div
                        key={pool.id}
                        className={`relative overflow-hidden rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 ${pool.is_active ? 'bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 border-2 border-purple-200' : 'bg-gray-100 border-2 border-gray-300 opacity-75'}`}
                      >
                        {/* 상태 배지 */}
                        <div className="absolute top-4 right-4 z-10">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                              pool.is_active
                                ? 'bg-green-500 text-white shadow-lg'
                                : 'bg-red-500 text-white shadow-lg'
                            }`}
                          >
                            {pool.is_active ? '🟢 활성' : '🔴 비활성'}
                          </span>
                        </div>

                        {/* 뽑기 풀 이미지 */}
                        <div className="relative h-32 bg-gradient-to-br from-purple-400 to-pink-400 overflow-hidden">
                          <img
                            src={pool.image_url}
                            alt={pool.name}
                            className="w-full h-full object-cover opacity-80"
                            onError={e => {
                              const target = e.target as HTMLImageElement;
                              target.src =
                                `https://readdy.ai/api/search-image?query=magical%20treasure%20chest%20fantasy%20gacha%20pool%20with%20sparkles%20and%20gems%20colorful%20background&width=300&height=128&seq=pool-${pool.id}&orientation=landscape`;
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent"></div>
                          <div className="absolute bottom-3 left-4">
                            <h4 className="text-white font-bold text-lg drop-shadow-lg">{pool.name}</h4>
                          </div>
                        </div>

                        <div className="p-5">
                          {/* 설명 */}
                          <p className="text-gray-700 text-sm mb-4">{pool.description || '설명이 없습니다.'}</p>

                          {/* 뽑기 풀 통계 */}
                          <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 mb-4 border border-white/50">
                            <div className="grid grid-cols-2 gap-3 text-center">
                              <div className="bg-blue-50 rounded-lg p-2">
                                <p className="text-xs text-blue-600 font-medium">아이템 수</p>
                                <p className="font-bold text-blue-800 text-lg">{poolItems.length}</p>
                              </div>
                              <div className="bg-green-50 rounded-lg p-2">
                                <p className="text-xs text-green-600 font-medium">총 확률</p>
                                <p
                                  className={`font-bold text-lg ${
                                    totalRate > 100 ? 'text-red-600' : 'text-green-800'
                                  }`}
                                >
                                  {totalRate.toFixed(1)}%
                                </p>
                              </div>
                              <div className="bg-yellow-50 rounded-lg p-2">
                                <p className="text-xs text-yellow-600 font-medium">잭팟</p>
                                <p className="font-bold text-yellow-800 text-lg">{jackpotCount}</p>
                              </div>
                              <div className="bg-gray-50 rounded-lg p-2">
                                <p className="text-xs text-gray-600 font-medium">일반</p>
                                <p className="font-bold text-gray-800 text-lg">{poolItems.length - jackpotCount}</p>
                              </div>
                            </div>
                          </div>

                          {/* 액션 버튼들 */}
                          <div className="flex space-x-2">
                            <button
                              onClick={() => editPool(pool)}
                              className="flex-1 bg-blue-500 text-white py-2 px-3 rounded-lg hover:bg-blue-600 transition-colors font-medium text-sm flex items-center justify-center space-x-1 cursor-pointer"
                              type="button"
                            >
                              <i className="ri-edit-line"></i>
                              <span>수정</span>
                            </button>
                            <button
                              onClick={() => togglePoolActive(pool.id, pool.is_active)}
                              className={`flex-1 py-2 px-3 rounded-lg transition-colors font-medium text-sm flex items-center justify-center space-x-1 cursor-pointer ${
                                pool.is_active
                                  ? 'bg-orange-500 text-white hover:bg-orange-600'
                                  : 'bg-green-500 text-white hover:bg-green-600'
                              }`}
                              type="button"
                            >
                              <i className={pool.is_active ? 'ri-pause-circle-line' : 'ri-play-circle-line'}></i>
                              <span>{pool.is_active ? '비활성' : '활성화'}</span>
                            </button>
                            <button
                              onClick={() => deletePool(pool.id)}
                              className="bg-red-500 text-white py-2 px-3 rounded-lg hover:bg-red-600 transition-colors font-medium text-sm flex items-center justify-center cursor-pointer"
                              type="button"
                            >
                              <i className="ri-delete-bin-line"></i>
                            </button>
                          </div>
                        </div>

                        {/* 경고 표시 */}
                        {totalRate > 100 && (
                          <div className="absolute top-0 left-0 right-0 bg-red-500 text-white text-xs py-1 px-2 text-center font-medium">
                            ⚠️ 확률 초과 - 조정 필요
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16">
                  <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center">
                    <i className="ri-treasure-map-line text-4xl text-purple-500"></i>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">첫 번째 뽑기 풀을 만들어보세요!</h3>
                  <p className="text-gray-600 mb-6 max-w-md mx-auto">
                    참가자들이 즐길 수 있는 멋진 뽑기 풀을 생성하고, 다양한 아이템과 보상을 설정해보세요.
                  </p>
                  <button
                    onClick={() => {
                      setShowPoolForm(true);
                      setEditingPool(null);
                      resetPoolForm();
                    }}
                    className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-8 py-4 rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all duration-300 shadow-lg font-medium flex items-center space-x-2 mx-auto cursor-pointer"
                    type="button"
                  >
                    <i className="ri-add-circle-line text-xl"></i>
                    <span>첫 번째 뽑기 풀 만들기</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 뽑기 아이템 탭 */}
          {activeTab === 'items' && (
            <div>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
                <h3 className="text-lg font-semibold">뽑기 아이템 목록</h3>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  <select
                    value={selectedPoolForView}
                    onChange={e => setSelectedPoolForView(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                  >
                    <option value="all">전체 뽑기 풀</option>
                    {gachaPools.map(pool => (
                      <option key={pool.id} value={pool.id}>
                        {pool.name} ({gachaItems.filter(item => item.pool_id === pool.id).length}개)
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      setShowItemForm(true);
                      setEditingGachaItem(null);
                      setSelectedPool(null);
                      resetItemForm();
                    }}
                    className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 whitespace-nowrap text-sm cursor-pointer"
                    type="button"
                  >
                    아이템 추가
                  </button>
                  <button
                    onClick={() => {
                      setShowBulkAddForm(true);
                      resetBulkForm();
                    }}
                    className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 whitespace-nowrap text-sm cursor-pointer"
                    type="button"
                  >
                    일괄 추가
                  </button>
                  <button
                    onClick={() => {
                      setShowMultiGachaForm(true);
                      resetMultiGachaForm();
                    }}
                    className="bg-purple-500 text-white px-4 py-2 rounded-lg hover:bg-purple-600 whitespace-nowrap text-sm cursor-pointer"
                    type="button"
                  >
                    멀티 추가
                  </button>
                </div>
              </div>

              {/* 멀티 뽑기 목록 */}
              {gachaMultiResults.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-md font-semibold mb-3 text-purple-700">🎯 멀티 뽑기 목록</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {gachaMultiResults.map(multiResult => (
                      <div key={multiResult.id} className="bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <h5 className="font-semibold text-purple-800">{multiResult.name}</h5>
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-bold ${
                              multiResult.is_active ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                            }`}
                          >
                            {multiResult.is_active ? '활성' : '비활성'}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{multiResult.description}</p>
                        <div className="text-xs text-purple-600">
                          <p>뽑기 풀: {multiResult.gacha_pools?.name}</p>
                          <p>보너스 확률: {multiResult.bonus_chance}%</p>
                          <p>최대 보너스 아이템: {multiResult.max_bonus_items}개</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline forms */}
              {showItemForm && renderAddItemForm()}
              {showBulkAddForm && renderBulkAddForm()}
              {showMultiGachaForm && renderMultiGachaForm()}

              {/* 뽑기 아이템 목록 */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          아이템
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          뽑기 풀
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          확률
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          수량
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          잭팟
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          작업
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredGachaItems.map(item => (
                        <tr key={item.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="flex items-center space-x-3">
                              <img
                                src={item.item_image}
                                alt={item.item_name}
                                className="w-8 h-8 rounded object-cover"
                                onError={e => {
                                  const target = e.target as HTMLImageElement;
                                  target.src =
                                    'https://readdy.ai/api/search-image?query=default%20item%20icon%20game&width=32&height=32&seq=default-item&orientation=squarish';
                                }}
                              />
                              <div>
                                <div className="flex items-center space-x-2">
                                  {item.item_type === 'item' && <i className="ri-package-line text-blue-500"></i>}
                                  {item.item_type === 'skill' && <i className="ri-magic-line text-purple-500"></i>}
                                  {item.item_type === 'currency' && <i className="ri-coins-line text-yellow-500"></i>}
                                  <span className="text-sm font-medium">{item.item_name}</span>
                                </div>
                                <span className="text-xs text-gray-500 capitalize">{item.item_type}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm">{gachaPools.find(p => p.id === item.pool_id)?.name}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium">{item.drop_rate}%</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm">
                              {item.min_quantity === item.max_quantity ? item.min_quantity : `${item.min_quantity}-${item.max_quantity}`}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {item.is_jackpot ? (
                              <span className="text-yellow-500">
                                <i className="ri-star-fill"></i>
                              </span>
                            ) : (
                              <span className="text-gray-300">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => editGachaItem(item)}
                                className="text-blue-500 hover:text-blue-700 cursor-pointer"
                                title="수정"
                                type="button"
                              >
                                <i className="ri-edit-line"></i>
                              </button>
                              <button
                                onClick={() => deleteGachaItem(item.id)}
                                className="text-red-500 hover:text-red-700 cursor-pointer"
                                title="삭제"
                                type="button"
                              >
                                <i className="ri-delete-bin-line"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {filteredGachaItems.length === 0 && (
                  <div className="text-center py-8">
                    <i className="ri-gift-line text-4xl text-gray-300 mb-2 block"></i>
                    <p className="text-gray-600">등록된 뽑기 아이템이 없습니다.</p>
                    <button
                      onClick={() => {
                        setShowItemForm(true);
                        setEditingGachaItem(null);
                        setSelectedPool(null);
                        resetItemForm();
                      }}
                      className="mt-3 text-blue-600 hover:text-blue-800 text-sm cursor-pointer"
                      type="button"
                    >
                      첫 번째 뽑기 아이템 추가하기 →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 뽑기권 탭 */}
          {activeTab === 'tickets' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">뽑기권 관리</h3>

                <button
                  onClick={() => setShowTicketForm(true)}
                  className="bg-purple-500 text-white px-4 py-2 rounded-lg hover:bg-purple-600 cursor-pointer"
                  type="button"
                >
                  뽑기권 지급
                </button>
              </div>

              <div className="space-y-3">
                {gachaTickets.map(ticket => (
                  <div key={ticket.id} className="border rounded-lg p-4 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <img src={ticket.room_participants.profile_image} alt={ticket.room_participants.nickname} className="w-10 h-10 rounded-full object-cover" />
                      <div>
                        <h4 className="font-semibold">{ticket.room_participants.nickname}</h4>
                        <p className="text-sm text-gray-600">
                          {ticket.ticket_type} 뽑기권 • {ticket.quantity}개
                        </p>
                        {ticket.expires_at && (
                          <p className="text-xs text-red-600">
                            만료: {new Date(ticket.expires_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {gachaTickets.length === 0 && (
                  <div className="text-center py-8">
                    <i className="ri-ticket-line text-4xl text-gray-300 mb-2 block"></i>
                    <p className="text-gray-600">지급된 뽑기권이 없습니다.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 뽑기 풀 생성/수정 모달 */}
          {showPoolForm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
                <div className="p-6">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                        {editingPool ? '🎰 뽑기 풀 수정' : '✨ 새로운 뽑기 풀 생성'}
                      </h3>
                      <p className="text-gray-600 mt-1">{editingPool ? '기존 뽑기 풀의 설정을 변경하세요' : '참가자들이 즐길 수 있는 뽑기 풀을 만들어보세요'}</p>
                    </div>
                    <button
                      onClick={() => {
                        setShowPoolForm(false);
                        resetPoolForm();
                      }}
                      className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-6">
                    {/* 기본 정보 */}
                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-5 border border-purple-200">
                      <h4 className="font-semibold text-purple-800 mb-4 flex items-center">
                        <i className="ri-information-line mr-2"></i>
                        기본 정보
                      </h4>

                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium mb-2 text-gray-700">뽑기 풀 이름 *</label>
                          <input
                            type="text"
                            value={poolName}
                            onChange={e => setPoolName(e.target.value)}
                            placeholder="예: 전설의 보물 상자, 마법 아이템 뽑기"
                            maxLength={50}
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm transition-all"
                          />
                          <p className="text-xs text-gray-500 mt-1">{poolName.length}/50자</p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium mb-2 text-gray-700">설명</label>
                          <textarea
                            value={poolDescription}
                            onChange={e => setPoolDescription(e.target.value)}
                            placeholder="이 뽑기 풀에 대한 설명을 입력하세요..."
                            rows={3}
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm resize-none transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium mb-2 text-gray-700">이미지 URL (선택사항)</label>
                          <input
                            type="text"
                            value={poolImage}
                            onChange={e => setPoolImage(e.target.value)}
                            placeholder="비워두면 이름을 기반으로 자동 생성됩니다"
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 뽑기 비용 설정 */}
                    <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl p-5 border border-yellow-200">
                      <h4 className="font-semibold text-yellow-800 mb-4 flex items-center">
                        <i className="ri-coins-line mr-2"></i>
                        뽑기 비용 설정
                      </h4>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium mb-2 text-gray-700">기본 티켓 비용</label>
                          <input
                            type="number"
                            value={ticketCost}
                            onChange={e => setTicketCost(parseInt(e.target.value) || 1)}
                            min="1"
                            max="100"
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-2 text-gray-700">화폐 비용</label>
                          <input
                            type="number"
                            value={currencyCost}
                            onChange={e => setCurrencyCost(parseInt(e.target.value) || 0)}
                            min="0"
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent text-sm"
                          />
                        </div>
                      </div>

                      <div className="mt-4">
                        <label className="block text-sm font-medium mb-2 text-gray-700">일일 뽑기 제한 (0 = 무제한)</label>
                        <input
                          type="number"
                          value={maxPullsPerDay}
                          onChange={e => setMaxPullsPerDay(parseInt(e.target.value) || 0)}
                          min="0"
                          className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent text-sm"
                        />
                      </div>
                    </div>

                    {/* 뽑기권 아이템 설정 */}
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-5 border border-blue-200">
                      <h4 className="font-semibold text-blue-800 mb-4 flex items-center">
                        <i className="ri-ticket-line mr-2"></i>
                        뽑기권 아이템 설정 (선택사항)
                      </h4>

                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium mb-2 text-gray-700">뽑기권으로 사용할 아이템</label>
                          <select
                            value={ticketItemId}
                            onChange={e => setTicketItemId(e.target.value)}
                            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm pr-8"
                          >
                            <option value="">기본 뽑기권 사용</option>
                            {roomItems.map(item => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({item.rarity})
                              </option>
                            ))}
                          </select>

                          <p className="text-xs text-blue-600 mt-1">
                            특정 아이템을 뽑기권으로 설정하면 해당 아이템을 소모하여 뽑기를 진행합니다
                          </p>
                        </div>

                        {ticketItemId && (
                          <div>
                            <label className="block text-sm font-medium mb-2 text-gray-700">필요한 아이템 수량</label>
                            <input
                              type="number"
                              value={ticketItemCost}
                              onChange={e => setTicketItemCost(parseInt(e.target.value) || 1)}
                              min="1"
                              max="100"
                              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 활성화 설정 */}
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-5 border border-green-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold text-green-800 flex items-center">
                            <i className="ri-toggle-line mr-2"></i>
                            뽑기 풀 활성화
                          </h4>
                          <p className="text-sm text-green-600 mt-1">활성화된 뽑기 풀만 참가자들이 사용할 수 있습니다</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isActive}
                            onChange={e => setIsActive(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="relative w-14 h-8 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-1 after:left-1 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-green-600"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* 액션 버튼 */}
                  <div className="flex gap-4 pt-8 border-t border-gray-200 mt-8">
                    <button
                      onClick={() => {
                        setShowPoolForm(false);
                        resetPoolForm();
                      }}
                      className="flex-1 bg-gray-500 text-white py-3 rounded-xl font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={savePool}
                      disabled={!poolName.trim()}
                      className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 text-white py-3 rounded-xl font-medium hover:from-purple-700 hover:to-pink-700 transition-all disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed cursor-pointer text-sm shadow-lg"
                      type="button"
                    >
                      {editingPool ? '수정 완료' : '뽑기 풀 생성'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 뽑기권 지급 모달 */}
          {showTicketForm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-md">
                <div className="p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">뽑기권 지급</h3>
                    <button
                      onClick={() => {
                        setShowTicketForm(false);
                        resetTicketForm();
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">받을 참가자</label>
                      <select
                        value={selectedRecipient}
                        onChange={(e) => setSelectedRecipient(e.target.value)}
                        className="w-full p-2 border rounded-lg"
                      >
                        <option value="">참가자 선택</option>
                        {participants.map(participant => (
                          <option key={participant.id} value={participant.id}>
                            {participant.nickname}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">뽑기권 종류</label>
                      <input
                        type="text"
                        value={ticketType}
                        onChange={(e) => setTicketType(e.target.value)}
                        placeholder="예: 기본, 프리미엄, 이벤트"
                        className="w-full p-2 border rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">수량</label>
                      <input
                        type="number"
                        value={ticketQuantity}
                        onChange={(e) => setTicketQuantity(Number(e.target.value))}
                        min="1"
                        className="w-full p-2 border rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">만료일 (선택사항)</label>
                      <input
                        type="datetime-local"
                        value={ticketExpires}
                        onChange={(e) => setTicketExpires(e.target.value)}
                        className="w-full p-2 border rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 mt-6">
                    <button
                      onClick={() => {
                        setShowTicketForm(false);
                        resetTicketForm();
                      }}
                      className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={giveTicket}
                      className="flex-1 bg-purple-500 text-white py-2 rounded-lg hover:bg-purple-600"
                      type="button"
                    >
                      지급
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 아이템 선택 모달 for bulk items */}
          {showItemSelectionModal && (
            <ItemSelectionModal
              isOpen={showItemSelectionModal}
              onClose={() => setShowItemSelectionModal(false)}
              onSelect={handleItemSelection}
              roomItems={roomItems}
              roomSkills={roomSkills}
              title="아이템 선택"
            />
          )}

          {/* 멀티 아이템 선택 모달 */}
          {showMultiItemSelectionModal && (
            <ItemSelectionModal
              isOpen={showMultiItemSelectionModal}
              onClose={() => setShowMultiItemSelectionModal(false)}
              onSelect={handleMultiItemSelection}
              roomItems={roomItems}
              roomSkills={roomSkills}
              title="멀티 아이템 선택"
            />
          )}

          {/* 뽑기 아이템 수정 모달 */}
          {showEditItemForm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-6">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-blue-600">🎁 뽑기 아이템 수정</h3>
                    <button
                      onClick={() => {
                        setShowEditItemForm(false);
                        resetItemForm();
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-6">
                    {/* 뽑기 풀 선택 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">뽑기 풀</label>
                      <select
                        value={selectedPool?.id || ''}
                        onChange={(e) => setSelectedPool(gachaPools.find(p => p.id === e.target.value) || null)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm pr-8"
                      >
                        <option value="">뽑기 풀 선택</option>
                        {gachaPools.map(pool => (
                          <option key={pool.id} value={pool.id}>{pool.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* 아이템 타입 선택 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">아이템 타입</label>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setItemType('item')}
                          className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                            itemType === 'item'
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                          type="button"
                        >
                          <i className="ri-package-line mr-1"></i>
                          아이템
                        </button>
                        <button
                          onClick={() => setItemType('skill')}
                          className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                            itemType === 'skill'
                              ? 'bg-purple-600 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                          type="button"
                        >
                          <i className="ri-magic-line mr-1"></i>
                          스킬
                        </button>
                        <button
                          onClick={() => setItemType('currency')}
                          className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer text-sm ${
                            itemType === 'currency'
                              ? 'bg-yellow-600 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                          type="button"
                        >
                          <i className="ri-coins-line mr-1"></i>
                          화폐
                        </button>
                      </div>
                    </div>

                    {/* 아이템 선택 */}
                    {itemType !== 'currency' && (
                      <div>
                        <label className="block text-sm font-medium mb-2">
                          {itemType === 'item' ? '아이템' : '스킬'} 선택
                        </label>
                        <select
                          value={selectedItemId}
                          onChange={(e) => setSelectedItemId(e.target.value)}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm pr-8"
                        >
                          <option value="">{itemType === 'item' ? '아이템' : '스킬'} 선택</option>
                          {itemType === 'item' && roomItems.map(item => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({item.rarity})
                            </option>
                          ))}
                          {itemType === 'skill' && roomSkills.map(skill => (
                            <option key={skill.id} value={skill.id}>
                              {skill.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* 드롭 확률 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">드롭 확률 (%)</label>
                      <input
                        type="number"
                        value={dropRate}
                        onChange={(e) => setDropRate(Number(e.target.value))}
                        min="0.01"
                        max="100"
                        step="0.01"
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                      />
                      <p className="text-xs text-gray-500 mt-1">0.01% ~ 100% 사이의 값을 입력하세요</p>
                    </div>

                    {/* 수량 설정 */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">최소 수량</label>
                        <input
                          type="number"
                          value={minQuantity}
                          onChange={(e) => {
                            const value = Number(e.target.value);
                            setMinQuantity(value);
                            if (value > maxQuantity) {
                              setMaxQuantity(value);
                            }
                          }}
                          min="1"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">최대 수량</label>
                        <input
                          type="number"
                          value={maxQuantity}
                          onChange={(e) => setMaxQuantity(Number(e.target.value))}
                          min={minQuantity}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                      </div>
                    </div>

                    {/* 잭팟 설정 */}
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <label className="flex items-center space-x-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isJackpot}
                          onChange={(e) => setIsJackpot(e.target.checked)}
                          className="w-5 h-5 text-yellow-600 bg-gray-100 border-gray-300 rounded focus:ring-yellow-500"
                        />
                        <div>
                          <span className={`text-sm font-medium ${isJackpot ? 'text-yellow-700' : 'text-gray-700'}`}>
                            ⭐ 잭팟 아이템으로 설정
                          </span>
                          <p className="text-xs text-gray-600 mt-1">
                            잭팟 아이템은 특별한 효과와 함께 표시됩니다
                          </p>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* 액션 버튼 */}
                  <div className="flex gap-3 pt-6 border-t border-gray-200 mt-6">
                    <button
                      onClick={() => {
                        setShowEditItemForm(false);
                        resetItemForm();
                      }}
                      className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={saveGachaItem}
                      disabled={!selectedPool || (itemType !== 'currency' && !selectedItemId) || dropRate <= 0}
                      className="flex-1 bg-blue-500 text-white py-3 rounded-lg font-medium hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors cursor-pointer text-sm"
                      type="button"
                    >
                      수정 완료
                    </button>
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

export default GachaManagerModal;
