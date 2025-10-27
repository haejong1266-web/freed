
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface Room {
  id: string;
  currency_system_enabled?: boolean;
  currency_name?: string;
  currency_unit?: string;
  initial_currency_amount?: number;
  shop_tax_rate?: number;
  shop_auto_restock?: boolean;
  shop_restock_interval?: number;
  shop_daily_purchase_limit?: number;
  shop_vip_discount?: number;
  shop_loyalty_points_enabled?: boolean;
  shop_loyalty_points_rate?: number;
}

interface ParticipantCurrency {
  id: string;
  participant_id: string;
  amount: number;
  participant: {
    nickname: string;
    profile_image: string;
  };
}

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity: string;
  category_id: string;
  is_tradeable: boolean;
  is_enhanceable: boolean;
  is_decomposable: boolean;
  sell_price?: number;
  is_shop_item: boolean;
  shop_stock?: number;
  shop_description?: string;
  shop_buy_price?: number;
  can_buy_from_shop?: boolean;
  can_sell_to_shop?: boolean;
  shop_featured?: boolean;
  shop_new_item?: boolean;
  shop_popular?: boolean;
  shop_limited_time?: boolean;
  shop_limited_quantity?: number;
  shop_sold_count?: number;
  shop_rating?: number;
  shop_review_count?: number;
  shop_tags?: string[];
  shop_discount_price?: number;
  shop_level_required?: number;
  item_categories?: {
    name: string;
  };
  // 추가 필드
  shop_category_id?: string;
}

interface ShopCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  display_order: number;
  is_active: boolean;
}

interface ShopTransaction {
  id: string;
  participant_id: string;
  item_name: string;
  transaction_type: 'buy' | 'sell';
  quantity: number;
  total_amount: number;
  created_at: string;
  room_participants: {
    nickname: string;
  };
}

interface CurrencyManagerModalProps {
  roomId: string;
  room: Room | null;
  participants: Participant[];
  onClose: () => void;
  onUpdateRoom: (settings: any) => void;
}

const CurrencyManagerModal = ({
  roomId,
  room,
  participants,
  onClose,
  onUpdateRoom,
}: CurrencyManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<'settings' | 'manage' | 'shop' | 'categories' | 'analytics'>('settings');
  const [participantCurrencies, setParticipantCurrencies] = useState<ParticipantCurrency[]>([]);
  const [roomItems, setRoomItems] = useState<RoomItem[]>([]);
  const [shopCategories, setShopCategories] = useState<ShopCategory[]>([]);
  const [shopTransactions, setShopTransactions] = useState<ShopTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  
  // 설정 상태
  const [currencyName, setCurrencyName] = useState(room?.currency_name || '골드');
  const [currencyUnit, setCurrencyUnit] = useState(room?.currency_unit || 'G');
  const [initialAmount, setInitialAmount] = useState(room?.initial_currency_amount || 1000);
  
  // 상점 고급 설정
  const [shopTaxRate, setShopTaxRate] = useState(room?.shop_tax_rate || 0);
  const [shopAutoRestock, setShopAutoRestock] = useState(room?.shop_auto_restock || false);
  const [shopRestockInterval, setShopRestockInterval] = useState(room?.shop_restock_interval || 24);
  const [shopDailyPurchaseLimit, setShopDailyPurchaseLimit] = useState(room?.shop_daily_purchase_limit || 0);
  const [shopVipDiscount, setShopVipDiscount] = useState(room?.shop_vip_discount || 0);
  const [shopLoyaltyPointsEnabled, setShopLoyaltyPointsEnabled] = useState(room?.shop_loyalty_points_enabled || false);
  const [shopLoyaltyPointsRate, setShopLoyaltyPointsRate] = useState(room?.shop_loyalty_points_rate || 1.0);
  
  // 화폐 관리 상태
  const [selectedParticipant, setSelectedParticipant] = useState('');
  const [adjustAmount, setAdjustAmount] = useState(0);
  const [adjustType, setAdjustType] = useState<'give' | 'take'>('give');

  // 상점 관리 상태
  const [selectedItem, setSelectedItem] = useState<RoomItem | null>(null);
  const [editingItem, setEditingItem] = useState<{
    sell_price: number;
    is_shop_item: boolean;
    shop_stock: number;
    shop_description: string;
    shop_buy_price: number;
    can_buy_from_shop: boolean;
    can_sell_to_shop: boolean;
    shop_featured: boolean;
    shop_new_item: boolean;
    shop_popular: boolean;
    shop_limited_time: boolean;
    shop_limited_quantity: number;
    shop_tags: string[];
    shop_discount_price: number;
    shop_level_required: number;
    shop_category_id?: string;
  } | null>(null);

  // 카테고리 관리 상태
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ShopCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    description: '',
    icon: 'ri-store-line',
    color: '#3B82F6',
    display_order: 0,
    is_active: true
  });

  // 카테고리 이미지 업로드 상태 추가
  const [categoryImage, setCategoryImage] = useState('');
  const [uploadedCategoryImage, setUploadedCategoryImage] = useState('');
  const [useUploadedCategoryImage, setUseUploadedCategoryImage] = useState(false);

  // 아이템 선택 모달 상태 추가
  const [showItemSelectionModal, setShowItemSelectionModal] = useState(false);
  const [selectedCategoryForItems, setSelectedCategoryForItems] = useState<string>('');
  const [selectedItemsForCategory, setSelectedItemsForCategory] = useState<string[]>([]);

  useEffect(() => {
    if (activeTab === 'manage') {
      fetchParticipantCurrencies();
    } else if (activeTab === 'shop') {
      fetchRoomItems();
    } else if (activeTab === 'categories') {
      fetchShopCategories();
      fetchRoomItems(); // 카테고리 탭에서도 아이템 정보 필요
    } else if (activeTab === 'analytics') {
      fetchShopTransactions();
    }
  }, [activeTab]);

  // 아이템 선택 모달이 열릴 때 현재 카테고리에 속한 아이템들 설정
  useEffect(() => {
    if (showItemSelectionModal && selectedCategoryForItems) {
      const categoryItems = roomItems
        .filter(item => item.shop_category_id === selectedCategoryForItems)
        .map(item => item.id);
      setSelectedItemsForCategory(categoryItems);
    }
  }, [showItemSelectionModal, selectedCategoryForItems, roomItems]);

  const fetchParticipantCurrencies = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('participant_currency')
        .select(`
          id,
          participant_id,
          amount,
          room_participants!inner (
            nickname,
            profile_image
          )
        `)
        .eq('room_id', roomId);

      if (error) throw error;

      const currencies = (data || []).map(item => ({
        id: item.id,
        participant_id: item.participant_id,
        amount: item.amount,
        participant: {
          nickname: item.room_participants.nickname,
          profile_image: item.room_participants.profile_image
        }
      }));

      setParticipantCurrencies(currencies);
    } catch (error) {
      console.error('화폐 정보 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select(`
          *,
          item_categories (
            name
          )
        `)
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setRoomItems(data || []);
    } catch (error) {
      console.error('아이템 정보 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchShopCategories = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('shop_categories')
        .select('*')
        .eq('room_id', roomId)
        .order('display_order');

      if (error) throw error;
      setShopCategories(data || []);
    } catch (error) {
      console.error('상점 카테고리 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchShopTransactions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('shop_transactions')
        .select(`
          *,
          room_participants (
            nickname
          )
        `)
        .eq('room_id', roomId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setShopTransactions(data || []);
    } catch (error) {
      console.error('상점 거래 내역 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateCurrencySettings = async () => {
    try {
      const updateData = {
        currency_name: currencyName.trim() || '골드',
        currency_unit: currencyUnit.trim() || 'G',
        initial_currency_amount: initialAmount,
        shop_tax_rate: shopTaxRate,
        shop_auto_restock: shopAutoRestock,
        shop_restock_interval: shopRestockInterval,
        shop_daily_purchase_limit: shopDailyPurchaseLimit || null,
        shop_vip_discount: shopVipDiscount,
        shop_loyalty_points_enabled: shopLoyaltyPointsEnabled,
        shop_loyalty_points_rate: shopLoyaltyPointsRate
      };

      const { error } = await supabase
        .from('rooms')
        .update(updateData)
        .eq('id', roomId);

      if (error) throw error;

      alert('화폐 및 상점 설정이 업데이트되었습니다!');
      
      onUpdateRoom({
        ...room,
        ...updateData
      });
    } catch (error) {
      console.error('설정 업데이트 실패:', error);
      alert('설정 업데이트에 실패했습니다.');
    }
  };

  const adjustParticipantCurrency = async () => {
    if (!selectedParticipant || adjustAmount <= 0) {
      alert('참가자와 금액을 올바르게 입력해주세요.');
      return;
    }

    try {
      const participant = participants.find(p => p.id === selectedParticipant);
      if (!participant) return;

      let { data: currentCurrency } = await supabase
        .from('participant_currency')
        .select('*')
        .eq('participant_id', selectedParticipant)
        .eq('room_id', roomId)
        .single();

      if (!currentCurrency) {
        const { data: newCurrency, error: insertError } = await supabase
          .from('participant_currency')
          .insert({
            participant_id: selectedParticipant,
            room_id: roomId,
            amount: 0
          })
          .select()
          .single();

        if (insertError) throw insertError;
        currentCurrency = newCurrency;
      }

      let newAmount = currentCurrency.amount;
      if (adjustType === 'give') {
        newAmount += adjustAmount;
      } else {
        newAmount = Math.max(0, newAmount - adjustAmount);
      }

      const { error } = await supabase
        .from('participant_currency')
        .update({ amount: newAmount })
        .eq('id', currentCurrency.id);

      if (error) throw error;

      await supabase
        .from('currency_transactions')
        .insert({
          room_id: roomId,
          participant_id: selectedParticipant,
          transaction_type: adjustType === 'give' ? 'admin_give' : 'admin_take',
          amount: adjustType === 'give' ? adjustAmount : -adjustAmount,
          description: `관리자가 ${adjustType === 'give' ? '지급' : '차감'}: ${adjustAmount}${room?.currency_unit || 'G'}`
        });

      alert(`${participant.nickname}님에게 ${adjustAmount}${room?.currency_unit || 'G'}를 ${adjustType === 'give' ? '지급' : '차감'}했습니다.`);
      
      setSelectedParticipant('');
      setAdjustAmount(0);
      fetchParticipantCurrencies();
    } catch (error) {
      console.error('화폐 조정 실패:', error);
      alert('화폐 조정에 실패했습니다.');
    }
  };

  const openItemEditor = (item: RoomItem) => {
    setSelectedItem(item);
    setEditingItem({
      sell_price: item.sell_price || 0,
      is_shop_item: item.is_shop_item || false,
      shop_stock: item.shop_stock || 0,
      shop_description: item.shop_description || '',
      shop_buy_price: item.shop_buy_price || 0,
      can_buy_from_shop: item.can_buy_from_shop || false,
      can_sell_to_shop: item.can_sell_to_shop || false,
      shop_featured: item.shop_featured || false,
      shop_new_item: item.shop_new_item || false,
      shop_popular: item.shop_popular || false,
      shop_limited_time: item.shop_limited_time || false,
      shop_limited_quantity: item.shop_limited_quantity || 0,
      shop_tags: item.shop_tags || [],
      shop_discount_price: item.shop_discount_price || 0,
      shop_level_required: item.shop_level_required || 0,
      // 상점 카테고리 추가
      shop_category_id: (item as any).shop_category_id || ''
    });
  };

  const updateItemShopSettings = async () => {
    if (!selectedItem || !editingItem) return;

    try {
      const updateData: any = {
        is_shop_item: editingItem.is_shop_item,
        can_buy_from_shop: editingItem.can_buy_from_shop,
        can_sell_to_shop: editingItem.can_sell_to_shop,
        shop_featured: editingItem.shop_featured,
        shop_new_item: editingItem.shop_new_item,
        shop_popular: editingItem.shop_popular,
        shop_limited_time: editingItem.shop_limited_time,
        shop_limited_quantity: editingItem.shop_limited_quantity > 0 ? editingItem.shop_limited_quantity : null,
        shop_level_required: editingItem.shop_level_required,
        shop_tags: editingItem.shop_tags.length > 0 ? editingItem.shop_tags : null,
        // 카테고리 연동 추가
        shop_category_id: editingItem.shop_category_id || null
      };

      if (editingItem.can_buy_from_shop) {
        updateData.shop_buy_price = editingItem.shop_buy_price > 0 ? editingItem.shop_buy_price : null;
        updateData.shop_stock = editingItem.shop_stock >= 0 ? editingItem.shop_stock : 0;
        updateData.shop_description = editingItem.shop_description?.trim() || null;
        updateData.shop_discount_price = editingItem.shop_discount_price > 0 ? editingItem.shop_discount_price : null;
      } else {
        updateData.shop_buy_price = null;
        updateData.shop_stock = null;
        updateData.shop_description = null;
        updateData.shop_discount_price = null;
      }

      if (editingItem.can_sell_to_shop) {
        updateData.sell_price = editingItem.sell_price > 0 ? editingItem.sell_price : null;
      } else {
        updateData.sell_price = null;
      }

      updateData.is_shop_item = editingItem.can_buy_from_shop || editingItem.can_sell_to_shop;

      const { error } = await supabase
        .from('room_items')
        .update(updateData)
        .eq('id', selectedItem.id);

      if (error) throw error;

      alert('상점 설정이 업데이트되었습니다!');
      setSelectedItem(null);
      setEditingItem(null);
      fetchRoomItems();
    } catch (error) {
      console.error('상점 설정 업데이트 실패:', error);
      alert('상점 설정 업데이트에 실패했습니다.');
    }
  };

  const saveCategory = async () => {
    if (!categoryForm.name.trim()) {
      alert('카테고리 이름을 입력해주세요.');
      return;
    }

    try {
      const categoryData = {
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim() || null,
        icon: categoryForm.icon,
        color: categoryForm.color,
        display_order: categoryForm.display_order,
        is_active: categoryForm.is_active,
        image_url: getCurrentCategoryImage()
      };

      if (editingCategory) {
        const { error } = await supabase
          .from('shop_categories')
          .update(categoryData)
          .eq('id', editingCategory.id);

        if (error) {
          console.error('카테고리 수정 오류:', error);
          throw error;
        }
        alert('카테고리가 수정되었습니다!');
      } else {
        const { error } = await supabase
          .from('shop_categories')
          .insert({
            room_id: roomId,
            ...categoryData
          });

        if (error) {
          console.error('카테고리 추가 오류:', error);
          throw error;
        }
        alert('카테고리가 추가되었습니다!');
      }

      setShowCategoryModal(false);
      setEditingCategory(null);
      setCategoryForm({
        name: '',
        description: '',
        icon: 'ri-store-line',
        color: '#3B82F6',
        display_order: 0,
        is_active: true
      });
      setCategoryImage('');
      setUploadedCategoryImage('');
      setUseUploadedCategoryImage(false);
      fetchShopCategories();
    } catch (error) {
      console.error('카테고리 저장 실패:', error);
      alert(`카테고리 저장에 실패했습니다: ${error.message || '알 수 없는 오류'}`);
    }
  };

  // 카테고리 이미지 업로드 핸들러 추가
  const handleCategoryImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB 제한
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
        setUploadedCategoryImage(result);
        setUseUploadedCategoryImage(true);
      };
      reader.readAsDataURL(file);
    }
  };

  // 현재 카테고리 이미지 가져오기 함수 추가
  const getCurrentCategoryImage = () => {
    if (useUploadedCategoryImage && uploadedCategoryImage) return uploadedCategoryImage;
    if (categoryImage.trim()) return categoryImage;
    return `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28categoryForm.name%20%20%20%20category%20icon%20simple%20clean%20background%29%7D&width=64&height=64&seq=${Date.now()}&orientation=squarish`;
  };

  const deleteCategory = async (categoryId: string) => {
    if (!confirm('정말로 이 카테고리를 삭제하시겠습니까?')) return;

    try {
      const { error } = await supabase
        .from('shop_categories')
        .delete()
        .eq('id', categoryId);

      if (error) throw error;
      alert('카테고리가 삭제되었습니다.');
      fetchShopCategories();
    } catch (error) {
      console.error('카테고리 삭제 실패:', error);
      alert('카테고리 삭제에 실패했습니다.');
    }
  };

  // 카테고리에 아이템 지정하는 함수 추가
  const updateCategoryItems = async () => {
    if (!selectedCategoryForItems) return;

    try {
      // 먼저 해당 카테고리에서 모든 아이템 제거
      await supabase
        .from('room_items')
        .update({ shop_category_id: null })
        .eq('room_id', roomId)
        .eq('shop_category_id', selectedCategoryForItems);

      // 선택된 아이템들을 해당 카테고리에 지정
      if (selectedItemsForCategory.length > 0) {
        const { error } = await supabase
          .from('room_items')
          .update({ shop_category_id: selectedCategoryForItems })
          .in('id', selectedItemsForCategory);

        if (error) throw error;
      }

      alert('카테고리 아이템이 업데이트되었습니다!');
      setShowItemSelectionModal(false);
      setSelectedCategoryForItems('');
      setSelectedItemsForCategory([]);
      fetchRoomItems();
    } catch (error) {
      console.error('카테고리 아이템 업데이트 실패:', error);
      alert('카테고리 아이템 업데이트에 실패했습니다.');
    }
  };

  const getParticipantCurrency = (participantId: string) => {
    const currency = participantCurrencies.find(c => c.participant_id === participantId);
    return currency?.amount || 0;
  };

  // 분석 데이터 계산
  const calculateAnalytics = () => {
    const totalRevenue = shopTransactions
      .filter(t => t.transaction_type === 'buy')
      .reduce((sum, t) => sum + t.total_amount, 0);
    
    const totalTransactions = shopTransactions.length;
    
    const popularItems = shopTransactions
      .reduce((acc, t) => {
        if (!acc[t.item_name]) {
          acc[t.item_name] = { name: t.item_name, count: 0, revenue: 0 };
        }
        acc[t.item_name].count += t.quantity;
        if (t.transaction_type === 'buy') {
          acc[t.item_name].revenue += t.total_amount;
        }
        return acc;
      }, {} as Record<string, { name: string; count: number; revenue: number }>);

    const topItems = Object.values(popularItems)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { totalRevenue, totalTransactions, topItems };
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4 sm:mb-6">
            <h2 className="text-lg sm:text-xl font-bold">💰 화폐 &amp; 상점 관리</h2>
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
              onClick={() => setActiveTab('settings')}
              className={`flex-1 py-2 px-2 rounded-md font-medium transition-colors text-xs whitespace-nowrap cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              ⚙️ 설정
            </button>
            <button
              onClick={() => setActiveTab('manage')}
              className={`flex-1 py-2 px-2 rounded-md font-medium transition-colors text-xs whitespace-nowrap cursor-pointer ${
                activeTab === 'manage'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              👥 관리
            </button>
            <button
              onClick={() => setActiveTab('shop')}
              className={`flex-1 py-2 px-2 rounded-md font-medium transition-colors text-xs whitespace-nowrap cursor-pointer ${
                activeTab === 'shop'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              🏪 상점
            </button>
            <button
              onClick={() => setActiveTab('categories')}
              className={`flex-1 py-2 px-2 rounded-md font-medium transition-colors text-xs whitespace-nowrap cursor-pointer ${
                activeTab === 'categories'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              📂 카테고리
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex-1 py-2 px-2 rounded-md font-medium transition-colors text-xs whitespace-nowrap cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              📊 분석
            </button>
          </div>

          {/* 설정 탭 */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-yellow-100 rounded-full mx-auto mb-3">
                  <i className="ri-coins-line text-xl sm:text-2xl text-yellow-600"></i>
                </div>
                <p className="text-gray-600 mb-4 text-sm">
                  방의 화폐 시스템 및 상점 고급 설정을 관리합니다.
                </p>
              </div>

              {/* 기본 화폐 설정 */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-semibold mb-3 text-sm">💰 기본 화폐 설정</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">화폐 이름</label>
                    <input
                      type="text"
                      value={currencyName}
                      onChange={(e) => setCurrencyName(e.target.value)}
                      placeholder="골드"
                      maxLength={20}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">화폐 단위</label>
                    <input
                      type="text"
                      value={currencyUnit}
                      onChange={(e) => setCurrencyUnit(e.target.value)}
                      placeholder="G"
                      maxLength={5}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">초기 지급량</label>
                    <input
                      type="number"
                      value={initialAmount}
                      onChange={(e) => setInitialAmount(parseInt(e.target.value) || 1000)}
                      min="0"
                      max="999999999"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">상점 세금율 (%)</label>
                    <input
                      type="number"
                      value={shopTaxRate}
                      onChange={(e) => setShopTaxRate(parseFloat(e.target.value) || 0)}
                      min="0"
                      max="50"
                      step="0.1"
                      className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 상점 고급 설정 */}
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="font-semibold mb-3 text-sm text-blue-800">🏪 상점 고급 설정</h3>
                <div className="space-y-4">
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        id="shopAutoRestock"
                        checked={shopAutoRestock}
                        onChange={(e) => setShopAutoRestock(e.target.checked)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                      />
                      <label htmlFor="shopAutoRestock" className="ml-2 text-sm font-medium cursor-pointer">
                        자동 재입고
                      </label>
                    </div>
                    {shopAutoRestock && (
                      <div>
                        <input
                          type="number"
                          value={shopRestockInterval}
                          onChange={(e) => setShopRestockInterval(parseInt(e.target.value) || 24)}
                          min="1"
                          max="168"
                          className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                        />
                        <span className="text-sm text-gray-600 ml-1">시간마다</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">일일 구매 한도</label>
                      <input
                        type="number"
                        value={shopDailyPurchaseLimit}
                        onChange={(e) => setShopDailyPurchaseLimit(parseInt(e.target.value) || 0)}
                        min="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                        placeholder="0 = 무제한"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">VIP 할인율 (%)</label>
                      <input
                        type="number"
                        value={shopVipDiscount}
                        onChange={(e) => setShopVipDiscount(parseFloat(e.target.value) || 0)}
                        min="0"
                        max="50"
                        step="0.1"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 적립금 시스템 */}
              <div className="bg-green-50 rounded-lg p-4">
                <h3 className="font-semibold mb-3 text-sm text-green-800">🎁 적립금 시스템</h3>
                <div className="flex items-center mb-3">
                  <input
                    type="checkbox"
                    id="shopLoyaltyPointsEnabled"
                    checked={shopLoyaltyPointsEnabled}
                    onChange={(e) => setShopLoyaltyPointsEnabled(e.target.checked)}
                    className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded cursor-pointer"
                  />
                  <label htmlFor="shopLoyaltyPointsEnabled" className="ml-2 text-sm font-medium cursor-pointer">
                    적립금 시스템 활성화
                  </label>
                </div>
                {shopLoyaltyPointsEnabled && (
                  <div>
                    <label className="block text-sm font-medium mb-2">적립율 (%)</label>
                    <input
                      type="number"
                      value={shopLoyaltyPointsRate}
                      onChange={(e) => setShopLoyaltyPointsRate(parseFloat(e.target.value) || 1.0)}
                      min="0.1"
                      max="10"
                      step="0.1"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                    />
                    <p className="text-xs text-green-700 mt-1">
                      구매 금액의 이 비율만큼 적립금으로 지급됩니다
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={updateCurrencySettings}
                className="w-full bg-yellow-600 text-white py-3 rounded-lg font-medium hover:bg-yellow-700 transition-colors cursor-pointer text-sm"
                type="button"
              >
                설정 저장
              </button>
            </div>
          )}

          {/* 관리 탭 */}
          {activeTab === 'manage' && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-green-100 rounded-full mx-auto mb-3">
                  <i className="ri-group-line text-xl sm:text-2xl text-green-600"></i>
                </div>
                <p className="text-gray-600 mb-4 text-sm">
                  참가자들의 화폐를 관리합니다.
                </p>
              </div>

              {loading ? (
                <div className="text-center py-4">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <>
                  {/* 참가자 화폐 현황 */}
                  <div>
                    <h3 className="font-semibold mb-3 text-sm">참가자 화폐 현황</h3>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {participants.filter(p => !p.is_banned).length === 0 ? (
                        <div className="text-center py-4">
                          <p className="text-sm text-gray-600">참가자가 없습니다.</p>
                        </div>
                      ) : (
                        participants
                          .filter(p => !p.is_banned)
                          .map((participant) => (
                            <div
                              key={participant.id}
                              className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-gray-50"
                            >
                              <div className="flex items-center space-x-3">
                                <img
                                  src={participant.profile_image}
                                  alt={participant.nickname}
                                  className="w-8 h-8 rounded-full object-cover"
                                />
                                <span className="font-medium text-sm">{participant.nickname}</span>
                              </div>
                              <div className="text-sm font-semibold text-green-600">
                                {getParticipantCurrency(participant.id).toLocaleString()} {room?.currency_unit || 'G'}
                              </div>
                            </div>
                          ))
                      )}
                    </div>
                  </div>

                  {/* 화폐 조정 */}
                  <div className="border-t pt-4">
                    <h3 className="font-semibold mb-3 text-sm">화폐 조정</h3>
                    
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium mb-2">참가자 선택</label>
                        <select
                          value={selectedParticipant}
                          onChange={(e) => setSelectedParticipant(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                        >
                          <option value="">참가자를 선택하세요</option>
                          {participants
                            .filter(p => !p.is_banned)
                            .map((participant) => (
                              <option key={participant.id} value={participant.id}>
                                {participant.nickname} ({getParticipantCurrency(participant.id).toLocaleString()} {room?.currency_unit || 'G'})
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium mb-2">조정 유형</label>
                          <select
                            value={adjustType}
                            onChange={(e) => setAdjustType(e.target.value as 'give' | 'take')}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm pr-8"
                          >
                            <option value="give">지급</option>
                            <option value="take">차감</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-sm font-medium mb-2">금액</label>
                          <input
                            type="number"
                            value={adjustAmount}
                            onChange={(e) => setAdjustAmount(parseInt(e.target.value) || 0)}
                            min="1"
                            max="999999999"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                          />
                        </div>
                      </div>

                      <button
                        onClick={adjustParticipantCurrency}
                        disabled={!selectedParticipant || adjustAmount <= 0}
                        className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer text-sm"
                        type="button"
                      >
                        {adjustType === 'give' ? '💰 지급하기' : '💸 차감하기'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 상점 탭 */}
          {activeTab === 'shop' && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-purple-100 rounded-full mx-auto mb-3">
                  <i className="ri-store-2-line text-xl sm:text-2xl text-purple-600"></i>
                </div>
                <p className="text-gray-600 mb-4 text-sm">
                  상점에서 구매/판매할 아이템을 관리합니다.
                </p>
              </div>

              {loading ? (
                <div className="text-center py-4">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <div>
                  <h3 className="font-semibold mb-3 text-sm">아이템 상점 설정</h3>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {roomItems.length === 0 ? (
                      <div className="text-center py-8">
                        <i className="ri-inbox-line text-4xl text-gray-300 mb-2"></i>
                        <p className="text-sm text-gray-600">등록된 아이템이 없습니다.</p>
                        <p className="text-xs text-gray-500 mt-1">아이템 관리에서 아이템을 먼저 생성해주세요.</p>
                      </div>
                    ) : (
                      roomItems.map((item) => (
                        <div key={item.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                          <div className="flex items-center space-x-3 flex-1">
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-10 h-10 rounded-lg object-cover"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium text-sm truncate">{item.name}</h4>
                                {item.shop_featured && (
                                  <span className="px-1 py-0.5 bg-yellow-100 text-yellow-800 rounded text-xs font-medium">✨ 추천</span>
                                )}
                                {item.shop_new_item && (
                                  <span className="px-1 py-0.5 bg-green-100 text-green-800 rounded text-xs font-medium">🆕 신규</span>
                                )}
                                {item.shop_popular && (
                                  <span className="px-1 py-0.5 bg-red-100 text-red-800 rounded text-xs font-medium">🔥 인기</span>
                                )}
                                {item.shop_limited_time && (
                                  <span className="px-1 py-0.5 bg-purple-100 text-purple-800 rounded text-xs font-medium">⏰ 한정</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <span>{item.item_categories?.name || '미분류'}</span>
                                {item.can_buy_from_shop && (
                                  <>
                                    <span>•</span>
                                    <span className="text-green-600 font-medium">
                                      구매: {item.shop_discount_price && item.shop_discount_price < (item.shop_buy_price ?? 0) ? (
                                        <>
                                          <span className="line-through text-gray-400">{item.shop_buy_price?.toLocaleString()}</span>
                                          <span className="text-red-600 ml-1">{item.shop_discount_price?.toLocaleString()}</span>
                                        </>
                                      ) : (
                                        item.shop_buy_price?.toLocaleString()
                                      )} {room?.currency_unit || 'G'}
                                    </span>
                                  </>
                                )}
                                {item.can_sell_to_shop && (
                                  <>
                                    <span>•</span>
                                    <span className="text-blue-600 font-medium">
                                      판매: {item.sell_price?.toLocaleString()} {room?.currency_unit || 'G'}
                                    </span>
                                  </>
                                )}
                              </div>
                              {item.shop_limited_quantity && (
                                <div className="text-xs text-orange-600 mt-1">
                                  한정수량: {item.shop_limited_quantity - (item.shop_sold_count || 0)}개 남음
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {item.can_buy_from_shop && (
                              <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                                구매가능
                              </span>
                            )}
                            {item.can_sell_to_shop && (
                              <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                                판매가능
                              </span>
                            )}
                            <button
                              onClick={() => openItemEditor(item)}
                              className="w-8 h-8 flex items-center justify-center text-blue-600 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                              type="button"
                            >
                              <i className="ri-edit-line text-sm"></i>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 카테고리 탭 */}
          {activeTab === 'categories' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">📂 상점 카테고리 관리</h3>
                <button
                  onClick={() => setShowCategoryModal(true)}
                  className="bg-blue-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                  type="button"
                >
                  카테고리 추가
                </button>
              </div>

              {loading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shopCategories.map((category) => {
                    // 해당 카테고리에 속한 아이템들 찾기
                    const categoryItems = roomItems.filter(item => item.shop_category_id === category.id);
                    
                    return (
                      <div
                        key={category.id}
                        className={`p-4 border-2 rounded-lg transition-colors ${
                          category.is_active ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center text-white"
                              style={{ backgroundColor: category.color }}
                            >
                              <i className={`${category.icon} text-lg`}></i>
                            </div>
                            <div>
                              <h4 className="font-semibold text-sm">{category.name}</h4>
                              <p className="text-xs text-gray-600">{category.description}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              category.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                              {category.is_active ? '활성' : '비활성'}
                            </span>
                            <button
                              onClick={() => {
                                setEditingCategory(category);
                                setCategoryForm({
                                  name: category.name,
                                  description: category.description,
                                  icon: category.icon,
                                  color: category.color,
                                  display_order: category.display_order,
                                  is_active: category.is_active
                                });
                                setShowCategoryModal(true);
                              }}
                              className="text-blue-600 hover:text-blue-800 cursor-pointer"
                              type="button"
                            >
                              <i className="ri-edit-line text-sm"></i>
                            </button>
                            <button
                              onClick={() => deleteCategory(category.id)}
                              className="text-red-600 hover:text-red-800 cursor-pointer"
                              type="button"
                            >
                              <i className="ri-delete-bin-line text-sm"></i>
                            </button>
                          </div>
                        </div>

                        {/* 카테고리에 속한 아이템 목록 */}
                        <div className="border-t pt-3">
                          <div className="flex items-center justify-between mb-2">
                            <h5 className="text-sm font-medium text-gray-700">
                              포함된 아이템 ({categoryItems.length}개)
                            </h5>
                            <button
                              onClick={() => {
                                setSelectedCategoryForItems(category.id);
                                setShowItemSelectionModal(true);
                              }}
                              className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200 transition-colors cursor-pointer"
                              type="button"
                            >
                              아이템 관리
                            </button>
                          </div>
                          
                          {categoryItems.length > 0 ? (
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {categoryItems.map((item) => (
                                <div key={item.id} className="flex items-center space-x-2 p-2 bg-gray-50 rounded text-xs">
                                  <img
                                    src={item.image_url}
                                    alt={item.name}
                                    className="w-6 h-6 rounded object-cover"
                                  />
                                  <span className="flex-1 truncate">{item.name}</span>
                                  {item.can_buy_from_shop && (
                                    <span className="text-green-600 font-medium">
                                      {item.shop_buy_price?.toLocaleString()}{room?.currency_unit || 'G'}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-3">
                              <i className="ri-inbox-line text-2xl text-gray-300 mb-1 block"></i>
                              <p className="text-xs text-gray-500">아이템이 없습니다</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {shopCategories.length === 0 && (
                    <div className="col-span-2 text-center py-8">
                      <i className="ri-folder-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600 text-sm">등록된 카테고리가 없습니다.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 분석 탭 */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">📊 상점 분석</h3>
              
              {loading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                  <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                </div>
              ) : (
                <>
                  {/* 매출 요약 */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-blue-600 mb-1">총 매출</p>
                          <p className="text-2xl font-bold text-blue-800">
                            {calculateAnalytics().totalRevenue.toLocaleString()} {room?.currency_unit || 'G'}
                          </p>
                        </div>
                        <i className="ri-money-dollar-circle-line text-3xl text-blue-600"></i>
                      </div>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-green-600 mb-1">총 거래수</p>
                          <p className="text-2xl font-bold text-green-800">{calculateAnalytics().totalTransactions}</p>
                        </div>
                        <i className="ri-shopping-cart-line text-3xl text-green-600"></i>
                      </div>
                    </div>
                    <div className="bg-purple-50 p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-purple-600 mb-1">인기 아이템</p>
                          <p className="text-lg font-bold text-purple-800">
                            {calculateAnalytics().topItems[0]?.name || '없음'}
                          </p>
                        </div>
                        <i className="ri-star-line text-3xl text-purple-600"></i>
                      </div>
                    </div>
                  </div>

                  {/* 인기 아이템 순위 */}
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <h4 className="font-semibold mb-3 text-sm">🏆 인기 아이템 TOP 5</h4>
                    <div className="space-y-2">
                      {calculateAnalytics().topItems.length > 0 ? (
                        calculateAnalytics().topItems.map((item, index) => (
                          <div key={item.name} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                            <div className="flex items-center space-x-3">
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                                index === 0 ? 'bg-yellow-500' : 
                                index === 1 ? 'bg-gray-400' : 
                                index === 2 ? 'bg-orange-600' : 'bg-blue-500'
                              }`}>
                                {index + 1}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{item.name}</p>
                                <p className="text-xs text-gray-600">판매량: {item.count}개</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-green-600">
                                {item.revenue.toLocaleString()} {room?.currency_unit || 'G'}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500 text-center py-4">거래 내역이 없습니다.</p>
                      )}
                    </div>
                  </div>

                  {/* 최근 거래 내역 */}
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <h4 className="font-semibold mb-3 text-sm">📋 최근 거래 내역</h4>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {shopTransactions.length > 0 ? (
                        shopTransactions.map((transaction) => (
                          <div key={transaction.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                            <div className="flex items-center space-x-3">
                              <div className={`w-2 h-2 rounded-full ${
                                transaction.transaction_type === 'buy' ? 'bg-blue-500' : 'bg-green-500'
                              }`}></div>
                              <div>
                                <p className="text-sm font-medium">{transaction.room_participants.nickname}</p>
                                <p className="text-xs text-gray-600">
                                  {transaction.item_name} {transaction.transaction_type === 'buy' ? '구매' : '판매'} • {transaction.quantity}개
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className={`text-sm font-semibold ${
                                transaction.transaction_type === 'buy' ? 'text-blue-600' : 'text-green-600'
                              }`}>
                                {transaction.transaction_type === 'buy' ? '+' : '-'}{transaction.total_amount.toLocaleString()} {room?.currency_unit || 'G'}
                              </p>
                              <p className="text-xs text-gray-500">
                                {new Date(transaction.created_at).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500 text-center py-4">거래 내역이 없습니다.</p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 아이템 편집 모달 */}
          {selectedItem && editingItem && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">🛍️ 고급 상점 설정</h3>
                    <button
                      onClick={() => {
                        setSelectedItem(null);
                        setEditingItem(null);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-6">
                    {/* 아이템 정보 */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <img
                        src={selectedItem.image_url}
                        alt={selectedItem.name}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                      <div>
                        <h4 className="font-medium">{selectedItem.name}</h4>
                        <p className="text-sm text-gray-600">{selectedItem.item_categories?.name || '미분류'}</p>
                      </div>
                    </div>

                    {/* 상점 카테고리 설정 추가 */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="text-lg font-bold text-blue-800 mb-4 flex items-center">
                        <i className="ri-folder-line mr-2"></i>
                        상점 카테고리 설정
                      </h4>
                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-blue-700">상점 카테고리</label>
                        <select
                          value={editingItem.shop_category_id || ''}
                          onChange={(e) => setEditingItem({
                            ...editingItem,
                            shop_category_id: e.target.value
                          })}
                          className="w-full px-4 py-3 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm pr-8"
                        >
                          <option value="">카테고리 선택</option>
                          {shopCategories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                        <p className="text-xs text-blue-600 mt-1">
                          상점에서 이 아이템이 표시될 카테고리를 선택하세요
                        </p>
                      </div>
                    </div>

                    {/* 구매 설정 */}
                    <div className="border border-green-200 rounded-lg p-4">
                      <div className="flex items-center space-x-2 mb-3">
                        <input
                          type="checkbox"
                          checked={editingItem.can_buy_from_shop}
                          onChange={(e) => setEditingItem({
                            ...editingItem,
                            can_buy_from_shop: e.target.checked
                          })}
                          className="w-4 h-4 text-green-600 rounded focus:ring-green-500 cursor-pointer"
                        />
                        <span className="text-sm font-medium text-green-800">상점에서 구매 가능</span>
                      </div>

                      {editingItem.can_buy_from_shop && (
                        <div className="space-y-4 bg-green-50 p-4 rounded">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-sm font-medium mb-1">구매 가격</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  value={editingItem.shop_buy_price}
                                  onChange={(e) => setEditingItem({
                                    ...editingItem,
                                    shop_buy_price: parseInt(e.target.value) || 0
                                  })}
                                  min="1"
                                  className="w-full px-3 py-2 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                                />
                                <span className="absolute right-3 top-2 text-sm text-gray-500">
                                  {room?.currency_unit || 'G'}
                                </span>
                              </div>
                            </div>
                            <div>
                              <label className="block text-sm font-medium mb-1">할인 가격</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  value={editingItem.shop_discount_price}
                                  onChange={(e) => setEditingItem({
                                    ...editingItem,
                                    shop_discount_price: parseInt(e.target.value) || 0
                                  })}
                                  min="0"
                                  className="w-full px-3 py-2 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                                />
                                <span className="absolute right-3 top-2 text-sm text-gray-500">
                                  {room?.currency_unit || 'G'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-sm font-medium mb-1">재고 수량</label>
                              <input
                                type="number"
                                value={editingItem.shop_stock}
                                onChange={(e) => setEditingItem({
                                  ...editingItem,
                                  shop_stock: parseInt(e.target.value) || 0
                                })}
                                min="0"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium mb-1">한정 수량</label>
                              <input
                                type="number"
                                value={editingItem.shop_limited_quantity}
                                onChange={(e) => setEditingItem({
                                  ...editingItem,
                                  shop_limited_quantity: parseInt(e.target.value) || 0
                                })}
                                min="0"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                                placeholder="0 = 무제한"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-sm font-medium mb-1">필요 레벨</label>
                            <input
                              type="number"
                              value={editingItem.shop_level_required}
                              onChange={(e) => setEditingItem({
                                ...editingItem,
                                shop_level_required: parseInt(e.target.value) || 0
                              })}
                              min="0"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-medium mb-1">상점 설명</label>
                            <textarea
                              value={editingItem.shop_description}
                              onChange={(e) => setEditingItem({
                                ...editingItem,
                                shop_description: e.target.value
                              })}
                              placeholder="상점에서 표시될 아이템 설명을 입력하세요"
                              maxLength={200}
                              rows={2}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm resize-none"
                            />
                          </div>

                          {/* 특별 태그 */}
                          <div>
                            <label className="block text-sm font-medium mb-2">특별 태그</label>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={editingItem.shop_featured}
                                  onChange={(e) => setEditingItem({
                                    ...editingItem,
                                    shop_featured: e.target.checked
                                  })}
                                  className="mr-2 cursor-pointer"
                                />
                                <span className="text-sm">✨ 추천 아이템</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={editingItem.shop_new_item}
                                  onChange={(e) => setEditingItem({
                                    ...editingItem,
                                    shop_new_item: e.target.checked
                                  })}
                                  className="mr-2 cursor-pointer"
                                />
                                <span className="text-sm">🆕 신규 아이템</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={editingItem.shop_popular}
                                  onChange={(e) => setEditingItem({
                                    ...editingItem,
                                    shop_popular: e.target.checked
                                  })}
                                  className="mr-2 cursor-pointer"
                                />
                                <span className="text-sm">🔥 인기 아이템</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={editingItem.shop_limited_time}
                                  onChange={(e) => setEditingItem({
                                    ...editingItem,
                                    shop_limited_time: e.target.checked
                                  })}
                                  className="mr-2 cursor-pointer"
                                />
                                <span className="text-sm">⏰ 한정시간</span>
                              </label>
                            </div>
                          </div>

                          {/* 검색 태그 */}
                          <div>
                            <label className="block text-sm font-medium mb-1">검색 태그</label>
                            <input
                              type="text"
                              value={editingItem.shop_tags.join(', ')}
                              onChange={(e) => setEditingItem({
                                ...editingItem,
                                shop_tags: e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag)
                              })}
                              placeholder="검색 태그를 쉼표로 구분하여 입력 (예: 무기, 마법, 전설)"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 판매 설정 */}
                    <div className="border border-blue-200 rounded-lg p-4">
                      <div className="flex items-center space-x-2 mb-3">
                        <input
                          type="checkbox"
                          checked={editingItem.can_sell_to_shop}
                          onChange={(e) => setEditingItem({
                            ...editingItem,
                            can_sell_to_shop: e.target.checked
                          })}
                          className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                        />
                        <span className="text-sm font-medium text-blue-800">상점에 판매 가능</span>
                      </div>

                      {editingItem.can_sell_to_shop && (
                        <div className="bg-blue-50 p-3 rounded">
                          <div>
                            <label className="block text-sm font-medium mb-1">판매 가격 (참가자가 받을 금액)</label>
                            <div className="relative">
                              <input
                                type="number"
                                value={editingItem.sell_price}
                                onChange={(e) => setEditingItem({
                                  ...editingItem,
                                  sell_price: parseInt(e.target.value) || 0
                                })}
                                min="1"
                                className="w-full px-3 py-2 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                              />
                              <span className="absolute right-3 top-2 text-sm text-gray-500">
                                {room?.currency_unit || 'G'}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 저장 버튼 */}
                    <div className="flex gap-2 pt-4">
                      <button
                        onClick={() => {
                          setSelectedItem(null);
                          setEditingItem(null);
                        }}
                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        취소
                      </button>
                      <button
                        onClick={updateItemShopSettings}
                        className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        저장
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 카테고리 추가/수정 모달 */}
          {showCategoryModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-md">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">
                      {editingCategory ? '카테고리 수정' : '카테고리 추가'}
                    </h3>
                    <button
                      onClick={() => {
                        setShowCategoryModal(false);
                        setEditingCategory(null);
                        setCategoryForm({
                          name: '',
                          description: '',
                          icon: 'ri-store-line',
                          color: '#3B82F6',
                          display_order: 0,
                          is_active: true
                        });
                        setCategoryImage('');
                        setUploadedCategoryImage('');
                        setUseUploadedCategoryImage(false);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">카테고리 이름</label>
                      <input
                        type="text"
                        value={categoryForm.name}
                        onChange={(e) => setCategoryForm({
                          ...categoryForm,
                          name: e.target.value
                        })}
                        placeholder="카테고리 이름"
                        maxLength={50}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">설명</label>
                      <textarea
                        value={categoryForm.description}
                        onChange={(e) => setCategoryForm({
                          ...categoryForm,
                          description: e.target.value
                        })}
                        placeholder="카테고리 설명"
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium mb-2">아이콘</label>
                        <input
                          type="text"
                          value={categoryForm.icon}
                          onChange={(e) => setCategoryForm({
                            ...categoryForm,
                            icon: e.target.value
                          })}
                          placeholder="ri-store-line"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">색상</label>
                        <input
                          type="color"
                          value={categoryForm.color}
                          onChange={(e) => setCategoryForm({
                            ...categoryForm,
                            color: e.target.value
                          })}
                          className="w-full h-10 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    {/* 카테고리 이미지 설정 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">카테고리 이미지</label>
                      
                      {/* 갤러리에서 이미지 업로드 */}
                      <div className="mb-3">
                        <label className="block w-full">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleCategoryImageUpload}
                            className="hidden"
                          />
                          <div className="w-full bg-green-50 border-2 border-dashed border-green-300 rounded-lg p-3 text-center hover:bg-green-100 cursor-pointer transition-colors">
                            <i className="ri-upload-cloud-line text-xl text-green-600 mb-1 block"></i>
                            <p className="text-sm text-green-700 font-medium">갤러리에서 이미지 업로드</p>
                            <p className="text-xs text-green-600">5MB 이하의 이미지 파일</p>
                          </div>
                        </label>
                      </div>

                      {/* URL 입력 */}
                      <div className="mb-3">
                        <input
                          type="url"
                          value={categoryImage}
                          onChange={(e) => {
                            setCategoryImage(e.target.value);
                            setUseUploadedCategoryImage(false);
                          }}
                          placeholder="또는 이미지 URL 입력 (비워두면 자동 생성)"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                        />
                      </div>

                      {/* 이미지 미리보기 */}
                      {(useUploadedCategoryImage || categoryImage || categoryForm.name) && (
                        <div className="mt-2">
                          <p className="text-sm text-gray-600 mb-2">미리보기:</p>
                          <img
                            src={getCurrentCategoryImage()}
                            alt="카테고리 이미지 미리보기"
                            className="w-16 h-16 rounded-lg object-cover"
                            onError={e => {
                              e.currentTarget.src = `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28categoryForm.name%20%20%20%20category%20icon%20simple%20clean%20background%29%7D&width=64&height=64&seq=${Date.now()}&orientation=squarish`;
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium mb-2">표시 순서</label>
                        <input
                          type="number"
                          value={categoryForm.display_order}
                          onChange={(e) => setCategoryForm({
                            ...categoryForm,
                            display_order: parseInt(e.target.value) || 0
                          })}
                          min="0"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                        />
                      </div>
                      <div className="flex items-end">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={categoryForm.is_active}
                            onChange={(e) => setCategoryForm({
                              ...categoryForm,
                              is_active: e.target.checked
                            })}
                            className="mr-2 cursor-pointer"
                          />
                          <span className="text-sm font-medium">활성화</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex gap-3 pt-4">
                      <button
                        onClick={() => {
                          setShowCategoryModal(false);
                          setEditingCategory(null);
                          setCategoryForm({
                            name: '',
                            description: '',
                            icon: 'ri-store-line',
                            color: '#3B82F6',
                            display_order: 0,
                            is_active: true
                          });
                          setCategoryImage('');
                          setUploadedCategoryImage('');
                          setUseUploadedCategoryImage(false);
                        }}
                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        취소
                      </button>
                      <button
                        onClick={saveCategory}
                        className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        {editingCategory ? '수정' : '추가'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 아이템 선택 모달 */}
          {showItemSelectionModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">📦 카테고리 아이템 관리</h3>
                    <button
                      onClick={() => {
                        setShowItemSelectionModal(false);
                        setSelectedCategoryForItems('');
                        setSelectedItemsForCategory([]);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <p className="text-sm text-blue-700">
                        <strong>{shopCategories.find(c => c.id === selectedCategoryForItems)?.name}</strong> 카테고리에 포함할 아이템을 선택하세요.
                      </p>
                    </div>

                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {roomItems.length === 0 ? (
                        <div className="text-center py-8">
                          <i className="ri-inbox-line text-4xl text-gray-300 mb-2"></i>
                          <p className="text-sm text-gray-600">등록된 아이템이 없습니다.</p>
                        </div>
                      ) : (
                        roomItems.map((item) => (
                          <div key={item.id} className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                            <input
                              type="checkbox"
                              checked={selectedItemsForCategory.includes(item.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedItemsForCategory([...selectedItemsForCategory, item.id]);
                                } else {
                                  setSelectedItemsForCategory(selectedItemsForCategory.filter(id => id !== item.id));
                                }
                              }}
                              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                            />
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-10 h-10 rounded-lg object-cover"
                            />
                            <div className="flex-1">
                              <h4 className="font-medium text-sm">{item.name}</h4>
                              <p className="text-xs text-gray-600">{item.item_categories?.name || '미분류'}</p>
                              {item.can_buy_from_shop && (
                                <p className="text-xs text-green-600">
                                  구매가: {item.shop_buy_price?.toLocaleString()} {room?.currency_unit || 'G'}
                                </p>
                              )}
                            </div>
                            {item.shop_category_id && item.shop_category_id !== selectedCategoryForItems && (
                              <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded">
                                다른 카테고리
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex gap-3 pt-4 border-t">
                      <button
                        onClick={() => {
                          setShowItemSelectionModal(false);
                          setSelectedCategoryForItems('');
                          setSelectedItemsForCategory([]);
                        }}
                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        취소
                      </button>
                      <button
                        onClick={updateCategoryItems}
                        className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm"
                        type="button"
                      >
                        저장 ({selectedItemsForCategory.length}개 선택)
                      </button>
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

export default CurrencyManagerModal;
