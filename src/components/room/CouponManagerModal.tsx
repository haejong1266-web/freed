
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface CouponManagerModalProps {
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
}

interface Coupon {
  id: string;
  code: string;
  name: string;
  description: string;
  currency_amount?: number;
  item_id?: string;
  item_quantity?: number;
  max_uses?: number;
  current_uses: number;
  expires_at?: string;
  is_active: boolean;
  created_at: string;
}

interface CouponUsage {
  id: string;
  user_id: string;
  used_at: string;
  room_participants: {
    user_profiles: {
      display_name: string;
      avatar_url?: string;
    };
  };
}

const CouponManagerModal = ({ roomId, onClose }: CouponManagerModalProps) => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [items, setItems] = useState<RoomItem[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showUsageModal, setShowUsageModal] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [couponUsages, setCouponUsages] = useState<CouponUsage[]>([]);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [loading, setLoading] = useState(false);
  const [roomCurrency, setRoomCurrency] = useState({ name: '골드', unit: 'G' });

  const fetchCouponUsages = async (couponId: string) => {
    try {
      console.log('쿠폰 사용 기록 조회 시작:', couponId);
      
      const { data, error } = await supabase
        .from('coupon_usage')
        .select(`
          id,
          user_id,
          used_at,
          room_participants!inner(
            user_id,
            user_profiles!inner(
              display_name,
              avatar_url
            )
          )
        `)
        .eq('coupon_id', couponId)
        .order('used_at', { ascending: false });

      console.log('쿠폰 사용 기록 조회 결과:', data, error);

      if (error) throw error;
      setCouponUsages(data || []);
    } catch (error) {
      console.error('쿠폰 사용 기록 로드 실패:', error);
      setCouponUsages([]);
    }
  };

  const showCouponUsages = (coupon: Coupon) => {
    setSelectedCoupon(coupon);
    setShowUsageModal(true);
    fetchCouponUsages(coupon.id);
  };

  const resetCouponUsage = async (usageId: string, userId: string) => {
    if (!selectedCoupon) return;
    
    if (!confirm('이 사용자의 쿠폰 사용 기록을 삭제하여 다시 사용할 수 있도록 하시겠습니까?')) return;

    try {
      setLoading(true);

      // 사용 기록 삭제
      const { error: deleteError } = await supabase
        .from('coupon_usage')
        .delete()
        .eq('id', usageId);

      if (deleteError) throw deleteError;

      // 쿠폰의 current_uses 감소
      const { error: updateError } = await supabase
        .from('coupons')
        .update({ 
          current_uses: Math.max(0, selectedCoupon.current_uses - 1)
        })
        .eq('id', selectedCoupon.id);

      if (updateError) throw updateError;

      alert('사용자의 쿠폰 사용 기록이 초기화되었습니다. 해당 사용자는 다시 이 쿠폰을 사용할 수 있습니다.');
      
      // 데이터 새로고침
      fetchCouponUsages(selectedCoupon.id);
      fetchCoupons();
    } catch (error) {
      console.error('쿠폰 사용 기록 초기화 실패:', error);
      alert('쿠폰 사용 기록 초기화에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const generateCouponCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const fetchCoupons = async () => {
    try {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCoupons(data || []);
    } catch (error) {
      console.error('쿠폰 로드 실패:', error);
    }
  };

  const fetchItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('id, name, description, image_url, rarity, rarity_color')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const fetchRoomCurrency = async () => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('currency_name, currency_unit')
        .eq('id', roomId)
        .single();

      if (error) throw error;
      if (data) {
        setRoomCurrency({
          name: data.currency_name || '골드',
          unit: data.currency_unit || 'G',
        });
      }
    } catch (error) {
      console.error('방 화폐 정보 로드 실패:', error);
    }
  };

  useEffect(() => {
    fetchCoupons();
    fetchItems();
    fetchRoomCurrency();
  }, [roomId]);

  // ... existing form management code remains the same ...
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    name: '',
    description: '',
    currency_amount: 0,
    item_id: '',
    item_quantity: 1,
    max_uses: 0,
    expires_at: '',
    is_active: true,
  });

  const editCoupon = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setNewCoupon({
      code: coupon.code,
      name: coupon.name,
      description: coupon.description || '',
      currency_amount: coupon.currency_amount || 0,
      item_id: coupon.item_id || '',
      item_quantity: coupon.item_quantity || 1,
      max_uses: coupon.max_uses || 0,
      expires_at: coupon.expires_at ? new Date(coupon.expires_at).toISOString().slice(0, 16) : '',
      is_active: coupon.is_active,
    });
    setShowEditForm(true);
  };

  const updateCoupon = async () => {
    if (!editingCoupon) return;

    if (!newCoupon.name.trim() || !newCoupon.code.trim()) {
      alert('쿠폰 이름과 코드를 입력해주세요.');
      return;
    }

    if (newCoupon.currency_amount <= 0 && !newCoupon.item_id) {
      alert('화폐 또는 아이템 보상 중 하나는 설정해야 합니다.');
      return;
    }

    try {
      setLoading(true);

      const couponData = {
        code: newCoupon.code.toUpperCase(),
        name: newCoupon.name.trim(),
        description: newCoupon.description.trim() || null,
        currency_type: roomCurrency.name,
        currency_amount: newCoupon.currency_amount > 0 ? newCoupon.currency_amount : 0,
        item_id: newCoupon.item_id || null,
        item_quantity: newCoupon.item_id ? newCoupon.item_quantity : null,
        max_uses: newCoupon.max_uses > 0 ? newCoupon.max_uses : null,
        expires_at: newCoupon.expires_at ? new Date(newCoupon.expires_at).toISOString() : null,
        is_active: newCoupon.is_active,
      };

      const { error } = await supabase
        .from('coupons')
        .update(couponData)
        .eq('id', editingCoupon.id);

      if (error) {
        if (error.code === '23505') {
          alert('이미 존재하는 쿠폰 코드입니다.');
        } else {
          console.error('쿠폰 수정 오류:', error);
          alert(`쿠폰 수정에 실패했습니다: ${error.message}`);
        }
        return;
      }

      alert('쿠폰이 수정되었습니다!');
      resetForm();
      setShowEditForm(false);
      setEditingCoupon(null);
      fetchCoupons();
    } catch (error) {
      console.error('쿠폰 수정 실패:', error);
      alert('쿠폰 수정에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const addCoupon = async () => {
    if (!newCoupon.name.trim() || !newCoupon.code.trim()) {
      alert('쿠폰 이름과 코드를 입력해주세요.');
      return;
    }

    if (newCoupon.currency_amount <= 0 && !newCoupon.item_id) {
      alert('화폐 또는 아이템 보상 중 하나는 설정해야 합니다.');
      return;
    }

    try {
      setLoading(true);

      const couponData = {
        room_id: roomId,
        code: newCoupon.code.toUpperCase(),
        name: newCoupon.name.trim(),
        description: newCoupon.description.trim() || null,
        currency_type: roomCurrency.name,
        currency_amount: newCoupon.currency_amount > 0 ? newCoupon.currency_amount : 0,
        item_id: newCoupon.item_id || null,
        item_quantity: newCoupon.item_id ? newCoupon.item_quantity : null,
        max_uses: newCoupon.max_uses > 0 ? newCoupon.max_uses : null,
        expires_at: newCoupon.expires_at ? new Date(newCoupon.expires_at).toISOString() : null,
        is_active: newCoupon.is_active,
        current_uses: 0,
      };

      const { error } = await supabase.from('coupons').insert([couponData]);

      if (error) {
        if (error.code === '23505') {
          alert('이미 존재하는 쿠폰 코드입니다.');
        } else {
          console.error('쿠폰 생성 오류:', error);
          alert(`쿠폰 생성에 실패했습니다: ${error.message}`);
        }
        return;
      }

      alert('쿠폰이 생성되었습니다!');
      resetForm();
      setShowAddForm(false);
      fetchCoupons();
    } catch (error) {
      console.error('쿠폰 생성 실패:', error);
      alert('쿠폰 생성에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const deleteCoupon = async (couponId: string) => {
    if (!confirm('이 쿠폰을 삭제하시겠습니까?')) return;

    try {
      const { error } = await supabase.from('coupons').delete().eq('id', couponId);

      if (error) throw error;

      alert('쿠폰이 삭제되었습니다.');
      fetchCoupons();
    } catch (error) {
      console.error('쿠폰 삭제 실패:', error);
      alert('쿠폰 삭제에 실패했습니다.');
    }
  };

  const toggleCouponStatus = async (couponId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('coupons')
        .update({ is_active: !currentStatus })
        .eq('id', couponId);

      if (error) throw error;

      alert(`쿠폰이 ${!currentStatus ? '활성' : '비활성'}되었습니다.`);
      fetchCoupons();
    } catch (error) {
      console.error('쿠폰 상태 변경 실패:', error);
      alert('쿠폰 상태 변경에 실패했습니다.');
    }
  };

  const resetForm = () => {
    setNewCoupon({
      code: '',
      name: '',
      description: '',
      currency_amount: 0,
      item_id: '',
      item_quantity: 1,
      max_uses: 0,
      expires_at: '',
      is_active: true,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* 헤더 */}
        <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-pink-700 text-white p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold flex items-center">
                <i className="ri-coupon-line mr-3 text-3xl"></i>
                쿠폰 관리
              </h2>
              <p className="text-purple-100 text-sm mt-1">
                참가자들이 사용할 수 있는 쿠폰을 생성하고 관리하세요
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition-all duration-200 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-2xl"></i>
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* 액션 버튼 */}
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center space-x-4">
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl px-4 py-2">
                <span className="text-sm font-medium text-purple-800">
                  화폐: {roomCurrency.name} ({roomCurrency.unit})
                </span>
              </div>
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl px-4 py-2">
                <span className="text-sm font-medium text-blue-800">
                  총 쿠폰: {coupons.length}개
                </span>
              </div>
            </div>
            <button
              onClick={() => setShowAddForm(true)}
              className="px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-xl font-medium hover:from-purple-600 hover:to-pink-700 transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-105 cursor-pointer"
              type="button"
            >
              <i className="ri-add-line text-lg"></i>
              <span>새 쿠폰 생성</span>
            </button>
          </div>

          {/* 쿠폰 생성/수정 폼 */}
          {(showAddForm || showEditForm) && (
            <div className="bg-white border border-gray-200 rounded-2xl shadow-xl overflow-hidden mb-6">
              <div className="bg-gradient-to-r from-purple-500 to-pink-600 px-6 py-4">
                <h3 className="font-bold text-white text-lg flex items-center">
                  <i className="ri-coupon-3-line mr-2"></i>
                  {showEditForm ? '쿠폰 수정' : '새 쿠폰 생성'}
                </h3>
              </div>

              <div className="p-6 space-y-6">
                {/* 기본 정보 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">
                      쿠폰 이름
                    </label>
                    <input
                      type="text"
                      value={newCoupon.name}
                      onChange={(e) => setNewCoupon({ ...newCoupon, name: e.target.value })}
                      placeholder="쿠폰 이름을 입력하세요"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">
                      쿠폰 코드
                    </label>
                    <div className="flex space-x-2">
                      <input
                        type="text"
                        value={newCoupon.code}
                        onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                        placeholder="쿠폰 코드"
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm"
                      />
                      {!showEditForm && (
                        <button
                          onClick={() => setNewCoupon({ ...newCoupon, code: generateCouponCode() })}
                          className="px-4 py-3 bg-gray-500 text-white rounded-lg text-sm hover:bg-gray-600 transition-colors cursor-pointer"
                          type="button"
                        >
                          자동생성
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    쿠폰 설명
                  </label>
                  <textarea
                    value={newCoupon.description}
                    onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                    placeholder="쿠폰에 대한 설명을 입력하세요"
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white shadow-sm resize-none"
                  />
                </div>

                {/* 화폐 보상 */}
                <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-xl p-6">
                  <h4 className="font-bold text-yellow-800 mb-4 flex items-center">
                    <i className="ri-coins-line mr-2"></i>
                    화폐 보상 ({roomCurrency.name})
                  </h4>
                  <div className="flex items-center space-x-3">
                    <input
                      type="number"
                      value={newCoupon.currency_amount}
                      onChange={(e) => setNewCoupon({ ...newCoupon, currency_amount: parseInt(e.target.value) || 0 })}
                      min="0"
                      className="w-32 px-4 py-3 border border-yellow-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500 bg-white shadow-sm"
                      placeholder="0"
                    />
                    <span className="text-sm font-medium text-yellow-700">{roomCurrency.unit}</span>
                    <span className="text-xs text-yellow-600">(0으로 설정하면 화폐 보상 없음)</span>
                  </div>
                </div>

                {/* 아이템 보상 */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6">
                  <h4 className="font-bold text-blue-800 mb-4 flex items-center">
                    <i className="ri-gift-line mr-2"></i>
                    아이템 보상
                  </h4>
                  <div className="flex items-center space-x-3 bg-white p-4 rounded-lg border border-blue-200">
                    <select
                      value={newCoupon.item_id}
                      onChange={(e) => setNewCoupon({ ...newCoupon, item_id: e.target.value })}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm pr-8"
                    >
                      <option value="">아이템 선택 (선택사항)</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={newCoupon.item_quantity}
                      onChange={(e) => setNewCoupon({ ...newCoupon, item_quantity: parseInt(e.target.value) || 1 })}
                      min="1"
                      max="99"
                      disabled={!newCoupon.item_id}
                      className="w-20 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm disabled:bg-gray-100"
                      placeholder="수량"
                    />
                  </div>
                </div>

                {/* 추가 설정 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">
                      사용 제한 (0 = 무제한)
                    </label>
                    <input
                      type="number"
                      value={newCoupon.max_uses}
                      onChange={(e) => setNewCoupon({ ...newCoupon, max_uses: parseInt(e.target.value) || 0 })}
                      min="0"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white shadow-sm"
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">
                      만료일 (선택사항)
                    </label>
                    <input
                      type="datetime-local"
                      value={newCoupon.expires_at}
                      onChange={(e) => setNewCoupon({ ...newCoupon, expires_at: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white shadow-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={newCoupon.is_active}
                    onChange={(e) => setNewCoupon({ ...newCoupon, is_active: e.target.checked })}
                    className="w-5 h-5 text-purple-600 bg-white border-2 border-purple-300 rounded focus:ring-purple-500 focus:ring-2 cursor-pointer checked:bg-purple-600 checked:border-purple-600 hover:border-purple-400 transition-all duration-200"
                  />
                  <label htmlFor="is_active" className="text-sm font-medium text-gray-700 cursor-pointer">
                    쿠폰 활성화
                  </label>
                </div>

                {/* 저장 버튼 */}
                <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      resetForm();
                      setShowAddForm(false);
                      setShowEditForm(false);
                      setEditingCoupon(null);
                    }}
                    className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors duration-200 cursor-pointer"
                    type="button"
                  >
                    취소
                  </button>
                  <button
                    onClick={showEditForm ? updateCoupon : addCoupon}
                    disabled={loading}
                    className={`px-8 py-3 rounded-lg font-medium transition-all duration-200 cursor-pointer flex items-center space-x-2 shadow-lg hover:shadow-xl ${
                      loading
                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-purple-500 to-pink-600 text-white hover:from-purple-600 hover:to-pink-700 transform hover:scale-105'
                    }`}
                    type="button"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>{showEditForm ? '수정 중...' : '생성 중...'}</span>
                      </>
                    ) : (
                      <>
                        <i className="ri-save-line text-lg"></i>
                        <span>{showEditForm ? '쿠폰 수정' : '쿠폰 생성'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 쿠폰 목록 */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
              <h3 className="font-bold text-gray-800 flex items-center">
                <i className="ri-list-check mr-2"></i>
                생성된 쿠폰 목록
              </h3>
            </div>

            <div className="p-6">
              {coupons.length === 0 ? (
                <div className="text-center py-12">
                  <i className="ri-coupon-line text-6xl text-gray-300 mb-4 block"></i>
                  <p className="text-gray-500 text-lg font-medium mb-2">생성된 쿠폰이 없습니다</p>
                  <p className="text-gray-400 text-sm">
                    위의 "새 쿠폰 생성" 버튼을 클릭하여 첫 번째 쿠폰을 만들어보세요
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {coupons.map((coupon) => (
                    <div
                      key={coupon.id}
                      className={`group bg-gradient-to-br from-white to-gray-50 border-2 rounded-xl p-6 hover:shadow-lg transition-all duration-200 transform hover:-translate-y-1 ${
                        coupon.is_active ? 'border-purple-200 hover:border-purple-300' : 'border-gray-200 opacity-60'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <h4 className="font-bold text-lg text-gray-800">{coupon.name}</h4>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold ${
                                coupon.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {coupon.is_active ? '활성' : '비활성'}
                            </span>
                          </div>
                          <div className="bg-gray-100 rounded-lg px-4 py-2 mb-3">
                            <span className="font-mono text-lg font-bold text-purple-600">{coupon.code}</span>
                          </div>
                          <p className="text-sm text-gray-600 mb-3">{coupon.description}</p>
                        </div>
                      </div>

                      {/* 보상 정보 */}
                      <div className="space-y-3 mb-4">
                        {coupon.currency_amount && coupon.currency_amount > 0 && (
                          <div className="flex items-center space-x-2 text-sm">
                            <i className="ri-coins-line text-yellow-600"></i>
                            <span className="font-medium text-yellow-700">
                              {coupon.currency_amount} {roomCurrency.unit}
                            </span>
                          </div>
                        )}
                        {coupon.item_id && (
                          <div className="flex items-center space-x-2 text-sm">
                            <i className="ri-gift-line text-blue-600"></i>
                            <span className="font-medium text-blue-700">
                              {items.find((i) => i.id === coupon.item_id)?.name || '알 수 없는 아이템'} x
                              {coupon.item_quantity || 1}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* 사용 정보 */}
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                        <span>
                          사용: {coupon.current_uses}/{coupon.max_uses || '무제한'}
                        </span>
                        {coupon.expires_at && (
                          <span>
                            만료: {new Date(coupon.expires_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      {/* 액션 버튼 */}
                      <div className="flex space-x-2">
                        <button
                          onClick={() => showCouponUsages(coupon)}
                          className="flex-1 px-3 py-2 bg-indigo-500 text-white rounded-lg text-sm font-medium hover:bg-indigo-600 transition-colors cursor-pointer"
                          type="button"
                        >
                          사용자
                        </button>
                        <button
                          onClick={() => editCoupon(coupon)}
                          className="flex-1 px-3 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors cursor-pointer"
                          type="button"
                        >
                          수정
                        </button>
                        <button
                          onClick={() => toggleCouponStatus(coupon.id, coupon.is_active)}
                          className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            coupon.is_active
                              ? 'bg-orange-500 text-white hover:bg-orange-600'
                              : 'bg-green-500 text-white hover:bg-green-600'
                          }`}
                          type="button"
                        >
                          {coupon.is_active ? '비활성화' : '활성화'}
                        </button>
                        <button
                          onClick={() => deleteCoupon(coupon.id)}
                          className="px-3 py-2 bg-red-5
0 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors cursor-pointer"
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
      </div>

      {/* 쿠폰 사용자 확인 모달 */}
      {showUsageModal && selectedCoupon && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 max-h-96 overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">쿠폰 사용자 목록</h3>
              <button
                onClick={() => setShowUsageModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>
            
            <div className="mb-4">
              <p className="text-sm text-gray-600">쿠폰: {selectedCoupon.code}</p>
              <p className="text-sm text-gray-600">
                사용 횟수: {selectedCoupon.current_uses} / {selectedCoupon.max_uses}
              </p>
            </div>

            {couponUsages.length === 0 ? (
              <p className="text-gray-500 text-center py-4">아직 사용한 사용자가 없습니다.</p>
            ) : (
              <div className="space-y-3">
                {couponUsages.map((usage) => (
                  <div key={usage.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <img
                        src={usage.room_participants.user_profiles.avatar_url || '/default-avatar.png'}
                        alt="프로필"
                        className="w-8 h-8 rounded-full"
                      />
                      <div>
                        <p className="font-medium text-sm">
                          {usage.room_participants.user_profiles.display_name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(usage.used_at).toLocaleString('ko-KR')}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => resetCouponUsage(usage.id, usage.user_id)}
                      className="px-3 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 transition-colors cursor-pointer"
                      type="button"
                    >
                      재사용 허용
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CouponManagerModal;
