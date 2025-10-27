
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { useItemRestriction } from '../../hooks/useItemRestriction';
import ProfileSetup from '../../components/room/ProfileSetup';
import RandomTools from '../../components/room/RandomTools';
import ItemManagerModal from '../../components/room/ItemManagerModal';
import ItemSettingsModal from '../../components/room/ItemSettingsModal';
import ParticipantActionsModal from '../../components/room/ParticipantActionsModal';
import TradeModal from '../../components/room/TradeModal';
import CurrencyManagerModal from '../../components/room/CurrencyManagerModal';
import SkillManagerModal from '../../components/room/SkillManagerModal';
import GachaManagerModal from '../../components/room/GachaManagerModal';
import ItemDecomposeManagerModal from '../../components/room/ItemDecomposeManagerModal';
import StoryViewerModal from '../../components/room/StoryViewerModal';
import ScenarioCard from '../../components/room/ScenarioCard';
import CouponManagerModal from '../../components/room/CouponManagerModal';
import ItemCraftingModal from '../../components/room/ItemCraftingModal';
import ItemCraftingManagerModal from '../../components/room/ItemCraftingManagerModal';
import StoryPlayerWidget from '../../components/room/StoryPlayerWidget';
import EnhancementSystemModal from '../../components/room/EnhancementSystemModal';
import AdvancedInventoryModal from '../../components/room/AdvancedInventoryModal';
import ShopModal from '../../components/room/ShopModal';
import SpecialShopManagerModal from '../../components/room/SpecialShopManagerModal';
import SpecialItemRestrictionsModal from '../../components/room/SpecialItemRestrictionsModal';

// 관리자 전용 UUID (고정값)
const ADMIN_UUID = '00000000-0000-0000-0000-000000000001';

// Message type for chat
interface Message {
  id: string;
  content?: string;
  message?: string;
  created_at: string;
  user_id?: string | null;
  username?: string;
  message_type: 'user' | 'system';
  user_profiles?: {
    nickname: string;
  } | null;
}

// Room type (superset of original definition)
interface Room {
  id: string;
  name: string;
  password: string | null; // ← Fixed type definition
  owner_id: string;
  vice_owner_id?: string;
  vice_owner_ids?: string[]; // 다수 부방장 지원
  show_owner_emoji?: boolean; // 방장 이모지 표시 여부
  show_vice_owner_emoji?: boolean; // 부방장 이모지 표시 여부
  max_participants: number;
  destroy_password?: string | null;
  clear_password?: string | null;
  items_enabled?: boolean;
  next_forced_number?: number | null;
  next_forced_user?: string | null;
  trade_enabled?: boolean;
  item_deletion_enabled?: boolean;
  item_spawn_limit?: number;
  item_spawn_cooldown?: number;
  item_auto_cleanup?: boolean;
  item_cleanup_days?: number;
  item_max_per_user?: number;
  item_transfer_enabled?: boolean;
  item_duplicate_enabled?: boolean;
  item_rarity_system?: boolean;
  // New advanced system flags
  item_leveling_enabled?: boolean;
  equipment_system_enabled?: boolean;
  crafting_system_enabled?: boolean;
  enhancement_system_enabled?: boolean;
  decompose_system_enabled?: boolean;
  achievement_system_enabled?: boolean;
  // 비밀방 관련 필드 추가
  is_private?: boolean;
  private_code?: string;
  // 룰렛 설정 필드 추가
  roulette_min_value?: number;
  roulette_max_value?: number;
  // 화폐 시스템 플래그
  currency_system_enabled?: boolean;
  // 스킬 시스템 플래그
  skill_system_enabled?: boolean;
  // 가챠 시스템 플래그
  gacha_system_enabled?: boolean;
  // 시나리오 시스템 플래그 (added for story feature)
  scenario_system_enabled?: boolean;
  // 쿠폰 시스템 플래그 추가
  coupon_system_enabled?: boolean;
}

// Participant type (superset of original definition)
interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

// Optional ChatMessage type (kept for compatibility)
interface ChatMessage {
  id: string;
  participant_id: string;
  message: string;
  created_at: string;
  participant: {
    nickname: string;
    profile_image: string;
  };
}

// RoomPage component
const RoomPage = (): JSX.Element => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState<string>('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [showProfileSetup, setShowProfileSetup] = useState<boolean>(false);
  const [showRandomTools, setShowRandomTools] = useState<boolean>(false);
  const [userParticipant, setUserParticipant] = useState<Participant | null>(null);
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [isViceOwner, setIsViceOwner] = useState<boolean>(false);
  const [showParticipants, setShowParticipants] = useState<boolean>(false); // 기본값을 false로 변경
  const [showRoomSettings, setShowRoomSettings] = useState<boolean>(false);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [showParticipantActions, setShowParticipantActions] = useState<boolean>(false);
  const [showItemManager, setShowItemManager] = useState<boolean>(false);
  const [showItemSettings, setShowItemSettings] = useState<boolean>(false);
  const [showEnhancementModal, setShowEnhancementModal] = useState<boolean>(false);
  const [showCurrencyManager, setShowCurrencyManager] = useState<boolean>(false);
  const [showSkillManager, setShowSkillManager] = useState<boolean>(false);
  const [showGachaManager, setShowGachaManager] = useState<boolean>(false);
  const [showItemDecomposeManager, setShowItemDecomposeManager] = useState<boolean>(false);
  const [showCouponManager, setShowCouponManager] = useState<boolean>(false);
  const [showItemCrafting, setShowItemCrafting] = useState<boolean>(false);
  const [showItemManagerModal, setShowItemManagerModal] = useState(false);
  const [showEnhancementSystemModal, setShowEnhancementSystemModal] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState<boolean>(false);
  const [showAdvancedInventory, setShowAdvancedInventory] = useState<boolean>(false);
  const [showShopModal, setShowShopModal] = useState<boolean>(false);
  const [showSpecialShopManager, setShowSpecialShopManager] = useState<boolean>(false);
  const [showSpecialItemRestrictions, setShowSpecialItemRestrictions] = useState<boolean>(false);
  const [showItemCraftingManager, setShowItemCraftingManager] = useState<boolean>(false); // new state for manager modal

  // 특수 아이템 제한 훅 사용
  const { checkFeatureAccess, refreshData } = useItemRestriction(roomId!, userParticipant?.id || '');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  // 멀티 뽑기 추가 핸들러 수정
  const handleMultiGachaAdd = () => {
    if (!room?.gacha_system_enabled) {
      alert('뽑기 시스템이 비활성화되어 있습니다.');
      return;
    }
    setShowGachaManager(true);
  };

  const scrollToBottom = (): void => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!user || !roomId || loading) return;

    void fetchRoom();
    void checkParticipant();
    // 기존 fetchScenarios 호출 제거
    // void fetchScenarios();

    // 실시간 메시지 구독 - 더 빠른 업데이트를 위해 개선
    const messageSubscription = supabase
      .channel(`room-messages-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          console.log('Message change:', payload);
          void fetchMessages();
        },
      )
      .subscribe();

    // 실시간 참가자 구독
    const participantSubscription = supabase
      .channel(`participants-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_participants',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          void fetchParticipants();
          void checkEmptyRoom();
        },
      )
      .subscribe();

    // 방 설정 변경 실시간 구독
    const roomSubscription = supabase
      .channel(`room-settings-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        () => {
          void fetchRoom();
        },
      )
      .subscribe();

    return () => {
      messageSubscription.unsubscribe();
      participantSubscription.unsubscribe();
      roomSubscription.unsubscribe();
    };
  }, [user, roomId, loading]);

  const fetchRoom = async (): Promise<void> => {
    if (!roomId) return;

    const { data, error } = await supabase.from('rooms').select('*').eq('id', roomId).single();

    if (error || !data) {
      navigate('/');
      return;
    }

    setRoom(data);
    setIsOwner(user?.id === data.owner_id);
    
    // 다수 부방장 지원 - vice_owner_ids 배열 확인
    const isViceOwnerCheck = data.vice_owner_ids?.includes(user?.id) || user?.id === data.vice_owner_id;
    setIsViceOwner(isViceOwnerCheck);
  };

  const checkParticipant = async (): Promise<void> => {
    if (!user || !roomId) return;

    const { data } = await supabase
      .from('room_participants')
      .select('*')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .single();

    if (data) {
      setUserParticipant(data);
      void fetchMessages();
      void fetchParticipants();
    } else {
      // 모든 사용자(관리자 포함)는 프로필 설정 모달로 진행
      setShowProfileSetup(true);
    }
  };

  const fetchMessages = async (): Promise<void> => {
    if (!roomId) return;

    try {
      const { data: messagesData, error: messagesError } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true });

      if (messagesError) {
        console.error('메시지 로드 실패:', messagesError);
        return;
      }

      const userIds = [
        ...new Set(messagesData?.filter((msg) => msg.user_id).map((msg) => msg.user_id)),
      ];

      let userProfiles: { [key: string]: { nickname: string } } = {};

      if (userIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from('user_profiles')
          .select('id, nickname')
          .in('id', userIds);

        if (!profilesError && profilesData) {
          userProfiles = profilesData.reduce((acc, profile) => {
            acc[profile.id] = { nickname: profile.nickname };
            return acc;
          }, {} as { [key: string]: { nickname: string } });
        }
      }

      const messagesWithProfiles =
        messagesData?.map((message) => ({
          ...message,
          user_profiles: message.user_id ? userProfiles[message.user_id] || null : null,
        })) || [];

      setMessages(messagesWithProfiles);
    } catch (error) {
      console.error('메시지 로드 중 오류:', error);
    }
  };

  const fetchParticipants = async (): Promise<void> => {
    if (!roomId) return;

    const { data, error } = await supabase.from('room_participants').select('*').eq('room_id', roomId);

    if (error) {
      console.error('참가자 로드 실패:', error);
      return;
    }

    setParticipants(data || []);

    if (data && data.length === 0) {
      void checkEmptyRoom();
    }
  };

  const checkEmptyRoom = async (): Promise<void> => {
    if (!roomId) return;

    try {
      const { data: participantsData, error: participantsError } = await supabase
        .from('room_participants')
        .select('id')
        .eq('room_id', roomId);

      if (participantsError) throw participantsError;

      if (!participantsData || participantsData.length === 0) {
        console.log('빈 방 감지, 삭제 진행');

        await supabase.from('item_trades').delete().eq('room_id', roomId);
        await supabase.from('participant_inventory').delete().in('participant_id', []);
        await supabase.from('chat_messages').delete().eq('room_id', roomId);
        await supabase.from('room_items').delete().eq('room_id', roomId);
        await supabase.from('rooms').delete().eq('id', roomId);

        navigate('/');
      }
    } catch (error) {
      console.error('빈 방 삭제 실패:', error);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  // New message sending function
  const sendMessage = async (): Promise<void> => {
    if (!newMessage.trim() || !user || !roomId || !userParticipant) return;

    try {
      const { error } = await supabase.from('chat_messages').insert({
        room_id: roomId,
        user_id: user.id,
        content: newMessage.trim(),
        message_type: 'user',
      });

      if (error) throw error;

      setNewMessage('');
    } catch (error) {
      console.error('메시지 전송 실패:', error);
      alert('메시지 전송에 실패했습니다.');
    }
  };

  // System message helper
  const sendSystemMessage = async (message: string): Promise<void> => {
    if (!roomId) return;

    try {
      const { error } = await supabase.from('chat_messages').insert({
        room_id: roomId,
        content: message,
        message: message, // message 필드도 함께 설정
        message_type: 'system',
        username: 'System',
      });

      if (error) throw error;
    } catch (error) {
      console.error('시스템 메시지 전송 실패:', error);
    }
  };

  // Participant kick function
  const kickUser = async (participantId: string, nickname: string): Promise<void> => {
    if (!isOwner && !isViceOwner) return;

    const confirmed = confirm(`${nickname}님을 강퇴하시겠습니까?`);
    if (!confirmed) return;

    try {
      const { error } = await supabase.from('room_participants').delete().eq('id', participantId);

      if (error) throw error;

      void sendSystemMessage(`👋 ${nickname}님이 강퇴되었습니다.`);
      setShowParticipantActions(false);
      setSelectedParticipant(null);
    } catch (error) {
      console.error('강퇴 실패:', error);
      alert('강퇴에 실패했습니다.');
    }
  };

  // Toggle ban (chat mute) for a participant
  const toggleBan = async (participantId: string, nickname: string, currentBanStatus: boolean): Promise<void> => {
    if (!isOwner && !isViceOwner) return;

    try {
      const { error } = await supabase
        .from('room_participants')
        .update({ is_banned: !currentBanStatus })
        .eq('id', participantId);

      if (error) throw error;

      const action = currentBanStatus ? '해제' : '금지';
      void sendSystemMessage(`🔇 ${nickname}님의 채팅이 ${action}되었습니다.`);
      void fetchParticipants();
    } catch (error) {
      console.error('채팅 금지/해제 실패:', error);
      alert('채팅 금지/해제에 실패했습니다.');
    }
  };

  // Profile completion / update handler
  const handleProfileComplete = async (nickname: string, profileImage: string): Promise<void> => {
    if (!user || !roomId) return;

    // 취소 버튼을 눌렀을 때 (빈 값이 전달됨)
    if (!nickname && !profileImage && userParticipant) {
      setShowProfileSetup(false);
      return;
    }

    try {
      if (userParticipant) {
        // 기존 참가자 프로필 업데이트
        const { error } = await supabase
          .from('room_participants')
          .update({
            nickname,
            profile_image: profileImage,
          })
          .eq('id', userParticipant.id);

        if (error) throw error;

        // 업데이트된 참가자 정보로 상태 업데이트
        const updatedParticipant = {
          ...userParticipant,
          nickname,
          profile_image: profileImage,
        };

        setUserParticipant(updatedParticipant);

        // 참가자 목록에서도 해당 참가자 정보 실시간 업데이트
        setParticipants((prev) =>
          prev.map((p) => (p.id === userParticipant.id ? { ...p, nickname, profile_image: profileImage } : p)),
        );

        void sendSystemMessage(`✏️ ${userParticipant.nickname}님이 프로필을 변경했습니다.`);
      } else {
        // 새 참가자 추가 - 중복 체크 후 처리
        const { data: existingParticipant, error: checkError } = await supabase
          .from('room_participants')
          .select('*')
          .eq('room_id', roomId)
          .eq('user_id', user.id)
          .single();

        if (checkError && checkError.code !== 'PGRST116') {
          // PGRST116은 "no rows returned" 오류로, 정상적인 상황
          throw checkError;
        }

        if (existingParticipant) {
          // 이미 참가자가 존재하는 경우 업데이트
          const { error: updateError } = await supabase
            .from('room_participants')
            .update({
              nickname,
              profile_image: profileImage,
            })
            .eq('id', existingParticipant.id);

          if (updateError) throw updateError;

          const updatedParticipant = {
            ...existingParticipant,
            nickname,
            profile_image: profileImage,
          };

          setUserParticipant(updatedParticipant);

          // 참가자 목록에서도 해당 참가자 정보 실시간 업데이트
          setParticipants((prev) =>
            prev.map((p) => (p.id === existingParticipant.id ? { ...p, nickname, profile_image: profileImage } : p)),
          );

          void sendSystemMessage(`✏️ ${nickname}님이 프로필을 변경했습니다.`);
        } else {
          // 새 참가자 추가
          const { data, error } = await supabase
            .from('room_participants')
            .insert({
              room_id: roomId,
              user_id: user.id,
              nickname,
              profile_image: profileImage,
              is_banned: false,
            })
            .select()
            .single();

          if (error) {
            // 중복 키 오류인 경우 다시 한 번 확인 후 업데이트 시도
            if (error.code === '23505') {
              const { data: retryParticipant, error: retryError } = await supabase
                .from('room_participants')
                .select('*')
                .eq('room_id', roomId)
                .eq('user_id', user.id)
                .single();

              if (retryError) throw retryError;

              const { error: retryUpdateError } = await supabase
                .from('room_participants')
                .update({
                  nickname,
                  profile_image: profileImage,
                })
                .eq('id', retryParticipant.id);

              if (retryUpdateError) throw retryUpdateError;

              const updatedParticipant = {
                ...retryParticipant,
                nickname,
                profile_image: profileImage,
              };

              setUserParticipant(updatedParticipant);

              setParticipants((prev) =>
                prev.map((p) =>
                  p.id === retryParticipant.id ? { ...p, nickname, profile_image: profileImage } : p,
                ),
              );

              void sendSystemMessage(`✏️ ${nickname}님이 프로필을 변경했습니다.`);
            } else {
              throw error;
            }
          } else {
            setUserParticipant(data);
            void fetchParticipants();
            void sendSystemMessage(`👋 ${nickname}님이 방에 참가했습니다.`);
          }
        }
      }

      setShowProfileSetup(false);
    } catch (error) {
      console.error('프로필 설정 실패:', error);
      alert('프로필 설정에 실패했습니다.');
    }
  };

  // 방 설정 업데이트 함수 - 이모지 설정 포함
  const updateRoomSettings = async (settings: {
    name: string;
    password: string | null;
    max_participants: number;
    destroy_password?: string | null;
    clear_password?: string | null;
    items_enabled?: boolean;
    trade_enabled?: boolean;
    trade_max_currency?: number | null;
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
    equipment_system_enabled?: boolean;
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
    // 비밀방 설정 추가
    is_private?: boolean;
    private_code?: string;
    // 룰렛 설정 추가
    roulette_min_value?: number;
    roulette_max_value?: number;
    // 이모지 설정 추가
    show_owner_emoji?: boolean;
    show_vice_owner_emoji?: boolean;
  }): Promise<void> => {
    if (!roomId || (!isOwner && !isViceOwner)) return;

    try {
      console.log('업데이트할 설정:', settings);

      const { error } = await supabase.from('rooms').update(settings).eq('id', roomId);

      if (error) {
        console.error('Supabase 업데이트 오류:', error);
        throw error;
      }

      console.log('방 설정 업데이트 성공');
      await fetchRoom();
      setShowRoomSettings(false);
      setShowItemSettings(false);
      alert('설정이 성공적으로 저장되었습니다!');
    } catch (error) {
      console.error('방 설정 업데이트 실패:', error);
      alert('방 설정 업데이트에 실패했습니다. 오류: ' + (error as Error).message);
    }
  };

  // 부방장 설정 함수 수정 - 다수 부방장 지원
  const handleSetViceOwner = async (participantId: string, participantUserId: string): Promise<void> => {
    if (!isOwner) return;

    try {
      // 현재 부방장 목록 가져오기
      const currentViceOwners = room?.vice_owner_ids || [];
      
      // 이미 부방장인지 확인
      if (currentViceOwners.includes(participantUserId)) {
        alert('이미 부방장으로 설정된 사용자입니다.');
        return;
      }

      // 새로운 부방장 추가
      const updatedViceOwners = [...currentViceOwners, participantUserId];
      
      const { error } = await supabase
        .from('rooms')
        .update({ 
          vice_owner_ids: updatedViceOwners,
          vice_owner_id: participantUserId // 호환성을 위해 마지막 부방장을 기존 필드에도 저장
        })
        .eq('id', roomId!);
        
      if (error) throw error;

      await fetchRoom();
      void sendSystemMessage('🛡️ 새로운 부방장이 지정되었습니다.');
      setShowParticipantActions(false);
      setSelectedParticipant(null);
    } catch (error) {
      console.error('부방장 지정 실패:', error);
      alert('부방장 지정에 실패했습니다.');
    }
  };

  // 부방장 해제 함수 수정 - 특정 부방장만 해제
  const handleRemoveViceOwner = async (participantUserId: string): Promise<void> => {
    if (!isOwner) return;

    try {
      // 현재 부방장 목록에서 해당 사용자 제거
      const currentViceOwners = room?.vice_owner_ids || [];
      const updatedViceOwners = currentViceOwners.filter(id => id !== participantUserId);
      
      // 마지막 부방장을 기존 필드에 저장 (호환성)
      const lastViceOwner = updatedViceOwners.length > 0 ? updatedViceOwners[updatedViceOwners.length - 1] : null;
      
      const { error } = await supabase
        .from('rooms')
        .update({ 
          vice_owner_ids: updatedViceOwners,
          vice_owner_id: lastViceOwner
        })
        .eq('id', roomId!);
        
      if (error) throw error;

      await fetchRoom();
      void sendSystemMessage('🛡️ 부방장이 해제되었습니다.');
      setShowParticipantActions(false);
      setSelectedParticipant(null);
    } catch (error) {
      console.error('부방장 해제 실패:', error);
      alert('부방장 해제에 실패했습니다.');
    }
  };

  // 방 나가기 함수 추가 (already present, kept unchanged)
  const leaveRoom = async (): Promise<void> => {
    if (!user || !roomId || !userParticipant) return;

    const confirmed = confirm('정말로 방을 나가시겠습니까?');
    if (!confirmed) return;

    try {
      // 참가자 정보 삭제
      const { error } = await supabase
        .from('room_participants')
        .delete()
        .eq('id', userParticipant.id);

      if (error) throw error;

      // 시스템 메시지 전송
      void sendSystemMessage(`👋 ${userParticipant.nickname}님이 방을 나갔습니다.`);

      // 홈으로 이동
      navigate('/');
    } catch (error) {
      console.error('방 나가기 실패:', error);
      alert('방 나가기에 실패했습니다.');
    }
  };

  // 강제 프로필 업데이트 함수 추가
  const forceUpdateParticipantProfile = async (participantId: string): Promise<void> => {
    if (!isOwner && !isViceOwner) return;

    try {
      // 해당 참가자의 프로필을 강제로 업데이트하도록 요청
      // 실제로는 해당 참가자에게 프로필 재설정을 요구하는 시스템 메시지를 보냄
      const participant = participants.find(p => p.id === participantId);
      if (participant) {
        void sendSystemMessage(`🔄 ${participant.nickname}님에게 프로필 업데이트가 요청되었습니다.`);
        alert(`${participant.nickname}님에게 프로필 업데이트를 요청했습니다.`);
      }
    } catch (error) {
      console.error('프로필 업데이트 요청 실패:', error);
      alert('프로필 업데이트 요청에 실패했습니다.');
    }
  };

  // executeCommand 함수 추가
  const executeCommand = async (command: string, params?: any): Promise<void> => {
    if (!roomId || !userParticipant) return;

    try {
      switch (command) {
        case 'clear_chat':
          if (room?.clear_password && params?.password !== room.clear_password) {
            alert('기록삭제 비밀번호가 올바르지 않습니다.');
            return;
          }
          
          const { error: clearError } = await supabase
            .from('chat_messages')
            .delete()
            .eq('room_id', roomId);
            
          if (clearError) throw clearError;
          
          void sendSystemMessage('🧹 채팅 기록이 삭제되었습니다.');
          break;
          
        case 'destroy_room':
          if (!isOwner) {
            alert('방장만 방을 삭제할 수 있습니다.');
            return;
          }
          
          if (room?.destroy_password && params?.password !== room.destroy_password) {
            alert('방 폭파 비밀번호가 올바르지 않습니다.');
            return;
          }
          
          const confirmed = confirm('정말로 방을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.');
          if (!confirmed) return;
          
          // 관련 데이터 모두 삭제
          await supabase.from('item_trades').delete().eq('room_id', roomId);
          await supabase.from('participant_inventory').delete().in('participant_id', participants.map(p => p.id));
          await supabase.from('chat_messages').delete().eq('room_id', roomId);
          await supabase.from('room_participants').delete().eq('room_id', roomId);
          await supabase.from('room_items').delete().eq('room_id', roomId);
          await supabase.from('rooms').delete().eq('id', roomId);
          
          navigate('/');
          break;
          
        default:
          console.warn('알 수 없는 명령어:', command);
      }
    } catch (error) {
      console.error('명령어 실행 실패:', error);
      alert('명령어 실행에 실패했습니다.');
    }
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ... existing modals ... */}

      {/* 특수 아이템 제한 관리 모달 */}
      {showSpecialItemRestrictions && (isOwner || isViceOwner) && (
        <SpecialItemRestrictionsModal
          roomId={roomId!}
          onClose={() => setShowSpecialItemRestrictions(false)}
        />
      )}

      {/* 특수 상점 관리 모달 */}
      {showSpecialShopManager && (isOwner || isViceOwner) && (
        <SpecialShopManagerModal
          roomId={roomId!}
          room={room}
          participants={participants}
          onClose={() => setShowSpecialShopManager(false)}
        />
      )}

      {/* 특수 상점 관리 모달 */}
      {showSpecialShopManager && (isOwner || isViceOwner) && (
        <SpecialShopManagerModal
          roomId={roomId!}
          room={room}
          participants={participants}
          onClose={() => setShowSpecialShopManager(false)}
        />
      )}

      {/* ... existing modals ... */}

      {showProfileSetup && (
        <ProfileSetup
          onComplete={handleProfileComplete}
          initialNickname={userParticipant?.nickname}
          initialProfileImage={userParticipant?.profile_image}
          isUpdate={!!userParticipant}
          participantId={userParticipant?.id}
        />
      )}

      {showRandomTools && (
        <RandomTools
          participants={participants}
          room={room}
          user={user}
          onSendSystemMessage={sendSystemMessage}
          onClose={() => setShowRandomTools(false)}
          onExecuteCommand={executeCommand}
        />
      )}

      {/* 스킬 관리 모달 */}
      {showSkillManager && (isOwner || isViceOwner) && room?.skill_system_enabled && (
        <SkillManagerModal
          roomId={roomId!}
          participants={participants}
          onClose={() => setShowSkillManager(false)}
        />
      )}

      {/* 가챠 관리 모달 */}
      {showGachaManager && (isOwner || isViceOwner) && room?.gacha_system_enabled && (
        <GachaManagerModal
          roomId={roomId!}
          participants={participants}
          onClose={() => setShowGachaManager(false)}
        />
      )}

      {/* 쿠폰 관리 모달 */}
      {showCouponManager && (isOwner || isViceOwner) && room?.coupon_system_enabled && (
        <CouponManagerModal
          roomId={roomId!}
          room={room}
          participants={participants}
          onClose={() => setShowCouponManager(false)}
        />
      )}

      {/* 아이템 분해 관리 모달 */}
      {showItemDecomposeManager && (isOwner || isViceOwner) && room?.decompose_system_enabled && (
        <ItemDecomposeManagerModal
          roomId={roomId!}
          onClose={() => setShowItemDecomposeManager(false)}
        />
      )}

      {/* 아이템 조합 모달 */}
      {showItemCrafting && userParticipant && room?.items_enabled && room?.crafting_system_enabled && (
        <ItemCraftingModal
          roomId={roomId!}
          participantId={userParticipant.id}
          onClose={() => setShowItemCrafting(false)}
          onCraftingComplete={() => {
            // 조합 완료 후 필요한 업데이트 작업
            void fetchParticipants();
          }}
        />
      )}

      {/* 제조 관리 모달 */}
      {showItemCraftingManager && (
        <ItemCraftingManagerModal
          roomId={roomId}
          onClose={() => setShowItemCraftingManager(false)}
        />
      )}

      {/* 아이템 관리 모달 */}
      {showItemManager && (isOwner || isViceOwner) && room?.items_enabled && (
        <ItemManagerModal
          roomId={roomId!}
          participants={participants}
          onClose={() => setShowItemManager(false)}
          onShowEnhancementModal={() => {
            setShowItemManager(false);
            setShowEnhancementModal(true);
          }}
          onShowItemDecomposeManager={() => {
            // 분해 관리 모달 표시 로직
          }}
        />
      )}

      {/* 강화 시스템 모달 */}
      {showEnhancementSystemModal && (
        <EnhancementSystemModal
          roomId={roomId}
          onClose={() => setShowEnhancementSystemModal(false)}
        />
      )}

      {/* 아이템 관리 모달 */}
      {showItemManagerModal && (
        <ItemManagerModal
          roomId={roomId}
          participants={participants}
          onClose={() => setShowItemManagerModal(false)}
          onShowEnhancementModal={() => {
            setShowItemManagerModal(false);
            setShowEnhancementSystemModal(true);
          }}
          onShowItemDecomposeManager={() => {
            // 분해 관리 모달 표시 로직
          }}
        />
      )}

      {/* 화폐 관리 모달 */}
      {showCurrencyManager && (
        <CurrencyManagerModal
          roomId={roomId!}
          room={room}
          participants={participants}
          onClose={() => setShowCurrencyManager(false)}
          onUpdateRoom={(updatedRoom) => {
            // 방 정보 업데이트
            setRoom(updatedRoom);
            setShowCurrencyManager(false);
          }}
        />
      )}

      {/* 참가자 액션 모달 */}
      {showParticipantActions && selectedParticipant && (
        <ParticipantActionsModal
          participant={selectedParticipant}
          onKick={() => kickUser(selectedParticipant.id, selectedParticipant.nickname)}
          onToggleBan={() =>
            toggleBan(selectedParticipant.id, selectedParticipant.nickname, selectedParticipant.is_banned)
          }
          onForceProfileUpdate={forceUpdateParticipantProfile}
          onSetViceOwner={() => handleSetViceOwner(selectedParticipant.id, selectedParticipant.user_id)}
          onRemoveViceOwner={() => handleRemoveViceOwner(selectedParticipant.user_id)}
          onClose={() => {
            setShowParticipantActions(false);
            setSelectedParticipant(null);
          }}
          room={room}
          roomId={roomId!}
          participants={participants}
          currentUser={user}
          isOwner={isOwner}
          isViceOwner={isViceOwner}
        />
      )}

      {/* 방 설정 모달 */}
      {showRoomSettings && (isOwner || isViceOwner) && (
        <RoomSettingsModal
          room={room}
          onUpdate={updateRoomSettings}
          onClose={() => setShowRoomSettings(false)}
          isViceOwner={isViceOwner}
        />
      )}

      {/* 아이템 설정 모달 */}
      {showItemSettings && (isOwner || isViceOwner) && room?.items_enabled && (
        <ItemSettingsModal
          room={room}
          onUpdate={updateRoomSettings}
          onClose={() => setShowItemSettings(false)}
        />
      )}

      {/* 고급 인벤토리 모달 */}
      {showAdvancedInventory && (
        <AdvancedInventoryModal
          roomId={roomId!}
          participants={participants}
          onClose={() => setShowAdvancedInventory(false)}
        />
      )}

      <div className="flex h-screen">
        {/* 채팅 영역 - 모바일 반응형 개선 */}
        <div className={`flex-1 flex flex-col transition-all duration-300 ${showParticipants ? 'mr-80' : 'mr-0'}`}>
          {/* 헤더 - 모바일 최적화 */}
          <div className="bg-white border-b border-gray-200 p-3 md:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 md:space-x-4 min-w-0 flex-1">
                <button
                  onClick={() => navigate('/')}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer flex-shrink-0"
                  type="button"
                >
                  <i className="ri-arrow-left-line text-xl"></i>
                </button>
                <button
                  onClick={handleRefresh}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  title="새로고침"
                  type="button"
                >
                  <i className="ri-refresh-line text-xl"></i>
                </button>
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg md:text-xl font-bold truncate">{room?.name}</h1>
                  <p className="text-xs md:text-sm text-gray-500">
                    참가자 {participants.length}/{room?.max_participants || 50}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-1 md:space-x-2 flex-shrink-0">
                {/* 관리자 기능 버튼들 */}
                {(isOwner || isViceOwner) && (
                  <div className="flex gap-2">
                    {/* 제조 관리 */}
                    {room?.items_enabled && room?.crafting_system_enabled && (
                      <button
                        onClick={() => setShowItemCraftingManager(true)}
                        className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                        title="제조 관리"
                      >
                        <i className="ri-hammer-line text-lg"></i>
                      </button>
                    )}

                    {/* 분해 관리 */}
                    {room?.items_enabled && room?.decompose_system_enabled && (
                      <button
                        onClick={() => setShowItemDecomposeManager(true)}
                        className="p-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                        title="분해 관리"
                      >
                        <i className="ri-scissors-line text-lg"></i>
                      </button>
                    )}
                  </div>
                )}

                {/* 기존 특수 아이템 제한 관리 버튼 */}
                {(isOwner || isViceOwner) && (
                  <button
                    onClick={() => setShowSpecialItemRestrictions(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg cursor-pointer"
                    title="특수 아이템 제한 관리"
                    type="button"
                  >
                    <i className="ri-shield-keyhole-line text-lg md:text-xl"></i>
                  </button>
                )}

                {/* 특수 상점 관리 버튼 */}
                {(isOwner || isViceOwner) && (room?.currency_system_enabled || room?.skill_system_enabled) && (
                  <button
                    onClick={() => setShowSpecialShopManager(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg cursor-pointer"
                    title="특수 상점 관리"
                    type="button"
                  >
                    <i className="ri-store-2-line text-lg md:text-xl"></i>
                  </button>
                )}

                {/* ... other existing buttons ... */}
                {(isOwner || isViceOwner) && room?.skill_system_enabled && (
                  <button
                    onClick={() => setShowSkillManager(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg cursor-pointer"
                    title="스킬 관리"
                    type="button"
                  >
                    <i className="ri-magic-line text-lg md:text-xl"></i>
                  </button>
                )}
                {/* 가챠 관리 버튼 */}
                {(isOwner || isViceOwner) && room?.gacha_system_enabled && (
                  <button
                    onClick={() => setShowGachaManager(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg cursor-pointer"
                    title="뽑기 관리"
                    type="button"
                  >
                    <i className="ri-treasure-map-line text-lg md:text-xl"></i>
                  </button>
                )}
                {/* 쿠폰 관리 버튼 */}
                {(isOwner || isViceOwner) && room?.coupon_system_enabled && (
                  <button
                    onClick={() => setShowCouponManager(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-500 hover-bg-gray-100 rounded-lg cursor-pointer"
                    title="쿠폰 관리"
                    type="button"
                  >
                    <i className="ri-coupon-line text-lg md:text-xl"></i>
                  </button>
                )}
                {/* 아이템 관리 버튼 */}
                {(isOwner || isViceOwner) && room?.items_enabled && (
                  <button
                    onClick={() => setShowItemManager(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-700 hover-bg-gray-100 rounded-lg cursor-pointer"
                    title="아이템 관리"
                    type="button"
                  >
                    <i className="ri-box-3-line text-lg md:text-xl"></i>
                  </button>
                )}
                {/* 화폐 관리 버튼 */}
                {(isOwner || isViceOwner) && room?.currency_system_enabled && (
                  <button
                    onClick={() => setShowCurrencyManager(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover-text-gray-700 hover-bg-gray-100 rounded-lg cursor-pointer"
                    title="화폐 관리"
                    type="button"
                  >
                    <i className="ri-coins-line text-lg md:text-xl"></i>
                  </button>
                )}
                {/* 아이템 설정 버튼 */}
                {(isOwner || isViceOwner) && room?.items_enabled && (
                  <button
                    onClick={() => setShowItemSettings(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-5

                hover:text-gray-700 hover:bg-gray-100 rounded-lg cursor-pointer"
                    title="아이템 설정"
                    type="button"
                  >
                    <i className="ri-settings-3-line text-lg md:text-xl"></i>
                  </button>
                )}
                {/* 방 설정 버튼 */}
                {(isOwner || isViceOwner) && (
                  <button
                    onClick={() => setShowRoomSettings(true)}
                    className="w-8 h-8 flex items-center justify-center text-gray-500 hover-text-gray-700 hover-bg-gray-100 rounded-lg cursor-pointer"
                    title="방 설정"
                    type="button"
                  >
                    <i className="ri-home-line text-lg md:text-xl"></i>
                  </button>
                )}
                <button
                  onClick={() => setShowParticipants(!showParticipants)}
                  className="w-8 h-8 flex items-center justify-center text-gray-500 hover-text-gray-700 hover-bg-gray-100 rounded-lg cursor-pointer"
                  type="button"
                >
                  <i className={`ri-${showParticipants ? 'close' : 'user'}-line text-lg md:text-xl`}></i>
                </button>
              </div>
            </div>
          </div>

          {/* 메시지 목록 - 모바일 최적화 */}
          <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-3 md:space-y-4">
            {messages.map((message) => (
              <div key={message.id}>
                {message.message_type === 'system' ? (
                  <div className="text-center">
                    <span className="inline-block bg-blue-100 text-blue-800 px-3 md:px-4 py-1 md:py-2 rounded-full text-xs md:text-sm font-medium">
                      {message.content}
                    </span>
                  </div>
                ) : (
                  <div className={`flex ${message.user_id === user?.id ? 'justify-end' : 'justify-start'}`}>
                    {/* 상대방 메시지일 때 프로필 사진 표시 */}
                    {message.user_id !== user?.id && (
                      <div className="flex items-end space-x-2 mr-2">
                        <img
                          src={
                            participants.find((p) => p.user_id === message.user_id)?.profile_image ||
                            'https://readdy.ai/api/search-image?query=cute%20colorful%20cartoon%20avatar%20character%20profile%20picture%20with%20simple%20background%20friendly%20smiling%20face%20round%20circle%20shape%20modern%20minimalist%20design&width=40&height=40&seq=default-profile&orientation=squarish'
                          }
                          alt="프로필"
                          className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                        />
                      </div>
                    )}
                    <div
                      className={`max-w-xs md:max-w-md px-3 md:px-4 py-2 rounded-lg text-sm md:text-base ${
                        message.user_id === user?.id ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200'
                      }`}
                    >
                      {message.user_id !== user?.id && (
                        <p className="text-xs text-gray-500">
                          {message.user_profiles?.nickname || message.username || '알 수 없음'}
                        </p>
                      )}
                      <p>{message.content || message.message}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* 메시지 입력 - 모바일 최적화 */}
          {userParticipant && (
            <div className="border-t border-gray-200 p-3 md:p-4">
              <div className="flex items-end space-x-2">
                {/* 도구 메뉴 */}
                {showToolsMenu && (
                  <div className="absolute bottom-16 left-4 bg-white rounded-lg shadow-xl border border-gray-200 p-2 z-40">
                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowRandomTools(true);
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                        type="button"
                      >
                        <i className="ri-dice-line"></i>
                        <span>랜덤 도구</span>
                      </button>

                      <div className="border-t border-gray-200 my-1"></div>

                      <div className="px-3 py-1">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">아이템</p>
                      </div>

                      <button
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowAdvancedInventory(true);
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                        type="button"
                      >
                        <i className="ri-treasure-map-line"></i>
                        <span>인벤토리</span>
                      </button>

                      {/* 강화 기능 - 특수 아이템 제한 확인 */}
                      {room?.enhancement_system_enabled && (() => {
                        const accessResult = checkFeatureAccess('item_enhancement');
                        if (!accessResult.allowed) {
                          return (
                            <div className="w-full px-3 py-2 text-sm text-gray-400 rounded flex items-center space-x-2">
                              <i className="ri-magic-line"></i>
                              <span>강화 (제한됨)</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            onClick={() => {
                              setShowToolsMenu(false);
                              setShowEnhancementSystemModal(true);
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                            type="button"
                          >
                            <i className="ri-magic-line"></i>
                            <span>강화</span>
                          </button>
                        );
                      })()}

                      {/* 아이템 조합 기능 - 특수 아이템 제한 확인 */}
                      {room?.crafting_system_enabled && (() => {
                        const accessResult = checkFeatureAccess('item_crafting');
                        if (!accessResult.allowed) {
                          return (
                            <div className="w-full px-3 py-2 text-sm text-gray-400 rounded flex items-center space-x-2">
                              <i className="ri-tools-line"></i>
                              <span>제조&분배 (제한됨)</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            onClick={() => {
                              setShowToolsMenu(false);
                              setShowItemCrafting(true);
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                            type="button"
                          >
                            <i className="ri-tools-line"></i>
                            <span>제조&분배</span>
                          </button>
                        );
                      })()}

                      {/* 분해 기능 - 특수 아이템 제한 확인 */}
                      {room?.decompose_system_enabled && (() => {
                        const accessResult = checkFeatureAccess('item_decompose');
                        if (!accessResult.allowed) {
                          return (
                            <div className="w-full px-3 py-2 text-sm text-gray-400 rounded flex items-center space-x-2">
                              <i className="ri-scissors-line"></i>
                              <span>분해 (제한됨)</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            onClick={() => {
                              setShowToolsMenu(false);
                              // 분해 모달 표시 로직 추가 필요
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                            type="button"
                          >
                            <i className="ri-scissors-line"></i>
                            <span>분해</span>
                          </button>
                        );
                      })()}

                      {/* 상점 기능 - 특수 아이템 제한 확인 */}
                      {(() => {
                        const accessResult = checkFeatureAccess('shop_access');
                        if (!accessResult.allowed) {
                          return (
                            <div className="w-full px-3 py-2 text-sm text-gray-400 rounded flex items-center space-x-2">
                              <i className="ri-store-line"></i>
                              <span>상점 (제한됨)</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            onClick={() => {
                              setShowToolsMenu(false);
                              // 상점 모달 표시 로직 추가 필요
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                            type="button"
                          >
                            <i className="ri-store-line"></i>
                            <span>상점</span>
                          </button>
                        );
                      })()}

                      {/* 거래 기능 - 특수 아이템 제한 확인 */}
                      {room?.trade_enabled && (() => {
                        const accessResult = checkFeatureAccess('item_trade');
                        if (!accessResult.allowed) {
                          return (
                            <div className="w-full px-3 py-2 text-sm text-gray-400 rounded flex items-center space-x-2">
                              <i className="ri-exchange-line"></i>
                              <span>거래 (제한됨)</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            onClick={() => {
                              setShowToolsMenu(false);
                              // 거래 모달 표시 로직 추가 필요
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover-bg-gray-100 rounded flex items-center space-x-2"
                            type="button"
                          >
                            <i className="ri-exchange-line"></i>
                            <span>거래</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setShowRandomTools(true)}
                  className="w-8 h-8 flex items-center justify-center text-gray-500 hover-text-gray-700 hover-bg-gray-100 rounded-lg cursor-pointer flex-shrink-0"
                  title="도구"
                  type="button"
                >
                  <i className="ri-add-line text-lg md:text-xl"></i>
                </button>

                {/* 새로운 스토리 플레이어 위젯 */}
                <StoryPlayerWidget
                  roomId={roomId!}
                  room={room}
                  userParticipant={userParticipant}
                  className="flex-shrink-0"
                />

                <div className="flex-1">
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder={userParticipant.is_banned ? '채팅이 금지되었습니다.' : '메시지를 입력하세요...'}
                    disabled={userParticipant.is_banned}
                    className="w-full px-3 md:px-4 py-2 border border-gray-300 rounded-lg resize-none focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-sm md:text-base"
                    rows={2}
                  />
                </div>
                <button
                  onClick={sendMessage}
                  disabled={!newMessage.trim() || userParticipant.is_banned}
                  className="bg-blue-600 text-white px-4 md:px-6 py-2 rounded-lg hover-bg-blue-700 disabled-bg-gray-300 disabled-cursor-not-allowed whitespace-nowrap cursor-pointer text-sm md:text-base flex-shrink-0"
                  type="button"
                >
                  전송
                </button>
              </div>
            </div>
          )}

          {/* 기존 스토리 관련 모달들 제거 */}
        </div>

        {/* 참가자 목록 - 모바일 반응형 개선 */}
        <div
          className={`fixed md:fixed top-0 right-0 h-full w-full md:w-80 bg-white border-l border-gray-200 transform transition-transform duration-300 z-10 ${
            showParticipants ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="p-3 md:p-4 border-b border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium text-sm md:text-base">참가자 목록</h3>
              <button
                onClick={() => setShowParticipants(false)}
                className="w-6 h-6 flex items-center justify-center text-gray-400 hover-text-gray-600 cursor-pointer"
                type="button"
              >
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>
            <p className="text-xs md:text-sm text-gray-500">
              {participants.length}/{room?.max_participants || 50}명
            </p>
          </div>

          {/* Participants List */}
          <div className="bg-white rounded-lg shadow-sm border p-4">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center">
              <i className="ri-group-line mr-2"></i>참가자 ({participants.length})
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {participants.map((participant) => {
                // 방장 여부 확인
                const isParticipantOwner = participant.user_id === room?.owner_id;
                // 부방장 여부 확인 (다수 부방장 지원)
                const isParticipantViceOwner = room?.vice_owner_ids?.includes(participant.user_id) || 
                                               participant.user_id === room?.vice_owner_id;
                
                return (
                  <div
                    key={participant.id}
                    className={`flex items-center space-x-3 p-2 rounded-lg transition-colors ${
                      participant.user_id === user?.id
                        ? 'bg-blue-50 border border-blue-200 cursor-pointer hover-bg-blue-100'
                        : 'hover-bg-gray-50'
                    }`}
                    onClick={() => {
                      if (participant.user_id === user?.id) {
                        setShowProfileSetup(true);
                      }
                    }}
                  >
                    <img
                      src={participant.profile_image || '/default-avatar.png'}
                      alt={participant.nickname}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 flex items-center">
                        {participant.nickname}
                        {participant.user_id === user?.id && <span className="text-xs text-blue-600 ml-1">(나)</span>}
                        {/* 방장 이모지 표시 */}
                        {isParticipantOwner && room?.show_owner_emoji && (
                          <span className="ml-2 text-yellow-500" title="방장">👑</span>
                        )}
                        {/* 부방장 이모지 표시 */}
                        {isParticipantViceOwner && room?.show_vice_owner_emoji && (
                          <span className="ml-2 text-blue-500" title="부방장">🛡️</span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500">모험가</div>
                      {/* 아이템 개수 표시 - 클릭 가능하게 수정 */}
                      {room?.items_enabled && (
                        <span
                          className="inline-block bg-purple-100 text-purple-700 px-2 py-1 rounded-full text-xs font-medium cursor-pointer hover-bg-purple-200 transition-colors"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (room?.items_enabled) {
                              setSelectedParticipant(participant);
                              setShowParticipantActions(true);
                            }
                          }}
                          title="인벤토리 보기"
                        >
                          1개 아이템
                        </span>
                      )}
                    </div>
                    {participant.user_id !== user?.id && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedParticipant(participant);
                          setShowParticipantActions(true);
                        }}
                        className="text-gray-400 hover-text-gray-600 p-1"
                        type="button"
                      >
                        <i className="ri-more-line"></i>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 방 나가기 버튼 - 더 눈에 띄게 개선 */}
          {userParticipant && (
            <div className="p-3 md:p-4 border-t border-gray-200 space-y-2">
              <button
                onClick={() => setShowProfileSetup(true)}
                className="w-full bg-blue-600 text-white py-2 md:py-3 rounded-lg font-medium hover-bg-blue-700 cursor-pointer whitespace-nowrap text-sm md:text-base flex items-center justify-center"
                type="button"
              >
                <i className="ri-user-settings-line mr-2"></i>프로필 수정
              </button>
              <button
                onClick={leaveRoom}
                className="w-full bg-red-600 text-white py-2 md:py-3 rounded-lg font-medium hover-bg-red-700 cursor-pointer whitespace-nowrap text-sm md:text-base flex items-center justify-center"
                type="button"
              >
                <i className="ri-logout-box-line mr-2"></i>방 나가기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 인터페이스와 모달 컴포넌트 정의
interface RoomSettingsModalProps {
  room: Room | null;
  onUpdate: (settings: any) => void;
  onClose: () => void;
  isViceOwner?: boolean;
}

// 방 설정 모달 - 이모지 설정 포함
const RoomSettingsModal = ({
  room,
  onUpdate,
  onClose,
  isViceOwner = false,
}: RoomSettingsModalProps) => {
  const [roomName, setRoomName] = useState(room?.name || '');
  const [roomPassword, setRoomPassword] = useState(room?.password || '');
  const [maxParticipants, setMaxParticipants] = useState(room?.max_participants || 50);
  const [destroyPassword, setDestroyPassword] = useState(room?.destroy_password || '');
  const [clearPassword, setClearPassword] = useState(room?.clear_password || '');

  // 아이템 시스템 설정 추가
  const [itemsEnabled, setItemsEnabled] = useState(room?.items_enabled || false);

  // 비밀방 설정 추가
  const [isPrivate, setIsPrivate] = useState(room?.is_private || false);
  const [privateCode, setPrivateCode] = useState(room?.private_code || '');

  // 룰렛 설정 추가
  const [rouletteMinValue, setRouletteMinValue] = useState(room?.roulette_min_value?.toString() || '1');
  const [rouletteMaxValue, setRouletteMaxValue] = useState(room?.roulette_max_value?.toString() || '100');

  // 이모지 설정 추가
  const [showOwnerEmoji, setShowOwnerEmoji] = useState(room?.show_owner_emoji ?? true);
  const [showViceOwnerEmoji, setShowViceOwnerEmoji] = useState(room?.show_vice_owner_emoji ?? true);

  // 비밀방으로 설정할 때 자동으로 코드 생성
  const generatePrivateCode = () => {
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    setPrivateCode(code);
  };

  // 비밀방 체크박스 변경 시 코드 생성
  const handlePrivateChange = (checked: boolean) => {
    setIsPrivate(checked);
    if (checked && !privateCode) {
      generatePrivateCode();
    }
  };

  if (!room) return null;

  const handleSubmit = () => {
    if (!roomName.trim()) {
      alert('방 이름을 입력해주세요.');
      return;
    }

    // 룰렛 값 검증
    const minVal = parseInt(rouletteMinValue) || 1;
    const maxVal = parseInt(rouletteMaxValue) || 100;

    if (minVal >= maxVal) {
      alert('룰렛 최솟값은 최댓값보다 작아야 합니다.');
      return;
    }

    onUpdate({
      name: roomName.trim(),
      password: roomPassword.trim() || null,
      max_participants: maxParticipants,
      destroy_password: isViceOwner ? room.destroy_password : destroyPassword.trim() || null,
      clear_password: clearPassword.trim() || null,
      // 아이템 시스템 설정 포함
      items_enabled: itemsEnabled,
      // 기존 아이템 관련 설정 유지 (아이템이 비활성화되면 관련 기능들도 자동으로 비활성화)
      trade_enabled: itemsEnabled ? room.trade_enabled : false,
      item_deletion_enabled: itemsEnabled ? room.item_deletion_enabled : false,
      item_spawn_limit: room.item_spawn_limit,
      item_spawn_cooldown: room.item_spawn_cooldown,
      item_auto_cleanup: itemsEnabled ? room.item_auto_cleanup : false,
      item_cleanup_days: room.item_cleanup_days,
      item_max_per_user: room.item_max_per_user,
      item_transfer_enabled: itemsEnabled ? room.item_transfer_enabled : false,
      item_duplicate_enabled: itemsEnabled ? room.item_duplicate_enabled : false,
      item_rarity_system: itemsEnabled ? room.item_rarity_system : false,
      // 고급 시스템들도 아이템이 비활성화되면 자동으로 비활성화
      item_leveling_enabled: itemsEnabled ? room.item_leveling_enabled : false,
      equipment_system_enabled: itemsEnabled ? room.equipment_system_enabled : false,
      crafting_system_enabled: itemsEnabled ? room.crafting_system_enabled : false,
      enhancement_system_enabled: itemsEnabled ? room.enhancement_system_enabled : false,
      decompose_system_enabled: itemsEnabled ? room.decompose_system_enabled : false,
      achievement_system_enabled: itemsEnabled ? room.achievement_system_enabled : false,
      // 비밀방 설정 포함
      is_private: isPrivate,
      private_code: isPrivate ? privateCode : null,
      // 룰렛 설정 포함
      roulette_min_value: minVal,
      roulette_max_value: maxVal,
      // 이모지 설정 포함
      show_owner_emoji: showOwnerEmoji,
      show_vice_owner_emoji: showViceOwnerEmoji,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-4 md:p-6 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 md:mb-6">
          <h2 className="text-lg md:text-xl font-bold">방 설정</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover-text-gray-600 cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">방 이름</label>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm md:text-base"
              maxLength={50}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">방 비밀번호 (선택사항)</label>
            <input
              type="password"
              value={roomPassword}
              onChange={(e) => setRoomPassword(e.target.value)}
              placeholder="비밀번호 없음"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm md:text-base"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">최대 참가자 수</label>
            <input
              type="number"
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(parseInt(e.target.value) || 50)}
              min="2"
              max="100"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm md:text-base"
            />
          </div>

          {/* 이모지 표시 설정 추가 */}
          <div className="border-t pt-4">
            <label className="block text-sm font-medium mb-3">👑 방장/부방장 이모지 설정</label>
            <div className="space-y-3">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="showOwnerEmoji"
                  checked={showOwnerEmoji}
                  onChange={(e) => setShowOwnerEmoji(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus-ring-blue-500 border-gray-300 rounded cursor-pointer"
                />
                <label htmlFor="showOwnerEmoji" className="ml-2 block text-sm cursor-pointer">
                  👑 방장 이모지 표시
                </label>
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="showViceOwnerEmoji"
                  checked={showViceOwnerEmoji}
                  onChange={(e) => setShowViceOwnerEmoji(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus-ring-blue-500 border-gray-300 rounded cursor-pointer"
                />
                <label htmlFor="showViceOwnerEmoji" className="ml-2 block text-sm cursor-pointer">
                  🛡️ 부방장 이모지 표시
                </label>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              참가자 목록에서 방장과 부방장 옆에 이모지를 표시할지 설정합니다
            </p>
          </div>

          {/* 비밀방 설정 추가 */}
          <div className="border-t pt-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="isPrivate"
                checked={isPrivate}
                onChange={(e) => handlePrivateChange(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus-ring-blue-500 border-gray-300 rounded cursor-pointer"
              />
              <label htmlFor="isPrivate" className="ml-2 block text-sm font-medium cursor-pointer">
                🔒 비밀방으로 설정
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              비밀방으로 설정하면 방 목록에 표시되지 않으며, 코드로만 접근할 수 있습니다
            </p>

            {isPrivate && (
              <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-blue-800">방 코드</label>
                  <button onClick={generatePrivateCode} className="text-xs text-blue-600 hover-text-blue-800 cursor-pointer" type="button">
                    새 코드 생성
                  </button>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={privateCode}
                    readOnly
                    className="flex-1 px-3 py-2 border border-blue-300 rounded-lg bg-gray-50 text-sm font-mono cursor-not-allowed"
                    placeholder="자동 생성된 코드"
                  />
                  <button
                    onClick={() => navigator.clipboard.writeText(privateCode)}
                    className="px-3 py-2 bg-blue-600 text-white rounded-lg hover-bg-blue-700 transition-colors cursor-pointer text-xs"
                    type="button"
                    title="코드 복사"
                  >
                    <i className="ri-file-copy-line"></i>
                  </button>
                </div>
                <p className="text-xs text-blue-700 mt-2">
                  ✅ 이 코드를 검색창에 입력하면 방에 접근할 수 있습니다
                </p>
              </div>
            )}
          </div>

          {/* 룰렛 설정 추가 */}
          <div className="border-t pt-4">
            <label className="block text-sm font-medium mb-3">🎲 룰렛 기본 설정</label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-600 mb-1">최솟값</label>
                <input
                  type="number"
                  value={rouletteMinValue}
                  onChange={(e) => setRouletteMinValue(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm"
                  placeholder="1"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">최댓값</label>
                <input
                  type="number"
                  value={rouletteMaxValue}
                  onChange={(e) => setRouletteMaxValue(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm"
                  placeholder="100"
                />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              방 참가자들이 룰렛을 사용할 때 기본으로 설정되는 값입니다
            </p>
          </div>

          {/* 아이템 시스템 활성화 설정 */}
          <div className="border-t pt-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="itemsEnabled"
                checked={itemsEnabled}
                onChange={(e) => setItemsEnabled(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus-ring-blue-500 border-gray-300 rounded cursor-pointer"
              />
              <label htmlFor="itemsEnabled" className="ml-2 block text-sm font-medium cursor-pointer">
                📦 아이템 시스템 활성화
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              아이템 시스템을 활성화하면 참가자들이 아이템을 획득하고 관리할 수 있습니다
            </p>
            {itemsEnabled && (
              <div className="mt-2 p-3 bg-blue-50 rounded-lg">
                <p className="text-xs text-blue-700">
                  ✅ 아이템 시스템이 활성화됩니다. 세부 설정은 별도의 아이템 설정에서 변경할 수 있습니다.
                </p>
              </div>
            )}
          </div>

          {!isViceOwner && (
            <div>
              <label className="block text-sm font-medium mb-2">방 폭파 비밀번호 (선택사항)</label>
              <input
                type="password"
                value={destroyPassword}
                onChange={(e) => setDestroyPassword(e.target.value)}
                placeholder="설정하지 않음"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm md:text-base"
              />
              <p className="text-xs text-gray-500 mt-1">
                명령어 탭에서 방을 삭제할 때 사용
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-2">기록삭제 비밀번호 (선택사항)</label>
            <input
              type="password"
              value={clearPassword}
              onChange={(e) => setClearPassword(e.target.value)}
              placeholder="설정하지 않음"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus-outline-none focus-border-blue-500 text-sm md:text-base"
            />
            <p className="text-xs text-gray-500 mt-1">
              명령어 탭에서 챗팅 기록을 삭제할 때 사용
            </p>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={handleSubmit}
            className="flex-1 bg-blue-600 text-white py-2 md:py-3 rounded-lg font-medium hover-bg-blue-700 transition-colors cursor-pointer whitespace-nowrap text-sm md:text-base"
            type="button"
          >
            설정 저장
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-gray-500 text-white py-2 md:py-3 rounded-lg font-medium hover-bg-gray-600 transition-colors cursor-pointer whitespace-nowrap text-sm md:text-base"
            type="button"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  );
};

export default RoomPage;
