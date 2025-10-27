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

interface ItemTransferModalProps {
  roomId: string;
  currentParticipant: Participant;
  participants: Participant[];
  inventoryItem: InventoryItem;
  onClose: () => void;
  onTransferComplete: () => void;
}

const ItemTransferModal = ({
  roomId,
  currentParticipant,
  participants,
  inventoryItem,
  onClose,
  onTransferComplete,
}: ItemTransferModalProps) => {
  const [selectedRecipient, setSelectedRecipient] = useState<string>('');
  const [transferQuantity, setTransferQuantity] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');

  // 전송 가능한 참가자 목록 (자신 제외)
  const availableRecipients = participants.filter(
    p => p.id !== currentParticipant.id && !p.is_banned
  );

  useEffect(() => {
    // 아이템이 거래 불가능한 경우 모달 닫기
    if (!inventoryItem.room_items.is_tradeable) {
      alert('이 아이템은 전송할 수 없습니다.');
      onClose();
    }
  }, [inventoryItem, onClose]);

  const handleTransfer = async () => {
    if (!selectedRecipient) {
      alert('전송받을 참가자를 선택해주세요.');
      return;
    }

    if (transferQuantity <= 0 || transferQuantity > inventoryItem.quantity) {
      alert('올바른 수량을 입력해주세요.');
      return;
    }

    const recipient = participants.find(p => p.id === selectedRecipient);
    if (!recipient) {
      alert('선택된 참가자를 찾을 수 없습니다.');
      return;
    }

    const confirmed = confirm(
      `${recipient.nickname}님에게 "${inventoryItem.room_items.name}" ${transferQuantity}개를 전송하시겠습니까?`
    );
    if (!confirmed) return;

    try {
      setLoading(true);

      // 트랜잭션으로 안전하게 처리
      const { error: transferError } = await supabase.rpc('transfer_item', {
        p_sender_participant_id: currentParticipant.id,
        p_recipient_participant_id: selectedRecipient,
        p_item_id: inventoryItem.item_id,
        p_enhancement_level: inventoryItem.enhancement_level,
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
        content: `📦 ${currentParticipant.nickname}님이 ${recipient.nickname}님에게 "${inventoryItem.room_items.name}" ${transferQuantity}개를 전송했습니다.${message ? ` 메시지: "${message}"` : ''}`,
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

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-6 py-4 rounded-t-xl">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-white flex items-center">
              <i className="ri-send-plane-line mr-2"></i>
              아이템 전송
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

        <div className="p-6 space-y-6">
          {/* 전송할 아이템 정보 */}
          <div className="bg-gradient-to-r from-gray-50 to-slate-50 border border-gray-200 rounded-xl p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center">
              <i className="ri-box-3-line mr-2"></i>
              전송할 아이템
            </h3>
            <div className="flex items-center space-x-4">
              {inventoryItem.room_items.image_url && (
                <img
                  src={inventoryItem.room_items.image_url}
                  alt={inventoryItem.room_items.name}
                  className="w-16 h-16 object-cover rounded-lg border-2 border-white shadow-md"
                />
              )}
              <div className="flex-1">
                <h4 className="font-bold text-lg" style={{ color: inventoryItem.room_items.rarity_color }}>
                  {inventoryItem.room_items.name}
                  {inventoryItem.enhancement_level > 0 && (
                    <span className="ml-2 text-yellow-600 font-bold">+{inventoryItem.enhancement_level}</span>
                  )}
                </h4>
                <p className="text-sm text-gray-600 mb-2">{inventoryItem.room_items.description}</p>
                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <span className="flex items-center">
                    <i className="ri-stack-line mr-1"></i>
                    보유: {inventoryItem.quantity}개
                  </span>
                  {inventoryItem.room_items.rarity && (
                    <span
                      className="px-2 py-1 rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: inventoryItem.room_items.rarity_color }}
                    >
                      {inventoryItem.room_items.rarity}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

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

          {/* 전송 수량 */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">
              <i className="ri-hashtag mr-1"></i>
              전송 수량
            </label>
            <div className="flex items-center space-x-3">
              <input
                type="number"
                value={transferQuantity}
                onChange={(e) => setTransferQuantity(Math.max(1, Math.min(inventoryItem.quantity, parseInt(e.target.value) || 1)))}
                min="1"
                max={inventoryItem.quantity}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
              />
              <span className="text-sm text-gray-600">/ {inventoryItem.quantity}개</span>
              <button
                onClick={() => setTransferQuantity(inventoryItem.quantity)}
                className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 transition-colors cursor-pointer"
                type="button"
              >
                전체
              </button>
            </div>
          </div>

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
                  <li>• 전송된 아이템은 되돌릴 수 없습니다</li>
                  <li>• 강화 레벨과 모든 속성이 그대로 전송됩니다</li>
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
              onClick={handleTransfer}
              disabled={loading || !selectedRecipient || transferQuantity <= 0 || availableRecipients.length === 0}
              className={`flex-1 px-6 py-3 rounded-lg font-medium transition-all duration-200 cursor-pointer flex items-center justify-center space-x-2 ${
                loading || !selectedRecipient || transferQuantity <= 0 || availableRecipients.length === 0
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
  );
};

export default ItemTransferModal;