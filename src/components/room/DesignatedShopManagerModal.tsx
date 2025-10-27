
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

interface DesignatedShop {
  id: string;
  name: string;
  description: string;
  icon: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

interface ShopRequirement {
  id: string;
  required_item_id: string;
  quantity_required: number;
  room_items: RoomItem;
}

interface ShopItem {
  id: string;
  item_id: string;
  price: number;
  stock: number;
  is_active: boolean;
  sort_order: number;
  transaction_type?: 'buy' | 'sell' | 'both';
  sell_price?: number;
  room_items: RoomItem;
}

interface DesignatedShopManagerModalProps {
  roomId: string;
  onClose: () => void;
}

const DesignatedShopManagerModal = ({
  roomId,
  onClose,
}: DesignatedShopManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<'shops' | 'requirements' | 'items'>(
    'shops'
  );

  // 상점 관리 상태
  const [shops, setShops] = useState<DesignatedShop[]>([]);
  const [selectedShop, setSelectedShop] = useState<DesignatedShop | null>(null);
  const [showShopForm, setShowShopForm] = useState(false);
  const [editingShop, setEditingShop] = useState<DesignatedShop | null>(null);
  const [shopForm, setShopForm] = useState({
    name: '',
    description: '',
    icon: 'ri-store-line',
    is_active: true,
    sort_order: 0,
  });

  // 아이콘 업로드 상태 추가
  const [uploadedIcon, setUploadedIcon] = useState('');
  const [useUploadedIcon, setUseUploadedIcon] = useState(false);

  // 필요 아이템 관리 상태
  const [shopRequirements, setShopRequirements] = useState<ShopRequirement[]>(
    []
  );
  const [showRequirementForm, setShowRequirementForm] = useState(false);
  const [requirementForm, setRequirementForm] = useState({
    required_item_id: '',
    quantity_required: 1,
  });

  // 상점 아이템 관리 상태
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<ShopItem | null>(null);
  const [itemForm, setItemForm] = useState({
    item_id: '',
    price: 0,
    stock: 0,
    is_active: true,
    sort_order: 0,
    transaction_type: 'both' as 'buy' | 'sell' | 'both',
    sell_price: 0,
  });

  // 공통 상태
  const [availableItems, setAvailableItems] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);

  // -------------------------------------------------------------------------
  // 데이터 로드
  // -------------------------------------------------------------------------
  useEffect(() => {
    fetchShops();
    fetchAvailableItems();
  }, [roomId]);

  useEffect(() => {
    if (selectedShop) {
      fetchShopRequirements(selectedShop.id);
      fetchShopItems(selectedShop.id);
    }
  }, [selectedShop]);

  const fetchShops = async () => {
    try {
      const { data, error } = await supabase
        .from('designated_shops')
        .select('*')
        .eq('room_id', roomId)
        .order('sort_order');

      if (error) throw error;
      setShops(data || []);
    } catch (error) {
      console.error('지정 상점 로드 실패:', error);
    }
  };

  const fetchAvailableItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('id, name, description, image_url, rarity, rarity_color')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setAvailableItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const fetchShopRequirements = async (shopId: string) => {
    try {
      const { data, error } = await supabase
        .from('designated_shop_requirements')
        .select(`
          *,
          room_items(id, name, description, image_url, rarity, rarity_color)
        `)
        .eq('shop_id', shopId);

      if (error) throw error;
      setShopRequirements(data || []);
    } catch (error) {
      console.error('상점 필요 아이템 로드 실패:', error);
    }
  };

  const fetchShopItems = async (shopId: string) => {
    try {
      const { data, error } = await supabase
        .from('designated_shop_items')
        .select(`
          *,
          room_items(id, name, description, image_url, rarity, rarity_color)
        `)
        .eq('shop_id', shopId)
        .order('sort_order');

      if (error) throw error;
      setShopItems(data || []);
    } catch (error) {
      console.error('상점 아이템 로드 실패:', error);
    }
  };

  // -------------------------------------------------------------------------
  // 아이콘 업로드
  // -------------------------------------------------------------------------
  const handleIconUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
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
      reader.onload = e => {
        const result = e.target?.result as string;
        setUploadedIcon(result);
        setUseUploadedIcon(true);
        setShopForm({ ...shopForm, icon: result });
      };
      reader.readAsDataURL(file);
    }
  };

  // -------------------------------------------------------------------------
  // 상점 CRUD
  // -------------------------------------------------------------------------
  const saveShop = async () => {
    if (!shopForm.name.trim()) {
      alert('상점 이름을 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      const finalIcon =
        useUploadedIcon && uploadedIcon ? uploadedIcon : shopForm.icon;

      if (editingShop) {
        // 수정
        const { error } = await supabase
          .from('designated_shops')
          .update({
            name: shopForm.name.trim(),
            description: shopForm.description.trim(),
            icon: finalIcon,
            is_active: shopForm.is_active,
            sort_order: shopForm.sort_order,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingShop.id);

        if (error) throw error;
        alert('상점이 수정되었습니다.');
      } else {
        // 새로 생성
        const { error } = await supabase
          .from('designated_shops')
          .insert({
            room_id: roomId,
            name: shopForm.name.trim(),
            description: shopForm.description.trim(),
            icon: finalIcon,
            is_active: shopForm.is_active,
            sort_order: shopForm.sort_order,
          });

        if (error) throw error;
        alert('상점이 생성되었습니다.');
      }

      setShowShopForm(false);
      setEditingShop(null);
      resetShopForm();
      fetchShops();
    } catch (error) {
      console.error('상점 저장 실패:', error);
      alert('상점 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const deleteShop = async (shopId: string) => {
    if (!confirm('이 상점을 삭제하시겠습니까? 관련된 모든 데이터가 삭제됩니다.')) return;

    try {
      const { error } = await supabase
        .from('designated_shops')
        .delete()
        .eq('id', shopId);

      if (error) throw error;

      alert('상점이 삭제되었습니다.');
      if (selectedShop?.id === shopId) {
        setSelectedShop(null);
      }
      fetchShops();
    } catch (error) {
      console.error('상점 삭제 실패:', error);
      alert('상점 삭제에 실패했습니다.');
    }
  };

  // -------------------------------------------------------------------------
  // 필요 아이템 CRUD
  // -------------------------------------------------------------------------
  const saveRequirement = async () => {
    if (!selectedShop || !requirementForm.required_item_id) {
      alert('상점과 아이템을 선택해주세요.');
      return;
    }

    try {
      setLoading(true);
      
      const { error } = await supabase
        .from('designated_shop_requirements')
        .insert({
          shop_id: selectedShop.id,
          required_item_id: requirementForm.required_item_id,
          quantity_required: requirementForm.quantity_required,
        });

      if (error) throw error;

      alert('필요 아이템이 추가되었습니다.');
      setShowRequirementForm(false);
      resetRequirementForm();
      fetchShopRequirements(selectedShop.id);
    } catch (error) {
      console.error('필요 아이템 추가 실패:', error);
      alert('필요 아이템 추가에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const deleteRequirement = async (requirementId: string) => {
    if (!confirm('이 필요 아이템을 삭제하시겠습니까?')) return;

    try {
      const { error } = await supabase
        .from('designated_shop_requirements')
        .delete()
        .eq('id', requirementId);

      if (error) throw error;

      alert('필요 아이템이 삭제되었습니다.');
      if (selectedShop) {
        fetchShopRequirements(selectedShop.id);
      }
    } catch (error) {
      console.error('필요 아이템 삭제 실패:', error);
      alert('필요 아이템 삭제에 실패했습니다.');
    }
  };

  // -------------------------------------------------------------------------
  // 상점 아이템 CRUD
  // -------------------------------------------------------------------------
  const saveShopItem = async () => {
    if (!selectedShop || !itemForm.item_id) {
      alert('상점과 아이템을 선택해주세요.');
      return;
    }

    try {
      setLoading(true);
      
      if (editingItem) {
        // 수정
        const updateData: any = {
          price: itemForm.price,
          stock: itemForm.stock,
          is_active: itemForm.is_active,
          sort_order: itemForm.sort_order,
          transaction_type: itemForm.transaction_type,
          updated_at: new Date().toISOString(),
        };

        // 구매&판매 가능일 때 판매가격 추가
        if (itemForm.transaction_type === 'both') {
          updateData.sell_price = itemForm.sell_price || 0;
        }

        const { error } = await supabase
          .from('designated_shop_items')
          .update(updateData)
          .eq('id', editingItem.id);

        if (error) throw error;
        alert('상점 아이템이 수정되었습니다.');
      } else {
        // 새로 생성
        const insertData: any = {
          shop_id: selectedShop.id,
          item_id: itemForm.item_id,
          price: itemForm.price,
          stock: itemForm.stock,
          is_active: itemForm.is_active,
          sort_order: itemForm.sort_order,
          transaction_type: itemForm.transaction_type,
        };

        // 구매&판매 가능일 때 판매가격 추가
        if (itemForm.transaction_type === 'both') {
          insertData.sell_price = itemForm.sell_price || 0;
        }

        const { error } = await supabase
          .from('designated_shop_items')
          .insert(insertData);

        if (error) throw error;
        alert('상점 아이템이 추가되었습니다.');
      }

      setShowItemForm(false);
      setEditingItem(null);
      resetItemForm();
      fetchShopItems(selectedShop.id);
    } catch (error) {
      console.error('상점 아이템 저장 실패:', error);
      alert('상점 아이템 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const deleteShopItem = async (itemId: string) => {
    if (!confirm('이 상점 아이템을 삭제하시겠습니까?')) return;

    try {
      const { error } = await supabase
        .from('designated_shop_items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;

      alert('상점 아이템이 삭제되었습니다.');
      if (selectedShop) {
        fetchShopItems(selectedShop.id);
      }
    } catch (error) {
      console.error('상점 아이템 삭제 실패:', error);
      alert('상점 아이템 삭제에 실패했습니다.');
    }
  };

  // -------------------------------------------------------------------------
  // 폼 초기화 헬퍼
  // -------------------------------------------------------------------------
  const resetShopForm = () => {
    setShopForm({
      name: '',
      description: '',
      icon: 'ri-store-line',
      is_active: true,
      sort_order: 0,
    });
    setUploadedIcon('');
    setUseUploadedIcon(false);
  };

  const resetRequirementForm = () => {
    setRequirementForm({
      required_item_id: '',
      quantity_required: 1,
    });
  };

  const resetItemForm = () => {
    setItemForm({
      item_id: '',
      price: 0,
      stock: 0,
      is_active: true,
      sort_order: 0,
      transaction_type: 'both',
      sell_price: 0,
    });
  };

  // -------------------------------------------------------------------------
  // 편집 트리거
  // -------------------------------------------------------------------------
  const editShop = (shop: DesignatedShop) => {
    setEditingShop(shop);
    setShopForm({
      name: shop.name,
      description: shop.description,
      icon: shop.icon,
      is_active: shop.is_active,
      sort_order: shop.sort_order,
    });
    setUploadedIcon('');
    setUseUploadedIcon(false);
    setShowShopForm(true);
  };

  const editShopItem = (item: ShopItem) => {
    setEditingItem(item);
    setItemForm({
      item_id: item.item_id,
      price: item.price,
      stock: item.stock,
      is_active: item.is_active,
      sort_order: item.sort_order,
      transaction_type: item.transaction_type || 'both',
      sell_price: item.sell_price || 0,
    });
    setShowItemForm(true);
  };

  // -------------------------------------------------------------------------
  // JSX
  // -------------------------------------------------------------------------
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-purple-800 to-indigo-900 px-6 py-4 text-white">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">지정 상점 관리</h2>
            <button
              onClick={onClose}
              className="text-gray-300 hover:text-white text-2xl font-bold"
              type="button"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* 사이드바 - 상점 목록 */}
          <div className="w-80 bg-gray-50 border-r border-gray-200 flex flex-col">
            <div className="p-4 border-b border-gray-200">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-gray-800">상점 목록</h3>
                <button
                  onClick={() => {
                    resetShopForm();
                    setEditingShop(null);
                    setShowShopForm(true);
                  }}
                  className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700"
                  type="button"
                >
                  + 상점 추가
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {shops.map(shop => (
                <button
                  key={shop.id}
                  onClick={() => setSelectedShop(shop)}
                  className={`w-full p-3 rounded-lg text-left transition-colors ${
                    selectedShop?.id === shop.id
                      ? 'bg-purple-100 border-purple-300 border'
                      : 'bg-white border border-gray-200 hover:bg-gray-50'
                  }`}
                  type="button"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                      <i className={`${shop.icon} text-purple-600`}></i>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-sm">{shop.name}</h4>
                      <p className="text-xs text-gray-500 line-clamp-1">{shop.description}</p>
                    </div>
                    {!shop.is_active && (
                      <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded">
                        비활성
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 메인 컨텐츠 */}
          <div className="flex-1 flex flex-col">
            {!selectedShop ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <i className="ri-store-line text-6xl text-gray-300 mb-4 block"></i>
                  <h3 className="text-xl font-semibold text-gray-600 mb-2">
                    상점을 선택하세요
                  </h3>
                  <p className="text-gray-500">
                    왼쪽에서 관리할 상점을 선택하거나 새 상점을 추가하세요.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* 선택된 상점 헤더 */}
                <div className="p-6 border-b border-gray-200 bg-white">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                        <i className={`${selectedShop.icon} text-purple-600 text-xl`}></i>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-800">{selectedShop.name}</h3>
                        <p className="text-gray-600">{selectedShop.description}</p>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => editShop(selectedShop)}
                        className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                        type="button"
                      >
                        편집
                      </button>
                      <button
                        onClick={() => deleteShop(selectedShop.id)}
                        className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                        type="button"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                </div>

                {/* 탭 메뉴 */}
                <div className="bg-gray-100 border-b border-gray-200">
                  <div className="flex px-6 py-3 space-x-1">
                    <button
                      onClick={() => setActiveTab('requirements')}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        activeTab === 'requirements'
                          ? 'bg-white text-gray-800 shadow'
                          : 'text-gray-600 hover:text-gray-800 hover:bg-gray-200'
                      }`}
                      type="button"
                    >
                      🔑 필요 아이템
                    </button>
                    <button
                      onClick={() => setActiveTab('items')}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        activeTab === 'items'
                          ? 'bg-white text-gray-800 shadow'
                          : 'text-gray-600 hover:text-gray-800 hover:bg-gray-200'
                      }`}
                      type="button"
                    >
                      🛒 판매 아이템
                    </button>
                  </div>
                </div>

                {/* 탭 컨텐츠 */}
                <div className="flex-1 overflow-y-auto p-6">
                  {/* 필요 아이템 탭 */}
                  {activeTab === 'requirements' && (
                    <div className="space-y-6">
                      <div className="flex justify-between items-center">
                        <h4 className="font-bold text-gray-800">
                          상점 접근 필요 아이템
                        </h4>
                        <button
                          onClick={() => {
                            resetRequirementForm();
                            setShowRequirementForm(true);
                          }}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                          type="button"
                        >
                          + 아이템 추가
                        </button>
                      </div>

                      {/* 필요 아이템 목록 */}
                      <div className="bg-white rounded-lg border border-gray-200">
                        <div className="p-4">
                          {shopRequirements.length === 0 ? (
                            <p className="text-gray-500 text-center py-8">설정된 필요 아이템이 없습니다.</p>
                          ) : (
                            <div className="space-y-3">
                              {shopRequirements.map((requirement) => (
                                <div key={requirement.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                  <div className="flex items-center space-x-3">
                                    <img
                                      src={requirement.room_items.image_url}
                                      alt={requirement.room_items.name}
                                      className="w-10 h-10 rounded object-cover"
                                    />
                                    <div>
                                      <h5 className="font-medium text-gray-800">{requirement.room_items.name}</h5>
                                      <p className="text-sm text-gray-600">필요 수량: {requirement.quantity_required}개</p>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => deleteRequirement(requirement.id)}
                                    className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-sm"
                                    type="button"
                                  >
                                    삭제
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 판매 아이템 탭 */}
                  {activeTab === 'items' && (
                    <div className="space-y-6">
                      <div className="flex justify-between items-center">
                        <h4 className="font-bold text-gray-800">
                          판매 아이템 관리
                        </h4>
                        <button
                          onClick={() => {
                            resetItemForm();
                            setEditingItem(null);
                            setShowItemForm(true);
                          }}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                          type="button"
                        >
                          + 아이템 추가
                        </button>
                      </div>

                      {/* 판매 아이템 목록 */}
                      <div className="bg-white rounded-lg border border-gray-200">
                        <div className="p-4">
                          {shopItems.length === 0 ? (
                            <p className="text-gray-500 text-center py-8">등록된 판매 아이템이 없습니다.</p>
                          ) : (
                            <div className="space-y-3">
                              {shopItems.map((item) => (
                                <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                  <div className="flex items-center space-x-3">
                                    <img
                                      src={item.room_items.image_url}
                                      alt={item.room_items.name}
                                      className="w-10 h-10 rounded object-cover"
                                    />
                                    <div>
                                      <h5 className="font-medium text-gray-800">{item.room_items.name}</h5>
                                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                                        <span className={`px-2 py-1 rounded text-xs ${
                                          item.transaction_type === 'buy' ? 'bg-blue-100 text-blue-700' :
                                          item.transaction_type === 'sell' ? 'bg-yellow-100 text-yellow-700' :
                                          'bg-green-100 text-green-700'
                                        }`}>
                                          {item.transaction_type === 'buy' ?
                                           '구매만' :
                                           item.transaction_type === 'sell' ?
                                           '판매만' : '구매&판매'}
                                        </span>
                                        {item.transaction_type === 'both' ? (
                                          <span>구매: {item.price}골드 / 판매: {item.sell_price || 0}골드</span>
                                        ) : (
                                          <span>{item.transaction_type === 'sell' ? '판매' : '구매'}: {item.price}골드</span>
                                        )}
                                        {item.stock > 0 && <span>재고: {item.stock}개</span>}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex space-x-2">
                                    <button
                                      onClick={() => editShopItem(item)}
                                      className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
                                      type="button"
                                    >
                                      수정
                                    </button>
                                    <button
                                      onClick={() => deleteShopItem(item.id)}
                                      className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-sm"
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
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* ------------------------------------------ */}
        {/* 상점 등록/수정 폼 모달 */}
        {showShopForm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
            <div className="bg-white rounded-xl w-full max-w-md">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold">
                    {editingShop ? '상점 수정' : '상점 추가'}
                  </h3>
                  <button
                    onClick={() => {
                      setShowShopForm(false);
                      setEditingShop(null);
                      resetShopForm();
                    }}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600"
                    type="button"
                  >
                    <i className="ri-close-line text-xl"></i>
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">상점 이름 *</label>
                    <input
                      type="text"
                      value={shopForm.name}
                      onChange={e => setShopForm({ ...shopForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">설명</label>
                    <textarea
                      value={shopForm.description}
                      onChange={e => setShopForm({ ...shopForm, description: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">아이콘 (URL 또는 업로드)</label>
                    <input
                      type="text"
                      value={shopForm.icon}
                      disabled={useUploadedIcon}
                      onChange={e => setShopForm({ ...shopForm, icon: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 disabled:bg-gray-100"
                    />
                    <div className="mt-2 flex items-center space-x-3">
                      <input type="file" accept="image/*" onChange={handleIconUpload} />
                      {uploadedIcon && (
                        <img src={uploadedIcon} alt="Uploaded icon" className="w-12 h-12 object-cover rounded" />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">정렬 순서</label>
                      <input
                        type="number"
                        value={shopForm.sort_order}
                        onChange={e => setShopForm({ ...shopForm, sort_order: parseInt(e.target.value) || 0 })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        min="0"
                      />
                    </div>
                    <div className="flex items-center">
                      <label className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={shopForm.is_active}
                          onChange={e => setShopForm({ ...shopForm, is_active: e.target.checked })}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                        <span className="text-sm font-medium">활성화</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={() => {
                        setShowShopForm(false);
                        setEditingShop(null);
                        resetShopForm();
                      }}
                      className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={saveShop}
                      className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700"
                      type="button"
                      disabled={loading}
                    >
                      {editingShop ? '수정' : '추가'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------ */}
        {/* 상점 아이템 추가/수정 모달 */}
        {showItemForm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
            <div className="bg-white rounded-xl w-full max-w-md">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold">
                    {editingItem ? '아이템 수정' : '아이템 추가'}
                  </h3>
                  <button
                    onClick={() => {
                      setShowItemForm(false);
                      setEditingItem(null);
                      resetItemForm();
                    }}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600"
                    type="button"
                  >
                    <i className="ri-close-line text-xl"></i>
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">판매 아이템 *</label>
                    <select
                      value={itemForm.item_id}
                      onChange={e => setItemForm({ ...itemForm, item_id: e.target.value })}
                      disabled={!!editingItem}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8 disabled:bg-gray-100"
                    >
                      <option value="">아이템을 선택하세요</option>
                      {availableItems.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">거래 유형 *</label>
                    <select
                      value={itemForm.transaction_type}
                      onChange={e =>
                        setItemForm({
                          ...itemForm,
                          transaction_type: e.target.value as 'buy' | 'sell' | 'both',
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                    >
                      <option value="both">구매 & 판매 가능</option>
                      <option value="buy">구매만 가능</option>
                      <option value="sell">판매만 가능</option>
                    </select>
                  </div>

                  {/* 구매/판매 가격 입력 UI */}
                  {itemForm.transaction_type === 'both' ? (
                    <>
                      <div>
                        <label className="block text-sm font-medium mb-2">구매 가격 *</label>
                        <input
                          type="number"
                          value={itemForm.price}
                          onChange={e =>
                            setItemForm({ ...itemForm, price: parseInt(e.target.value) || 0 })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          min="0"
                          placeholder="구매 가격을 입력하세요"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">판매 가격 *</label>
                        <input
                          type="number"
                          value={(itemForm as any).sell_price || 0}
                          onChange={e =>
                            setItemForm({
                              ...itemForm,
                              sell_price: parseInt(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          min="0"
                          placeholder="판매 가격을 입력하세요"
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        {itemForm.transaction_type === 'sell' ? '판매 가격' : '구매 가격'} *
                      </label>
                      <input
                        type="number"
                        value={itemForm.price}
                        onChange={e =>
                          setItemForm({ ...itemForm, price: parseInt(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        min="0"
                      />
                    </div>
                  )}

                  {itemForm.transaction_type !== 'sell' && (
                    <div>
                      <label className="block text-sm font-medium mb-2">재고 수량 (0 = 무제한)</label>
                      <input
                        type="number"
                        value={itemForm.stock}
                        onChange={e =>
                          setItemForm({ ...itemForm, stock: parseInt(e.target.value) || 0 })
                        }
                        className="w-1/2 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        min="0"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">정렬 순서</label>
                      <input
                        type="number"
                        value={itemForm.sort_order}
                        onChange={e =>
                          setItemForm({ ...itemForm, sort_order: parseInt(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        min="0"
                      />
                    </div>
                    <div className="flex items-center">
                      <label className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={itemForm.is_active}
                          onChange={e => setItemForm({ ...itemForm, is_active: e.target.checked })}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                        <span className="text-sm font-medium">활성화</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={() => {
                        setShowItemForm(false);
                        setEditingItem(null);
                        resetItemForm();
                      }}
                      className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={saveShopItem}
                      className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700"
                      type="button"
                    >
                      {editingItem ? '수정' : '추가'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------ */}
        {/* 필요 아이템 추가 모달 */}
        {showRequirementForm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
            <div className="bg-white rounded-xl w-full max-w-md">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold">필요 아이템 추가</h3>
                  <button
                    onClick={() => {
                      setShowRequirementForm(false);
                      resetRequirementForm();
                    }}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600"
                    type="button"
                  >
                    <i className="ri-close-line text-xl"></i>
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">필요 아이템 *</label>
                    <select
                      value={requirementForm.required_item_id}
                      onChange={e => setRequirementForm({ ...requirementForm, required_item_id: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 pr-8"
                    >
                      <option value="">아이템을 선택하세요</option>
                      {availableItems.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">필요 수량 *</label>
                    <input
                      type="number"
                      value={requirementForm.quantity_required}
                      onChange={e => setRequirementForm({ ...requirementForm, quantity_required: parseInt(e.target.value) || 1 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      min="1"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setShowRequirementForm(false);
                        resetRequirementForm();
                      }}
                      className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600"
                      type="button"
                    >
                      취소
                    </button>
                    <button
                      onClick={saveRequirement}
                      className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700"
                      type="button"
                      disabled={loading}
                    >
                      추가
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DesignatedShopManagerModal;
