import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface InventoryItem {
  id: string;
  participant_id: string;
  item_id: string;
  quantity: number;
  enhancement_level: number;
  received_at: string;
  room_items: {
    id: string;
    name: string;
    description: string;
    image_url: string;
    rarity: string;
    rarity_color: string;
    is_tradeable: boolean;
  };
}

interface Currency {
  id: string;
  participant_id: string;
  currency_type: string;
  amount: number;
}

interface Room {
  currency_name?: string;
  currency_unit?: string;
  currency_system_enabled?: boolean;
  item_transfer_enabled?: boolean;
}

interface UserItemTransferModalProps {
  roomId: string;
  currentParticipant: Participant;
  participants: Participant[];
  room: Room;
  onClose: () => void;
  onTransferComplete: () => void;
}

const UserItemTransferModal = ({
  roomId,
  currentParticipant,
  participants,
  room,
  onClose,
  onTransferComplete,
}: UserItemTransferModalProps) => {
  const [activeTab, setActiveTab] = useState<'items' | 'currency'>('items');
  const [selectedRecipient, setSelectedRecipient] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');
  
  // 아이템 관련 상태
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<string>('');
  const [transferQuantity, setTransferQuantity] = useState<number>(1);
  
  // 화폐 관련 상태
  const [currency, setCurrency] = useState<Currency | null>(null);
  const [transferAmount, setTransferAmount] = useState<number>(0);

  // 전송 가능한 참가자 목록 (자신 제외)
  const availableRecipients = participants.filter(
    p => p.id !== currentParticipant.id && !p.is_banned
  );

  useEffect(() => {
    if (room.item_transfer_enabled) {
      fetchInventoryItems();
    }
    if (room.currency_system_enabled) {
      fetchCurrency();
    }
  }, []);

  const fetchInventoryItems = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          *,
          room_items (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color,
            is_tradeable
          )
        `)
        .eq('participant_id', currentParticipant.id)
        .gt('quantity', 0)
        .order('received_at', { ascending: false });

      if (error) throw error;

      // 전송 가능한 아이템만 필터링
      const tradeableItems = data?.filter(item => item.room_items?.is_tradeable) || [];
      setInventoryItems(tradeableItems);
    } catch (error) {
      console.error('인벤토리 로드 실패:', error);
    }
  };

  const fetchCurrency = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_currency')
        .select('*')
        .eq('participant_id', currentParticipant.id)
        .eq('currency_type', 'default')
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      setCurrency(data || null);
    } catch (error) {
      console.error('화폐 정보 로드 실패:', error);
    }
  };

  const handleItemTransfer = async () => {
    if (!selectedRecipient || !selectedItem) {
      alert('전송받을 참가자와 아이템을 선택해주세요.');
      return;
    }

    const selectedInventoryItem = inventoryItems.find(item => item.id === selectedItem);
    if (!selectedInventoryItem) {
      alert('선택된 아이템을 찾을 수 없습니다.');
      return;
    }

    if (transferQuantity <= 0 || transferQuantity > selectedInventoryItem.quantity) {
      alert('올바른 수량을 입력해주세요.');
      return;
    }

    const recipient = participants.find(p => p.id === selectedRecipient);
    if (!recipient) {
      alert('선택된 참가자를 찾을 수 없습니다.');
      return;
    }

    const confirmed = confirm(
      `${recipient.nickname}님에게 "${selectedInventoryItem.room_items.name}" ${transferQuantity}개를 전송하시겠습니까?`
    );
    if (!confirmed) return;

    try {
      setLoading(true);

      // 아이템 전송 처리
      const { error: transferError } = await supabase.rpc('transfer_item', {
        p_sender_participant_id: currentParticipant.id,
        p_recipient_participant_id: selectedRecipient,
        p_item_id: selectedInventoryItem.item_id,
        p_enhancement_level: selectedInventoryItem.enhancement_level,
        p_quantity: transferQuantity,
        p_room_id: roomId,
        p_message: message.trim() || null
      });

      if (transferError) {
        console.error('아이템 전송 실패:', transferError);
        throw transferError;
      }

      // 시스템 메시지 전송
      await supabase.from('chat_messages').insert({
        room_id: roomId,
        content: `📦 ${currentParticipant.nickname}님이 ${recipient.nickname}님에게 "${selectedInventoryItem.room_items.name}" ${transferQuantity}개를 전송했습니다.${message ? ` 메시지: "${message}"` : ''}`,
        message_type: 'system',
        username: 'System',
      });

      alert('아이템이 성공적으로 전송되었습니다!');
      onTransferComplete();
      onClose();
    } catch (error) {
      console.error('아이템 전송 중 오류:', error);
      alert('아이템 전송에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleCurrencyTransfer = async () => {
    if (!selectedRecipient) {
      alert('전송받을 참가자를 선택해주세요.');
      return;
    }

    if (!currency || transferAmount <= 0 || transferAmount > currency.amount) {
      alert('올바른 금액을 입력해주세요.');
      return;
    }

    const recipient = participants.find(p => p.id === selectedRecipient);
    if (!recipient) {
      alert('선택된 참가자를 찾을 수 없습니다.');
      return;
    }

    const currencyName = room.currency_name || '코인';
    const currencyUnit = room.currency_unit || '개';

    const confirmed = confirm(
      `${recipient.nickname}님에게 ${currencyName} ${transferAmount}${currencyUnit}를 전송하시겠습니까?`
    );
    if (!confirmed) return;

    try {
      setLoading(true);

      // 화폐 전송 처리
      const { error: transferError } = await supabase.rpc('transfer_currency', {
        p_sender_participant_id: currentParticipant.id,
        p_recipient_participant_id: selectedRecipient,
        p_amount: transferAmount,
        p_room_id: roomId,
        p_message: message.trim() || null
      });

      if (transferError) {
        console.error('화폐 전송 실패:', transferError);
        throw transferError;
      }

      // 시스템 메시지 전송
      await supabase.from('chat_messages').insert({
        room_id: roomId,
        content: `💰 ${currentParticipant.nickname}님이 ${recipient.nickname}님에게 ${currencyName} ${transferAmount}${currencyUnit}를 전송했습니다.${message ? ` 메시지: "${message}"` : ''}`,
        message_type: 'system',
        username: 'System',
      });

      alert('화폐가 성공적으로 전송되었습니다!');
      onTransferComplete();
      onClose();
    } catch (error) {
      console.error('화폐 전송 중 오류:', error);
      alert('화폐 전송에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const selectedInventoryItem = inventoryItems.find(item => item.id === selectedItem);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-6 py-4 rounded-t-xl">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-white flex items-center">
              <i className="ri-send-plane-line mr-2"></i>
              전송하기
            </h2>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white text-2xl font-bold transition-colors cursor-pointer"
              type="button"
            >
              ×
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* 탭 선택 */}
          <div className="flex mb-6 bg-gray-100 rounded-lg p-1">
            {room.item_transfer_enabled && (
              <button
                onClick={() => setActiveTab('items')}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === 'items'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
                type="button"
              >
                <i className="ri-box-3-line mr-2"></i>
                아이템
              </button>
            )}
            {room.currency_system_enabled && (
              <button
                onClick={() => setActiveTab('currency')}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === 'currency'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
                type="button"
              >
                <i className="ri-coins-line mr-2"></i>
                {room.currency_name || '화폐'}
              </button>
            )}
          </div>

          <div className="space-y-6">
            {/* 전송받을 참가자 선택 */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-gray-700">
                <i className="ri-user-line mr-1"></i>
                전송받을 참가자
              </label>
              <select
                value={selectedRecipient}
                onChange={(e) => setSelectedRecipient(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm pr-8"
              >
                <option value="">참가자를 선택하세요</option>
                {availableRecipients.map((participant) => (
                  <option key={participant.id} value={participant.id}>
                    {participant.nickname}
                  </option>
                ))}
              </select>
              {availableRecipients.length === 0 && (
                <p className="text-sm text-gray-500">전송 가능한 참가자가 없습니다.</p>
              )}
            </div>

            {/* 아이템 전송 탭 */}
            {activeTab === 'items' && room.item_transfer_enabled && (
              <>
                {/* 아이템 선택 */}
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-gray-700">
                    <i className="ri-box-3-line mr-1"></i>
                    전송할 아이템
                  </label>
                  <select
                    value={selectedItem}
                    onChange={(e) => {
                      setSelectedItem(e.target.value);
                      setTransferQuantity(1);
                    }}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm pr-8"
                  >
                    <option value="">아이템을 선택하세요</option>
                    {inventoryItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.room_items.name} 
                        {item.enhancement_level > 0 && ` +${item.enhancement_level}`} 
                        (보유: {item.quantity}개)
                      </option>
                    ))}
                  </select>
                  {inventoryItems.length === 0 && (
                    <p className="text-sm text-gray-500">전송 가능한 아이템이 없습니다.</p>
                  )}
                </div>

                {/* 선택된 아이템 정보 */}
                {selectedInventoryItem && (
                  <div className="bg-gradient-to-r from-gray-50 to-slate-50 border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center space-x-4">
                      {selectedInventoryItem.room_items.image_url && (
                        <img
                          src={selectedInventoryItem.room_items.image_url}
                          alt={selectedInventoryItem.room_items.name}
                          className="w-16 h-16 object-cover rounded-lg border-2 border-white shadow-md"
                        />
                      )}
                      <div className="flex-1">
                        <h4 className="font-bold text-lg" style={{ color: selectedInventoryItem.room_items.rarity_color }}>
                          {selectedInventoryItem.room_items.name}
                          {selectedInventoryItem.enhancement_level > 0 && (
                            <span className="ml-2 text-yellow-600 font-bold">+{selectedInventoryItem.enhancement_level}</span>
                          )}
                        </h4>
                        <p className="text-sm text-gray-600 mb-2">{selectedInventoryItem.room_items.description}</p>
                        <div className="flex items-center space-x-4 text-sm text-gray-500">
                          <span className="flex items-center">
                            <i className="ri-stack-line mr-1"></i>
                            보유: {selectedInventoryItem.quantity}개
                          </span>
                          {selectedInventoryItem.room_items.rarity && (
                            <span
                              className="px-2 py-1 rounded-full text-xs font-bold text-white"
                              style={{ backgroundColor: selectedInventoryItem.room_items.rarity_color }}
                            >
                              {selectedInventoryItem.room_items.rarity}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 전송 수량 */}
                {selectedInventoryItem && (
                  <div className="space-y-3">
                    <label className="block text-sm font-semibold text-gray-700">
                      <i className="ri-hashtag mr-1"></i>
                      전송 수량
                    </label>
                    <div className="flex items-center space-x-3">
                      <input
                        type="number"
                        value={transferQuantity}
                        onChange={(e) => setTransferQuantity(Math.max(1, Math.min(selectedInventoryItem.quantity, parseInt(e.target.value) || 1)))}
                        min="1"
                        max={selectedInventoryItem.quantity}
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
                      />
                      <span className="text-sm text-gray-600">/ {selectedInventoryItem.quantity}개</span>
                      <button
                        onClick={() => setTransferQuantity(selectedInventoryItem.quantity)}
                        className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 transition-colors cursor-pointer"
                        type="button"
                      >
                        전체
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* 화폐 전송 탭 */}
            {activeTab === 'currency' && room.currency_system_enabled && (
              <>
                {/* 현재 보유 화폐 */}
                <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-xl p-4">
                  <h3 className="font-semibold text-gray-800 mb-2 flex items-center">
                    <i className="ri-coins-line mr-2 text-yellow-600"></i>
                    현재 보유 {room.currency_name || '화폐'}
                  </h3>
                  <div className="text-2xl font-bold text-yellow-700">
                    {currency?.amount || 0} {room.currency_unit || '개'}
                  </div>
                </div>

                {/* 전송 금액 */}
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-gray-700">
                    <i className="ri-money-dollar-circle-line mr-1"></i>
                    전송 금액
                  </label>
                  <div className="flex items-center space-x-3">
                    <input
                      type="number"
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(Math.max(0, Math.min(currency?.amount || 0, parseInt(e.target.value) || 0)))}
                      min="0"
                      max={currency?.amount || 0}
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
                      placeholder="전송할 금액을 입력하세요"
                    />
                    <span className="text-sm text-gray-600">{room.currency_unit || '개'}</span>
                    <button
                      onClick={() => setTransferAmount(currency?.amount || 0)}
                      className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 transition-colors cursor-pointer"
                      type="button"
                    >
                      전체
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* 메시지 (선택사항) */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-gray-700">
                <i className="ri-message-line mr-1"></i>
                메시지 (선택사항)
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="전송과 함께 보낼 메시지를 입력하세요..."
                rows={3}
                maxLength={200}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm resize-none"
              />
              <div className="text-xs text-gray-500 text-right">
                {message.length}/200
              </div>
            </div>

            {/* 주의사항 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <i className="ri-information-line text-yellow-600 mt-0.5"></i>
                <div className="text-sm text-yellow-800">
                  <p className="font-semibold mb-1">주의사항</p>
                  <ul className="space-y-1 text-xs">
                    <li>• 전송된 {activeTab === 'items' ? '아이템' : '화폐'}는 되돌릴 수 없습니다</li>
                    {activeTab === 'items' && <li>• 강화 레벨과 모든 속성이 그대로 전송됩니다</li>}
                    <li>• 전송 기록은 채팅에 표시됩니다</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* 버튼 */}
            <div className="flex space-x-3 pt-4 border-t border-gray-200">
              <button
                onClick={onClose}
                className="flex-1 px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors cursor-pointer"
                type="button"
              >
                취소
              </button>
              <button
                onClick={activeTab === 'items' ? handleItemTransfer : handleCurrencyTransfer}
                disabled={
                  loading || 
                  !selectedRecipient || 
                  availableRecipients.length === 0 ||
                  (activeTab === 'items' && (!selectedItem || transferQuantity <= 0)) ||
                  (activeTab === 'currency' && transferAmount <= 0)
                }
                className={`flex-1 px-6 py-3 rounded-lg font-medium transition-all duration-200 cursor-pointer flex items-center justify-center space-x-2 ${
                  loading || 
                  !selectedRecipient || 
                  availableRecipients.length === 0 ||
                  (activeTab === 'items' && (!selectedItem || transferQuantity <= 0)) ||
                  (activeTab === 'currency' && transferAmount <= 0)
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 shadow-lg hover:shadow-xl transform hover:scale-105'
                }`}
                type="button"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>전송 중...</span>
                  </>
                ) : (
                  <>
                    <i className="ri-send-plane-line"></i>
                    <span>전송하기</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserItemTransferModal;