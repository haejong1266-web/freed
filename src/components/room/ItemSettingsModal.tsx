
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Room {
  id: string;
  name: string;
  password: string | null;
  owner_id: string;
  vice_owner_id?: string;
  max_participants: number;
  destroy_password?: string | null;
  clear_password?: string | null;
  items_enabled?: boolean;
  next_forced_number?: number | null;
  next_forced_user?: string | null;
  trade_enabled?: boolean;
  trade_max_currency?: number;
  item_deletion_enabled?: boolean;
  item_spawn_limit?: number;
  item_spawn_cooldown?: number;
  item_auto_cleanup?: boolean;
  item_cleanup_days?: number;
  item_max_per_user?: number;
  item_transfer_enabled?: boolean;
  item_duplicate_enabled?: boolean;
  item_rarity_system?: boolean;
  item_leveling_enabled?: boolean;
  crafting_system_enabled?: boolean;
  enhancement_system_enabled?: boolean;
  decompose_system_enabled?: boolean;
  achievement_system_enabled?: boolean;
  currency_system_enabled?: boolean;
  currency_name?: string;
  currency_unit?: string;
  initial_currency_amount?: number;
  skill_system_enabled?: boolean;
  gacha_system_enabled?: boolean;
  attendance_system_enabled?: boolean;
  quest_system_enabled?: boolean;
  coupon_system_enabled?: boolean;
  is_private?: boolean;
  private_code?: string;
  roulette_min_value?: number;
  roulette_max_value?: number;
}

/* ------------------------------------------------
   주설정모달 (아이템시스템설정)
   ------------------------------------------------ */
interface ItemSettingsModalProps {
  room: Room | null;
  onUpdate: (settings: any) => void;
  onClose: () => void;
  isViceOwner?: boolean;
}

const ItemSettingsModal = ({
  room,
  onUpdate,
  onClose,
  isViceOwner = false,
}: ItemSettingsModalProps) => {
  // 기본값 설정 – room이 아직 로드되지 않은 경우에도 정상 동작하도록 기본값을 제공
  const [tradeEnabled, setTradeEnabled] = useState<boolean>(room?.trade_enabled ?? false);
  const [tradeMaxCurrency, setTradeMaxCurrency] = useState<number>(room?.trade_max_currency ?? 0);
  const [itemDeletionEnabled, setItemDeletionEnabled] = useState<boolean>(room?.item_deletion_enabled ?? false);
  const [itemSpawnLimit, setItemSpawnLimit] = useState<number>(room?.item_spawn_limit ?? 10);
  const [itemSpawnCooldown, setItemSpawnCooldown] = useState<number>(room?.item_spawn_cooldown ?? 60);
  const [itemAutoCleanup, setItemAutoCleanup] = useState<boolean>(room?.item_auto_cleanup ?? false);
  const [itemCleanupDays, setItemCleanupDays] = useState<number>(room?.item_cleanup_days ?? 7);
  const [itemMaxPerUser, setItemMaxPerUser] = useState<number>(room?.item_max_per_user ?? 50);
  const [itemTransferEnabled, setItemTransferEnabled] = useState<boolean>(room?.item_transfer_enabled ?? true);
  const [itemDuplicateEnabled, setItemDuplicateEnabled] = useState<boolean>(room?.item_duplicate_enabled ?? false);
  const [itemRaritySystem, setItemRaritySystem] = useState<boolean>(room?.item_rarity_system ?? false);

  // 고급 시스템 설정 (장비 시스템 제거)
  const [itemLevelingEnabled, setItemLevelingEnabled] = useState<boolean>(room?.item_leveling_enabled ?? false);
  const [craftingSystemEnabled, setCraftingSystemEnabled] = useState<boolean>(room?.crafting_system_enabled ?? false);
  const [enhancementSystemEnabled, setEnhancementSystemEnabled] = useState<boolean>(room?.enhancement_system_enabled ?? false);
  const [decomposeSystemEnabled, setDecomposeSystemEnabled] = useState<boolean>(room?.decompose_system_enabled ?? false);
  const [achievementSystemEnabled, setAchievementSystemEnabled] = useState<boolean>(room?.achievement_system_enabled ?? false);

  // 화폐 시스템 설정
  const [currencySystemEnabled, setCurrencySystemEnabled] = useState<boolean>(room?.currency_system_enabled ?? false);
  const [currencyName, setCurrencyName] = useState<string>(room?.currency_name ?? '골드');
  const [currencyUnit, setCurrencyUnit] = useState<string>(room?.currency_unit ?? 'G');
  const [initialCurrencyAmount, setInitialCurrencyAmount] = useState<number>(room?.initial_currency_amount ?? 1000);

  // 추가 시스템
  const [skillSystemEnabled, setSkillSystemEnabled] = useState<boolean>(room?.skill_system_enabled ?? false);
  const [gachaSystemEnabled, setGachaSystemEnabled] = useState<boolean>(room?.gacha_system_enabled ?? false);
  const [attendanceSystemEnabled, setAttendanceSystemEnabled] = useState<boolean>(room?.attendance_system_enabled ?? false);
  const [questSystemEnabled, setQuestSystemEnabled] = useState<boolean>(room?.quest_system_enabled ?? false);
  const [couponSystemEnabled, setCouponSystemEnabled] = useState<boolean>(room?.coupon_system_enabled ?? false);

  // room이 없을 경우 모달을 표시하지 않음
  if (!room) return null;

  const handleSubmit = () => {
    try {
      const updateData = {
        name: room.name,
        password: room.password,
        max_participants: room.max_participants,
        destroy_password: room.destroy_password,
        clear_password: room.clear_password,
        items_enabled: room.items_enabled,
        is_private: room.is_private,
        private_code: room.private_code,
        roulette_min_value: room.roulette_min_value,
        roulette_max_value: room.roulette_max_value,
        // 아이템 설정들
        trade_enabled: tradeEnabled,
        trade_max_currency: tradeEnabled ? (tradeMaxCurrency > 0 ? tradeMaxCurrency : null) : null,
        item_deletion_enabled: itemDeletionEnabled,
        item_spawn_limit: itemSpawnLimit,
        item_spawn_cooldown: itemSpawnCooldown,
        item_auto_cleanup: itemAutoCleanup,
        item_cleanup_days: itemCleanupDays,
        item_max_per_user: itemMaxPerUser,
        item_transfer_enabled: itemTransferEnabled,
        item_duplicate_enabled: itemDuplicateEnabled,
        item_rarity_system: itemRaritySystem,
        // 고급 시스템들 (장비 시스템 제거)
        item_leveling_enabled: itemLevelingEnabled,
        equipment_system_enabled: false, // 장비 시스템 비활성화
        crafting_system_enabled: craftingSystemEnabled,
        enhancement_system_enabled: enhancementSystemEnabled,
        decompose_system_enabled: decomposeSystemEnabled,
        achievement_system_enabled: achievementSystemEnabled,
        // 화폐 시스템 설정
        currency_system_enabled: currencySystemEnabled,
        currency_name: currencyName.trim() || '골드',
        currency_unit: currencyUnit.trim() || 'G',
        initial_currency_amount: initialCurrencyAmount,
        // 추가 시스템
        skill_system_enabled: skillSystemEnabled,
        gacha_system_enabled: gachaSystemEnabled,
        attendance_system_enabled: attendanceSystemEnabled,
        quest_system_enabled: questSystemEnabled,
        coupon_system_enabled: couponSystemEnabled,
      };

      console.log('업데이트할 데이터:', updateData);
      onUpdate(updateData);
    } catch (error) {
      console.error('설정 저장 중 오류:', error);
      alert('설정 저장에 실패했습니다. 다시 시도해주세요.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4 sm:mb-6">
            <h2 className="text-lg sm:text-xl font-bold">📦 아이템 시스템 설정</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="space-y-4">
            {/* 기본 아이템 설정 */}
            <div className="border-b pb-4">
              <h3 className="font-semibold text-sm mb-3">📋 기본 설정</h3>
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="tradeEnabled"
                    checked={tradeEnabled}
                    onChange={(e) => setTradeEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                  />
                  <label htmlFor="tradeEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🔄 아이템 거래 허용
                  </label>
                </div>

                {tradeEnabled && room?.currency_system_enabled && (
                  <div className="ml-6 bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <label className="block text-sm font-medium text-blue-800 mb-2">
                      💰 거래 최대 화폐량 ({room.currency_unit || 'G'})
                    </label>
                    <input
                      type="number"
                      value={tradeMaxCurrency}
                      onChange={(e) => setTradeMaxCurrency(parseInt(e.target.value) || 0)}
                      min="0"
                      max="999999999"
                      className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                      placeholder="0 = 무제한"
                    />
                    <p className="text-xs text-blue-700 mt-1">
                      한 번의 거래에서 주고받을 수 있는 최대 화폐량을 설정합니다. 0으로 설정하면 무제한입니다.
                    </p>
                  </div>
                )}

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="itemDeletionEnabled"
                    checked={itemDeletionEnabled}
                    onChange={(e) => setItemDeletionEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                  />
                  <label htmlFor="itemDeletionEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🗑️ 아이템 삭제 허용
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="itemTransferEnabled"
                    checked={itemTransferEnabled}
                    onChange={(e) => setItemTransferEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                  />
                  <label htmlFor="itemTransferEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    📤 아이템 전송 허용
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="itemDuplicateEnabled"
                    checked={itemDuplicateEnabled}
                    onChange={(e) => setItemDuplicateEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                  />
                  <label htmlFor="itemDuplicateEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    📋 아이템 복제 허용
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="itemRaritySystem"
                    checked={itemRaritySystem}
                    onChange={(e) => setItemRaritySystem(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                  />
                  <label htmlFor="itemRaritySystem" className="ml-3 block text-sm font-medium cursor-pointer">
                    🌟 희귀도 시스템 활성화
                  </label>
                </div>
              </div>
            </div>

            {/* 아이템 제한 설정 */}
            <div className="border-b pb-4">
              <h3 className="font-semibold text-sm mb-3">⚙️ 제한 설정</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">스폰 제한 (시간당)</label>
                  <input
                    type="number"
                    value={itemSpawnLimit}
                    onChange={(e) => setItemSpawnLimit(parseInt(e.target.value) || 10)}
                    min="1"
                    max="100"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">스폰 쿨다운 (초)</label>
                  <input
                    type="number"
                    value={itemSpawnCooldown}
                    onChange={(e) => setItemSpawnCooldown(parseInt(e.target.value) || 60)}
                    min="1"
                    max="3600"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">유저당 최대 보유</label>
                  <input
                    type="number"
                    value={itemMaxPerUser}
                    onChange={(e) => setItemMaxPerUser(parseInt(e.target.value) || 50)}
                    min="1"
                    max="999"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">자동 정리 (일)</label>
                  <input
                    type="number"
                    value={itemCleanupDays}
                    onChange={(e) => setItemCleanupDays(parseInt(e.target.value) || 7)}
                    min="1"
                    max="365"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                    disabled={!itemAutoCleanup}
                  />
                </div>
              </div>

              <div className="mt-3">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="itemAutoCleanup"
                    checked={itemAutoCleanup}
                    onChange={(e) => setItemAutoCleanup(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-all duration-200"
                  />
                  <label htmlFor="itemAutoCleanup" className="ml-3 block text-sm font-medium cursor-pointer">
                    🧹 오래된 아이템 자동 정리
                  </label>
                </div>
              </div>
            </div>

            {/* 화폐 시스템 설정 */}
            <div className="border-b pb-4">
              <h3 className="font-semibold text-sm mb-3">💰 화폐 시스템</h3>
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="currencySystemEnabled"
                    checked={currencySystemEnabled}
                    onChange={(e) => setCurrencySystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="currencySystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    💰 화폐 시스템 활성화
                  </label>
                </div>

                {currencySystemEnabled && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">화폐 이름</label>
                        <input
                          type="text"
                          value={currencyName}
                          onChange={(e) => setCurrencyName(e.target.value)}
                          placeholder="골드"
                          maxLength={20}
                          className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-gray-600 mb-1">화폐 단위</label>
                        <input
                          type="text"
                          value={currencyUnit}
                          onChange={(e) => setCurrencyUnit(e.target.value)}
                          placeholder="G"
                          maxLength={5}
                          className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-gray-600 mb-1">초기 지급량</label>
                      <input
                        type="number"
                        value={initialCurrencyAmount}
                        onChange={(e) => setInitialCurrencyAmount(parseInt(e.target.value) || 1000)}
                        min="0"
                        max="999999999"
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                      />
                      <p className="text-xs text-yellow-700 mt-1">새 참가자에게 지급할 기본 화폐량</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 고급 시스템 설정 */}
            <div>
              <h3 className="font-semibold text-sm mb-3">🚀 고급 시스템</h3>
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="itemLevelingEnabled"
                    checked={itemLevelingEnabled}
                    onChange={(e) => setItemLevelingEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="itemLevelingEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    📈 아이템 레벨링 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="craftingSystemEnabled"
                    checked={craftingSystemEnabled}
                    onChange={(e) => setCraftingSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="craftingSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🔧 조합 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="enhancementSystemEnabled"
                    checked={enhancementSystemEnabled}
                    onChange={(e) => setEnhancementSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="enhancementSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    ⚡ 강화 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="decomposeSystemEnabled"
                    checked={decomposeSystemEnabled}
                    onChange={(e) => setDecomposeSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="decomposeSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    ♻️ 분해 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="achievementSystemEnabled"
                    checked={achievementSystemEnabled}
                    onChange={(e) => setAchievementSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="achievementSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🏆 업적 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="skillSystemEnabled"
                    checked={skillSystemEnabled}
                    onChange={(e) => setSkillSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="skillSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🎯 스킬 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="gachaSystemEnabled"
                    checked={gachaSystemEnabled}
                    onChange={(e) => setGachaSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="gachaSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🎰 뽑기 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="attendanceSystemEnabled"
                    checked={attendanceSystemEnabled}
                    onChange={(e) => setAttendanceSystemEnabled(e.target.checked)}
                    className="h-5 w-5 text-black focus:ring-black border-2 border-black rounded cursor-pointer checked:bg-black checked:border-black hover:border-gray-700 transition-colors duration-200"
                  />
                  <label htmlFor="attendanceSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    📅 출석체크 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="questSystemEnabled"
                    checked={questSystemEnabled}
                    onChange={(e) => setQuestSystemEnabled(e.target.checked)}
                    className="w-5 h-5 text-purple-600 bg-white border-2 border-purple-300 rounded focus:ring-purple-500 focus:ring-2 cursor-pointer checked:bg-purple-600 checked:border-purple-600 hover:border-purple-400 transition-colors duration-200"
                  />
                  <label htmlFor="questSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🎯 퀘스트 시스템
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="couponSystemEnabled"
                    checked={couponSystemEnabled}
                    onChange={(e) => setCouponSystemEnabled(e.target.checked)}
                    className="w-5 h-5 text-purple-600 bg-white border-2 border-purple-300 rounded focus:ring-purple-500 focus:ring-2 cursor-pointer checked:bg-purple-600 checked:border-purple-600 hover:border-purple-400 transition-colors duration-200"
                  />
                  <label htmlFor="couponSystemEnabled" className="ml-3 block text-sm font-medium cursor-pointer">
                    🎫 쿠폰 시스템
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex justify-end mt-6 space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              저장
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ItemSettingsModal;
