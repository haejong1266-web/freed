import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import EnhancementSystemModal from './EnhancementSystemModal';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface ItemRarity {
  id: string;
  name: string;
  description: string;
  color: string;
  sort_order: number;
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
  base_enhance_rate?: number;
  enhance_rate_decrease?: number;
  destroy_start_level?: number;
  destroy_rate_increase?: number;
  has_durability?: boolean;
  max_durability?: number;
  repair_cost_multiplier?: number;
  is_tradeable?: boolean;
  is_decomposable?: boolean;
  can_buy_from_shop?: boolean;
  shop_buy_price?: number;
  shop_stock?: number;
  shop_description?: string;
  can_sell_to_shop?: boolean;
  sell_price?: number;
  allowed_enhance_materials?: string[];
  material_quantities?: { [key: string]: number };
  decompose_materials?: Array<{ item_id: string; quantity: number }>;
  is_shop_item?: boolean;
  custom_rarity?: string;
  can_list_in_user_shop?: boolean;
}

interface ItemManagerModalProps {
  roomId: string;
  participants: Participant[];
  onClose: () => void;
  onShowEnhancementModal: () => void;
  onShowItemDecomposeManager: () => void;
  onShowAdvancedInventory?: () => void;
}

const ItemManagerModal = ({
  roomId,
  participants,
  onClose,
  onShowEnhancementModal,
  onShowItemDecomposeManager,
  onShowAdvancedInventory,
}: ItemManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<
    'items' |
    'rarities' |
    'inventory' |
    'enhancement' |
    'systems'
  >('items');

  // 상태 변수들
  const [items, setItems] = useState<RoomItem[]>([]);
  const [rarities, setRarities] = useState<ItemRarity[]>([]);
  const [loading, setLoading] = useState(false);

  // 시스템 설정 상태 추가
  const [systemSettings, setSystemSettings] = useState({
    scenario_system_enabled: false,
  });

  // 새 아이템 추가 폼
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [itemFormTab, setItemFormTab] = useState<'basic' | 'game' | 'shop'>('basic');
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    image_url: '',
    rarity: '',
    custom_rarity: '',
    rarity_color: '#6B7280',
    level: 1,
    is_enhanceable: false,
    max_enhancement: 10,
    max_stack: 1,
    base_enhance_rate: 70,
    enhance_rate_decrease: 10,
    destroy_start_level: 5,
    destroy_rate_increase: 5,
    has_durability: false,
    max_durability: 100,
    repair_cost_multiplier: 1.0,
    is_tradeable: true,
    is_decomposable: false,
    can_buy_from_shop: false,
    shop_buy_price: 0,
    shop_stock: 0,
    shop_description: '',
    can_sell_to_shop: false,
    sell_price: 0,
    allowed_enhance_materials: [] as string[],
    material_quantities: {} as { [key: string]: number },
    decompose_materials: [] as Array<{ item_id: string; quantity: number }>,
    can_list_in_user_shop: true,
  });

  // 이미지 업로드 상태
  const [uploadedImage, setUploadedImage] = useState('');
  const [useUploadedImage, setUseUploadedImage] = useState(false);

  // 아이템 수정용 이미지 업로드 상태 추가
  const [editUploadedImage, setEditUploadedImage] = useState('');
  const [editUseUploadedImage, setEditUseUploadedImage] = useState(false);

  // 아이템 수정용 탭 상태 추가
  const [editItemTab, setEditItemTab] = useState<'basic' | 'enhancement' | 'shop'>('basic');

  // 수정 상태
  const [editingItem, setEditingItem] = useState<RoomItem | null>(null);

  // 선택된 참가자 인벤토리 관리
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [participantInventory, setParticipantInventory] = useState<any[]>([]);
  const [participantCurrency, setParticipantCurrency] = useState(0);
  const [showGiveItemForm, setShowGiveItemForm] = useState(false);
  const [showGiveCurrencyForm, setShowGiveCurrencyForm] = useState(false);
  const [giveItemData, setGiveItemData] = useState({
    item_id: '',
    quantity: 1,
    enhancement_level: 0,
  });
  const [giveCurrencyData, setGiveCurrencyData] = useState({
    amount: 0,
    type: 'add' as 'add' | 'subtract' | 'set'
  });

  // 새 등급 추가 폼
  const [showAddRarityForm, setShowAddRarityForm] = useState(false);
  const [editingRarity, setEditingRarity] = useState<ItemRarity | null>(null);
  const [newRarity, setNewRarity] = useState({
    name: '',
    description: '',
    color: '#6B7280',
    sort_order: 0,
  });

  // 강화 시스템 모달 상태 추가
  const [showEnhancementSystemModal, setShowEnhancementSystemModal] = useState(false);

  useEffect(() => {
    fetchItems();
    fetchRarities();
    fetchSystemSettings();
  }, [roomId]);

  // 실제 데이터베이스 연동 함수들 구현
  const fetchItems = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRarities = async () => {
    try {
      const { data, error } = await supabase
        .from('item_rarities')
        .select('*')
        .eq('room_id', roomId)
        .order('sort_order');

      if (error) throw error;
      setRarities(data || []);
    } catch (error) {
      console.error('등급 로드 실패:', error);
    }
  };

  const fetchSystemSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('scenario_system_enabled')
        .eq('id', roomId)
        .single();

      if (error) throw error;
      
      setSystemSettings({
        scenario_system_enabled: data?.scenario_system_enabled || false
      });
    } catch (error) {
      console.error('시스템 설정 로드 실패:', error);
    }
  };

  const fetchParticipantInventory = async (participantId: string) => {
    try {
      const { data: inventoryData, error: inventoryError } = await supabase
        .from('participant_inventory')
        .select(`
          *,
          room_items(name, image_url, rarity, rarity_color)
        `)
        .eq('participant_id', participantId);

      if (inventoryError) throw inventoryError;

      const { data: currencyData, error: currencyError } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', participantId)
        .single();

      if (currencyError && currencyError.code !== 'PGRST116') {
        throw currencyError;
      }

      setParticipantInventory(inventoryData?.map(item => ({
        ...item,
        name: item.room_items?.name,
        image_url: item.room_items?.image_url,
        rarity: item.room_items?.rarity,
        rarity_color: item.room_items?.rarity_color
      })) || []);
      
      setParticipantCurrency(currencyData?.amount || 0);
    } catch (error) {
      console.error('참가자 인벤토리 로드 실패:', error);
    }
  };

  // 골드 지급/차감 함수 추가
  const giveCurrencyToParticipant = async () => {
    if (!selectedParticipant || giveCurrencyData.amount <= 0) {
      alert('참가자를 선택하고 올바른 금액을 입력해주세요.');
      return;
    }

    try {
      // 현재 화폐 정보 가져오기
      const { data: currentCurrency, error: fetchError } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', selectedParticipant.id)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        throw fetchError;
      }

      const currentAmount = currentCurrency?.amount || 0;
      let newAmount = 0;

      switch (giveCurrencyData.type) {
        case 'add':
          newAmount = currentAmount + giveCurrencyData.amount;
          break;
        case 'subtract':
          newAmount = Math.max(0, currentAmount - giveCurrencyData.amount);
          break;
        case 'set':
          newAmount = giveCurrencyData.amount;
          break;
      }

      if (currentCurrency) {
        // 기존 화폐 업데이트
        const { error } = await supabase
          .from('participant_currency')
          .update({ amount: newAmount })
          .eq('participant_id', selectedParticipant.id);

        if (error) throw error;
      } else {
        // 새 화폐 레코드 생성
        const { error } = await supabase
          .from('participant_currency')
          .insert({
            participant_id: selectedParticipant.id,
            amount: newAmount
          });

        if (error) throw error;
      }

      const actionText = giveCurrencyData.type === 'add' ? '지급' : 
                        giveCurrencyData.type === 'subtract' ? '차감' : '설정';
      alert(`골드가 ${actionText}되었습니다! (${currentAmount} → ${newAmount})`);
      
      setShowGiveCurrencyForm(false);
      setGiveCurrencyData({ amount: 0, type: 'add' });
      fetchParticipantInventory(selectedParticipant.id);
    } catch (error) {
      console.error('골드 처리 실패:', error);
      alert('골드 처리에 실패했습니다.');
    }
  };

  // 시스템 설정 업데이트 함수
  const updateSystemSettings = async (settings: any) => {
    try {
      const { error } = await supabase
        .from('rooms')
        .update(settings)
        .eq('id', roomId);

      if (error) throw error;

      setSystemSettings(prev => ({ ...prev, ...settings }));
      alert('시스템 설정이 업데이트되었습니다.');
    } catch (error) {
      console.error('시스템 설정 업데이트 실패:', error);
      alert('시스템 설정 업데이트에 실패했습니다.');
    }
  };

  // 아이템 추가 함수
  const addItem = async () => {
    if (!newItem.name.trim()) {
      alert('아이템 이름을 입력해주세요.');
      return;
    }

    try {
      setLoading(true);
      const finalImageUrl = useUploadedImage && uploadedImage ? 
        uploadedImage : 
        newItem.image_url || `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28newItem.name%20%20%20%20item%20icon%20game%29%7D&width=200&height=200&seq=${Date.now()}&orientation=squarish`;

      const { error } = await supabase
        .from('room_items')
        .insert({
          room_id: roomId,
          name: newItem.name.trim(),
          description: newItem.description.trim(),
          image_url: finalImageUrl,
          rarity: newItem.rarity || null,
          custom_rarity: newItem.custom_rarity || null,
          rarity_color: newItem.rarity_color,
          level: newItem.level,
          is_enhanceable: newItem.is_enhanceable,
          max_enhancement: newItem.max_enhancement,
          max_stack: newItem.max_stack,
          base_enhance_rate: newItem.base_enhance_rate,
          enhance_rate_decrease: newItem.enhance_rate_decrease,
          destroy_start_level: newItem.destroy_start_level,
          destroy_rate_increase: newItem.destroy_rate_increase,
          has_durability: newItem.has_durability,
          max_durability: newItem.max_durability,
          repair_cost_multiplier: newItem.repair_cost_multiplier,
          is_tradeable: newItem.is_tradeable,
          is_decomposable: newItem.is_decomposable,
          can_buy_from_shop: newItem.can_buy_from_shop,
          shop_buy_price: newItem.shop_buy_price,
          shop_stock: newItem.shop_stock,
          shop_description: newItem.shop_description.trim(),
          can_sell_to_shop: newItem.can_sell_to_shop,
          sell_price: newItem.sell_price,
          allowed_enhance_materials: newItem.allowed_enhance_materials,
          can_list_in_user_shop: newItem.can_list_in_user_shop,
        });

      if (error) throw error;

      alert('아이템이 생성되었습니다!');
      setShowAddItemForm(false);
      resetNewItemForm();
      fetchItems();
    } catch (error) {
      console.error('아이템 추가 실패:', error);
      alert('아이템 추가에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 아이템 수정 함수
  const editItem = (item: RoomItem) => {
    setEditingItem({
      ...item,
      image_url: item.image_url || '',
      allowed_enhance_materials: item.allowed_enhance_materials || [],
      base_enhance_rate: item.base_enhance_rate || 70,
      enhance_rate_decrease: item.enhance_rate_decrease || 10,
      destroy_start_level: item.destroy_start_level || 5,
      destroy_rate_increase: item.destroy_rate_increase || 5,
      max_enhancement: item.max_enhancement || 10,
    });
    setEditUploadedImage('');
    setEditUseUploadedImage(false);
    setEditItemTab('basic');
  };

  // 아이템 업데이트 함수
  const updateItem = async () => {
    if (!editingItem) return;

    try {
      setLoading(true);
      const finalImageUrl = editUseUploadedImage && editUploadedImage ? 
        editUploadedImage : 
        editingItem.image_url;

      const updateData: any = {
        name: editingItem.name,
        description: editingItem.description,
        image_url: finalImageUrl,
        rarity: editingItem.rarity,
        custom_rarity: editingItem.custom_rarity,
        rarity_color: editingItem.rarity_color,
        base_enhance_rate: editingItem.base_enhance_rate,
        enhance_rate_decrease: editingItem.enhance_rate_decrease,
        destroy_start_level: editingItem.destroy_start_level,
        destroy_rate_increase: editingItem.destroy_rate_increase,
        max_enhancement: editingItem.max_enhancement,
        allowed_enhance_materials: editingItem.allowed_enhance_materials,
        can_buy_from_shop: editingItem.can_buy_from_shop,
        shop_buy_price: editingItem.shop_buy_price,
        shop_stock: editingItem.shop_stock,
        shop_description: editingItem.shop_description,
        can_sell_to_shop: editingItem.can_sell_to_shop,
        sell_price: editingItem.sell_price,
        can_list_in_user_shop: editingItem.can_list_in_user_shop,
      };

      const { error } = await supabase
        .from('room_items')
        .update(updateData)
        .eq('id', editingItem.id);

      if (error) throw error;

      alert('아이템이 수정되었습니다!');
      setEditingItem(null);
      setEditUploadedImage('');
      setEditUseUploadedImage(false);
      setEditItemTab('basic');
      fetchItems();
    } catch (error) {
      console.error('아이템 수정 실패:', error);
      alert('아이템 수정에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 아이템 삭제 함수
  const deleteItem = async (id: string) => {
    const confirmed = confirm('이 아이템을 삭제하시겠습니까?');
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('room_items')
        .delete()
        .eq('id', id);

      if (error) throw error;

      alert('아이템이 삭제되었습니다.');
      fetchItems();
    } catch (error) {
      console.error('아이템 삭제 실패:', error);
      alert('아이템 삭제에 실패했습니다.');
    }
  };

  // 등급 추가 함수
  const addRarity = async () => {
    if (!newRarity.name.trim()) {
      alert('등급 이름을 입력해주세요.');
      return;
    }

    try {
      setLoading(true);
      const { error } = await supabase
        .from('item_rarities')
        .insert({
          room_id: roomId,
          name: newRarity.name.trim(),
          description: newRarity.description.trim(),
          color: newRarity.color,
          sort_order: newRarity.sort_order,
        });

      if (error) throw error;

      alert('등급이 생성되었습니다!');
      setShowAddRarityForm(false);
      resetRarityForm();
      fetchRarities();
    } catch (error) {
      console.error('등급 추가 실패:', error);
      alert('등급 추가에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 등급 업데이트 함수
  const updateRarity = async () => {
    if (!editingRarity || !newRarity.name.trim()) {
      alert('등급 이름을 입력해주세요.');
      return;
    }

    try {
      setLoading(true);
      const { error } = await supabase
        .from('item_rarities')
        .update({
          name: newRarity.name.trim(),
          description: newRarity.description.trim(),
          color: newRarity.color,
          sort_order: newRarity.sort_order,
        })
        .eq('id', editingRarity.id);

      if (error) throw error;

      alert('등급이 수정되었습니다!');
      setShowAddRarityForm(false);
      setEditingRarity(null);
      resetRarityForm();
      fetchRarities();
    } catch (error) {
      console.error('등급 수정 실패:', error);
      alert('등급 수정에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 등급 삭제 함수
  const deleteRarity = async (id: string) => {
    const confirmed = confirm('이 등급을 삭제하시겠습니까?');
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('item_rarities')
        .delete()
        .eq('id', id);

      if (error) throw error;

      alert('등급이 삭제되었습니다.');
      fetchRarities();
    } catch (error) {
      console.error('등급 삭제 실패:', error);
      alert('등급 삭제에 실패했습니다.');
    }
  };

  // 등급 편집 함수
  const editRarity = (rarity: ItemRarity) => {
    setEditingRarity(rarity);
    setNewRarity({
      name: rarity.name,
      description: rarity.description,
      color: rarity.color,
      sort_order: rarity.sort_order,
    });
    setShowAddRarityForm(true);
  };

  // 참가자에게 아이템 지급 함수
  const giveItemToParticipant = async () => {
    if (!selectedParticipant || !giveItemData.item_id) {
      alert('참가자와 아이템을 선택해주세요.');
      return;
    }

    try {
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
    }
  };

  // 참가자에게서 아이템 제거 함수
  const removeItemFromParticipant = async (itemId: string, enhancementLevel: number) => {
    if (!selectedParticipant) return;

    const confirmed = confirm('이 아이템을 제거하시겠습니까?');
    if (!confirm) return;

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

  // 선택된 참가자 변경 시 인벤토리 로드
  useEffect(() => {
    if (selectedParticipant) {
      fetchParticipantInventory(selectedParticipant.id);
    }
  }, [selectedParticipant]);

  // 이미지 업로드 핸들러
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('파일 크기는 5MB 이하여야 합니다.');
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert('이미지 파일만 업로드 가능합니다.');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setUploadedImage(result);
        setUseUploadedImage(true);
      };
      reader.readAsDataURL(file);
    }
  };

  // 아이템 수정용 이미지 업로드 핸들러 추가
  const handleEditImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('파일 크기는 5MB 이하여야 합니다.');
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert('이미지 파일만 업로드 가능합니다.');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setEditUploadedImage(result);
        setEditUseUploadedImage(true);
        // 수정 중인 아이템의 이미지 URL 업데이트
        if (editingItem) {
          setEditingItem({ ...editingItem, image_url: result });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // 현재 이미지 URL 가져오기
  const getCurrentImageUrl = () => {
    if (useUploadedImage && uploadedImage) return uploadedImage;
    if (newItem.image_url.trim()) return newItem.image_url;
    if (newItem.name.trim()) {
      return `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28newItem.name%20%20%20%20item%20icon%20game%29%7D&width=80&height=80&seq=${Date.now()}&orientation=squarish`;
    }
    return '';
  };

  const resetNewItemForm = () => {
    setNewItem({
      name: '',
      description: '',
      image_url: '',
      rarity: '',
      custom_rarity: '',
      rarity_color: '#6B7280',
      level: 1,
      is_enhanceable: false,
      max_enhancement: 10,
      max_stack: 1,
      base_enhance_rate: 70,
      enhance_rate_decrease: 10,
      destroy_start_level: 5,
      destroy_rate_increase: 5,
      has_durability: false,
      max_durability: 100,
      repair_cost_multiplier: 1.0,
      is_tradeable: true,
      is_decomposable: false,
      can_buy_from_shop: false,
      shop_buy_price: 0,
      shop_stock: 0,
      shop_description: '',
      can_sell_to_shop: false,
      sell_price: 0,
      allowed_enhance_materials: [] as string[],
      material_quantities: {} as { [key: string]: number },
      decompose_materials: [] as Array<{ item_id: string; quantity: number }>,
      can_list_in_user_shop: true,
    });
    setUploadedImage('');
    setUseUploadedImage(false);
    setItemFormTab('basic');
  };

  const resetRarityForm = () => {
    setNewRarity({
      name: '',
      description: '',
      color: '#6B7280',
      sort_order: 0,
    });
  };

  // 아이템 관리 UI
  const renderItemsTab = () => (
    <div className="space-y-6">
      {/* 헤더 섹션 */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold mb-2 flex items-center">
              <i className="ri-box-3-line"></i>
              아이템 관리
            </h3>
            <p className="text-blue-100 text-sm">게임에서 사용할 아이템을 생성하고 관리하세요</p>
          </div>
            <button
              onClick={() => setShowAddItemForm(true)}
              className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-lg font-medium flex items-center space-x-2"
              type="button"
            >
              <i className="ri-add-line text-lg"></i>
              <span>아이템 추가</span>
            </button>
        </div>
      </div>

      {/* 아이템 추가 폼 */}
      {showAddItemForm && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-6 py-4">
            <h4 className="font-bold text-white text-lg flex items-center">
              <i className="ri-box-3-line mr-2"></i>
              {editingItem ? '아이템 수정' : '새 아이템 생성'}
            </h4>
          </div>

          {/* 탭 메뉴 */}
          <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
            <div className="flex space-x-1">
              <button
                onClick={() => setItemFormTab('basic')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  itemFormTab === 'basic'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                }`}
                type="button"
              >
                기본 정보
              </button>
              <button
                onClick={() => setItemFormTab('game')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  itemFormTab === 'game'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                }`}
                type="button"
              >
                게임 설정
              </button>
              <button
                onClick={() => setItemFormTab('shop')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  itemFormTab === 'shop'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                }`}
                type="button"
              >
                상점 설정
              </button>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {/* 기본 정보 탭 */}
            {itemFormTab === 'basic' && (
              <>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">아이템 이름 *</label>
                  <input
                    type="text"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    placeholder="아이템 이름을 입력하세요"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">아이템 설명</label>
                  <textarea
                    value={newItem.description}
                    onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                    placeholder="아이템에 대한 설명을 입력하세요"
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 이미지 업로드 섹션 */}
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">아이템 이미지</label>
                  <div className="flex items-center space-x-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="text-sm"
                    />
                    <span className="text-xs text-gray-500">또는</span>
                    <input
                      type="text"
                      value={newItem.image_url}
                      onChange={(e) => {
                        setNewItem({ ...newItem, image_url: e.target.value });
                        setUseUploadedImage(false);
                      }}
                      placeholder="이미지 URL 입력"
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  {getCurrentImageUrl() && (
                    <img src={getCurrentImageUrl()} alt="미리보기" className="w-20 h-20 object-cover rounded-lg border border-gray-300 mt-2" />
                  )}
                </div>

                {/* 등급 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">등급</label>
                    <select
                      value={newItem.rarity}
                      onChange={(e) => setNewItem({ ...newItem, rarity: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
                    >
                      <option value="">등급 선택</option>
                      {rarities.map((rarity) => (
                        <option key={rarity.id} value={rarity.name}>
                          {rarity.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">등급 색상</label>
                    <input
                      type="color"
                      value={newItem.rarity_color}
                      onChange={(e) => setNewItem({ ...newItem, rarity_color: e.target.value })}
                      className="w-full h-12 border border-gray-300 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>
              </>
            )}

            {/* 게임 설정 탭 */}
            {itemFormTab === 'game' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">레벨</label>
                    <input
                      type="number"
                      value={newItem.level}
                      onChange={(e) => setNewItem({ ...newItem, level: parseInt(e.target.value) || 1 })}
                      min="1"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">최대 스택</label>
                    <input
                      type="number"
                      value={newItem.max_stack}
                      onChange={(e) => setNewItem({ ...newItem, max_stack: parseInt(e.target.value) || 1 })}
                      min="1"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* 기타 게임 설정 */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="is_tradeable"
                      checked={newItem.is_tradeable}
                      onChange={(e) => setNewItem({ ...newItem, is_tradeable: e.target.checked })}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label htmlFor="is_tradeable" className="text-sm font-semibold text-gray-700">
                      거래 가능
                    </label>
                  </div>
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="is_decomposable"
                      checked={newItem.is_decomposable}
                      onChange={(e) => setNewItem({ ...newItem, is_decomposable: e.target.checked })}
                      className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                    />
                    <label htmlFor="is_decomposable" className="text-sm font-semibold text-gray-700">
                      분해 가능
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* 상점 설정 탭 */}
            {itemFormTab === 'shop' && (
              <>
                {/* 구매 설정 */}
                <div className="space-y-4 p-4 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="can_buy_from_shop"
                      checked={newItem.can_buy_from_shop}
                      onChange={(e) => setNewItem({ ...newItem, can_buy_from_shop: e.target.checked })}
                      className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                    />
                    <label htmlFor="can_buy_from_shop" className="text-sm font-semibold text-gray-700">
                      상점에서 구매 가능
                    </label>
                  </div>

                  {newItem.can_buy_from_shop && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-gray-700">구매 가격</label>
                          <input
                            type="number"
                            value={newItem.shop_buy_price}
                            onChange={(e) => setNewItem({ ...newItem, shop_buy_price: parseInt(e.target.value) || 0 })}
                            min="0"
                            className="w-12  px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-gray-700">재고 수량 (0 = 무제한)</label>
                          <input
                            type="number"
                            value={newItem.shop_stock}
                            onChange={(e) => setNewItem({ ...newItem, shop_stock: parseInt(e.target.value) || 0 })}
                            min="0"
                            className="w-12  px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="block text-sm font-semibold text-gray-700">상점 설명</label>
                        <textarea
                          value={newItem.shop_description}
                          onChange={(e) => setNewItem({ ...newItem, shop_description: e.target.value })}
                          placeholder="상점에서 표시될 아이템 설명"
                          rows={3}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* 판매 설정 */}
                <div className="space-y-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="can_sell_to_shop"
                      checked={newItem.can_sell_to_shop}
                      onChange={(e) => setNewItem({ ...newItem, can_sell_to_shop: e.target.checked })}
                      className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
                    />
                    <label htmlFor="can_sell_to_shop" className="text-sm font-semibold text-gray-700">
                      상점에 판매 가능
                    </label>
                  </div>

                  {newItem.can_sell_to_shop && (
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">판매 가격</label>
                      <input
                        type="number"
                        value={newItem.sell_price}
                        onChange={(e) => setNewItem({ ...newItem, sell_price: parseInt(e.target.value) || 0 })}
                        min="0"
                        className="w-12  px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      />
                    </div>
                  )}
                </div>

                {/* 유저 상점 설정 */}
                <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="can_list_in_user_shop"
                      checked={newItem.can_list_in_user_shop}
                      onChange={(e) => setNewItem({ ...newItem, can_list_in_user_shop: e.target.checked })}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label htmlFor="can_list_in_user_shop" className="text-sm font-semibold text-gray-700">
                      유저 상점 등록 허용
                    </label>
                  </div>
                  <div className="text-xs text-blue-600 bg-blue-100 p-3 rounded-lg">
                    <p className="font-medium mb-1">💡 유저 상점 등록 허용이란?</p>
                    <ul className="space-y-1 text-blue-700">
                      <li>• 체크 시: 유저들이 이 아이템을 유저 상점에 직접 등록하여 다른 유저들과 거래할 수 있습니다</li>
                      <li>• 체크 해제 시: 이 아이템은 유저 상점에 등록할 수 없으며, 관리자 상점에서만 구매 가능합니다</li>
                      <li>• 특별한 아이템이나 제한된 아이템의 경우 체크를 해제하여 통제할 수 있습니다</li>
                    </ul>
                  </div>
                </div>
              </>
            )}

            {/* 저장 / 취소 버튼 */}
            <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowAddItemForm(false);
                  resetNewItemForm();
                }}
                className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 cursor-pointer"
                type="button"
              >
                취소
              </button>
              <button
                onClick={editingItem ? updateItem : addItem}
                className="px-8 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 cursor-pointer"
                type="button"
              >
                {editingItem ? '수정 완료' : '아이템 생성'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 아이템 목록 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <h4 className="font-bold text-gray-800 flex items-center">
            <i className="ri-list-check mr-2"></i>
            아이템 목록
            <span className="ml-2 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
              {items.length}개
            </span>
          </h4>
        </div>

        <div className="p-6">
          {items.length === 0 ? (
            <p className="text-gray-500 text-center">아이템이 없습니다.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((item) => (
                <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center space-x-3 mb-2">
                    {item.image_url && (
                      <img src={item.image_url} alt={item.name} className="w-12 h-12 object-cover rounded-lg border border-gray-200" />
                    )}
                    <div>
                      <h5 className="font-bold text-gray-800">{item.name}</h5>
                      {item.rarity && (
                        <span
                          className="text-xs font-medium px-2 py-1 rounded-full"
                          style={{
                            backgroundColor: `${item.rarity_color}20`,
                            color: item.rarity_color
                          }}
                        >
                          {item.rarity}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2">{item.description}</p>

                  {/* 상점 설정 상태 표시 */}
                  <div className="flex flex-wrap gap-1 mt-2 mb-3">
                    {item.can_buy_from_shop && (
                      <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">
                        구매가능
                      </span>
                    )}
                    {item.can_sell_to_shop && (
                      <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full">
                        판매가능
                      </span>
                    )}
                    {item.can_list_in_user_shop !== false && (
                      <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                        유저상점
                      </span>
                    )}
                    {item.can_list_in_user_shop === false && (
                      <span className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded-full">
                        유저상점 제한
                      </span>
                    )}
                  </div>

                  <div className="flex justify-end space-x-2 mt-3">
                    <button
                      onClick={() => editItem(item)}
                      className="px-2 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600"
                      type="button"
                    >
                      편집
                    </button>
                    <button
                      onClick={() => deleteItem(item.id)}
                      className="px-2 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600"
                      type="button"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 아이템 수정 모달 */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 z-10">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-gray-800">아이템 수정</h3>
                <button
                  onClick={() => {
                    setEditingItem(null);
                    setEditUploadedImage('');
                    setEditUseUploadedImage(false);
                    setEditItemTab('basic');
                  }}
                  className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
                  type="button"
                >
                  ×
                </button>
              </div>
            </div>

            {/* 탭 메뉴 */}
            <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
              <div className="flex space-x-1">
                <button
                  onClick={() => setEditItemTab('basic')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    editItemTab === 'basic'
                      ? 'bg-blue-500 text-white'
                      : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                  }`}
                  type="button"
                >
                  📝 기본 정보
                </button>
                <button
                  onClick={() => setEditItemTab('shop')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    editItemTab === 'shop'
                      ? 'bg-blue-500 text-white'
                      : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                  }`}
                  type="button"
                >
                  🛒 상점 설정
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* 기본 정보 탭 */}
              {editItemTab === 'basic' && (
                <>
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">아이템 이름</label>
                    <input
                      type="text"
                      value={editingItem.name}
                      onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">아이템 설명</label>
                    <textarea
                      value={editingItem.description || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">아이템 이미지</label>
                    <div className="flex items-center space-x-3">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleEditImageUpload}
                        className="text-sm"
                      />
                      <span className="text-xs text-gray-500">또는</span>
                      <input
                        type="text"
                        value={editingItem.image_url}
                        onChange={(e) => {
                          setEditingItem({ ...editingItem, image_url: e.target.value });
                          setEditUseUploadedImage(false);
                        }}
                        placeholder="이미지 URL 입력"
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    {(editUseUploadedImage ? editUploadedImage : editingItem.image_url) && (
                      <img
                        src={editUseUploadedImage ? editUploadedImage : editingItem.image_url}
                        alt="미리보기"
                        className="w-20 h-20 object-cover rounded-lg border border-gray-300"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">등급</label>
                      <select
                        value={editingItem.rarity || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, rarity: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
                      >
                        <option value="">등급 선택</option>
                        {rarities.map((rarity) => (
                          <option key={rarity.id} value={rarity.name}>
                            {rarity.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">등급 색상</label>
                      <input
                        type="color"
                        value={editingItem.rarity_color || '#6B7280'}
                        onChange={(e) => setEditingItem({ ...editingItem, rarity_color: e.target.value })}
                        className="w-full h-12 border border-gray-300 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* 상점 설정 탭 */}
              {editItemTab === 'shop' && (
                <>
                  {/* 구매 설정 */}
                  <div className="space-y-4 p-4 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="edit_can_buy_from_shop"
                        checked={editingItem.can_buy_from_shop || false}
                        onChange={(e) => setEditingItem({ ...editingItem, can_buy_from_shop: e.target.checked })}
                        className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                      />
                      <label htmlFor="edit_can_buy_from_shop" className="text-sm font-semibold text-gray-700">
                        상점에서 구매 가능
                      </label>
                    </div>

                    {editingItem.can_buy_from_shop && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="block text-sm font-semibold text-gray-700">구매 가격</label>
                            <input
                              type="number"
                              value={editingItem.shop_buy_price || 0}
                              onChange={(e) => setEditingItem({ ...editingItem, shop_buy_price: parseInt(e.target.value) || 0 })}
                              min="0"
                              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="block text-sm font-semibold text-gray-700">재고 수량 (0 = 무제한)</label>
                            <input
                              type="number"
                              value={editingItem.shop_stock || 0}
                              onChange={(e) => setEditingItem({ ...editingItem, shop_stock: parseInt(e.target.value) || 0 })}
                              min="0"
                              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-gray-700">상점 설명</label>
                          <textarea
                            value={editingItem.shop_description || ''}
                            onChange={(e) => setEditingItem({ ...editingItem, shop_description: e.target.value })}
                            placeholder="상점에서 표시될 아이템 설명"
                            rows={3}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* 판매 설정 */}
                  <div className="space-y-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="edit_can_sell_to_shop"
                        checked={editingItem.can_sell_to_shop || false}
                        onChange={(e) => setEditingItem({ ...editingItem, can_sell_to_shop: e.target.checked })}
                        className="w-4 h-4 text-yellow-600 border-gray-300 rounded focus:ring-yellow-500"
                      />
                      <label htmlFor="edit_can_sell_to_shop" className="text-sm font-semibold text-gray-700">
                        상점에 판매 가능
                      </label>
                    </div>

                    {editingItem.can_sell_to_shop && (
                      <div className="space-y-2">
                        <label className="block text-sm font-semibold text-gray-700">판매 가격</label>
                        <input
                          type="number"
                          value={editingItem.sell_price || 0}
                          onChange={(e) => setEditingItem({ ...editingItem, sell_price: parseInt(e.target.value) || 0 })}
                          min="0"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                        />
                      </div>
                    )}
                  </div>

                  {/* 유저 상점 설정 */}
                  <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="edit_can_list_in_user_shop"
                        checked={editingItem.can_list_in_user_shop !== false}
                        onChange={(e) => setEditingItem({ ...editingItem, can_list_in_user_shop: e.target.checked })}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <label htmlFor="edit_can_list_in_user_shop" className="text-sm font-semibold text-gray-700">
                        유저 상점 등록 허용
                      </label>
                    </div>
                    <div className="text-xs text-blue-600 bg-blue-100 p-3 rounded-lg">
                      <p className="font-medium mb-1">💡 유저 상점 등록 허용이란?</p>
                      <ul className="space-y-1 text-blue-700">
                        <li>• 체크 시: 유저들이 이 아이템을 유저 상점에 직접 등록하여 다른 유저들과 거래할 수 있습니다</li>
                        <li>• 체크 해제 시: 이 아이템은 유저 상점에 등록할 수 없으며, 관리자 상점에서만 구매 가능합니다</li>
                        <li>• 특별한 아이템이나 제한된 아이템의 경우 체크를 해제하여 통제할 수 있습니다</li>
                      </ul>
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
                <button
                  onClick={() => {
                    setEditingItem(null);
                    setEditUploadedImage('');
                    setEditUseUploadedImage(false);
                    setEditItemTab('basic');
                  }}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 cursor-pointer"
                  type="button"
                >
                  취소
                </button>
                <button
                  onClick={updateItem}
                  className="px-8 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 cursor-pointer"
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
  );

  // 등급 관리 UI
  const renderRaritiesTab = () => (
    <div className="space-y-6">
      {/* 헤더 섹션 */}
      <div className="bg-gradient-to-r from-yellow-500 to-orange-600 rounded-xl p-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold mb-2 flex items-center">
              <i className="ri-star-line mr-3"></i>
              등급 관리
            </h3>
            <p className="text-yellow-100 text-sm">아이템 등급을 생성하고 관리하세요</p>
          </div>
          <button
            onClick={() => setShowAddRarityForm(true)}
            className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-lg font-medium flex items-center space-x-2"
            type="button"
          >
            <i className="ri-add-line text-lg"></i>
            <span>등급 추가</span>
          </button>
        </div>
      </div>

      {/* 등급 추가/수정 폼 */}
      {showAddRarityForm && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-yellow-500 to-orange-600 px-6 py-4">
            <h4 className="font-bold text-white text-lg flex items-center">
              <i className="ri-star-line mr-2"></i>
              {editingRarity ? '등급 수정' : '새 등급 생성'}
            </h4>
          </div>

          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">등급 이름 *</label>
              <input
                type="text"
                value={newRarity.name}
                onChange={(e) => setNewRarity({ ...newRarity, name: e.target.value })}
                placeholder="등급 이름을 입력하세요"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">등급 설명</label>
              <textarea
                value={newRarity.description}
                onChange={(e) => setNewRarity({ ...newRarity, description: e.target.value })}
                placeholder="등급에 대한 설명을 입력하세요"
                rows={3}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-700">등급 색상</label>
                <input
                  type="color"
                  value={newRarity.color}
                  onChange={(e) => setNewRarity({ ...newRarity, color: e.target.value })}
                  className="w-full h-12 border border-gray-300 rounded-lg cursor-pointer"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-700">정렬 순서</label>
                <input
                  type="number"
                  value={newRarity.sort_order}
                  onChange={(e) => setNewRarity({ ...newRarity, sort_order: parseInt(e.target.value) || 0 })}
                  min="0"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setShowAddRarityForm(false);
                  setEditingRarity(null);
                  resetRarityForm();
                }}
                className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 cursor-pointer"
                type="button"
              >
                취소
              </button>
              <button
                onClick={editingRarity ? updateRarity : addRarity}
                className="px-8 py-3 bg-gradient-to-r from-yellow-500 to-orange-600 text-white rounded-lg font-medium hover:from-yellow-600 hover:to-orange-700 cursor-pointer"
                type="button"
              >
                {editingRarity ? '수정 완료' : '등급 생성'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 등급 목록 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <h4 className="font-bold text-gray-800 flex items-center">
            <i className="ri-list-check mr-2"></i>
            등급 목록
            <span className="ml-2 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm font-medium">
              {rarities.length}개
            </span>
          </h4>
        </div>

        <div className="p-6">
          {rarities.length === 0 ? (
            <p className="text-gray-500 text-center">등급이 없습니다.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rarities.map((rarity) => (
                <div key={rarity.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center space-x-3 mb-2">
                    <div
                      className="w-8 h-8 rounded-full"
                      style={{ backgroundColor: rarity.color }}
                    ></div>
                    <div>
                      <h5 className="font-bold text-gray-800">{rarity.name}</h5>
                      <span className="text-xs text-gray-500">순서: {rarity.sort_order}</span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2">{rarity.description}</p>

                  <div className="flex justify-end space-x-2 mt-3">
                    <button
                      onClick={() => editRarity(rarity)}
                      className="px-2 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600"
                      type="button"
                    >
                      편집
                    </button>
                    <button
                      onClick={() => deleteRarity(rarity.id)}
                      className="px-2 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600"
                      type="button"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // 인벤토리 관리 UI
  const renderInventoryTab = () => (
    <div className="space-y-6">
      {/* 헤더 섹션 */}
      <div className="bg-gradient-to-r from-green-600 to-teal-700 rounded-xl p-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold mb-2 flex items-center">
              <i className="ri-treasure-map-line mr-3"></i>
              인벤토리 관리
            </h3>
            <p className="text-green-100 text-sm">참가자들의 인벤토리를 관리하세요</p>
          </div>
        </div>
      </div>

      {/* 참가자 선택 */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <h4 className="font-bold text-gray-800 flex items-center">
            <i className="ri-user-line mr-2"></i>
            참가자 선택
          </h4>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {participants.map((participant) => (
              <button
                key={participant.id}
                onClick={() => setSelectedParticipant(participant)}
                className={`p-4 border rounded-lg text-left hover:bg-gray-50 transition-colors ${
                  selectedParticipant?.id === participant.id 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200'
                }`}
                type="button"
              >
                <div className="flex items-center space-x-3">
                  <img 
                    src={participant.profile_image || `https://readdy.ai/api/search-image?query=user%20avatar&width=40&height=40&seq=${participant.id}&orientation=squarish`} 
                    alt={participant.nickname}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div>
                    <h5 className="font-medium text-gray-800">{participant.nickname}</h5>
                    <p className="text-xs text-gray-500">ID: {participant.user_id.slice(0, 8)}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 선택된 참가자 인벤토리 */}
      {selectedParticipant && (
        <>
          {/* 골드 관리 */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-yellow-50 to-amber-50 px-6 py-4 border-b border-gray-200">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-gray-800 flex items-center">
                  <i className="ri-coins-line mr-2"></i>
                  골드 관리 - {selectedParticipant.nickname}
                </h4>
                <div className="flex items-center space-x-3">
                  <span className="text-lg font-bold text-yellow-600">
                    {participantCurrency.toLocaleString()} 골드
                  </span>
                  <button
                    onClick={() => setShowGiveCurrencyForm(true)}
                    className="px-4 py-2 bg-yellow-500 text-white rounded-lg text-sm font-medium hover:bg-yellow-600"
                    type="button"
                  >
                    골드 관리
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 골드 지급/차감 폼 */}
          {showGiveCurrencyForm && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-yellow-500 to-amber-600 px-6 py-4">
                <h4 className="font-bold text-white text-lg flex items-center">
                  <i className="ri-coins-line mr-2"></i>
                  골드 관리
                </h4>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">작업 유형</label>
                  <select
                    value={giveCurrencyData.type}
                    onChange={(e) => setGiveCurrencyData({ ...giveCurrencyData, type: e.target.value as 'add' | 'subtract' | 'set' })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 pr-8"
                  >
                    <option value="add">지급 (추가)</option>
                    <option value="subtract">차감</option>
                    <option value="set">설정 (덮어쓰기)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    {giveCurrencyData.type === 'add' ? '지급할 골드' : 
                     giveCurrencyData.type === 'subtract' ? '차감할 골드' : '설정할 골드'}
                  </label>
                  <input
                    type="number"
                    value={giveCurrencyData.amount}
                    onChange={(e) => setGiveCurrencyData({ ...giveCurrencyData, amount: parseInt(e.target.value) || 0 })}
                    min="0"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  />
                </div>

                <div className="bg-yellow-50 p-4 rounded-lg">
                  <p className="text-sm text-yellow-800">
                    현재 골드: <strong>{participantCurrency.toLocaleString()}</strong>
                    {giveCurrencyData.amount > 0 && (
                      <>
                        <br />
                        {giveCurrencyData.type === 'add' && 
                          `작업 후: ${(participantCurrency + giveCurrencyData.amount).toLocaleString()}`}
                        {giveCurrencyData.type === 'subtract' && 
                          `작업 후: ${Math.max(0, participantCurrency - giveCurrencyData.amount).toLocaleString()}`}
                        {giveCurrencyData.type === 'set' && 
                          `작업 후: ${giveCurrencyData.amount.toLocaleString()}`}
                      </>
                    )}
                  </p>
                </div>

                <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      setShowGiveCurrencyForm(false);
                      setGiveCurrencyData({ amount: 0, type: 'add' });
                    }}
                    className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 cursor-pointer"
                    type="button"
                  >
                    취소
                  </button>
                  <button
                    onClick={giveCurrencyToParticipant}
                    className="px-8 py-3 bg-gradient-to-r from-yellow-500 to-amber-600 text-white rounded-lg font-medium hover:from-yellow-600 hover:to-amber-700 cursor-pointer"
                    type="button"
                  >
                    실행
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 아이템 인벤토리 */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-gray-800 flex items-center">
                  <i className="ri-package-line mr-2"></i>
                  아이템 인벤토리 - {selectedParticipant.nickname}
                  <span className="ml-2 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                    {participantInventory.length}개
                  </span>
                </h4>
                <button
                  onClick={() => setShowGiveItemForm(true)}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                  type="button"
                >
                  아이템 지급
                </button>
              </div>
            </div>

            <div className="p-6">
              {participantInventory.length === 0 ? (
                <p className="text-gray-500 text-center">인벤토리가 비어있습니다.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {participantInventory.map((item) => (
                    <div key={`${item.item_id}-${item.enhancement_level}`} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center space-x-3 mb-2">
                        {item.image_url && (
                          <img src={item.image_url} alt={item.name} className="w-12 h-12 object-cover rounded-lg border border-gray-200" />
                        )}
                        <div>
                          <h5 className="font-bold text-gray-800">{item.name}</h5>
                          {item.rarity && (
                            <span
                              className="text-xs font-medium px-2 py-1 rounded-full"
                              style={{
                                backgroundColor: `${item.rarity_color}20`,
                                color: item.rarity_color
                              }}
                            >
                              {item.rarity}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>수량: <strong>{item.quantity}</strong></p>
                        <p>강화레벨: <strong>+{item.enhancement_level}</strong></p>
                      </div>

                      <div className="flex justify-end mt-3">
                        <button
                          onClick={() => removeItemFromParticipant(item.item_id, item.enhancement_level)}
                          className="px-2 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600"
                          type="button"
                        >
                          제거
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 아이템 지급 폼 */}
          {showGiveItemForm && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-green-600 to-teal-700 px-6 py-4">
                <h4 className="font-bold text-white text-lg flex items-center">
                  <i className="ri-gift-line mr-2"></i>
                  아이템 지급
                </h4>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">아이템 선택</label>
                  <select
                    value={giveItemData.item_id}
                    onChange={(e) => setGiveItemData({ ...giveItemData, item_id: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 pr-8"
                  >
                    <option value="">아이템을 선택하세요</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">수량</label>
                    <input
                      type="number"
                      value={giveItemData.quantity}
                      onChange={(e) => setGiveItemData({ ...giveItemData, quantity: parseInt(e.target.value) || 1 })}
                      min="1"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">강화 레벨</label>
                    <input
                      type="number"
                      value={giveItemData.enhancement_level}
                      onChange={(e) => setGiveItemData({ ...giveItemData, enhancement_level: parseInt(e.target.value) || 0 })}
                      min="0"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      setShowGiveItemForm(false);
                      setGiveItemData({ item_id: '', quantity: 1, enhancement_level: 0 });
                    }}
                    className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 cursor-pointer"
                    type="button"
                  >
                    취소
                  </button>
                  <button
                    onClick={giveItemToParticipant}
                    className="px-8 py-3 bg-gradient-to-r from-green-600 to-teal-700 text-white rounded-lg font-medium hover:from-green-700 hover:to-teal-800 cursor-pointer"
                    type="button"
                  >
                    지급
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );

  // 시스템 설정 UI 함수 추가
  const renderSystemsTab = () => (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-600 to-slate-700 rounded-xl p-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold mb-2 flex items-center">
              <i className="ri-settings-3-line mr-3"></i>
              시스템 설정
            </h3>
            <p className="text-gray-200 text-sm">게임 시스템들을 활성화하거나 비활성화하세요</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <h4 className="font-bold text-gray-800 flex items-center">
            <i className="ri-list-settings-line mr-2"></i>
            시스템 목록
          </h4>
        </div>

        <div className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div>
                <h5 className="font-medium text-gray-800">시나리오 시스템</h5>
                <p className="text-sm text-gray-600">게임 시나리오 및 줄거리 기능</p>
              </div>
              <div className="flex items-center">
                <button
                  onClick={() => updateSystemSettings({ scenario_system_enabled: !systemSettings.scenario_system_enabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                    systemSettings.scenario_system_enabled ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                  type="button"
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      systemSettings.scenario_system_enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // 강화 관리 UI 함수 수정
  const renderEnhancementTab = () => (
    <div className="space-y-6">
      {/* 헤더 섹션 */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-700 rounded-xl p-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold mb-2 flex items-center">
              <i className="ri-sword-line mr-3"></i>
              강화 관리
            </h3>
            <p className="text-purple-100 text-sm">아이템 강화 시스템을 설정하고 관리하세요</p>
          </div>
          <button
            onClick={() => setShowEnhancementSystemModal(true)}
            className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-lg font-medium flex items-center space-x-2"
            type="button"
          >
            <i className="ri-settings-3-line text-lg"></i>
            <span>강화 설정</span>
          </button>
        </div>
      </div>

      {/* 강화 시스템 안내 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <h4 className="font-bold text-gray-800 flex items-center">
            <i className="ri-information-line mr-2"></i>
            강화 시스템 안내
          </h4>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <i className="ri-arrow-up-line text-purple-600"></i>
                </div>
                <div>
                  <h5 className="font-semibold text-gray-800 mb-1">아이템 강화</h5>
                  <p className="text-sm text-gray-600">아이템의 성능을 향상시키는 시스템입니다. 강화 레벨이 높아질수록 더 강력해집니다.</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <i className="ri-percent-line text-blue-600"></i>
                </div>
                <div>
                  <h5 className="font-semibold text-gray-800 mb-1">성공률 시스템</h5>
                  <p className="text-sm text-gray-600">강화 레벨이 높아질수록 성공률이 낮아지며, 실패 시 아이템이 파괴될 수 있습니다.</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <i className="ri-coins-line text-yellow-600"></i>
                </div>
                <div>
                  <h5 className="font-semibold text-gray-800 mb-1">강화 비용</h5>
                  <p className="text-sm text-gray-600">강화에는 골드와 강화재료가 필요하며, 레벨이 높아질수록 더 많은 비용이 듭니다.</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <i className="ri-tools-line text-green-600"></i>
                </div>
                <div>
                  <h5 className="font-semibold text-gray-800 mb-1">강화재료</h5>
                  <p className="text-sm text-gray-600">강화에 사용되는 특별한 재료들로, 각각 다른 성공률 보너스를 제공합니다.</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <i className="ri-shield-line text-red-600"></i>
                </div>
                <div>
                  <h5 className="font-semibold text-gray-800 mb-1">보호 주문서</h5>
                  <p className="text-sm text-gray-600">강화 실패 시 아이템 파괴를 방지하는 특별한 아이템입니다.</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <i className="ri-settings-line text-orange-600"></i>
                </div>
                <div>
                  <h5 className="font-semibold text-gray-800 mb-1">강화 설정</h5>
                  <p className="text-sm text-gray-600">각 아이템별로 최대 강화 레벨, 성공률, 비용 등을 개별적으로 설정할 수 있습니다.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 빠른 액션 버튼들 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => setShowEnhancementSystemModal(true)}
          className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-shadow text-left group"
          type="button"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center group-hover:bg-purple-200 transition-colors">
              <i className="ri-settings-3-line text-purple-600 text-xl"></i>
            </div>
            <i className="ri-arrow-right-line text-gray-400 group-hover:text-gray-600"></i>
          </div>
          <h4 className="font-bold text-gray-800 mb-2">강화 설정 관리</h4>
          <p className="text-sm text-gray-600">아이템별 강화 설정을 추가하고 관리합니다</p>
        </button>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-3">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <i className="ri-tools-line text-blue-600 text-xl"></i>
            </div>
          </div>
          <h4 className="font-bold text-gray-800 mb-2">강화재료 관리</h4>
          <p className="text-sm text-gray-600">강화에 사용될 재료들을 관리합니다</p>
          <div className="mt-3 text-xs text-gray-500">강화 설정에서 관리 가능</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-3">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <i className="ri-user-line text-green-600 text-xl"></i>
            </div>
          </div>
          <h4 className="font-bold text-gray-800 mb-2">플레이어 강화</h4>
          <p className="text-sm text-gray-600">플레이어들이 실제로 강화를 진행합니다</p>
          <div className="mt-3 text-xs text-gray-500">게임 내에서 이용 가능</div>
        </div>
      </div>

      {/* 강화 통계 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
          <h4 className="font-bold text-gray-800 flex items-center">
            <i className="ri-bar-chart-line mr-2"></i>
            강화 시스템 현황
          </h4>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600 mb-1">
                {items.filter(item => item.is_enhanceable).length}
              </div>
              <div className="text-sm text-purple-700">강화 가능 아이템</div>
            </div>
            
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {items.filter(item => item.max_enhancement && item.max_enhancement > 0).length}
              </div>
              <div className="text-sm text-blue-700">설정 완료 아이템</div>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600 mb-1">
                {Math.max(...items.map(item => item.max_enhancement || 0), 0)}
              </div>
              <div className="text-sm text-green-700">최대 강화 레벨</div>
            </div>
            
            <div className="text-center p-4 bg-yellow-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600 mb-1">
                {items.filter(item => item.allowed_enhance_materials && item.allowed_enhance_materials.length > 0).length}
              </div>
              <div className="text-sm text-yellow-700">재료 설정 완료</div>
            </div>
          </div>
        </div>
      </div>

      {/* 강화 시스템 모달 */}
      {showEnhancementSystemModal && (
        <EnhancementSystemModal
          isOpen={showEnhancementSystemModal}
          onClose={() => setShowEnhancementSystemModal(false)}
          roomId={roomId}
        />
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-gray-800 to-slate-900 px-6 py-4 text-white">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">게임 아이템 관리</h2>
            <div className="flex items-center space-x-3">
              <button
                onClick={onClose}
                className="text-gray-300 hover:text-white text-2xl font-bold"
                type="button"
              >
                ×
              </button>
            </div>
          </div>
        </div>

        {/* 탭 메뉴 */}
        <div className="bg-gray-100 border-b border-gray-200">
          <div className="flex overflow-x-auto px-6 py-3 space-x-1">
            {([
              { key: 'items', label: '아이템', icon: 'ri-box-3-line' },
              { key: 'rarities', label: '등급', icon: 'ri-star-line' },
              { key: 'inventory', label: '인벤토리', icon: 'ri-treasure-map-line' },
              { key: 'enhancement', label: '강화 관리', icon: 'ri-sword-line' },
              { key: 'systems', label: '시스템', icon: 'ri-settings-3-line' }
            ] as const).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap flex items-center space-x-1 transition-colors ${
                  activeTab === tab.key
                    ? 'bg-white text-gray-800 shadow'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-gray-200'
                }`}
                type="button"
              >
                <i className={`${tab.icon} text-base`}></i>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 탭 컨텐츠 */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'items' && renderItemsTab()}
          {activeTab === 'rarities' && renderRaritiesTab()}
          {activeTab === 'inventory' && renderInventoryTab()}
          {activeTab === 'enhancement' && renderEnhancementTab()}
          {activeTab === 'systems' && renderSystemsTab()}
        </div>
      </div>
    </div>
  );
};

export default ItemManagerModal;
