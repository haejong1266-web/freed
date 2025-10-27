
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface CouponModalProps {
  roomId: string;
  participantId: string;
  onClose: () => void;
}

interface Coupon {
  id: string;
  code: string;
  name: string;
  description: string;
  currency_amount?: number;
  reward_items?: Array<{ item_id: string; quantity: number }>;
  usage_limit?: number;
  used_count: number;
  expires_at?: string;
  is_active: boolean;
  max_uses?: number;
  current_uses?: number;
  item_id?: string;
  item_quantity?: number;
}

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity?: string;
  rarity_color?: string;
}

interface CouponUsage {
  id: string;
  coupon_id: string;
  participant_id: string;
  used_at: string;
  coupon: {
    code: string;
    name: string;
    description: string;
    currency_amount?: number;
    item_id?: string;
    item_quantity?: number;
  };
}

const CouponModal = ({ roomId, participantId, onClose }: CouponModalProps) => {
  const [activeTab, setActiveTab] = useState<'use' | 'history'>('use');
  const [couponCode, setCouponCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [roomCurrency, setRoomCurrency] = useState({ name: '골드', unit: 'G' });
  const [items, setItems] = useState<RoomItem[]>([]);
  const [usageHistory, setUsageHistory] = useState<CouponUsage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  useEffect(() => {
    fetchRoomCurrency();
    fetchItems();
  }, [roomId]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchUsageHistory();
    }
  }, [activeTab, participantId]);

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
          unit: data.currency_unit || 'G'
        });
      }
    } catch (error) {
      console.error('방 화폐 정보 로드 실패:', error);
    }
  };

  const fetchItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('id, name, description, image_url, rarity, rarity_color')
        .eq('room_id', roomId);

      if (error) throw error;
      setItems(data || []);
    } catch (error) {
      console.error('아이템 로드 실패:', error);
    }
  };

  const fetchUsageHistory = async () => {
    try {
      setHistoryLoading(true);
      const { data, error } = await supabase
        .from('coupon_usage')
        .select(`
          id,
          coupon_id,
          participant_id,
          used_at,
          coupons!inner(
            code,
            name,
            description,
            currency_amount,
            item_id,
            item_quantity
          )
        `)
        .eq('participant_id', participantId)
        .order('used_at', { ascending: false });

      if (error) throw error;
      
      const formattedData = data?.map(item => ({
        id: item.id,
        coupon_id: item.coupon_id,
        participant_id: item.participant_id,
        used_at: item.used_at,
        coupon: item.coupons
      })) || [];

      setUsageHistory(formattedData);
    } catch (error) {
      console.error('쿠폰 사용 기록 로드 실패:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const useCoupon = async () => {
    if (!couponCode.trim()) {
      alert('쿠폰 코드를 입력해주세요.');
      return;
    }

    try {
      setLoading(true);

      // 쿠폰 조회 - 올바른 필드명 사용
      const { data: coupon, error: couponError } = await supabase
        .from('coupons')
        .select('*')
        .eq('room_id', roomId)
        .eq('code', couponCode.toUpperCase())
        .eq('is_active', true)
        .single();

      if (couponError || !coupon) {
        alert('유효하지 않은 쿠폰 코드입니다.');
        return;
      }

      console.log('쿠폰 정보:', coupon);

      // 만료일 확인
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        alert('만료된 쿠폰입니다.');
        return;
      }

      // 사용 제한 확인 - 올바른 필드명 사용
      if (coupon.max_uses && coupon.current_uses >= coupon.max_uses) {
        alert('사용 가능 횟수를 초과한 쿠폰입니다.');
        return;
      }

      // 이미 사용했는지 확인
      const { data: existingUsage, error: usageError } = await supabase
        .from('coupon_usage')
        .select('id')
        .eq('coupon_id', coupon.id)
        .eq('participant_id', participantId);

      if (usageError) {
        console.error('쿠폰 사용 기록 확인 실패:', usageError);
      }

      if (existingUsage && existingUsage.length > 0) {
        alert('이미 사용한 쿠폰입니다.');
        return;
      }

      // 보상 내용 확인
      const hasCurrencyReward = coupon.currency_amount && coupon.currency_amount > 0;
      const hasItemReward = coupon.item_id && coupon.item_quantity && coupon.item_quantity > 0;

      if (!hasCurrencyReward && !hasItemReward) {
        alert('이 쿠폰에는 보상이 설정되어 있지 않습니다.');
        return;
      }

      console.log('보상 확인:', { hasCurrencyReward, hasItemReward, currency_amount: coupon.currency_amount, item_id: coupon.item_id, item_quantity: coupon.item_quantity });

      // 트랜잭션 시작 - 순차적으로 처리하여 안정성 확보
      let rewardMessages = [];

      // 1. 화폐 보상 지급
      if (hasCurrencyReward) {
        try {
          const { data: existingCurrency } = await supabase
            .from('participant_currency')
            .select('*')
            .eq('participant_id', participantId)
            .eq('room_id', roomId)
            .single();

          if (existingCurrency) {
            const { error: updateError } = await supabase
              .from('participant_currency')
              .update({
                amount: existingCurrency.amount + coupon.currency_amount
              })
              .eq('id', existingCurrency.id);

            if (updateError) throw updateError;
          } else {
            const { error: insertError } = await supabase
              .from('participant_currency')
              .insert({
                participant_id: participantId,
                room_id: roomId,
                amount: coupon.currency_amount
              });

            if (insertError) throw insertError;
          }

          rewardMessages.push(`${coupon.currency_amount} ${roomCurrency.unit}`);
          console.log('화폐 보상 지급 완료:', coupon.currency_amount);
        } catch (error) {
          console.error('화폐 보상 지급 실패:', error);
          throw new Error('화폐 보상 지급에 실패했습니다.');
        }
      }

      // 2. 아이템 보상 지급
      if (hasItemReward) {
        try {
          // 아이템 정보 확인
          const { data: itemInfo, error: itemError } = await supabase
            .from('room_items')
            .select('name')
            .eq('id', coupon.item_id)
            .single();

          if (itemError || !itemInfo) {
            console.error('아이템 정보 조회 실패:', itemError);
            throw new Error('아이템 정보를 찾을 수 없습니다.');
          }

          // 기존 인벤토리 확인
          const { data: existingItem } = await supabase
            .from('participant_inventory')
            .select('*')
            .eq('participant_id', participantId)
            .eq('item_id', coupon.item_id)
            .eq('enhancement_level', 0)
            .single();

          if (existingItem) {
            // 기존 아이템 수량 증가
            const { error: updateError } = await supabase
              .from('participant_inventory')
              .update({
                quantity: existingItem.quantity + coupon.item_quantity
              })
              .eq('id', existingItem.id);

            if (updateError) throw updateError;
            console.log('기존 아이템 수량 증가:', existingItem.quantity, '+', coupon.item_quantity);
          } else {
            // 새 아이템 추가
            const { error: insertError } = await supabase
              .from('participant_inventory')
              .insert({
                participant_id: participantId,
                item_id: coupon.item_id,
                quantity: coupon.item_quantity,
                enhancement_level: 0,
                item_level: 1,
                item_exp: 0,
                is_equipped: false,
                custom_stats: {},
                received_at: new Date().toISOString()
              });

            if (insertError) throw insertError;
            console.log('새 아이템 추가:', coupon.item_id, 'x', coupon.item_quantity);
          }

          rewardMessages.push(`${itemInfo.name} x${coupon.item_quantity}`);
          console.log('아이템 보상 지급 완료:', itemInfo.name, 'x', coupon.item_quantity);
        } catch (error) {
          console.error('아이템 보상 지급 실패:', error);
          throw new Error('아이템 보상 지급에 실패했습니다.');
        }
      }

      // 3. 쿠폰 사용 기록
      try {
        const { error: usageError } = await supabase
          .from('coupon_usage')
          .insert({
            coupon_id: coupon.id,
            participant_id: participantId,
            used_at: new Date().toISOString()
          });

        if (usageError) throw usageError;
        console.log('쿠폰 사용 기록 완료');
      } catch (error) {
        console.error('쿠폰 사용 기록 실패:', error);
        throw new Error('쿠폰 사용 기록에 실패했습니다.');
      }

      // 4. 쿠폰 사용 횟수 증가
      try {
        const { error: updateError } = await supabase
          .from('coupons')
          .update({
            current_uses: coupon.current_uses + 1
          })
          .eq('id', coupon.id);

        if (updateError) throw updateError;
        console.log('쿠폰 사용 횟수 증가 완료');
      } catch (error) {
        console.error('쿠폰 사용 횟수 증가 실패:', error);
        throw new Error('쿠폰 사용 횟수 업데이트에 실패했습니다.');
      }

      // 성공 메시지 생성
      let successMessage = '🎉 쿠폰을 성공적으로 사용했습니다!\n\n📦 획득한 보상:\n';
      rewardMessages.forEach(reward => {
        successMessage += `• ${reward}\n`;
      });

      alert(successMessage);
      setCouponCode('');
      
      // 사용 기록 새로고침
      if (activeTab === 'history') {
        fetchUsageHistory();
      }

    } catch (error) {
      console.error('쿠폰 사용 실패:', error);
      alert(`쿠폰 사용에 실패했습니다.\n\n오류: ${error.message || '알 수 없는 오류가 발생했습니다.'}`);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getItemName = (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    return item?.name || '알 수 없는 아이템';
  };

  // 페이지네이션 계산
  const totalPages = Math.ceil(usageHistory.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = usageHistory.slice(startIndex, endIndex);

  const renderUsageHistory = () => {
    if (historyLoading) {
      return (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-gray-600">로딩 중...</span>
        </div>
      );
    }

    if (usageHistory.length === 0) {
      return (
        <div className="text-center py-12">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="ri-coupon-line text-3xl text-gray-400"></i>
          </div>
          <p className="text-gray-500 text-lg font-medium">사용한 쿠폰이 없습니다</p>
          <p className="text-gray-400 text-sm mt-1">쿠폰을 사용하면 여기에 기록이 표시됩니다</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {currentItems.map((usage) => (
          <div key={usage.id} className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-2">
                  <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-1 rounded-full">
                    {usage.coupon.code}
                  </span>
                  <span className="text-sm text-gray-500">
                    {formatDate(usage.used_at)}
                  </span>
                </div>
                <h4 className="font-bold text-gray-800 mb-1">{usage.coupon.name}</h4>
                <p className="text-sm text-gray-600 mb-3">{usage.coupon.description}</p>
                
                <div className="flex flex-wrap gap-2">
                  {usage.coupon.currency_amount && usage.coupon.currency_amount > 0 && (
                    <div className="bg-yellow-100 text-yellow-800 text-xs font-medium px-2 py-1 rounded-full flex items-center">
                      <i className="ri-coins-line mr-1"></i>
                      {usage.coupon.currency_amount} {roomCurrency.unit}
                    </div>
                  )}
                  {usage.coupon.item_id && usage.coupon.item_quantity && (
                    <div className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded-full flex items-center">
                      <i className="ri-gift-line mr-1"></i>
                      {getItemName(usage.coupon.item_id)} x{usage.coupon.item_quantity}
                    </div>
                  )}
                </div>
              </div>
              <div className="ml-4">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <i className="ri-check-line text-green-600 text-lg"></i>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center space-x-2 mt-6">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all duration-200 cursor-pointer ${
                currentPage === 1
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-purple-100 text-purple-600 hover:bg-purple-200'
              }`}
              type="button"
            >
              <i className="ri-arrow-left-s-line"></i>
            </button>
            
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer ${
                  currentPage === page
                    ? 'bg-purple-500 text-white'
                    : 'bg-purple-100 text-purple-600 hover:bg-purple-200'
                }`}
                type="button"
              >
                {page}
              </button>
            ))}
            
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all duration-200 cursor-pointer ${
                currentPage === totalPages
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-purple-100 text-purple-600 hover:bg-purple-200'
              }`}
              type="button"
            >
              <i className="ri-arrow-right-s-line"></i>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-700 text-white p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold flex items-center">
                <i className="ri-coupon-line mr-3 text-2xl"></i>
                쿠폰 관리
              </h2>
              <p className="text-purple-100 text-sm mt-1">쿠폰을 사용하고 기록을 확인하세요</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition-all duration-200 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 탭 네비게이션 */}
          <div className="flex space-x-1 mt-4 bg-white/10 rounded-xl p-1">
            <button
              onClick={() => setActiveTab('use')}
              className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer ${
                activeTab === 'use'
                  ? 'bg-white text-purple-600 shadow-sm'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
              type="button"
            >
              <i className="ri-coupon-3-line mr-2"></i>
              쿠폰 사용
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-purple-600 shadow-sm'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
              type="button"
            >
              <i className="ri-history-line mr-2"></i>
              사용 기록
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {activeTab === 'use' ? (
            /* 쿠폰 사용 탭 */
            <div className="space-y-4">
              <div className="text-center mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-coupon-3-line text-3xl text-purple-600"></i>
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">쿠폰 코드 입력</h3>
                <p className="text-sm text-gray-600">
                  보유하고 있는 쿠폰 코드를 입력하여<br />
                  {roomCurrency.name}와 아이템을 획득하세요
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-700">쿠폰 코드</label>
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="쿠폰 코드를 입력하세요"
                  className="w-full px-4 py-4 border-2 border-gray-300 rounded-xl text-center text-lg font-mono font-bold focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-gray-50 shadow-sm uppercase tracking-wider"
                  maxLength={20}
                />
              </div>

              {/* 안내 정보 */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
                <div className="flex items-start space-x-3">
                  <i className="ri-information-line text-blue-600 text-lg mt-0.5"></i>
                  <div className="text-sm text-blue-800">
                    <p className="font-medium mb-1">쿠폰 사용 안내</p>
                    <ul className="space-y-1 text-xs">
                      <li>• 각 쿠폰은 한 번만 사용할 수 있습니다</li>
                      <li>• 만료된 쿠폰은 사용할 수 없습니다</li>
                      <li>• 대소문자는 구분하지 않습니다</li>
                      <li>• 보상은 즉시 지급됩니다</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* 사용 버튼 */}
              <button
                onClick={useCoupon}
                disabled={loading || !couponCode.trim()}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-all duration-200 cursor-pointer flex items-center justify-center space-x-3 shadow-lg hover:shadow-xl ${
                  loading || !couponCode.trim()
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-500 to-pink-600 text-white hover:from-purple-600 hover:to-pink-700 transform hover:scale-105'
                }`}
                type="button"
              >
                {loading ? (
                  <>
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>사용 중...</span>
                  </>
                ) : (
                  <>
                    <i className="ri-gift-line text-xl"></i>
                    <span>쿠폰 사용하기</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            /* 사용 기록 탭 */
            renderUsageHistory()
          )}
        </div>
      </div>
    </div>
  );
};

export default CouponModal;
