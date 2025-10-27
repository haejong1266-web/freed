
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useItemRestriction } from '../../hooks/useItemRestriction';
import UserCraftingModal from './UserCraftingModal';
import UserItemTransferModal from './UserItemTransferModal';
import ItemDecomposeModal from './ItemDecomposeModal';
import ItemEnhancementModal from './ItemEnhancementModal';
import TradeModal from './TradeModal';
import ItemManagerModal from './ItemManagerModal';
import ItemSettingsModal from './ItemSettingsModal';
import ShopModal from './ShopModal';
import SkillManagerModal from './SkillManagerModal';
import GachaManagerModal from './GachaManagerModal';
import SkillModal from './SkillModal';
import GachaModal from './GachaModal';
import AttendanceModal from './AttendanceModal';
import AttendanceManagerModal from './AttendanceManagerModal';
import StoryPageManagerModal from './StoryPageManagerModal';
import CouponModal from './CouponModal';

// Existing interfaces
interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface Room {
  id: string;
  name: string;
  password: string | null;
  owner_id: string;
  max_participants: number;
  destroy_password?: string | null;
  clear_password?: string | null;
  next_forced_number?: number | null;
  next_forced_user?: string | null;
  items_enabled?: boolean;
  item_deletion_enabled?: boolean;
  item_transfer_enabled?: boolean;
  enhancement_system_enabled?: boolean;
  crafting_system_enabled?: boolean;
  decompose_system_enabled?: boolean;
  trade_enabled?: boolean;
  currency_system_enabled?: boolean;
  currency_name?: string;
  currency_unit?: string;
  initial_currency_amount?: number;
  skill_system_enabled?: boolean;
  gacha_system_enabled?: boolean;
  attendance_system_enabled?: boolean;
  scenario_system_enabled?: boolean; // 시나리오 시스템 플래그 추가
  coupon_system_enabled?: boolean; // 쿠폰 시스템 플래그 추가 (optional)
}

// Define a simple User type (original code used any)
interface User {
  id: string;
  [key: string]: any;
}

interface RandomToolsProps {
  participants: Participant[];
  room: Room | null;
  user: User | null;
  onSendSystemMessage: (message: string) => void;
  onClose: () => void;
  onExecuteCommand: (command: string) => void;
}

const RandomTools = ({
  participants,
  room,
  user,
  onSendSystemMessage,
  onClose,
  onExecuteCommand,
}: RandomToolsProps) => {
  // 탭 상태 - 스토리 탭 추가
  const [activeTab, setActiveTab] = useState<'random' | 'roulette' | 'commands' | 'items' | 'story' | 'manage'>('random');
  const [activeItemTab, setActiveItemTab] = useState<'inventory' | 'trade' | 'enhancement' | 'crafting' | 'decompose' | 'shop' | 'skills' | 'gacha' | 'attendance' | 'coupon'>('inventory');
  const [activeManageTab, setActiveManageTab] = useState<'inventory' | 'items' | 'skills' | 'gacha' | 'attendance' | 'story' | 'decompose'>('inventory');

  // 룰렛 관련 상태 추가
  const [minValue, setMinValue] = useState('1');
  const [maxValue, setMaxValue] = useState('100');

  // 명령어 관련 상태 추가 - 기타 명령어 입력 칸 추가
  const [destroyPassword, setDestroyPassword] = useState('');
  const [clearPassword, setClearPassword] = useState('');
  const [customCommand, setCustomCommand] = useState(''); // 기타 명령어 입력 칸 추가

  // 아이템 관련 상태
  const [inventory, setInventory] = useState<any[]>([]);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [selectedInventoryItem, setSelectedInventoryItem] = useState<any>(null);
  const [showInventoryItemDetail, setShowInventoryItemDetail] = useState(false);
  const [showEnhancementModal, setShowEnhancementModal] = useState(false);
  const [showCraftingModal, setShowCraftingModal] = useState(false);
  const [showDecomposeModal, setShowDecomposeModal] = useState(false);
  const [showItemManagerModal, setShowItemManagerModal] = useState(false);
  const [showItemSettingsModal, setShowItemSettingsModal] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);

  // 아이템 거래 관련 상태
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [selectedTradeTarget, setSelectedTradeTarget] = useState<Participant | null>(null);

  // 사용자 아이템 전송 모달 상태 추가
  const [showUserItemTransfer, setShowUserItemTransfer] = useState(false);

  // 화폐 관련 상태
  const [currentCurrency, setCurrentCurrency] = useState(0);

  // 아이템 관리 관련 상태 추가
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [participantInventory, setParticipantInventory] = useState<any[]>([]);
  const [loadingParticipantInventory, setLoadingParticipantInventory] = useState(false);
  const [showEditInventoryModal, setShowEditInventoryModal] = useState(false);
  const [editQuantity, setEditQuantity] = useState(1);

  // 스킬 관련 상태 추가
  const [showSkillModal, setShowSkillModal] = useState(false);
  const [showSkillManagerModal, setShowSkillManagerModal] = useState(false);

  // 가챠 관련 상태 추가
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [showGachaManagerModal, setShowGachaManagerModal] = useState(false);

  // 출석체크 관련 상태 추가
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [showAttendanceManagerModal, setShowAttendanceManagerModal] = useState(false);

  // 스토리 관련 상태 추가
  const [storyScenarios, setStoryScenarios] = useState<any[]>([]);
  const [loadingStoryScenarios, setLoadingStoryScenarios] = useState(false);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [selectedStoryPage, setSelectedStoryPage] = useState<any>(null);

  // 스토리 페이지 관리 모달 상태 추가
  const [showStoryPageManager, setShowStoryPageManager] = useState(false);

  // 새 UI용 모달 상태
  const [showItemModal, setShowItemModal] = useState(false);

  // 쿠폰 관련 상태 추가
  const [showCouponModal, setShowCouponModal] = useState(false);

  // 현재 사용자의 닉네임과 참가자 ID 찾기
  const currentUserNickname = participants.find(p => p.user_id === user?.id)?.nickname || '익명';
  const currentParticipant = participants.find(p => p.user_id === user?.id);
  const userParticipant = currentParticipant; // alias for modified modal condition
  const roomId = room?.id || ''; // alias for modified modal condition

  // 방장 여부 확인
  const isOwner = user?.id === room?.owner_id;

  // 특수 아이템 제한 훅 추가
  const { checkFeatureAccess, loading: restrictionLoading } = useItemRestriction(
    roomId,
    currentParticipant?.id || ''
  );

  const fetchInventory = async () => {
    if (!currentParticipant) return;

    setLoadingInventory(true);
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          received_at,
          enhancement_level,
          room_items (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color,
            is_enhanceable,
            max_enhancement
          )
        `)
        .eq('participant_id', currentParticipant.id);

      if (error) throw error;

      const processedInventory = (data || []).map(item => ({
        ...item,
        room_items: {
          ...item.room_items,
          enhancement_level: item.enhancement_level || 0
        }
      }));

      setInventory(processedInventory);
    } catch (error) {
      console.error('인벤토리 로드 실패:', error);
    } finally {
      setLoadingInventory(false);
    }
  };

  const fetchCurrentCurrency = async () => {
    if (!currentParticipant || !room?.currency_system_enabled) return;

    try {
      const { data, error } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', currentParticipant.id)
        .eq('room_id', room.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      setCurrentCurrency(data?.amount || 0);
    } catch (error) {
      console.error('화폐 정보 로드 실패:', error);
    }
  };

  // 스토리 시나리오 로드 함수 추가
  const fetchStoryScenarios = async () => {
    if (!room?.id || !room?.scenario_system_enabled) return;

    setLoadingStoryScenarios(true);
    try {
      // 시나리오 시스템이 활성화된 경우에만 시나리오 데이터 로드
      const { data: scenariosData, error: scenariosError } = await supabase
        .from('story_scenarios')
        .select(`
          *,
          story_pages!story_pages_scenario_id_fkey (
            *,
            story_choices!story_choices_page_id_fkey (
              *,
              next_page:story_pages!story_choices_next_page_id_fkey (
                title
              ),
              reward_item:room_items!story_choices_reward_item_id_fkey (
                name,
                image_url
              ),
              reward_skill:room_skills!story_choices_reward_skill_id_fkey (
                name,
                image_url
              )
            )
          )
        `)
        .eq('room_id', room.id)
        .eq('is_active', true)
        .order('created_at');

      if (scenariosError) throw scenariosError;

      // 시나리오의 시작 페이지들만 추출
      const startPages = scenariosData?.flatMap(scenario => 
        scenario.story_pages?.filter((page: any) => page.is_start_page) || []
      ) || [];

      setStoryScenarios(startPages);
    } catch (error) {
      console.error('시나리오 로드 실패:', error);
    } finally {
      setLoadingStoryScenarios(false);
    }
  };

  // 참가자 인벤토리 로드 함수 추가
  const fetchParticipantInventory = async (participantId: string) => {
    setLoadingParticipantInventory(true);
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          id,
          quantity,
          received_at,
          enhancement_level,
          room_items (
            id,
            name,
            description,
            image_url,
            rarity,
            rarity_color,
            is_enhanceable,
            max_enhancement
          )
        `)
        .eq('participant_id', participantId);

      if (error) throw error;

      const processedInventory = (data || []).map(item => ({
        ...item,
        room_items: {
          ...item.room_items,
          enhancement_level: item.enhancement_level || 0
        }
      }));

      setParticipantInventory(processedInventory);
    } catch (error) {
      console.error('참가자 인벤토리 로드 실패:', error);
    } finally {
      setLoadingParticipantInventory(false);
    }
  };

  // 탭 변경 시 데이터 로드 - 스토리 탭 추가
  useEffect(() => {
    if (activeTab === 'items' && currentParticipant) {
      fetchInventory();
      if (room?.currency_system_enabled) {
        fetchCurrentCurrency();
      }
    } else if (activeTab === 'story') {
      fetchStoryScenarios();
    }
  }, [activeTab, activeItemTab, currentParticipant, room?.currency_system_enabled]);

  const handleInventoryItemClick = (item: any) => {
    setSelectedInventoryItem(item);
    setShowInventoryItemDetail(true);
  };

  const handleItemDelete = () => {
    fetchInventory();
  };

  const handleRandomPick = () => {
    if (participants.length === 0) {
      alert('참가자가 없습니다.');
      return;
    }

    let selectedUser;

    if (room?.next_forced_user) {
      selectedUser = participants.find(p => p.nickname === room.next_forced_user);

      if (!selectedUser && participants.length > 0) {
        const similarities = participants.map(p => ({
          participant: p,
          similarity: calculateSimilarity(p.nickname.toLowerCase(), room?.next_forced_user!.toLowerCase())
        }));

        const mostSimilar = similarities.reduce((prev, current) =>
          (current.similarity > prev.similarity) ? current : prev
        );

        selectedUser = mostSimilar.participant;
      }

      onExecuteCommand('adminresetuser');
    } else {
      const randomIndex = Math.floor(Math.random() * participants.length);
      selectedUser = participants[randomIndex];
    }

    if (selectedUser) {
      onSendSystemMessage(`🎯 랜덤 뽑기 결과: ${selectedUser.nickname}님이 선택되었습니다! (실행자: ${currentUserNickname})`);
    }
    onClose();
  };

  const handleRoulette = () => {
    const min = parseInt(minValue);
    const max = parseInt(maxValue);

    if (isNaN(min) || isNaN(max) || min >= max) {
      alert('올바른 숫자를 입력해주세요. (최솟값 < 최댓값)');
      return;
    }

    let randomNumber;
    if (room?.next_forced_number !== null && room?.next_forced_number !== undefined) {
      if (room.next_forced_number >= min && room.next_forced_number <= max) {
        randomNumber = room.next_forced_number;
        onExecuteCommand('adminresetnumber');
      } else {
        randomNumber = Math.floor(Math.random() * (max - min + 1)) + min;
      }
    } else {
      randomNumber = Math.floor(Math.random() * (max - min + 1)) + min;
    }

    onSendSystemMessage(`🎲 룰렛 결과: ${randomNumber} (${min}~${max}) (실행자: ${currentUserNickname})`);
    onClose();
  };

  const calculateSimilarity = (str1: string, str2: string): number => {
    const matrix = Array(str2.length + 1)
      .fill(null)
      .map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }

    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : (maxLength - matrix[str2.length][str1.length]) / maxLength;
  };

  const executeDestroyCommand = () => {
    if (destroyPassword.trim()) {
      if (room?.destroy_password && destroyPassword === room.destroy_password) {
        onExecuteCommand('adminwichdestorythisroom');
        setDestroyPassword('');
        onClose();
      } else {
        onSendSystemMessage('❌ 방 폭파 비밀번호가 올바르지 않습니다.');
      }
    }
  };

  const executeClearCommand = () => {
    if (clearPassword.trim()) {
      if (room?.clear_password && clearPassword === room.clear_password) {
        onExecuteCommand('adminclearmessages confirmed');
        setClearPassword('');
        onClose();
      } else {
        onSendSystemMessage('❌ 기록삭제 비밀번호가 올바르지 않습니다.');
      }
    }
  };

  // 아이템 거래 기능
  const startTrade = (targetParticipant: Participant) => {
    const initiator = participants.find(p => p.user_id === user?.id);
    if (!initiator) {
      alert('참가자 정보를 찾을 수 없습니다.');
      return;
    }

    setSelectedTradeTarget(targetParticipant);
    setShowTradeModal(true);
  };

  // 기타 명령어 실행 함수 추가
  const executeCustomCommand = () => {
    if (customCommand.trim()) {
      onExecuteCommand(customCommand.trim());
      setCustomCommand('');
      onClose();
    }
  };

  // 인벤토리 내용 렌더링 함수 추가
  const renderInventoryContent = () => {
    return (
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">인벤토리</h3>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {inventory.map((item) => (
            <div 
              key={item.id} 
              className="bg-white p-4 rounded-lg border hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => handleInventoryItemClick(item)}
            >
              <div className="text-center">
                <div className="w-12 h-12 bg-gray-100 rounded-lg mx-auto mb-2 flex items-center justify-center">
                  {item.room_items?.image_url ? (
                    <img
                      src={item.room_items.image_url}
                      alt={item.room_items.name}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling.style.display = 'flex';
                      }}
                    />
                  ) : null}
                  <i className="ri-package-line text-xl text-gray-600"></i>
                </div>
                <h4 className="font-medium text-sm mb-1">
                  {item.room_items?.name || '알 수 없는 아이템'}
                  {(item.enhancement_level || 0) > 0 && (
                    <span className="text-yellow-600 ml-1">+{item.enhancement_level}</span>
                  )}
                </h4>
                <p className="text-xs text-gray-500 mb-2">수량: {item.quantity}</p>
                {item.room_items?.description && (
                  <p className="text-xs text-gray-400 line-clamp-2">{item.room_items.description}</p>
                )}
                {item.room_items?.rarity && (
                  <div className="mt-2">
                    <span 
                      className="inline-block px-2 py-1 rounded-full text-xs font-medium text-white"
                      style={{ backgroundColor: item.room_items.rarity_color || '#6B7280' }}
                    >
                      {item.room_items.rarity}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        
        {loadingInventory && (
          <div className="text-center py-8">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mb-2"></div>
            <p className="text-gray-500">인벤토리를 불러오는 중...</p>
          </div>
        )}
        
        {!loadingInventory && inventory.length === 0 && (
          <div className="text-center py-8">
            <i className="ri-inbox-line text-4xl text-gray-400 mb-4"></i>
            <p className="text-gray-500">인벤토리가 비어있습니다</p>
          </div>
        )}
      </div>
    );
  };

  // 메인 탭 - 스크롤 가능하도록 수정
  const getMainTabs = () => {
    const baseTabs = [
      { key: 'random', label: '랜덤', icon: 'ri-dice-line' },
      { key: 'roulette', label: '룰렛', icon: 'ri-refresh-line' },
      { key: 'commands', label: '명령어', icon: 'ri-terminal-line' }
    ];

    if (room?.items_enabled) {
      baseTabs.push({ key: 'items', label: '아이템', icon: 'ri-box-3-line' });

      // 방장인 경우에만 관리 탭 추가
      if (isOwner) {
        baseTabs.push({ key: 'manage', label: '관리', icon: 'ri-settings-line' });
      }
    }

    return baseTabs;
  };

  // 아이템 하위 탭 설정 - 쿠폰 탭 추가
  const getItemTabs = () => {
    const itemTabs = [
      { key: 'inventory', label: '인벤토리', icon: 'ri-archive-line' }
    ];

    if (room?.trade_enabled) {
      itemTabs.push({ key: 'trade', label: '거래', icon: 'ri-exchange-line' });
    }

    if (room?.decompose_system_enabled) {
      itemTabs.push({ key: 'decompose', label: '분해', icon: 'ri-recycle-line' });
    }

    if (room?.enhancement_system_enabled) {
      itemTabs.push({ key: 'enhancement', label: '강화', icon: 'ri-flashlight-line' });
    }

    if (room?.crafting_system_enabled) {
      itemTabs.push({ key: 'crafting', label: '조합', icon: 'ri-hammer-line' });
    }

    // 화폐 시스템이 활성화되어 있으면 상점 탭 추가
    if (room?.currency_system_enabled) {
      itemTabs.push({ key: 'shop', label: '상점', icon: 'ri-store-line' });
    }

    // 스킬 시스템이 활성화되어 있으면 스킬 탭 추가
    if (room?.skill_system_enabled) {
      itemTabs.push({ key: 'skills', label: '스킬', icon: 'ri-magic-line' });
    }

    // 가챠 시스템이 활성화되어 있으면 뽑기 탭 추가
    if (room?.gacha_system_enabled) {
      itemTabs.push({ key: 'gacha', label: '뽑기', icon: 'ri-treasure-map-line' });
    }

    // 출석체크 시스템이 활성화되어 있으면 출석체크 탭 추가
    if (room?.attendance_system_enabled) {
      itemTabs.push({ key: 'attendance', label: '출석체크', icon: 'ri-calendar-check-line' });
    }

    // 쿠폰 시스템이 활성화되어 있으면 쿠폰 탭 추가
    if (room?.coupon_system_enabled) {
      itemTabs.push({ key: 'coupon', label: '쿠폰', icon: 'ri-coupon-line' });
    }

    return itemTabs;
  };

  // 관리 하위 탭 - 스크롤 가능하도록 수정
  const getManageTabs = () => {
    const manageTabs = [
      { key: 'inventory', label: '인벤토리 관리', icon: 'ri-archive-line' },
      { key: 'items', label: '아이템 관리', icon: 'ri-box-3-line' }
    ];

    // 분해 시스템이 활성화되어 있으면 분해 관리 탭 추가
    if (room?.decompose_system_enabled) {
      manageTabs.push({ key: 'decompose', label: '분해 관리', icon: 'ri-recycle-line' });
    }

    manageTabs.push({ key: 'story', label: '스토리 페이지', icon: 'ri-book-open-line' });

    if (room?.skill_system_enabled) {
      manageTabs.push({ key: 'skills', label: '스킬 관리', icon: 'ri-magic-line' });
    }

    if (room?.gacha_system_enabled) {
      manageTabs.push({ key: 'gacha', label: '뽑기 관리', icon: 'ri-treasure-map-line' });
    }

    if (room?.attendance_system_enabled) {
      manageTabs.push({ key: 'attendance', label: '출석체크 관리', icon: 'ri-calendar-check-line' });
    }

    return manageTabs;
  };

  // 랜덤 탭 렌더링 함수 추가
  const renderRandomTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-blue-100 rounded-full mx-auto mb-3">
          <i className="ri-dice-line text-xl sm:text-2xl text-blue-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          참가자 중에서 랜덤으로 한 명을 선택합니다.
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
        <h4 className="font-semibold text-blue-800 text-sm mb-1">🎯 랜덤 뽑기 안내</h4>
        <ul className="text-xs text-blue-700 space-y-1">
          <li>• 현재 참가자 중에서 무작위로 선택됩니다</li>
          <li>• 강제 지정된 사용자가 있으면 우선 선택됩니다</li>
          <li>• 결과는 채팅창에 표시됩니다</li>
        </ul>
      </div>

      <button
        onClick={handleRandomPick}
        className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm"
        type="button"
      >
        🎯 랜덤 뽑기 실행
      </button>

      <div className="bg-gray-50 rounded-lg p-3">
        <p className="text-sm text-gray-700">
          <span className="font-semibold">현재 참가자:</span> {participants.length}명
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {participants.slice(0, 5).map((p) => (
            <span key={p.id} className="text-xs bg-white px-2 py-1 rounded">
              {p.nickname}
            </span>
          ))}
          {participants.length > 5 && (
            <span className="text-xs text-gray-500">
              +{participants.length - 5}명 더
            </span>
          )}
        </div>
      </div>
    </div>
  );

  // 룰렛 탭 렌더링 함수 추가
  const renderRouletteTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-green-100 rounded-full mx-auto mb-3">
          <i className="ri-refresh-line text-xl sm:text-2xl text-green-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          지정한 범위에서 랜덤 숫자를 뽑습니다.
        </p>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              최솟값
            </label>
            <input
              type="number"
              value={minValue}
              onChange={(e) => setMinValue(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              placeholder="1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              최댓값
            </label>
            <input
              type="number"
              value={maxValue}
              onChange={(e) => setMaxValue(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              placeholder="100"
            />
          </div>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-3">
          <h4 className="font-semibold text-green-800 text-sm mb-1">🎲 룰렛 안내</h4>
          <ul className="text-xs text-green-700 space-y-1">
            <li>• 최솟값과 최댓값 사이의 숫자가 선택됩니다</li>
            <li>• 강제 지정된 숫자가 있으면 우선 선택됩니다</li>
            <li>• 결과는 채팅창에 표시됩니다</li>
          </ul>
        </div>

        <button
          onClick={handleRoulette}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          🎲 룰렛 돌리기
        </button>
      </div>
    </div>
  );

  // 명령어 탭 렌더링 함수 수정 - 예시 명령어 제거
  const renderCommandsTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-red-100 rounded-full mx-auto mb-3">
          <i className="ri-terminal-line text-xl sm:text-2xl text-red-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          관리자 명령어를 실행합니다.
        </p>
      </div>

      {isOwner ? (
        <div className="space-y-4">
          {/* 방 폭파 */}
          {room?.destroy_password && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <h4 className="font-semibold text-red-800 text-sm mb-2">💥 방 폭파</h4>
              <input
                type="password"
                value={destroyPassword}
                onChange={(e) => setDestroyPassword(e.target.value)}
                placeholder="방 폭파 비밀번호"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-2"
              />
              <button
                onClick={executeDestroyCommand}
                className="w-full bg-red-600 text-white py-2 rounded-lg font-medium hover:bg-red-700 transition-colors cursor-pointer text-sm"
                type="button"
              >
                방 폭파 실행
              </button>
            </div>
          )}

          {/* 기록 삭제 */}
          {room?.clear_password && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
              <h4 className="font-semibold text-orange-800 text-sm mb-2">🗑️ 기록 삭제</h4>
              <input
                type="password"
                value={clearPassword}
                onChange={(e) => setClearPassword(e.target.value)}
                placeholder="기록삭제 비밀번호"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-2"
              />
              <button
                onClick={executeClearCommand}
                className="w-full bg-orange-600 text-white py-2 rounded-lg font-medium hover:bg-orange-700 transition-colors cursor-pointer text-sm"
                type="button"
              >
                기록 삭제 실행
              </button>
            </div>
          )}

          {/* 기타 명령어 입력 칸 - 예시 명령어 제거 */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <h4 className="font-semibold text-blue-800 text-sm mb-2">⚡ 기타 명령어</h4>
            <div className="space-y-2">
              <input
                type="text"
                value={customCommand}
                onChange={(e) => setCustomCommand(e.target.value)}
                placeholder="명령어를 입력하세요"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    executeCustomCommand();
                  }
                }}
              />
              <button
                onClick={executeCustomCommand}
                disabled={!customCommand.trim()}
                className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm disabled:bg-gray-400 disabled:cursor-not-allowed"
                type="button"
              >
                명령어 실행
              </button>
            </div>
          </div>

          {!room?.destroy_password && !room?.clear_password && (
            <div className="text-center py-4">
              <i className="ri-lock-line text-2xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600">설정된 관리자 명령어가 없습니다.</p>
              <p className="text-xs text-gray-500 mt-1">위에서 직접 명령어를 입력할 수 있습니다.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8">
          <i className="ri-shield-line text-4xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600">방장만 사용할 수 있습니다.</p>
        </div>
      )}
    </div>
  );

  // 아이템 탭 렌더링 함수 수정 - 특수 아이템 제한 적용
  const renderItemsTab = () => {
    // 각 기능별 접근 권한 확인
    const enhancementAccess = checkFeatureAccess('item_enhancement');
    const craftingAccess = checkFeatureAccess('item_crafting');
    const shopAccess = checkFeatureAccess('shop_access');
    const tradeAccess = checkFeatureAccess('item_trade');
    const decomposeAccess = checkFeatureAccess('item_decompose');
    const skillAccess = checkFeatureAccess('skill_access');
    const gachaAccess = checkFeatureAccess('gacha_access');
    const attendanceAccess = checkFeatureAccess('attendance_check');
    const couponAccess = checkFeatureAccess('coupon_usage');

    return (
      <div className="space-y-4">
        {/* 화폐 정보 표시 */}
        {room?.currency_system_enabled && (
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-3 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <i className="ri-coins-line text-yellow-600 text-lg"></i>
                <span className="font-semibold text-yellow-800">보유 {room?.currency_name || '화폐'}</span>
              </div>
              <span className="text-lg font-bold text-yellow-800">
                {currentCurrency.toLocaleString()} {room?.currency_unit || 'G'}
              </span>
            </div>
          </div>
        )}

        {/* 아이템 기능 카드들을 그리드로 배치 */}
        <div className="grid grid-cols-2 gap-3">
          {/* 인벤토리 카드 */}
          <div
            onClick={() => setActiveItemTab('inventory')}
            className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
              activeItemTab === 'inventory'
                ? 'border-purple-500 bg-purple-50 shadow-md'
                : 'border-gray-200 bg-white hover:border-purple-300'
            }`}
          >
            <div className="text-center">
              <div className="w-12 h-12 flex items-center justify-center bg-purple-100 rounded-full mx-auto mb-2">
                <i className="ri-archive-line text-xl text-purple-600"></i>
              </div>
              <h3 className="font-semibold text-sm text-gray-800 mb-1">인벤토리</h3>
              <p className="text-xs text-gray-600">보유 아이템 확인</p>
            </div>
          </div>

          {/* 거래 카드 */}
          {room?.trade_enabled && (
            tradeAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('trade')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'trade'
                    ? 'border-green-500 bg-green-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-green-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-green-100 rounded-full mx-auto mb-2">
                    <i className="ri-exchange-line text-xl text-green-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">거래</h3>
                  <p className="text-xs text-gray-600">아이템 교환</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-exchange-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">거래 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{tradeAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 강화 카드 */}
          {room?.enhancement_system_enabled && (
            enhancementAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('enhancement')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'enhancement'
                    ? 'border-yellow-500 bg-yellow-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-yellow-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-yellow-100 rounded-full mx-auto mb-2">
                    <i className="ri-flashlight-line text-xl text-yellow-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">강화</h3>
                  <p className="text-xs text-gray-600">아이템 업그레이드</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-flashlight-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">강화 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{enhancementAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 조합 카드 */}
          {room?.crafting_system_enabled && (
            craftingAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('crafting')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'crafting'
                    ? 'border-orange-500 bg-orange-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-orange-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-orange-100 rounded-full mx-auto mb-2">
                    <i className="ri-hammer-line text-xl text-orange-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">조합</h3>
                  <p className="text-xs text-gray-600">아이템 제작</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-hammer-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">조합 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{craftingAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 분해 카드 */}
          {room?.decompose_system_enabled && (
            decomposeAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('decompose')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'decompose'
                    ? 'border-orange-500 bg-orange-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-orange-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-orange-100 rounded-full mx-auto mb-2">
                    <i className="ri-recycle-line text-xl text-orange-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">분해</h3>
                  <p className="text-xs text-gray-600">재료로 변환</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-recycle-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">분해 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{decomposeAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 상점 카드 */}
          {room?.currency_system_enabled && (
            shopAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('shop')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'shop'
                    ? 'border-blue-500 bg-blue-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-blue-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-blue-100 rounded-full mx-auto mb-2">
                    <i className="ri-store-line text-xl text-blue-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">상점</h3>
                  <p className="text-xs text-gray-600">구매/판매</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-store-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">상점 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{shopAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 스킬 카드 */}
          {room?.skill_system_enabled && (
            skillAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('skills')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'skills'
                    ? 'border-purple-500 bg-purple-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-purple-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-purple-100 rounded-full mx-auto mb-2">
                    <i className="ri-magic-line text-xl text-purple-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">스킬</h3>
                  <p className="text-xs text-gray-600">스킬 사용</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-magic-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">스킬 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{skillAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 뽑기 카드 */}
          {room?.gacha_system_enabled && (
            gachaAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('gacha')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'gacha'
                    ? 'border-orange-500 bg-orange-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-orange-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-orange-100 rounded-full mx-auto mb-2">
                    <i className="ri-treasure-map-line text-xl text-orange-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">뽑기</h3>
                  <p className="text-xs text-gray-600">랜덤 보상</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-treasure-map-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">뽑기 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{gachaAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 출석체크 카드 */}
          {room?.attendance_system_enabled && (
            attendanceAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('attendance')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'attendance'
                    ? 'border-green-500 bg-green-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-green-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-green-100 rounded-full mx-auto mb-2">
                    <i className="ri-calendar-check-line text-xl text-green-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">출석체크</h3>
                  <p className="text-xs text-gray-600">일일 보상</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-calendar-check-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">출석체크 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{attendanceAccess.reason}</p>
                </div>
              </div>
            )
          )}

          {/* 쿠폰 카드 */}
          {room?.coupon_system_enabled && (
            couponAccess.allowed ? (
              <div
                onClick={() => setActiveItemTab('coupon')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  activeItemTab === 'coupon'
                    ? 'border-emerald-500 bg-emerald-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-emerald-300'
                }`}
              >
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-emerald-100 rounded-full mx-auto mb-2">
                    <i className="ri-coupon-line text-xl text-emerald-600"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-800 mb-1">쿠폰</h3>
                  <p className="text-xs text-gray-600">코드 입력</p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border-2 border-gray-300 bg-gray-100 opacity-60">
                <div className="text-center">
                  <div className="w-12 h-12 flex items-center justify-center bg-gray-200 rounded-full mx-auto mb-2">
                    <i className="ri-coupon-line text-xl text-gray-500"></i>
                  </div>
                  <h3 className="font-semibold text-sm text-gray-500 mb-1">쿠폰 (제한됨)</h3>
                  <p className="text-xs text-gray-500">{couponAccess.reason}</p>
                </div>
              </div>
            )
          )}
        </div>

        {/* 선택된 탭에 따른 내용 렌더링 */}
        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          {activeItemTab === 'inventory' && renderInventoryContent()}
          {activeItemTab === 'trade' && room?.trade_enabled && tradeAccess.allowed && renderTradeContent()}
          {activeItemTab === 'enhancement' && room?.enhancement_system_enabled && enhancementAccess.allowed && renderEnhancementContent()}
          {activeItemTab === 'crafting' && room?.crafting_system_enabled && craftingAccess.allowed && renderCraftingContent()}
          {activeItemTab === 'decompose' && room?.decompose_system_enabled && decomposeAccess.allowed && renderDecomposeContent()}
          {activeItemTab === 'shop' && room?.currency_system_enabled && shopAccess.allowed && renderShopContent()}
          {activeItemTab === 'skills' && room?.skill_system_enabled && skillAccess.allowed && renderSkillsContent()}
          {activeItemTab === 'gacha' && room?.gacha_system_enabled && gachaAccess.allowed && renderGachaContent()}
          {activeItemTab === 'attendance' && room?.attendance_system_enabled && attendanceAccess.allowed && renderAttendanceContent()}
          {activeItemTab === 'coupon' && room?.coupon_system_enabled && couponAccess.allowed && renderCouponContent()}
          
          {/* 제한된 기능에 대한 안내 메시지 */}
          {activeItemTab === 'trade' && room?.trade_enabled && !tradeAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">거래 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{tradeAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'enhancement' && room?.enhancement_system_enabled && !enhancementAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">강화 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{enhancementAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'crafting' && room?.crafting_system_enabled && !craftingAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">조합 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{craftingAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'decompose' && room?.decompose_system_enabled && !decomposeAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">분해 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{decomposeAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'shop' && room?.currency_system_enabled && !shopAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">상점 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{shopAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'skills' && room?.skill_system_enabled && !skillAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">스킬 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{skillAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'gacha' && room?.gacha_system_enabled && !gachaAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">뽑기 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{gachaAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'attendance' && room?.attendance_system_enabled && !attendanceAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">출석체크 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{attendanceAccess.reason}</p>
            </div>
          )}
          {activeItemTab === 'coupon' && room?.coupon_system_enabled && !couponAccess.allowed && (
            <div className="text-center py-6">
              <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600 mb-2">쿠폰 기능이 제한되어 있습니다</p>
              <p className="text-xs text-gray-500">{couponAccess.reason}</p>
            </div>
          )}
        </div>

        {/* 전송 버튼 - 인벤토리 탭에서만 표시 */}
        {activeItemTab === 'inventory' && (room?.item_transfer_enabled || room?.currency_system_enabled) && (
          <button
            onClick={() => setShowUserItemTransfer(true)}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-600 text-white p-4 rounded-xl hover:from-purple-600 hover:to-pink-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 cursor-pointer"
            type="button"
          >
            <div className="text-center">
              <i className="ri-send-plane-line text-3xl mb-2 block"></i>
              <h3 className="font-bold text-lg mb-1">전송</h3>
              <p className="text-sm opacity-90">
                {room?.item_transfer_enabled && room?.currency_system_enabled 
                  ? '아이템이나 화폐를 다른 참가자에게 전송'
                  : room?.item_transfer_enabled 
                  ? '아이템을 다른 참가자에게 전송'
                  : '화폐를 다른 참가자에게 전송'
                }
              </p>
            </div>
          </button>
        )}
      </div>
    );
  };

  // 각 탭의 내용을 간단하게 렌더링하는 함수들 - 제한 확인 추가
  const renderEnhancementContent = () => {
    const enhancementAccess = checkFeatureAccess('item_enhancement');
    
    if (!enhancementAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">강화 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{enhancementAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-flashlight-line mr-2 text-yellow-600"></i>
          강화
        </h4>
        <p className="text-sm text-gray-600 mb-3">아이템을 강화하여 성능을 향상시킵니다.</p>
        <button
          onClick={() => setShowEnhancementModal(true)}
          className="w-full bg-yellow-600 text-white py-2 rounded-lg font-medium hover:bg-yellow-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          강화하기
        </button>
      </div>
    );
  };

  const renderCraftingContent = () => {
    const craftingAccess = checkFeatureAccess('item_crafting');
    
    if (!craftingAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">조합 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{craftingAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-hammer-line mr-2 text-orange-600"></i>
          조합
        </h4>
        <p className="text-sm text-gray-600 mb-3">재료를 조합하여 새로운 아이템을 제작합니다.</p>
        <button
          onClick={() => setShowCraftingModal(true)}
          className="w-full bg-orange-600 text-white py-2 rounded-lg font-medium hover:bg-orange-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          조합하기
        </button>
      </div>
    );
  };

  const renderShopContent = () => {
    const shopAccess = checkFeatureAccess('shop_access');
    
    if (!shopAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">상점 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{shopAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-store-line mr-2 text-blue-600"></i>
          상점
        </h4>
        <p className="text-sm text-gray-600 mb-3">아이템을 구매하거나 판매합니다.</p>
        <button
          onClick={() => setShowShopModal(true)}
          className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          상점 열기
        </button>
      </div>
    );
  };

  const renderTradeContent = () => {
    const tradeAccess = checkFeatureAccess('item_trade');
    
    if (!tradeAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">거래 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{tradeAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-exchange-line mr-2 text-green-600"></i>
          거래
        </h4>
        <p className="text-sm text-gray-600 mb-3">다른 참가자와 아이템을 거래합니다.</p>
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {participants.filter(p => p.user_id !== user?.id && !p.is_banned).slice(0, 3).map((participant) => (
            <div
              key={participant.id}
              className="flex items-center justify-between p-2 bg-white rounded-lg border hover:bg-green-50 cursor-pointer transition-colors"
              onClick={() => startTrade(participant)}
            >
              <div className="flex items-center space-x-2">
                <img
                  src={participant.profile_image}
                  alt={participant.nickname}
                  className="w-6 h-6 rounded-full object-cover"
                />
                <span className="text-sm font-medium">{participant.nickname}</span>
              </div>
              <i className="ri-arrow-right-s-line text-gray-400"></i>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderDecomposeContent = () => {
    const decomposeAccess = checkFeatureAccess('item_decompose');
    
    if (!decomposeAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">분해 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{decomposeAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-recycle-line mr-2 text-orange-600"></i>
          분해
        </h4>
        <p className="text-sm text-gray-600 mb-3">아이템을 분해하여 재료를 획득합니다.</p>
        <button
          onClick={() => setShowDecomposeModal(true)}
          className="w-full bg-orange-600 text-white py-2 rounded-lg font-medium hover:bg-orange-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          분해하기
        </button>
      </div>
    );
  };

  const renderSkillsContent = () => {
    const skillAccess = checkFeatureAccess('skill_access');
    
    if (!skillAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">스킬 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{skillAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-magic-line mr-2 text-purple-600"></i>
          스킬
        </h4>
        <p className="text-sm text-gray-600 mb-3">보유한 스킬을 확인하고 사용합니다.</p>
        <button
          onClick={() => setShowSkillModal(true)}
          className="w-full bg-purple-600 text-white py-2 rounded-lg font-medium hover:bg-purple-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          스킬 사용
        </button>
      </div>
    );
  };

  const renderGachaContent = () => {
    const gachaAccess = checkFeatureAccess('gacha_access');
    
    if (!gachaAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">뽑기 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{gachaAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-treasure-map-line mr-2 text-orange-600"></i>
          뽑기
        </h4>
        <p className="text-sm text-gray-600 mb-3">뽑기를 돌려서 랜덤 보상을 획득합니다.</p>
        <button
          onClick={() => setShowGachaModal(true)}
          className="w-full bg-orange-600 text-white py-2 rounded-lg font-medium hover:bg-orange-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          뽑기 돌리기
        </button>
      </div>
    );
  };

  const renderAttendanceContent = () => {
    const attendanceAccess = checkFeatureAccess('attendance_check');
    
    if (!attendanceAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">출석체크 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{attendanceAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-calendar-check-line mr-2 text-green-600"></i>
          출석체크
        </h4>
        <p className="text-sm text-gray-600 mb-3">매일 출석체크를 하고 보상을 받으세요.</p>
        <button
          onClick={() => setShowAttendanceModal(true)}
          className="w-full bg-green-600 text-white py-2 rounded-lg font-medium hover:bg-green-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          출석체크
        </button>
      </div>
    );
  };

  const renderCouponContent = () => {
    const couponAccess = checkFeatureAccess('coupon_usage');
    
    if (!couponAccess.allowed) {
      return (
        <div className="text-center py-6">
          <i className="ri-lock-line text-3xl text-gray-400 mb-2 block"></i>
          <p className="text-sm text-gray-600 mb-2">쿠폰 기능이 제한되어 있습니다</p>
          <p className="text-xs text-gray-500">{couponAccess.reason}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-800 flex items-center">
          <i className="ri-coupon-line mr-2 text-emerald-600"></i>
          쿠폰
        </h4>
        <p className="text-sm text-gray-600 mb-3">쿠폰 코드를 입력하여 특별한 보상을 받으세요.</p>
        <button
          onClick={() => setShowCouponModal(true)}
          className="w-full bg-emerald-600 text-white py-2 rounded-lg font-medium hover:bg-emerald-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          쿠폰 사용
        </button>
      </div>
    );
  };

  // 스킬 관리 탭 렌더링 추가
  const renderSkillManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-purple-100 rounded-full mx-auto mb-3">
          <i className="ri-magic-line text-xl sm:text-2xl text-purple-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          방의 스킬과 시스템을 관리합니다.
        </p>
        <button
          onClick={() => setShowSkillManagerModal(true)}
          className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          🎯 스킬 관리
        </button>
      </div>
    </div>
  );

  // 가챠 관리 탭 렌더링 추가
  const renderGachaManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-orange-100 rounded-full mx-auto mb-3">
          <i className="ri-treasure-map-line text-xl sm:text-2xl text-orange-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          방의 뽑기 풀과 시스템을 관리합니다.
        </p>
        <button
          onClick={() => setShowGachaManagerModal(true)}
          className="w-full bg-orange-600 text-white py-3 rounded-lg font-medium hover:bg-orange-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          🎰 뽑기 관리
        </button>
      </div>
    </div>
  );

  // 출석체크 관리 탭 렌더링 추가
  const renderAttendanceManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-green-100 rounded-full mx-auto mb-3">
          <i className="ri-calendar-check-line text-xl sm:text-2xl text-green-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          출석체크 보상과 시스템을 관리합니다.
        </p>
        <button
          onClick={() => setShowAttendanceManagerModal(true)}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          📅 출석체크 관리
        </button>
      </div>
    </div>
  );

  // 스토리 페이지 관리 탭 렌더링 추가
  const renderStoryManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-indigo-100 rounded-full mx-auto mb-3">
          <i className="ri-book-open-line text-xl sm:text-2xl text-indigo-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          인터랙티브한 스토리 페이지를 생성하고 관리합니다.
        </p>
        <button
          onClick={() => setShowStoryPageManager(true)}
          className="w-full bg-indigo-600 text-white py-3 rounded-lg font-medium hover:bg-indigo-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          📖 스토리 페이지 관리
        </button>
      </div>
    </div>
  );

  // 분해 관리 탭 렌더링 추가
  const renderDecomposeManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-orange-100 rounded-full mx-auto mb-3">
          <i className="ri-recycle-line text-xl sm:text-2xl text-orange-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          분해 시스템과 분해 가능한 아이템들을 관리합니다.
        </p>
        <button
          onClick={() => {
            setShowItemManagerModal(true);
          }}
          className="w-full bg-orange-600 text-white py-3 rounded-lg font-medium hover:bg-orange-700 transition-colors cursor-pointer text-sm"
          type="button"
        >
          ♻️ 분해 시스템 관리
        </button>
      </div>
    </div>
  );

  // 관리 탭 렌더링
  const renderManageTab = () => (
    <div className="space-y-4">
      {/* 관리 하위 탭 - 스크롤 가능하도록 수정 */}
      <div className="relative mb-4">
        <div className="flex bg-gray-100 rounded-lg p-1 overflow-x-auto scrollbar-hide">
          <div className="flex space-x-1 min-w-max">
            {getManageTabs().map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveManageTab(tab.key as any)}
                className={`flex-shrink-0 py-2 px-3 rounded-md font-medium transition-colors text-sm cursor-pointer whitespace-nowrap flex items-center space-x-1 ${
                  activeManageTab === tab.key
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
                type="button"
              >
                <i className={tab.icon}></i>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
        
        {/* 스크롤 힌트 표시 */}
        {getManageTabs().length > 3 && (
          <div className="absolute right-0 top-1/2 transform -translate-y-1/2 bg-gradient-to-l from-gray-100 to-transparent w-8 h-full pointer-events-none rounded-r-lg flex items-center justify-end pr-1">
            <i className="ri-arrow-right-s-line text-gray-400 text-xs"></i>
          </div>
        )}
      </div>

      {activeManageTab === 'inventory' && renderInventoryManageTab()}
      {activeManageTab === 'items' && renderItemManageTab()}
      {activeManageTab === 'decompose' && room?.decompose_system_enabled && renderDecomposeManageTab()}
      {activeManageTab === 'story' && renderStoryManageTab()}
      {activeManageTab === 'skills' && renderSkillManageTab()}
      {activeManageTab === 'gacha' && renderGachaManageTab()}
      {activeManageTab === 'attendance' && renderAttendanceManageTab()}
    </div>
  );

  // 인벤토리 관리 탭 렌더링 추가
  const renderInventoryManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-orange-100 rounded-full mx-auto mb-3">
          <i className="ri-archive-line text-xl sm:text-2xl text-orange-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          참가자들의 인벤토리를 확인하고 관리합니다.
        </p>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {participants.filter(p => !p.is_banned).length === 0 ? (
            <div className="text-center py-8">
              <i className="ri-user-line text-4xl text-gray-400 mb-2 block"></i>
              <p className="text-sm text-gray-600">관리할 참가자가 없습니다.</p>
            </div>
          ) : (
            participants
              .filter(p => !p.is_banned)
              .map((participant) => (
                <div
                  key={participant.id}
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-orange-50 hover:bg-orange-100 cursor-pointer transition-colors"
                  onClick={() => {
                    setSelectedParticipant(participant);
                    fetchParticipantInventory(participant.id);
                  }}
                >
                  <div className="flex items-center space-x-3">
                    <img
                      src={participant.profile_image}
                      alt={participant.nickname}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <span className="font-medium text-sm">{participant.nickname}</span>
                  </div>
                  <i className="ri-arrow-right-s-line text-gray-400"></i>
                </div>
              ))
          )}
        </div>
      </div>
    </div>
  );

  // 아이템 관리 탭 렌더링 추가
  const renderItemManageTab = () => (
    <div className="space-y-4">
      <div className="text-center">
        <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-blue-100 rounded-full mx-auto mb-3">
          <i className="ri-box-3-line text-xl sm:text-2xl text-blue-600"></i>
        </div>
        <p className="text-gray-600 mb-4 text-sm">
          방의 아이템과 시스템을 관리합니다.
        </p>

        <div className="grid grid-cols-1 gap-3">
          <button
            onClick={() => setShowItemManagerModal(true)}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer text-sm"
            type="button"
          >
            📦 아이템 관리
          </button>
          <button
            onClick={() => setShowItemSettingsModal(true)}
            className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors cursor-pointer text-sm"
            type="button"
          >
            ⚙️ 시스템 설정
          </button>
        </div>
      </div>
    </div>
  );

  // 메인 렌더링
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">도구</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 메인 탭 - 스크롤 가능하도록 수정 */}
          <div className="relative mb-4">
            <div className="flex bg-gray-100 rounded-lg p-1 overflow-x-auto scrollbar-hide">
              <div className="flex space-x-1 min-w-max">
                {getMainTabs().map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as any)}
                    className={`flex-shrink-0 py-2 px-3 rounded-md font-medium transition-colors text-sm cursor-pointer whitespace-nowrap flex items-center space-x-1 ${
                      activeTab === tab.key
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-gray-600 hover:text-gray-800'
                    }`}
                    type="button"
                  >
                    <i className={tab.icon}></i>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>
            
            {/* 스크롤 힌트 표시 */}
            {getMainTabs().length > 3 && (
              <div className="absolute right-0 top-1/2 transform -translate-y-1/2 bg-gradient-to-l from-gray-100 to-transparent w-8 h-full pointer-events-none rounded-r-lg flex items-center justify-end pr-1">
                <i className="ri-arrow-right-s-line text-gray-400 text-xs"></i>
              </div>
            )}
          </div>

          {/* 탭 내용 - 스토리 탭 제거 */}
          {activeTab === 'random' && renderRandomTab()}
          {activeTab === 'roulette' && renderRouletteTab()}
          {activeTab === 'commands' && renderCommandsTab()}
          {activeTab === 'items' && room?.items_enabled && renderItemsTab()}
          {activeTab === 'manage' && isOwner && renderManageTab()}

          {/* 스토리 페이지 관리 모달 추가 */}
          {showStoryPageManager && isOwner && (
            <StoryPageManagerModal
              roomId={room?.id || ''}
              onClose={() => setShowStoryPageManager(false)}
              onStoryPagesUpdate={() => {
                fetchStoryScenarios();
              }}
            />
          )}

          {/* 쿠폰 모달 추가 */}
          {showCouponModal && currentParticipant && (
            <CouponModal
              roomId={room?.id || ''}
              participantId={currentParticipant.id}
              room={room}
              onClose={() => setShowCouponModal(false)}
              onCouponUsed={() => {
                setShowCouponModal(false);
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {/* 기존 모달들 */}
          {showGachaModal && currentParticipant && (
            <GachaModal
              roomId={room?.id || ''}
              participantId={currentParticipant.id}
              room={room}
              onClose={() => setShowGachaModal(false)}
              onGachaComplete={() => {
                setShowGachaModal(false);
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {showSkillManagerModal && isOwner && (
            <SkillManagerModal
              roomId={room?.id || ''}
              participants={participants}
              onClose={() => setShowSkillManagerModal(false)}
            />
          )}

          {showGachaManagerModal && isOwner && (
            <GachaManagerModal
              roomId={room?.id || ''}
              participants={participants}
              onClose={() => setShowGachaManagerModal(false)}
            />
          )}

          {showTradeModal && selectedTradeTarget && currentParticipant && (
            <TradeModal
              initiator={currentParticipant}
              target={selectedTradeTarget}
              roomId={room?.id || ''}
              onClose={() => {
                setShowTradeModal(false);
                setSelectedTradeTarget(null);
              }}
              onTradeComplete={() => {
                setShowTradeModal(false);
                setSelectedTradeTarget(null);
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {showSkillModal && currentParticipant && (
            <SkillModal
              roomId={room?.id || ''}
              participantId={currentParticipant.id}
              room={room}
              onClose={() => setShowSkillModal(false)}
              onSkillUse={() => {
                setShowSkillModal(false);
              }}
            />
          )}

          {showShopModal && currentParticipant && room?.currency_system_enabled && (
            <ShopModal
              roomId={room.id}
              participantId={currentParticipant.id}
              room={room}
              onClose={() => setShowShopModal(false)}
              onPurchaseComplete={() => {
                fetchInventory();
                fetchCurrentCurrency();
              }}
            />
          )}

          {showDecomposeModal && userParticipant && room?.items_enabled && room?.decompose_system_enabled && (
            <ItemDecomposeModal
              roomId={roomId!}
              participantId={userParticipant.id}
              onClose={() => setShowDecomposeModal(false)}
              onDecomposeComplete={() => {
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {showInventoryItemDetail && selectedInventoryItem && (
            <InventoryItemDetailModal
              item={selectedInventoryItem}
              room={room}
              participants={participants}
              user={user}
              onDeleteItem={handleItemDelete}
              onTransferComplete={() => {
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
              onClose={() => {
                setShowInventoryItemDetail(false);
                setSelectedInventoryItem(null);
              }}
            />
          )}

          {showEnhancementModal && currentParticipant && (
            <ItemEnhancementModal
              roomId={room?.id || ''}
              participantId={currentParticipant.id}
              onClose={() => setShowEnhancementModal(false)}
              onEnhancementComplete={() => {
                setShowEnhancementModal(false);
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {showCraftingModal && currentParticipant && (
            <UserCraftingModal
              roomId={room?.id || ''}
              participantId={currentParticipant.id}
              onClose={() => setShowCraftingModal(false)}
              onCraftingComplete={() => {
                setShowCraftingModal(false);
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {showAttendanceModal && currentParticipant && (
            <AttendanceModal
              roomId={room?.id || ''}
              participantId={currentParticipant.id}
              room={room}
              onClose={() => setShowAttendanceModal(false)}
              onAttendanceComplete={() => {
                setShowAttendanceModal(false);
                fetchInventory();
                if (room?.currency_system_enabled) {
                  fetchCurrentCurrency();
                }
              }}
            />
          )}

          {showAttendanceManagerModal && isOwner && (
            <AttendanceManagerModal
              roomId={room?.id || ''}
              room={room}
              onClose={() => setShowAttendanceManagerModal(false)}
            />
          )}

          {showStoryViewer && selectedStoryPage && (
            <StoryViewerModal
              storyPage={selectedStoryPage}
              roomId={room?.id || ''}
              participantId={currentParticipant?.id || ''}
              room={room}
              onClose={() => {
                setShowStoryViewer(false);
                setSelectedStoryPage(null);
              }}
            />
          )}

          {/* 새 아이템 관리 모달 (대체) */}
          {showItemModal && isOwner && (
            <ItemManagerModal
              roomId={room?.id || ''}
              onClose={() => setShowItemModal(false)}
            />
          )}

          {/* Updated ItemManagerModal rendering with participants prop */}
          {showItemManagerModal && isOwner && (
            <ItemManagerModal
              roomId={room?.id || ''}
              participants={participants}
              onClose={() => setShowItemManagerModal(false)}
            />
          )}

          {/* 사용자 아이템 전송 모달 */}
          {showUserItemTransfer && userParticipant && (
            <UserItemTransferModal
              roomId={roomId!}
              currentParticipant={userParticipant}
              participants={participants}
              room={room}
              onClose={() => setShowUserItemTransfer(false)}
              onTransferComplete={() => {
                setShowUserItemTransfer(false);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default RandomTools;

/* -------------------------------------------------------------------------- */
/* InventoryItemDetailModal component                                      */
/* -------------------------------------------------------------------------- */

interface InventoryItemDetailModalProps {
  item: any;
  onClose: () => void;
  room?: any;
  participants?: Participant[];
  user?: User | null;
  onDeleteItem?: (quantity: number) => void;
  onTransferComplete?: () => void;
}

const InventoryItemDetailModal = ({
  item,
  onClose,
  room,
  participants = [],
  user,
  onDeleteItem,
  onTransferComplete,
}: InventoryItemDetailModalProps) => {
  const [deleteQuantity, setDeleteQuantity] = useState(1);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);

  const handleDelete = async () => {
    if (!onDeleteItem || deleteQuantity < 1 || deleteQuantity > item.quantity) return;

    try {
      const { data: currentItem } = await supabase
        .from('participant_inventory')
        .select('quantity')
        .eq('id', item.id)
        .single();

      if (!currentItem) return;

      if (currentItem.quantity <= deleteQuantity) {
        await supabase.from('participant_inventory').delete().eq('id', item.id);
      } else {
        await supabase
          .from('participant_inventory')
          .update({ quantity: currentItem.quantity - deleteQuantity })
          .eq('id', item.id);
      }

      alert(`${item.room_items.name} ${deleteQuantity}개를 삭제했습니다.`);
      onClose();
      onDeleteItem(deleteQuantity);
    } catch (error) {
      console.error('아이템 삭제 실패:', error);
      alert('아이템 삭제에 실패했습니다.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">아이템 상세</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="text-center mb-4">
            <img
              src={item.room_items.image_url}
              alt={item.room_items.name}
              className="w-16 h-16 rounded-lg object-cover mx-auto mb-3"
              onError={e => {
                e.currentTarget.src = 'https://readdy.ai/api/search-image?query=simple%20item%20icon%20placeholder&width=80&height=80';
              }}
            />
            <h3 className="text-lg font-bold mb-2">
              {item.room_items.name}
              {(item.enhancement_level || 0) > 0 && (
                <span className="text-yellow-600 ml-1">+{item.enhancement_level}</span>
              )}
            </h3>

            {item.room_items.rarity && (
              <div className="mb-3">
                <div
                  className="inline-block px-3 py-1 rounded-full text-sm font-medium text-white"
                  style={{ backgroundColor: item.room_items.rarity_color || '#6B7280' }}
                >
                  {item.room_items.rarity}
                </div>
              </div>
            )}

            <p className="text-gray-600 mb-4 text-sm">{item.room_items.description || '설명이 없습니다.'}</p>
            <div className="bg-purple-50 rounded-lg p-3 mb-4">
              <p className="text-sm text-purple-700">
                <span className="font-semibold">보유 수량:</span> {item.quantity}개
              </p>
              <p className="text-sm text-purple-700">
                <span className="font-semibold">획득일:</span>{' '}
                {new Date(item.received_at).toLocaleDateString('ko-KR')}
              </p>
              {item.room_items.is_enhanceable && (
                <p className="text-sm text-purple-700">
                  <span className="font-semibold">강화 레벨:</span>{' '}
                  +{item.enhancement_level || 0}
                  {item.room_items.max_enhancement && ` / +${item.room_items.max_enhancement}`}
                </p>
              )}
            </div>
          </div>

          {showDeleteConfirm ? (
            <div className="space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <h4 className="font-semibold text-red-800 text-sm mb-2">아이템 삭제</h4>
                <p className="text-sm text-red-700 mb-3">삭제할 수량을 선택해주세요:</p>
                <div className="flex items-center space-x-3 mb-3">
                  <input
                    type="number"
                    value={deleteQuantity}
                    onChange={(e) =>
                      setDeleteQuantity(
                        Math.max(1, Math.min(parseInt(e.target.value) || 1, item.quantity))
                      )
                    }
                    min="1"
                    max={item.quantity}
                    className="w-16 px-2 py-1 border border-gray-300 rounded text-center text-sm"
                  />
                  <span className="text-sm text-gray-600">/ {item.quantity}개</span>
                </div>
                <p className="text-xs text-red-600">삭제된 아이템은 복구할 수 없습니다.</p> 
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleDelete}
                  className="flex-1 bg-red-600 text-white py-2 rounded-lg font-medium hover:bg-red-700 transition-colors cursor-pointer text-sm"
                  type="button"
                >
                  삭제 확인
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer text-sm"
                  type="button"
                >
                  취소
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {room?.item_transfer_enabled && (
                <button
                  onClick={() => setShowTransferModal(true)}
                  className="w-full bg-blue-100 text-blue-800 py-2 rounded-lg font-medium hover:bg-blue-200 transition-colors cursor-pointer flex items-center justify-center text-sm"
                  type="button"
                >
                  <i className="ri-send-plane-line mr-2"></i>
                  아이템 전송
                </button>
              )}
              {room?.item_deletion_enabled && (
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="w-full bg-red-100 text-red-800 py-2 rounded-lg font-medium hover:bg-red-200 transition-colors cursor-pointer flex items-center justify-center text-sm"
                  type="button"
                >
                  <i className="ri-delete-bin-line mr-2"></i>
                  아이템 삭제
                </button>
              )}
              <button
                onClick={onClose}
                className="w-full bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer"
                type="button"
              >
                닫기
              </button>
            </div>
          )}

          {/* 아이템 전송 모달 (placeholder) */}
          {showTransferModal && (
            <ItemTransferModal
              onClose={() => setShowTransferModal(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Placeholder for ItemTransferModal (implementation not provided)          */
/* -------------------------------------------------------------------------- */

interface ItemTransferModalProps {
  onClose?: () => void;
}

const ItemTransferModal = ({
  onClose,
}: ItemTransferModalProps) => {
  // Simple placeholder – real implementation should handle item transfer logic
  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-40">
      <div className="bg-white rounded-lg p-6 shadow-lg max-w-md w-full">
        <h3 className="text-lg font-semibold mb-4">아이템 전송</h3>
        <p className="text-sm text-gray-600 mb-4">전송 기능은 현재 구현되지 않았습니다.</p>
        <div className="flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-300 text-gray-800 rounded hover:bg-gray-400"
            type="button"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* StoryViewerModal component                                                */
/* -------------------------------------------------------------------------- */

interface StoryViewerModalProps {
  storyPage: any;
  roomId: string;
  participantId: string;
  room: any;
  onClose: () => void;
  onStoryComplete?: () => void;
}

const StoryViewerModal = ({
  storyPage,
  roomId,
  participantId,
  room,
  onClose,
  onStoryComplete,
}: StoryViewerModalProps) => {
  const [currentPage, setCurrentPage] = useState(storyPage);
  const [loading, setLoading] = useState(false);
  const [participantProgress, setParticipantProgress] = useState<any>(null);

  useEffect(() => {
    fetchParticipantProgress();
  }, [currentPage]);

  const fetchParticipantProgress = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_story_progress')
        .select('*')
        .eq('participant_id', participantId)
        .eq('current_page_id', currentPage.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      setParticipantProgress(data);
    } catch (error) {
      console.error('참가자 진행 상황 로드 실패:', error);
    }
  };

  const handleChoiceSelect = async (choice: any) => {
    if (loading) return;

    setLoading(true);
    try {
      // 조건 확인
      if (choice.condition_type !== 'none') {
        const canSelect = await checkChoiceCondition(choice);
        if (!canSelect) {
          alert('이 선택지를 선택할 수 없습니다. 조건을 확인해주세요.');
          setLoading(false);
          return;
        }
      }

      // 반복 가능 여부 확인
      if (!choice.is_repeatable && participantProgress) {
        const { data: existingChoice } = await supabase
          .from('participant_story_progress')
          .select('*')
          .eq('participant_id', participantId)
          .eq('current_page_id', currentPage.id)
          .eq('selected_choice_id', choice.id)
          .single();

        if (existingChoice) {
          alert('이미 선택한 선택지입니다.');
          setLoading(false);
          return;
        }
      }

      // 보상 지급
      if (choice.reward_type !== 'none') {
        await giveReward(choice);
      }

      // 진행 상황 저장
      await saveProgress(choice);

      // 다음 페이지로 이동
      if (choice.next_page_id) {
        const { data: nextPage, error } = await supabase
          .from('story_pages')
          .select(`
            *,
            story_choices!story_choices_page_id_fkey (
              *,
              next_page:story_pages!story_choices_next_page_id_fkey (
                title
              ),
              reward_item:room_items!story_choices_reward_item_id_fkey (
                name,
                image_url
              ),
              reward_skill:room_skills!story_choices_reward_skill_id_fkey (
                name,
                image_url
              )
            )
          `)
          .eq('id', choice.next_page_id)
          .single();

        if (error) throw error;
        setCurrentPage(nextPage);
      } else {
        // 스토리 종료
        if (onStoryComplete) onStoryComplete();
        onClose();
      }
    } catch (error) {
      console.error('선택지 처리 실패:', error);
      alert('선택지 처리에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const checkChoiceCondition = async (choice: any): Promise<boolean> => {
    try {
      switch (choice.condition_type) {
        case 'level':
          // 레벨 조건 확인 (구현 필요)
          return true;
        case 'currency':
          const { data: currencyData } = await supabase
            .from('participant_currency')
            .select('amount')
            .eq('participant_id', participantId)
            .eq('room_id', roomId)
            .single();

          return (currencyData?.amount || 0) >= choice.condition_value;
        case 'item':
          const { data: itemData } = await supabase
            .from('participant_inventory')
            .select('quantity')
            .eq('participant_id', participantId?._id ?? participantId)
            .eq('item_id', choice.condition_item_id)
            .single();

          return (itemData?.quantity || 0) >= choice.condition_value;
        default:
          return true;
      }
    } catch (error) {
      console.error('조건 확인 실패:', error);
      return false;
    }
  };

  const giveReward = async (choice: any) => {
    try {
      switch (choice.reward_type) {
        case 'currency':
          const { data: existingCurrency } = await supabase
            .from('participant_currency')
            .select('amount')
            .eq('participant_id', participantId)
            .eq('room_id', roomId)
            .single();

          if (existingCurrency) {
            await supabase
              .from('participant_currency')
              .update({ amount: existingCurrency.amount + choice.reward_currency_amount })
              .eq('participant_id', participantId)
              .eq('room_id', roomId);
          } else {
            await supabase
              .from('participant_currency')
              .insert({
                participant_id: participantId,
                room_id: roomId,
                amount: choice.reward_currency_amount
              });
          }
          break;
        case 'item':
          const { data: existingItem } = await supabase
            .from('participant_inventory')
            .select('quantity')
            .eq('participant_id', participantId)
            .eq('item_id', choice.reward_item_id)
            .single();

          if (existingItem) {
            await supabase
              .from('participant_inventory')
              .update({ quantity: existingItem.quantity + choice.reward_item_quantity })
              .eq('participant_id', participantId)
              .eq('item_id', choice.reward_item_id);
          } else {
            await supabase
              .from('participant_inventory')
              .insert({
                participant_id: participantId,
                item_id: choice.reward_item_id,
                quantity: choice.reward_item_quantity,
                received_at: new Date().toISOString()
              });
          }
          break;
        case 'skill':
          const { data: existingSkill } = await supabase
            .from('participant_skills')
            .select('experience')
            .eq('participant_id', participantId)
            .eq('skill_id', choice.reward_skill_id)
            .single();

          if (existingSkill) {
            await supabase
              .from('participant_skills')
              .update({ experience: existingSkill.experience + choice.reward_skill_experience })
              .eq('participant_id', participantId)
              .eq('skill_id', choice.reward_skill_id);
          } else {
            await supabase
              .from('participant_skills')
              .insert({
                participant_id: participantId,
                skill_id: choice.reward_skill_id,
                experience: choice.reward_skill_experience,
                level: 1
              });
          }
          break;
      }
    } catch (error) {
      console.error('보상 지급 실패:', error);
      throw error;
    }
  };

  const saveProgress = async (choice: any) => {
    try {
      const progressData = {
        participant_id: participantId,
        room_id: roomId,
        current_page_id: currentPage.id,
        selected_choice_id: choice.id,
        completed_at: new Date().toISOString()
      };

      await supabase
        .from('participant_story_progress')
        .insert(progressData);
    } catch (error) {
      console.error('진행 상황 저장 실패:', error);
      throw error;
    }
  };

  const getRewardText = (choice: any) => {
    switch (choice.reward_type) {
      case 'currency':
        return `💰 ${choice.reward_currency_amount} ${room?.currency_unit || 'G'}`;
      case 'item':
        return `🎁 ${choice.reward_item?.name || '아이템'} x${choice.reward_item_quantity}`;
      case 'skill':
        return `⭐ ${choice.reward_skill?.name || '스킬'} 경험치 +${choice.reward_skill_experience}`;
      default:
        return '';
    }
  };

  const getConditionText = (choice: any) => {
    switch (choice.condition_type) {
      case 'level':
        return `레벨 ${choice.condition_value} 이상`;
      case 'currency':
        return `${choice.condition_value} ${room?.currency_unit || 'G'} 이상`;
      case 'item':
        return `특정 아이템 필요`;
      default:
        return '';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-60 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* 배경 이미지 헤더 */}
        {currentPage.background_image && (
          <div 
            className="h-32 bg-cover bg-center relative"
            style={{ backgroundImage: `url(${currentPage.background_image})` }}
          >
            <div className="absolute inset-0 bg-black/40" />
            <div className="absolute top-4 right-4">
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center text-white hover:text-gray-300 cursor-pointer bg-black/50 rounded-full"
                type="button"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>
            <div className="absolute bottom-4 left-4">
              <h2 className="text-xl font-bold text-white">{currentPage.title}</h2>
            </div>
          </div>
        )}

        <div className="p-6">
          {/* 배경 이미지가 없는 경우 헤더 */}
          {!currentPage.background_image && (
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">{currentPage.title}</h2>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                type="button"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>
          )}

          {/* 스토리 내용 */}
          <div className="mb-6">
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                {currentPage.content}
              </p>
            </div>
          </div>

          {/* 선택지 */}
          {currentPage.story_choices && currentPage.story_choices.length > 0 ? (
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800 mb-3">선택지를 골라주세요:</h3>
              {currentPage.story_choices.map((choice: any, index: number) => (
                <button
                  key={choice.id}
                  onClick={() => handleChoiceSelect(choice)}
                  disabled={loading}
                  className="w-full text-left p-4 border border-gray-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  type="button"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-gray-800 mb-1">
                        {index + 1}. {choice.choice_text}
                      </p>
                      {/* 보상 표시 */}
                      {choice.reward_type !== 'none' && (
                        <p className="text-sm text-green-600 mb-1">
                          보상: {getRewardText(choice)}
                        </p>
                      )}
                      {/* 조건 표시 */}
                      {choice.condition_type !== 'none' && (
                        <p className="text-sm text-orange-600 mb-1">
                          조건: {getConditionText(choice)}
                        </p>
                      )}
                      {/* 다음 페이지 표시 */}
                      {choice.next_page && (
                        <p className="text-sm text-blue-600">
                          → {choice.next_page.title}
                        </p>
                      )}
                      {/* 반복 불가 표시 */}
                      {!choice.is_repeatable && (
                        <p className="text-xs text-gray-500">
                          (한 번만 선택 가능)
                        </p>
                      )}
                    </div>

                    <i className="ri-arrow-right-s-line text-gray-400 ml-2"></i>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-600 mb-4">이야기가 끝났습니다.</p>
              <button
                onClick={onClose}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors cursor-pointer"
                type="button"
              >
                닫기
              </button>
            </div>
          )}

          {loading && (
            <div className="text-center py-4">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-sm text-gray-600">처리 중...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
