
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import DesignatedShopManagerModal from './DesignatedShopManagerModal';

interface Room {
  id: string;
  name: string;
  currency_system_enabled?: boolean;
  skill_system_enabled?: boolean;
}

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface ParticipantPoints {
  id: string;
  participant_id: string;
  points: number;
  room_participants?: Participant;
}

interface RoomSkill {
  id: string;
  room_id: string;
  name: string;
  description: string;
  skill_type: string;
  point_cost: number;
  cooldown: number;
  rarity: string;
  image_url?: string;
  created_at: string;
}

interface SkillShopItem {
  id: string;
  room_id: string;
  skill_id: string;
  shop_price: number;
  is_active: boolean;
  created_at: string;
  room_skills?: RoomSkill;
}

interface UserShopListing {
  id: string;
  room_id: string;
  seller_id: string;
  item_name: string;
  item_description: string;
  price: number;
  quantity: number;
  is_active: boolean;
  created_at: string;
  room_participants?: Participant;
}

interface SpecialShopManagerModalProps {
  roomId: string;
  room: Room | null;
  participants: Participant[];
  onClose: () => void;
}

const SpecialShopManagerModal = ({ roomId, room, participants, onClose }: SpecialShopManagerModalProps) => {
  const [activeTab, setActiveTab] = useState<'user' | 'skill' | 'designated'>('user');
  
  // 유저 상점 관리 상태
  const [userShopTab, setUserShopTab] = useState<'settings' | 'items' | 'logs'>('settings');
  const [userShopSettings, setUserShopSettings] = useState({
    commission_rate: 10,
    max_listings_per_user: 5,
    allow_user_listings: true
  });
  const [userShopListings, setUserShopListings] = useState<UserShopListing[]>([]);
  const [userShopLogs, setUserShopLogs] = useState<any[]>([]);

  // 스킬 상점 관리 상태
  const [skillShopTab, setSkillShopTab] = useState<'settings' | 'skills' | 'points'>('settings');
  const [skillShopSettings, setSkillShopSettings] = useState({
    point_name: '포인트',
    refund_rate: 50,
    max_skills_per_user: 10,
    skill_enhancement_enabled: false,
    is_active: true
  });
  const [allRoomSkills, setAllRoomSkills] = useState<RoomSkill[]>([]);
  const [skillShopItems, setSkillShopItems] = useState<SkillShopItem[]>([]);
  const [participantPoints, setParticipantPoints] = useState<ParticipantPoints[]>([]);
  const [showExistingSkillModal, setShowExistingSkillModal] = useState(false);

  // 포인트 관리 상태
  const [selectedParticipant, setSelectedParticipant] = useState<string>('');
  const [pointAmount, setPointAmount] = useState<number>(0);
  const [pointAction, setPointAction] = useState<'add' | 'subtract'>('add');

  // 지정 상점 관리 모달 상태 추가
  const [showDesignatedShopModal, setShowDesignatedShopModal] = useState(false);

  useEffect(() => {
    if (activeTab === 'user') {
      fetchUserShopData();
    } else if (activeTab === 'skill') {
      fetchSkillShopData();
    }
  }, [activeTab, roomId]);

  const fetchUserShopData = async () => {
    try {
      // 유저 상점 설정 로드
      const { data: settings } = await supabase
        .from('room_shop_settings')
        .select('*')
        .eq('room_id', roomId)
        .single();

      if (settings) {
        setUserShopSettings({
          commission_rate: settings.commission_rate || 10,
          max_listings_per_user: settings.max_listings_per_user || 5,
          allow_user_listings: settings.allow_user_listings !== false
        });
      }

      // 등록된 아이템 로드
      const { data: listings } = await supabase
        .from('user_shop_listings')
        .select(`
          *,
          room_participants!seller_id (
            nickname,
            profile_image
          )
        `)
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      setUserShopListings(listings || []);

      // 거래 로그 로드
      const { data: logs } = await supabase
        .from('shop_transactions')
        .select(`
          *,
          buyer:room_participants!buyer_id (nickname),
          seller:room_participants!seller_id (nickname)
        `)
        .eq('room_id', roomId)
        .eq('transaction_type', 'user_shop')
        .order('created_at', { ascending: false })
        .limit(50);

      setUserShopLogs(logs || []);
    } catch (error) {
      console.error('유저 상점 데이터 로드 실패:', error);
    }
  };

  const fetchSkillShopData = async () => {
    try {
      // 스킬 상점 설정 로드
      const { data: settings } = await supabase
        .from('room_skill_shop_settings')
        .select('*')
        .eq('room_id', roomId)
        .single();

      if (settings) {
        setSkillShopSettings({
          point_name: settings.point_name || '포인트',
          refund_rate: settings.refund_rate || 50,
          max_skills_per_user: settings.max_skills_per_user || 10,
          skill_enhancement_enabled: settings.skill_enhancement_enabled || false,
          is_active: settings.is_active !== false
        });
      }

      // 모든 방 스킬 로드
      await fetchAllRoomSkills();

      // 상점에 등록된 스킬 로드
      const { data: shopItems } = await supabase
        .from('skill_shop_items')
        .select(`
          *,
          room_skills (*)
        `)
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      setSkillShopItems(shopItems || []);

      // 참가자 포인트 로드
      const { data: points } = await supabase
        .from('participant_points')
        .select(`
          *,
          room_participants (
            nickname,
            profile_image
          )
        `)
        .eq('room_id', roomId)
        .order('points', { ascending: false });

      setParticipantPoints(points || []);
    } catch (error) {
      console.error('스킬 상점 데이터 로드 실패:', error);
    }
  };

  const fetchAllRoomSkills = async () => {
    try {
      const { data, error } = await supabase
        .from('room_skills')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setAllRoomSkills(data || []);
    } catch (error) {
      console.error('방 스킬 로드 실패:', error);
    }
  };

  const saveUserShopSettings = async () => {
    try {
      const { error } = await supabase
        .from('room_shop_settings')
        .upsert({
          room_id: roomId,
          commission_rate: userShopSettings.commission_rate,
          max_listings_per_user: userShopSettings.max_listings_per_user,
          allow_user_listings: userShopSettings.allow_user_listings,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;
      alert('유저 상점 설정이 저장되었습니다!');
    } catch (error) {
      console.error('유저 상점 설정 저장 실패:', error);
      alert('설정 저장에 실패했습니다.');
    }
  };

  const saveSkillShopSettings = async () => {
    try {
      const { error } = await supabase
        .from('room_skill_shop_settings')
        .upsert({
          room_id: roomId,
          point_name: skillShopSettings.point_name,
          refund_rate: skillShopSettings.refund_rate,
          max_skills_per_user: skillShopSettings.max_skills_per_user,
          skill_enhancement_enabled: skillShopSettings.skill_enhancement_enabled,
          is_active: skillShopSettings.is_active,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'room_id'
        });

      if (error) throw error;
      alert('스킬 상점 설정이 저장되었습니다!');
    } catch (error) {
      console.error('스킬 상점 설정 저장 실패:', error);
      alert('설정 저장에 실패했습니다.');
    }
  };

  const manageParticipantPoints = async () => {
    if (!selectedParticipant || pointAmount <= 0) {
      alert('참가자와 포인트 수량을 선택해주세요.');
      return;
    }

    try {
      // 현재 포인트 조회
      const { data: currentPoints } = await supabase
        .from('participant_points')
        .select('points')
        .eq('participant_id', selectedParticipant)
        .eq('room_id', roomId)
        .single();

      const currentAmount = currentPoints?.points || 0;
      let newAmount = currentAmount;

      if (pointAction === 'add') {
        newAmount = currentAmount + pointAmount;
      } else {
        newAmount = Math.max(0, currentAmount - pointAmount);
      }

      // 포인트 업데이트 또는 생성 (upsert 사용)
      const { error } = await supabase
        .from('participant_points')
        .upsert({
          participant_id: selectedParticipant,
          room_id: roomId,
          points: newAmount,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'room_id,participant_id'
        });

      if (error) throw error;

      // 포인트 거래 기록 추가
      await supabase
        .from('point_transactions')
        .insert({
          participant_id: selectedParticipant,
          room_id: roomId,
          amount: pointAction === 'add' ? pointAmount : -pointAmount,
          transaction_type: 'admin_adjustment',
          description: `관리자 ${pointAction === 'add' ? '지급' : '차감'}: ${pointAmount} ${skillShopSettings.point_name}`,
          created_at: new Date().toISOString()
        });

      // 데이터 새로고침
      await fetchSkillShopData();
      
      setSelectedParticipant('');
      setPointAmount(0);
      
      alert(`${pointAction === 'add' ? '포인트가 지급' : '포인트가 차감'}되었습니다!`);
    } catch (error) {
      console.error('포인트 관리 실패:', error);
      alert('포인트 관리에 실패했습니다.');
    }
  };

  const removeUserShopListing = async (listingId: string) => {
    if (!confirm('이 아이템을 상점에서 제거하시겠습니까?')) return;

    try {
      const { error } = await supabase
        .from('user_shop_listings')
        .update({ is_active: false })
        .eq('id', listingId);

      if (error) throw error;
      await fetchUserShopData();
      alert('아이템이 제거되었습니다.');
    } catch (error) {
      console.error('아이템 제거 실패:', error);
      alert('아이템 제거에 실패했습니다.');
    }
  };

  const addSkillToShop = async (skillId: string, price: number) => {
    try {
      const validPrice = Math.max(0, Math.floor(price));
      
      // 중복 체크 추가
      const { data: existingItem } = await supabase
        .from('skill_shop_items')
        .select('id')
        .eq('room_id', roomId)
        .eq('skill_id', skillId)
        .single();

      if (existingItem) {
        alert('이미 상점에 등록된 스킬입니다.');
        return;
      }

      const { error } = await supabase
        .from('skill_shop_items')
        .insert({
          room_id: roomId,
          skill_id: skillId,
          shop_price: validPrice,
          is_active: true
        });

      if (error) throw error;
      
      setShowExistingSkillModal(false);
      await fetchSkillShopData();
      alert('스킬이 상점에 추가되었습니다!');
    } catch (error) {
      console.error('스킬 상점 추가 실패:', error);
      alert('스킬 상점 추가에 실패했습니다.');
    }
  };

  const removeSkillFromShop = async (shopItemId: string) => {
    if (!confirm('이 스킬을 상점에서 제거하시겠습니까?')) return;

    try {
      const { error } = await supabase
        .from('skill_shop_items')
        .update({ is_active: false })
        .eq('id', shopItemId);

      if (error) throw error;
      await fetchSkillShopData();
      alert('스킬이 상점에서 제거되었습니다.');
    } catch (error) {
      console.error('스킬 제거 실패:', error);
      alert('스킬 제거에 실패했습니다.');
    }
  };

  const updateSkillShopPrice = async (shopItemId: string, newPrice: number) => {
    try {
      const { error } = await supabase
        .from('skill_shop_items')
        .update({ shop_price: newPrice })
        .eq('id', shopItemId);

      if (error) throw error;
      await fetchSkillShopData();
    } catch (error) {
      console.error('가격 수정 실패:', error);
      alert('가격 수정에 실패했습니다.');
    }
  };

  const getSkillTypeEmoji = (type: string) => {
    switch (type) {
      case 'attack': return '⚔️';
      case 'support': return '🛡️';
      case 'passive': return '🔮';
      default: return '✨';
    }
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'text-gray-600 bg-gray-100';
      case 'uncommon': return 'text-green-600 bg-green-100';
      case 'rare': return 'text-blue-600 bg-blue-100';
      case 'epic': return 'text-purple-600 bg-purple-100';
      case 'legendary': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getRarityName = (rarity: string) => {
    switch (rarity) {
      case 'common': return '일반';
      case 'uncommon': return '고급';
      case 'rare': return '희귀';
      case 'epic': return '영웅';
      case 'legendary': return '전설';
      default: return '일반';
    }
  };

  // 상점에 등록되지 않은 스킬들만 필터링
  const availableSkillsForShop = allRoomSkills.filter(skill => 
    !skillShopItems.some(shopItem => shopItem.skill_id === skill.id)
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl max-w-5xl w-full mx-4 max-h-[90vh] overflow-hidden">
        {/* 헤더 */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 bg-gradient-to-r from-emerald-600 to-teal-700">
          <h2 className="text-xl font-bold text-white flex items-center">
            <i className="ri-store-2-line mr-3"></i>
            특수 상점 관리
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
            type="button"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        {/* 메인 탭 */}
        <div className="flex border-b border-gray-200 bg-gray-50">
          {room?.currency_system_enabled && (
            <button
              onClick={() => setActiveTab('user')}
              className={`flex-1 px-6 py-4 text-sm font-medium transition-all duration-200 ${
                activeTab === 'user'
                  ? 'text-emerald-600 border-b-2 border-emerald-600 bg-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
              }`}
              type="button"
            >
              <i className="ri-group-line mr-2"></i>
              유저 상점 관리
            </button>
          )}
          {room?.skill_system_enabled && (
            <button
              onClick={() => setActiveTab('skill')}
              className={`flex-1 px-6 py-4 text-sm font-medium transition-all duration-200 ${
                activeTab === 'skill'
                  ? 'text-purple-600 border-b-2 border-purple-600 bg-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
              }`}
              type="button"
            >
              <i className="ri-magic-line mr-2"></i>
              스킬 상점 관리
            </button>
          )}
          <button
            onClick={() => setActiveTab('designated')}
            className={`flex-1 px-6 py-4 text-sm font-medium transition-all duration-200 ${
              activeTab === 'designated'
                ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
            }`}
            type="button"
          >
            <i className="ri-vip-crown-line mr-2"></i>
            지정 상점 관리
          </button>
        </div>

        {/* 콘텐츠 영역 */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {activeTab === 'user' && (
            <div>
              {/* 유저 상점 서브 탭 */}
              <div className="flex space-x-1 mb-6 bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setUserShopTab('settings')}
                  className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    userShopTab === 'settings'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  type="button"
                >
                  ⚙️ 설정
                </button>
                <button
                  onClick={() => setUserShopTab('items')}
                  className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    userShopTab === 'items'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  type="button"
                >
                  📦 등록 아이템
                </button>
                <button
                  onClick={() => setUserShopTab('logs')}
                  className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    userShopTab === 'logs'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  type="button"
                >
                  📋 거래 로그
                </button>
              </div>

              {/* 유저 상점 설정 */}
              {userShopTab === 'settings' && (
                <div className="space-y-6">
                  <div className="bg-emerald-50 p-4 rounded-lg">
                    <h3 className="font-semibold text-emerald-800 mb-4">유저 상점 설정</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-emerald-700 mb-2">
                          거래 수수료 (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="50"
                          value={userShopSettings.commission_rate}
                          onChange={(e) => setUserShopSettings({
                            ...userShopSettings,
                            commission_rate: parseInt(e.target.value) || 0
                          })}
                          className="w-full px-3 py-2 border border-emerald-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                        <p className="text-xs text-emerald-600 mt-1">
                          거래 시 자동으로 차감되는 수수료율
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-emerald-700 mb-2">
                          최대 등록 슬롯
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={userShopSettings.max_listings_per_user}
                          onChange={(e) => setUserShopSettings({
                            ...userShopSettings,
                            max_listings_per_user: parseInt(e.target.value) || 1
                          })}
                          className="w-full px-3 py-2 border border-emerald-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                        <p className="text-xs text-emerald-600 mt-1">
                          유저당 동시 등록 가능한 아이템 수
                        </p>
                      </div>
                    </div>
                    
                    <div className="mt-4 p-4 bg-emerald-100 rounded-lg">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="allowUserListings"
                          checked={userShopSettings.allow_user_listings}
                          onChange={(e) => setUserShopSettings({
                            ...userShopSettings,
                            allow_user_listings: e.target.checked
                          })}
                          className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded cursor-pointer"
                        />
                        <label htmlFor="allowUserListings" className="ml-3 block text-sm font-medium text-emerald-800 cursor-pointer">
                          유저상점 등록 허용
                        </label>
                      </div>
                      <p className="text-xs text-emerald-700 mt-2 ml-7">
                        체크하면 유저들이 직접 아이템을 유저상점에 등록할 수 있습니다. 
                        체크 해제하면 관리자가 일반 상점에 등록한 아이템만 구매할 수 있습니다.
                      </p>
                    </div>

                    <button
                      onClick={saveUserShopSettings}
                      className="mt-4 bg-emerald-600 text-white px-6 py-2 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
                      type="button"
                    >
                      설정 저장
                    </button>
                  </div>
                </div>
              )}

              {/* 등록된 아이템 관리 */}
              {userShopTab === 'items' && (
                <div>
                  <h3 className="font-semibold text-gray-800 mb-4">현재 등록된 아이템</h3>
                  {userShopListings.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      등록된 아이템이 없습니다.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {userShopListings.map((listing) => (
                        <div key={listing.id} className="bg-white border border-gray-200 rounded-lg p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h4 className="font-medium text-gray-800">{listing.item_name}</h4>
                              <p className="text-sm text-gray-600 mt-1">{listing.item_description}</p>
                              <div className="flex items-center space-x-4 mt-2 text-sm">
                                <span className="text-emerald-600 font-medium">
                                  💰 {listing.price.toLocaleString()}골드
                                </span>
                                <span className="text-gray-500">
                                  📦 {listing.quantity}개
                                </span>
                                <span className="text-gray-500">
                                  👤 {listing.room_participants?.nickname || '알 수 없음'}
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() => removeUserShopListing(listing.id)}
                              className="text-red-500 hover:text-red-700 p-2 cursor-pointer"
                              title="강제 제거"
                              type="button"
                            >
                              <i className="ri-delete-bin-line"></i>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 거래 로그 */}
              {userShopTab === 'logs' && (
                <div>
                  <h3 className="font-semibold text-gray-800 mb-4">거래 로그</h3>
                  {userShopLogs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      거래 기록이 없습니다.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {userShopLogs.map((log) => (
                        <div key={log.id} className="bg-white border border-gray-200 rounded-lg p-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-medium text-gray-800">{log.item_name}</h4>
                              <div className="flex items-center space-x-4 mt-2 text-sm text-gray-600">
                                <span>구매자: {log.buyer?.nickname || '알 수 없음'}</span>
                                <span>판매자: {log.seller?.nickname || '알 수 없음'}</span>
                                <span className="text-emerald-600 font-medium">
                                  💰 {log.amount.toLocaleString()}골드
                                </span>
                                {log.commission_amount > 0 && (
                                  <span className="text-orange-600">
                                    수수료: {log.commission_amount.toLocaleString()}골드
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="text-xs text-gray-500">
                              {new Date(log.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'skill' && (
            <div>
              {/* 스킬 상점 서브 탭 */}
              <div className="flex space-x-1 mb-6 bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setSkillShopTab('settings')}
                  className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    skillShopTab === 'settings'
                      ? 'bg-white text-purple-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  type="button"
                >
                  ⚙️ 설정
                </button>
                <button
                  onClick={() => setSkillShopTab('skills')}
                  className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    skillShopTab === 'skills'
                      ? 'bg-white text-purple-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  type="button"
                >
                  ✨ 스킬 관리
                </button>
                <button
                  onClick={() => setSkillShopTab('points')}
                  className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                    skillShopTab === 'points'
                      ? 'bg-white text-purple-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  type="button"
                >
                  💎 포인트 관리
                </button>
              </div>

              {/* 스킬 상점 설정 */}
              {skillShopTab === 'settings' && (
                <div className="space-y-6">
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <h3 className="font-semibold text-purple-800 mb-4">스킬 상점 설정</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-purple-700 mb-2">
                          포인트 이름
                        </label>
                        <input
                          type="text"
                          value={skillShopSettings.point_name}
                          onChange={(e) => setSkillShopSettings({
                            ...skillShopSettings,
                            point_name: e.target.value
                          })}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:border-purple-500"
                          placeholder="포인트"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-purple-700 mb-2">
                          환급률 (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={skillShopSettings.refund_rate}
                          onChange={(e) => setSkillShopSettings({
                            ...skillShopSettings,
                            refund_rate: parseInt(e.target.value) || 0
                          })}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:border-purple-500"
                        />
                        <p className="text-xs text-purple-600 mt-1">
                          스킬 해제 시 돌려받는 포인트 비율
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-purple-700 mb-2">
                          최대 보유 스킬 수
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={skillShopSettings.max_skills_per_user}
                          onChange={(e) => setSkillShopSettings({
                            ...skillShopSettings,
                            max_skills_per_user: parseInt(e.target.value) || 1
                          })}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:border-purple-500"
                        />
                      </div>
                      <div className="space-y-3">
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="skillEnhancement"
                            checked={skillShopSettings.skill_enhancement_enabled}
                            onChange={(e) => setSkillShopSettings({
                              ...skillShopSettings,
                              skill_enhancement_enabled: e.target.checked
                            })}
                            className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded cursor-pointer"
                          />
                          <label htmlFor="skillEnhancement" className="ml-2 block text-sm text-purple-700 cursor-pointer">
                            스킬 강화 시스템 활성화
                          </label>
                        </div>
                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="skillShopActive"
                            checked={skillShopSettings.is_active}
                            onChange={(e) => setSkillShopSettings({
                              ...skillShopSettings,
                              is_active: e.target.checked
                            })}
                            className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded cursor-pointer"
                          />
                          <label htmlFor="skillShopActive" className="ml-2 block text-sm text-purple-700 cursor-pointer">
                            스킬 상점 활성화
                          </label>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={saveSkillShopSettings}
                      className="mt-4 bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition-colors cursor-pointer"
                      type="button"
                    >
                      설정 저장
                    </button>
                  </div>
                </div>
              )}

              {/* 스킬 관리 */}
              {skillShopTab === 'skills' && (
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold text-gray-800">상점 스킬 관리</h3>
                    <button
                      onClick={() => setShowExistingSkillModal(true)}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors cursor-pointer text-sm"
                      type="button"
                    >
                      <i className="ri-add-line mr-1"></i>
                      기존 스킬 상점에 추가
                    </button>
                  </div>

                  {skillShopItems.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      상점에 등록된 스킬이 없습니다.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {skillShopItems.map((shopItem) => (
                        <div key={shopItem.id} className="bg-white border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start space-x-3">
                            {shopItem.room_skills?.image_url && (
                              <img
                                src={shopItem.room_skills.image_url}
                                alt={shopItem.room_skills.name}
                                className="w-12 h-12 rounded-lg object-cover"
                              />
                            )}
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-2">
                                <h4 className="font-medium text-gray-800">
                                  {getSkillTypeEmoji(shopItem.room_skills?.skill_type || '')}
                                  {shopItem.room_skills?.name}
                                </h4>
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRarityColor(shopItem.room_skills?.rarity || 'common')}`}>
                                  {getRarityName(shopItem.room_skills?.rarity || 'common')}
                                </span>
                              </div>
                              <p className="text-sm text-gray-600 mb-2">
                                {shopItem.room_skills?.description}
                              </p>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="number"
                                    value={shopItem.shop_price}
                                    onChange={(e) => updateSkillShopPrice(shopItem.id, parseInt(e.target.value) || 0)}
                                    className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                                    min="0"
                                  />
                                  <span className="text-sm text-purple-600 font-medium">
                                    {skillShopSettings.point_name}
                                  </span>
                                </div>
                                <button
                                  onClick={() => removeSkillFromShop(shopItem.id)}
                                  className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                                  title="상점에서 제거"
                                  type="button"
                                >
                                  <i className="ri-delete-bin-line"></i>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 포인트 관리 */}
              {skillShopTab === 'points' && (
                <div className="space-y-6">
                  {/* 포인트 지급/차감 */}
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <h3 className="font-semibold text-purple-800 mb-4">포인트 지급/차감</h3>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-purple-700 mb-2">
                          참가자 선택
                        </label>
                        <select
                          value={selectedParticipant}
                          onChange={(e) => setSelectedParticipant(e.target.value)}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:border-purple-500"
                        >
                          <option value="">참가자를 선택하세요</option>
                          {participants.map((participant) => (
                            <option key={participant.id} value={participant.id}>
                              {participant.nickname}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-purple-700 mb-2">
                          작업 선택
                        </label>
                        <select
                          value={pointAction}
                          onChange={(e) => setPointAction(e.target.value as 'add' | 'subtract')}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:border-purple-500"
                        >
                          <option value="add">포인트 지급</option>
                          <option value="subtract">포인트 차감</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-purple-700 mb-2">
                          {skillShopSettings.point_name} 수량
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={pointAmount}
                          onChange={(e) => setPointAmount(parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:border-purple-500"
                          placeholder="수량 입력"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          onClick={manageParticipantPoints}
                          className={`w-full px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                            pointAction === 'add'
                              ? 'bg-green-600 hover:bg-green-700 text-white'
                              : 'bg-red-600 hover:bg-red-700 text-white'
                          }`}
                          type="button"
                        >
                          {pointAction === 'add' ? '지급' : '차감'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 참가자 포인트 현황 */}
                  <div>
                    <h3 className="font-semibold text-gray-800 mb-4">참가자 포인트 현황</h3>
                    {participantPoints.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        포인트를 보유한 참가자가 없습니다.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {participantPoints.map((pointData) => (
                          <div key={pointData.id} className="bg-white border border-gray-200 rounded-lg p-4">
                            <div className="flex items-center space-x-3">
                              <img
                                src={pointData.room_participants?.profile_image || '/default-avatar.png'}
                                alt={pointData.room_participants?.nickname}
                                className="w-10 h-10 rounded-full object-cover"
                              />
                              <div className="flex-1">
                                <h4 className="font-medium text-gray-800">
                                  {pointData.room_participants?.nickname}
                                </h4>
                                <div className="flex items-center space-x-2">
                                  <span className="text-lg font-bold text-purple-600">
                                    {pointData.points.toLocaleString()}
                                  </span>
                                  <span className="text-sm text-purple-600">
                                    {skillShopSettings.point_name}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'designated' && (
            <div className="space-y-6">
              {/* 지정 상점 관리 헤더 */}
              <div className="bg-gradient-to-r from-indigo-600 to-purple-700 rounded-xl p-6 text-white shadow-lg">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-xl font-bold mb-2 flex items-center">
                      <i className="ri-vip-crown-line mr-3"></i>
                      지정 상점 관리
                    </h3>
                    <p className="text-indigo-100 text-sm">특수 아이템이 있어야만 접근할 수 있는 전용 상점을 관리하세요</p>
                  </div>
                  <button
                    onClick={() => setShowDesignatedShopModal(true)}
                    className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-lg font-medium flex items-center space-x-2 transition-all duration-200"
                    type="button"
                  >
                    <i className="ri-settings-3-line text-lg"></i>
                    <span>상점 관리</span>
                  </button>
                </div>
              </div>

              {/* 지정 상점 시스템 안내 */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
                  <h4 className="font-bold text-gray-800 flex items-center">
                    <i className="ri-information-line mr-2"></i>
                    지정 상점 시스템 안내
                  </h4>
                </div>

                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <i className="ri-key-2-line text-indigo-600"></i>
                        </div>
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-1">접근 제한</h5>
                          <p className="text-sm text-gray-600">특정 아이템을 보유한 참가자만 접근할 수 있는 전용 상점입니다.</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <i className="ri-shopping-bag-line text-purple-600"></i>
                        </div>
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-1">독점 아이템</h5>
                          <p className="text-sm text-gray-600">각 지정 상점마다 고유한 아이템들을 판매할 수 있습니다.</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <i className="ri-price-tag-3-line text-blue-600"></i>
                        </div>
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-1">가격 설정</h5>
                          <p className="text-sm text-gray-600">상점별로 독립적인 가격과 재고를 설정할 수 있습니다.</p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <i className="ri-shield-check-line text-green-600"></i>
                        </div>
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-1">다중 조건</h5>
                          <p className="text-sm text-gray-600">여러 개의 필요 아이템을 설정하여 더 엄격한 접근 조건을 만들 수 있습니다.</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <i className="ri-bar-chart-line text-yellow-600"></i>
                        </div>
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-1">실시간 관리</h5>
                          <p className="text-sm text-gray-600">상점 활성화/비활성화 및 아이템 관리를 실시간으로 할 수 있습니다.</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <i className="ri-trophy-line text-red-600"></i>
                        </div>
                        <div>
                          <h5 className="font-semibold text-gray-800 mb-1">프리미엄 경험</h5>
                          <p className="text-sm text-gray-600">특별한 아이템을 보유한 참가자들에게 프리미엄 쇼핑 경험을 제공합니다.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 빠른 액션 버튼들 */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  onClick={() => setShowDesignatedShopModal(true)}
                  className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all duration-200 text-left group"
                  type="button"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center group-hover:bg-indigo-200 transition-colors">
                      <i className="ri-store-3-line text-indigo-600 text-xl"></i>
                    </div>
                    <i className="ri-arrow-right-line text-gray-400 group-hover:text-gray-600"></i>
                  </div>
                  <h4 className="font-bold text-gray-800 mb-2">상점 생성 및 관리</h4>
                  <p className="text-sm text-gray-600">새로운 지정 상점을 생성하고 기존 상점을 관리합니다</p>
                </button>

                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <i className="ri-key-2-line text-purple-600 text-xl"></i>
                    </div>
                  </div>
                  <h4 className="font-bold text-gray-800 mb-2">접근 조건 설정</h4>
                  <p className="text-sm text-gray-600">각 상점별 필요 아이템과 수량을 설정합니다</p>
                  <div className="mt-3 text-xs text-gray-500">상점 관리에서 설정 가능</div>
                </div>

                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <i className="ri-shopping-cart-line text-green-600 text-xl"></i>
                    </div>
                  </div>
                  <h4 className="font-bold text-gray-800 mb-2">판매 아이템 관리</h4>
                  <p className="text-sm text-gray-600">각 상점에서 판매할 아이템과 가격을 설정합니다</p>
                  <div className="mt-3 text-xs text-gray-500">상점 관리에서 설정 가능</div>
                </div>
              </div>

              {/* 지정 상점 현황 */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                <div className="bg-gradient-to-r from-gray-50 to-slate-50 px-6 py-4 border-b border-gray-200">
                  <h4 className="font-bold text-gray-800 flex items-center">
                    <i className="ri-dashboard-line mr-2"></i>
                    지정 상점 시스템 현황
                  </h4>
                </div>

                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="text-center p-4 bg-indigo-50 rounded-lg">
                      <div className="text-2xl font-bold text-indigo-600 mb-1">0</div>
                      <div className="text-sm text-indigo-700">생성된 상점</div>
                    </div>
                    
                    <div className="text-center p-4 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600 mb-1">0</div>
                      <div className="text-sm text-purple-700">활성 상점</div>
                    </div>
                    
                    <div className="text-center p-4 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600 mb-1">0</div>
                      <div className="text-sm text-blue-700">총 판매 아이템</div>
                    </div>
                    
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600 mb-1">0</div>
                      <div className="text-sm text-green-700">접근 조건 설정</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 기존 스킬 상점 추가 모달 */}
        {showExistingSkillModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60">
            <div className="bg-white rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold">기존 스킬 상점에 추가</h3>
                <button
                  onClick={() => setShowExistingSkillModal(false)}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>

              {availableSkillsForShop.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  상점에 추가할 수 있는 스킬이 없습니다.
                  <br />
                  모든 스킬이 이미 상점에 등록되어 있습니다.
                </div>
              ) : (
                <div className="space-y-3">
                  {availableSkillsForShop.map((skill) => (
                    <div key={skill.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="flex items-start space-x-3">
                        {skill.image_url && (
                          <img
                            src={skill.image_url}
                            alt={skill.name}
                            className="w-12 h-12 rounded-lg object-cover"
                          />
                        )}
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="font-medium text-gray-800">
                              {getSkillTypeEmoji(skill.skill_type)}
                              {skill.name}
                            </h4>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRarityColor(skill.rarity)}`}>
                              {getRarityName(skill.rarity)}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 mb-3">{skill.description}</p>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <span className="text-sm text-gray-500">기본 비용:</span>
                              <span className="text-sm font-medium text-purple-600">
                                {skill.point_cost} {skillShopSettings.point_name}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <input
                                type="number"
                                defaultValue={skill.point_cost}
                                className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                                min="0"
                                id={`price-${skill.id}`}
                              />
                              <span className="text-sm text-purple-600">
                                {skillShopSettings.point_name}
                              </span>
                              <button
                                onClick={() => {
                                  const priceInput = document.getElementById(`price-${skill.id}`) as HTMLInputElement;
                                  const price = parseInt(priceInput.value) || skill.point_cost;
                                  addSkillToShop(skill.id, price);
                                }}
                                className="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 transition-colors cursor-pointer text-sm"
                                type="button"
                              >
                                상점에 추가
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 지정 상점 관리 모달 */}
        {showDesignatedShopModal && (
          <DesignatedShopManagerModal
            roomId={roomId}
            onClose={() => setShowDesignatedShopModal(false)}
          />
        )}
      </div>
    </div>
  );
};

export default SpecialShopManagerModal;
