import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity: string;
  rarity_color: string;
  category_id: string;
  shop_buy_price?: number;
  shop_discount_price?: number;
  shop_stock?: number;
  shop_description?: string;
  shop_featured?: boolean;
  shop_new_item?: boolean;
  shop_popular?: boolean;
  shop_limited_time?: boolean;
  shop_limited_quantity?: number;
  shop_sold_count?: number;
  shop_rating?: number;
  shop_review_count?: number;
  shop_tags?: string[];
  shop_level_required?: number;
  sell_price?: number;
  can_buy_from_shop?: boolean;
  can_sell_to_shop?: boolean;
  item_categories?: {
    name: string;
  };
}

interface InventoryItem {
  id: string;
  quantity: number;
  received_at: string;
  room_items: RoomItem;
}

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface UserShopItem {
  id: string;
  seller_id: string;
  item_id: string;
  price: number;
  quantity: number;
  created_at: string;
  seller_nickname: string;
  room_items: RoomItem;
  commission_rate?: number;
  is_active?: boolean;
}

interface Skill {
  id: string;
  name: string;
  description: string;
  image_url: string;
  category: string;
  rarity: string;
  point_cost: number;
  cooldown_minutes?: number;
  skill_type: 'attack' | 'support' | 'passive';
  effect_description?: string;
  max_level?: number;
  grade_id?: string;
  type_id?: string;
}

interface SkillShopItem {
  id: string;
  room_id: string;
  skill_id: string;
  shop_price: number;
  is_active: boolean;
  created_at: string;
  room_skills: Skill;
}

interface ParticipantSkill {
  id: string;
  skill_id: string;
  acquired_at: string;
  room_skills: Skill;
}

// 스킬 등급과 분류 정보를 위한 인터페이스 추가
interface SkillGrade {
  id: string;
  name: string;
  color: string;
}

interface SkillType {
  id: string;
  name: string;
  color: string;
}

interface ShopModalProps {
  roomId: string;
  participantId: string;
  room: any;
  participants?: Participant[];
  onClose: () => void;
  onPurchaseComplete: () => void;
  isAdmin?: boolean;
}

const ShopModal = ({
  roomId,
  participantId,
  room,
  participants = [],
  onClose,
  onPurchaseComplete,
  isAdmin = false,
}: ShopModalProps) => {
  const [activeMainTab, setActiveMainTab] = useState<'general' | 'designated' | 'user' | 'point'>('general');
  const [activeSubTab, setActiveSubTab] = useState<'buy' | 'sell' | 'manage'>('buy');

  // 일반 상점 상태
  const [shopItems, setShopItems] = useState<RoomItem[]>([]);
  const [sellableItems, setSellableItems] = useState<InventoryItem[]>([]);

  // 유저 상점 상태 - 실제 데이터베이스 테이블 사용
  const [userShopItems, setUserShopItems] = useState<UserShopItem[]>([]);
  const [myListedItems, setMyListedItems] = useState<UserShopItem[]>([]);
  const [showListItemModal, setShowListItemModal] = useState(false);
  const [selectedInventoryItem, setSelectedInventoryItem] = useState<InventoryItem | null>(null);
  const [listingPrice, setListingPrice] = useState(0);
  const [listingQuantity, setListingQuantity] = useState(1); // 수량 설정 상태 추가
  const [userShopSettings, setUserShopSettings] = useState({
    commission_rate: 10,
    max_listings_per_user: 5,
  });

  // 포인트 상점 상태 - 실제 데이터베이스 테이블 사용
  const [skillShopItems, setSkillShopItems] = useState<SkillShopItem[]>([]);
  const [ownedSkills, setOwnedSkills] = useState<ParticipantSkill[]>([]);
  const [currentPoints, setCurrentPoints] = useState(0);
  const [maxPoints, setMaxPoints] = useState(100);
  const [usedPoints, setUsedPoints] = useState(0);
  const [skillFilter, setSkillFilter] = useState<'all' | string>('all');
  const [rarityFilter, setRarityFilter] = useState<string>('');
  const [skillShopSettings, setSkillShopSettings] = useState({
    point_name: '포인트',
    refund_rate: 50,
    max_skills_per_user: 10,
  });

  // 스킬 등급과 분류 상태 추가
  const [skillGrades, setSkillGrades] = useState<SkillGrade[]>([]);
  const [skillTypes, setSkillTypes] = useState<SkillType[]>([]);

  // 공통 상태
  const [currentCurrency, setCurrentCurrency] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<RoomItem | null>(null);
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);

  // 지정 상점 상태 추가
  const [designatedShops, setDesignatedShops] = useState<any[]>([]);
  const [selectedDesignatedShop, setSelectedDesignatedShop] = useState<any>(null);
  const [designatedShopItems, setDesignatedShopItems] = useState<any[]>([]);
  const [hasAccessToShop, setHasAccessToShop] = useState(false);

  useEffect(() => {
    fetchCurrentCurrency();
    fetchUserShopSettings();
    fetchSkillShopSettings();
    fetchSkillGrades(); // 스킬 등급 로드 추가
    fetchSkillTypes(); // 스킬 분류 로드 추가

    if (activeMainTab === 'general') {
      if (activeSubTab === 'buy') {
        fetchShopItems();
      } else if (activeSubTab === 'sell') {
        fetchSellableItems();
      }
    } else if (activeMainTab === 'designated') {
      fetchDesignatedShops();
    } else if (activeMainTab === 'user') {
      fetchUserShopItems();
      fetchMyListedItems();
      if (activeSubTab === 'sell') {
        fetchSellableItems();
      }
    } else if (activeMainTab === 'point') {
      fetchSkillShopItems();
      fetchOwnedSkills();
      loadPointsInfo();
    }
  }, [activeMainTab, activeSubTab]);

  const fetchCurrentCurrency = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', participantId)
        .eq('room_id', roomId)
        .single();

      if (error && error.code !== 'PGRST116') {
        const { data: newCurrency, error: insertError } = await supabase
          .from('participant_currency')
          .insert({
            participant_id: participantId,
            room_id: roomId,
            amount: room?.initial_currency_amount || 1000,
          })
          .select()
          .single();

        if (insertError) throw insertError;
        setCurrentCurrency(newCurrency?.amount || 0);
      } else {
        setCurrentCurrency(data?.amount || 0);
      }
    } catch (error) {
      console.error('화폐 정보 로드 실패:', error);
      setCurrentCurrency(room?.initial_currency_amount || 1000);
    }
  };

  const fetchUserShopSettings = async () => {
    try {
      const { data } = await supabase
        .from('room_shop_settings')
        .select('*')
        .eq('room_id', roomId)
        .single();

      if (data) {
        setUserShopSettings({
          commission_rate: data.commission_rate || 10,
          max_listings_per_user: data.max_listings_per_user || 5,
        });
      }
    } catch (error) {
      console.error('유저 상점 설정 로드 실패:', error);
    }
  };

  const fetchSkillShopSettings = async () => {
    try {
      const { data } = await supabase
        .from('room_skill_shop_settings')
        .select('*')
        .eq('room_id', roomId)
        .single();

      if (data) {
        setSkillShopSettings({
          point_name: data.point_name || '포인트',
          refund_rate: data.refund_rate || 50,
          max_skills_per_user: data.max_skills_per_user || 10,
        });
        setMaxPoints(data.max_skills_per_user * 100 || 1000);
      }
    } catch (error) {
      console.error('스킬 상점 설정 로드 실패:', error);
    }
  };

  const fetchShopItems = async () => {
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
        .eq('can_buy_from_shop', true)
        .order('shop_featured', { ascending: false })
        .order('name');

      if (error) throw error;
      setShopItems(data || []);
    } catch (error) {
      console.error('상점 아이템 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSellableItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('participant_inventory')
        .select(`
          *,
          room_items (
            *,
            item_categories (
              name
            )
          )
        `)
        .eq('participant_id', participantId)
        .gt('quantity', 0);

      if (error) throw error;

      if (activeMainTab === 'user') {
        setSellableItems(data || []);
      } else {
        const sellableOnly = (data || []).filter(
          (item) =>
            item.room_items &&
            item.room_items.can_sell_to_shop &&
            item.room_items.sell_price &&
            item.room_items.sell_price > 0
        );
        setSellableItems(sellableOnly);
      }
    } catch (error) {
      console.error('판매 가능 아이템 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserShopItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_shop_listings')
        .select(`
          *,
          room_items (*),
          room_participants!user_shop_listings_seller_id_fkey (nickname)
        `)
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const itemsWithSellerInfo = (data || []).map((item) => ({
        ...item,
        seller_nickname: item.room_participants?.nickname || '알 수 없는 판매자',
      }));

      setUserShopItems(itemsWithSellerInfo);
    } catch (error) {
      console.error('유저 상점 아이템 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyListedItems = async () => {
    try {
      const { data, error } = await supabase
        .from('user_shop_listings')
        .select(`
          *,
          room_items (*)
        `)
        .eq('seller_id', participantId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMyListedItems(data || []);
    } catch (error) {
      console.error('내 등록 아이템 로드 실패:', error);
    }
  };

  const fetchSkillShopItems = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('skill_shop_items')
        .select(`
          *,
          room_skills (*)
        `)
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('shop_price');

      if (error) throw error;
      setSkillShopItems(data || []);
    } catch (error) {
      console.error('스킬 상점 아이템 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchOwnedSkills = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_skills')
        .select(`
          *,
          room_skills (*)
        `)
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      if (error) throw error;
      console.log('보유 스킬 데이터:', data);
      setOwnedSkills(data || []);

      const totalUsed = (data || []).reduce(
        (sum, skill) => sum + (skill.room_skills?.point_cost || 0),
        0
      );
      setUsedPoints(totalUsed);
    } catch (error) {
      console.error('보유 스킬 로드 실패:', error);
    }
  };

  const loadPointsInfo = async () => {
    try {
      const { data, error } = await supabase
        .from('participant_points')
        .select('points, max_points')
        .eq('room_id', roomId)
        .eq('participant_id', participantId)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (!data) {
        const { data: newPoints, error: insertError } = await supabase
          .from('participant_points')
          .insert({
            room_id: roomId,
            participant_id: participantId,
            points: 50,
            max_points: 1000,
          })
          .select('points, max_points')
          .single();

        if (insertError) throw insertError;
        setCurrentPoints(newPoints?.points || 0);
        setMaxPoints(newPoints?.max_points || 1000);
      } else {
        setCurrentPoints(data?.points || 0);
        setMaxPoints(data?.max_points || 1000);
      }
    } catch (error) {
      console.error('포인트 정보 로드 실패:', error);
      setCurrentPoints(50);
      setMaxPoints(1000);
    }
  };

  // 스킬 등급 로드 함수 추가
  const fetchSkillGrades = async () => {
    try {
      const { data, error } = await supabase
        .from('skill_grades')
        .select('id, name, color')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setSkillGrades(data || []);
    } catch (error) {
      console.error('스킬 등급 로드 실패:', error);
    }
  };

  // 스킬 분류 로드 함수 추가
  const fetchSkillTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('skill_types')
        .select('id, name, color')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setSkillTypes(data || []);
    } catch (error) {
      console.error('스킬 분류 로드 실패:', error);
    }
  };

  const listItemForSale = async () => {
    if (!selectedInventoryItem || listingPrice <= 0 || listingQuantity <= 0) {
      alert('아이템, 가격, 수량을 올바르게 설정해주세요.');
      return;
    }

    if (listingQuantity > selectedInventoryItem.quantity) {
      alert('보유 수량보다 많이 등록할 수 없습니다.');
      return;
    }

    const commission = Math.floor(
      (listingPrice * userShopSettings.commission_rate) / 100
    );

    if (
      !confirm(
        `${selectedInventoryItem.room_items.name}을(를) ${listingQuantity}개, ${listingPrice}${
          room?.currency_unit || 'G'
        }에 등록하시겠습니까?${
          commission > 0
            ? `\n수수료: ${commission}${room?.currency_unit || 'G'}`
            : ''
        }`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('user_shop_listings').insert({
        room_id: roomId,
        seller_id: participantId,
        item_id: selectedInventoryItem.room_items.id,
        price: listingPrice,
        quantity: listingQuantity,
        commission_rate: userShopSettings.commission_rate,
        is_active: true,
      });

      if (error) throw error;

      if (selectedInventoryItem.quantity <= listingQuantity) {
        await supabase
          .from('participant_inventory')
          .delete()
          .eq('id', selectedInventoryItem.id);
      } else {
        await supabase
          .from('participant_inventory')
          .update({ quantity: selectedInventoryItem.quantity - listingQuantity })
          .eq('id', selectedInventoryItem.id);
      }

      alert('아이템이 성공적으로 등록되었습니다!');
      setShowListItemModal(false);
      setSelectedInventoryItem(null);
      setListingPrice(0);
      setListingQuantity(1);
      fetchUserShopItems();
      fetchMyListedItems();
      fetchSellableItems();
    } catch (error) {
      console.error('아이템 등록 실패:', error);
      alert('아이템 등록에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const buyUserShopItem = async (userShopItem: UserShopItem) => {
    if (currentCurrency < userShopItem.price) {
      alert(
        `화폐가 부족합니다. 필요: ${userShopItem.price}${
          room?.currency_unit || 'G'
        }, 보유: ${currentCurrency}${room?.currency_unit || 'G'}`
      );
      return;
    }

    if (
      !confirm(
        `${userShopItem.room_items.name}을(를) ${userShopItem.quantity}개, ${userShopItem.price}${
          room?.currency_unit || 'G'
        }에 구매하시겠습니까?`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await supabase
        .from('participant_currency')
        .update({ amount: currentCurrency - userShopItem.price })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      const commission = Math.floor(
        (userShopItem.price * userShopSettings.commission_rate) / 100
      );
      const sellerEarnings = userShopItem.price - commission;

      const { data: sellerCurrency } = await supabase
        .from('participant_currency')
        .select('amount')
        .eq('participant_id', userShopItem.seller_id)
        .eq('room_id', roomId)
        .single();

      await supabase
        .from('participant_currency')
        .update({ amount: (sellerCurrency?.amount || 0) + sellerEarnings })
        .eq('participant_id', userShopItem.seller_id)
        .eq('room_id', roomId);

      const { data: existingItem } = await supabase
        .from('participant_inventory')
        .select('*')
        .eq('participant_id', participantId)
        .eq('item_id', userShopItem.item_id)
        .single();

      if (existingItem) {
        await supabase
          .from('participant_inventory')
          .update({ quantity: existingItem.quantity + userShopItem.quantity })
          .eq('id', existingItem.id);
      } else {
        await supabase
          .from('participant_inventory')
          .insert({
            participant_id: participantId,
            item_id: userShopItem.item_id,
            quantity: userShopItem.quantity,
            received_at: new Date().toISOString(),
          });
      }

      await supabase
        .from('user_shop_listings')
        .update({ is_active: false })
        .eq('id', userShopItem.id);

      alert(`${userShopItem.room_items.name}을(를) ${userShopItem.quantity}개 구매했습니다!`);
      fetchCurrentCurrency();
      fetchUserShopItems();
      onPurchaseComplete();
    } catch (error) {
      console.error('구매 실패:', error);
      alert('구매에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const buySkill = async (skillShopItem: SkillShopItem) => {
    const skill = skillShopItem.room_skills;

    if (currentPoints < skillShopItem.shop_price) {
      alert(
        `${skillShopSettings.point_name}가 부족합니다. 필요: ${skillShopItem.shop_price}${skillShopSettings.point_name}, 보유: ${currentPoints}${skillShopSettings.point_name}`
      );
      return;
    }

    if (usedPoints + skillShopItem.shop_price > maxPoints) {
      alert(
        `${skillShopSettings.point_name} 한도를 초과합니다. 현재 사용: ${usedPoints}${skillShopSettings.point_name}, 최대: ${maxPoints}${skillShopSettings.point_name}`
      );
      return;
    }

    const isOwned = ownedSkills.some((owned) => owned.skill_id === skill.id);
    if (isOwned) {
      alert('이미 보유한 스킬입니다.');
      return;
    }

    if (
      !confirm(
        `${skill.name} 스킬을 ${skillShopItem.shop_price}${skillShopSettings.point_name}에 구매하시겠습니까?`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await supabase
        .from('participant_points')
        .update({ points: currentPoints - skillShopItem.shop_price })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      const { error: insertError } = await supabase
        .from('participant_skills')
        .insert({
          room_id: roomId,
          participant_id: participantId,
          skill_id: skill.id,
          level: 1,
          experience: 0,
          last_used: new Date().toISOString(),
        });

      if (insertError) throw insertError;

      await supabase
        .from('point_transactions')
        .insert({
          room_id: roomId,
          participant_id: participantId,
          amount: -skillShopItem.shop_price,
          transaction_type: 'skill_purchase',
          description: `스킬 구매: ${skill.name}`,
          created_at: new Date().toISOString(),
        });

      alert(`${skill.name} 스킬을 획득했습니다!`);
      setCurrentPoints(currentPoints - skillShopItem.shop_price);
      await fetchOwnedSkills();
      console.log('스킬 구매 완료, 새로고침된 보유 스킬:', ownedSkills);
    } catch (error) {
      console.error('스킬 구매 실패:', error);
      alert('스킬 구매에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const sellSkill = async (participantSkill: ParticipantSkill) => {
    const skill = participantSkill.room_skills;
    const skillShopItem = skillShopItems.find(item => item.skill_id === skill.id);
    const originalPrice = skillShopItem?.shop_price || skill.point_cost || 0;
    
    const refundAmount = Math.floor(
      (originalPrice * skillShopSettings.refund_rate) / 100
    );

    console.log('환급 계산:', {
      skillName: skill.name,
      originalPrice,
      refundRate: skillShopSettings.refund_rate,
      refundAmount
    });

    if (
      !confirm(
        `${skill.name} 스킬을 해제하고 ${refundAmount}${skillShopSettings.point_name}를 환급받으시겠습니까?`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await supabase
        .from('participant_points')
        .update({ points: currentPoints + refundAmount })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      await supabase
        .from('participant_skills')
        .delete()
        .eq('id', participantSkill.id);

      await supabase
        .from('point_transactions')
        .insert({
          room_id: roomId,
          participant_id: participantId,
          amount: refundAmount,
          transaction_type: 'skill_refund',
          description: `스킬 환급: ${skill.name}`,
          created_at: new Date().toISOString(),
        });

      alert(
        `${skill.name} 스킬을 해제하고 ${refundAmount}${skillShopSettings.point_name}를 환급받았습니다!`
      );
      setCurrentPoints(currentPoints + refundAmount);
      fetchOwnedSkills();
    } catch (error) {
      console.error('스킬 해제 실패:', error);
      alert('스킬 해제에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const purchaseItem = async (item: RoomItem) => {
    const totalCost = (item.shop_buy_price || 0) * purchaseQuantity;

    if (currentCurrency < totalCost) {
      alert(
        `화폐가 부족합니다. 필요: ${totalCost}${room?.currency_unit || 'G'}, 보유: ${currentCurrency}${room?.currency_unit || 'G'}`
      );
      return;
    }

    if (
      !confirm(
        `${item.name}을(를) ${purchaseQuantity}개 구매하시겠습니까? (총 ${totalCost}${
          room?.currency_unit || 'G'
        })`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await supabase
        .from('participant_currency')
        .update({ amount: currentCurrency - totalCost })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      const { data: existingItem } = await supabase
        .from('participant_inventory')
        .select('*')
        .eq('participant_id', participantId)
        .eq('item_id', item.id)
        .single();

      if (existingItem) {
        await supabase
          .from('participant_inventory')
          .update({ quantity: existingItem.quantity + purchaseQuantity })
          .eq('id', existingItem.id);
      } else {
        await supabase
          .from('participant_inventory')
          .insert({
            participant_id: participantId,
            item_id: item.id,
            quantity: purchaseQuantity,
            received_at: new Date().toISOString(),
          });
      }

      alert(`${item.name}을(를) ${purchaseQuantity}개 구매했습니다!`);
      setSelectedItem(null);
      setPurchaseQuantity(1);
      fetchCurrentCurrency();
      onPurchaseComplete();
    } catch (error) {
      console.error('구매 실패:', error);
      alert('구매에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const sellItem = async (inventoryItem: InventoryItem) => {
    const sellPrice = inventoryItem.room_items.sell_price || 0;

    if (
      !confirm(
        `${inventoryItem.room_items.name}을(를) ${sellPrice}${
          room?.currency_unit || 'G'
        }에 판매하시겠습니까?`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await supabase
        .from('participant_currency')
        .update({ amount: currentCurrency + sellPrice })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      if (inventoryItem.quantity <= 1) {
        await supabase
          .from('participant_inventory')
          .delete()
          .eq('id', inventoryItem.id);
      } else {
        await supabase
          .from('participant_inventory')
          .update({ quantity: inventoryItem.quantity - 1 })
          .eq('id', inventoryItem.id);
      }

      alert(`${inventoryItem.room_items.name}을(를) 판매했습니다!`);
      fetchCurrentCurrency();
      fetchSellableItems();
      onPurchaseComplete();
    } catch (error) {
      console.error('판매 실패:', error);
      alert('판매에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const filteredSkillShopItems = skillShopItems.filter((shopItem) => {
    const skill = shopItem.room_skills;
    
    // 분류 필터링 - 실제 생성된 분류 ID와 비교
    if (skillFilter !== 'all' && skill.type_id !== skillFilter) return false;
    
    // 등급 필터링 - 실제 생성된 등급 ID와 비교
    if (rarityFilter && skill.grade_id !== rarityFilter) return false;
    
    // 검색어 필터링
    if (
      searchQuery &&
      !skill.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
      return false;
    return true;
  });

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common':
        return 'text-gray-600 bg-gray-100';
      case 'uncommon':
        return 'text-green-600 bg-green-100';
      case 'rare':
        return 'text-blue-600 bg-blue-100';
      case 'epic':
        return 'text-purple-600 bg-purple-100';
      case 'legendary':
        return 'text-yellow-600 bg-yellow-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getSkillTypeIcon = (type: string) => {
    switch (type) {
      case 'attack':
        return '⚔️';
      case 'support':
        return '🛡️';
      case 'passive':
        return '🔮';
      default:
        return '✨';
    }
  };

  // 등급 이름 가져오기 함수 추가
  const getGradeName = (gradeId: string) => {
    const grade = skillGrades.find(g => g.id === gradeId);
    return grade ? grade.name : '일반';
  };

  // 분류 이름 가져오기 함수 추가
  const getTypeName = (typeId: string) => {
    const type = skillTypes.find(t => t.id === typeId);
    return type ? type.name : '';
  };

  // 등급 색상 가져오기 함수 수정
  const getGradeColor = (gradeId: string) => {
    const grade = skillGrades.find(g => g.id === gradeId);
    if (grade) {
      return `text-white`;
    }
    // 기본 등급 색상
    return 'text-gray-600 bg-gray-100';
  };

  // 분류 색상 가져오기 함수 추가
  const getTypeColor = (typeId: string) => {
    const type = skillTypes.find(t => t.id === typeId);
    if (type) {
      return `text-white`;
    }
    return 'text-gray-600 bg-gray-100';
  };

  // 지정 상점 관련 함수들
  const fetchDesignatedShops = async () => {
    try {
      const { data, error } = await supabase
        .from('designated_shops')
        .select('*')
        .eq('room_id', roomId)
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;
      setDesignatedShops(data || []);
    } catch (error) {
      console.error('지정 상점 로드 실패:', error);
    }
  };

  const checkShopAccess = async (shopId: string) => {
    try {
      const { data: requirements, error: reqError } = await supabase
        .from('designated_shop_requirements')
        .select(`
          *,
          room_items(name, image_url)
        `)
        .eq('shop_id', shopId);

      if (reqError) throw reqError;

      if (!requirements || requirements.length === 0) {
        setHasAccessToShop(true);
        return;
      }

      const { data: inventory, error: invError } = await supabase
        .from('participant_inventory')
        .select('item_id, quantity')
        .eq('participant_id', participantId);

      if (invError) throw invError;

      const hasAllItems = requirements.every(req => {
        const inventoryItem = inventory?.find(inv => inv.item_id === req.required_item_id);
        return inventoryItem && inventoryItem.quantity >= req.quantity_required;
      });

      setHasAccessToShop(hasAllItems);
    } catch (error) {
      console.error('상점 접근 권한 확인 실패:', error);
      setHasAccessToShop(false);
    }
  };

  const fetchDesignatedShopItems = async (shopId: string) => {
    try {
      const { data, error } = await supabase
        .from('designated_shop_items')
        .select(`
          *,
          room_items(*)
        `)
        .eq('shop_id', shopId)
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;
      setDesignatedShopItems(data || []);
    } catch (error) {
      console.error('지정 상점 아이템 로드 실패:', error);
    }
  };

  const purchaseDesignatedShopItem = async (shopItem: any) => {
    if (currentCurrency < shopItem.price) {
      alert(
        `화폐가 부족합니다. 필요: ${shopItem.price}${
          room?.currency_unit || 'G'
        }, 보유: ${currentCurrency}${room?.currency_unit || 'G'}`
      );
      return;
    }

    if (
      !confirm(
        `${shopItem.room_items.name}을(를) ${shopItem.price}${
          room?.currency_unit || 'G'
        }에 구매하시겠습니까?`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await supabase
        .from('participant_currency')
        .update({ amount: currentCurrency - shopItem.price })
        .eq('participant_id', participantId)
        .eq('room_id', roomId);

      const { data: existingItem } = await supabase
        .from('participant_inventory')
        .select('*')
        .eq('participant_id', participantId)
        .eq('item_id', shopItem.item_id)
        .single();

      if (existingItem) {
        await supabase
          .from('participant_inventory')
          .update({ quantity: existingItem.quantity + 1 })
          .eq('id', existingItem.id);
      } else {
        await supabase
          .from('participant_inventory')
          .insert({
            participant_id: participantId,
            item_id: shopItem.item_id,
            quantity: 1,
            received_at: new Date().toISOString(),
          });
      }

      if (shopItem.stock > 0) {
        await supabase
          .from('designated_shop_items')
          .update({ stock: shopItem.stock - 1 })
          .eq('id', shopItem.id);
      }

      alert(`${shopItem.room_items.name}을(를) 구매했습니다!`);
      fetchCurrentCurrency();
      fetchDesignatedShopItems(selectedDesignatedShop.id);
      onPurchaseComplete();
    } catch (error) {
      console.error('구매 실패:', error);
      alert('구매에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 필터링된 유저 상점 아이템 계산
  const filteredUserShopItems = userShopItems.filter((userShopItem) => {
    if (
      searchQuery &&
      !userShopItem.room_items.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          {/* 헤더 */}
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-bold flex items-center">
                <i className="ri-store-3-line mr-3 text-2xl text-blue-600"></i>
                통합 상점
              </h2>
              <div className="flex items-center space-x-6 mt-2">
                <div className="flex items-center space-x-2">
                  <i className="ri-coins-line text-yellow-600"></i>
                  <span className="text-sm font-medium">
                    {currentCurrency.toLocaleString()} {room?.currency_unit || 'G'}
                  </span>
                </div>
                {activeMainTab === 'point' && (
                  <div className="flex items-center space-x-2">
                    <i className="ri-star-line text-purple-600"></i>
                    <span className="text-sm font-medium">
                      {currentPoints}
                      {skillShopSettings.point_name} / {maxPoints}
                      {skillShopSettings.point_name}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {/* 메인 탭 */}
          <div className="flex mb-6 bg-gray-100 rounded-xl p-1">
            <button
              onClick={() => setActiveMainTab('general')}
              className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-200 cursor-pointer ${
                activeMainTab === 'general'
                  ? 'bg-white text-blue-600 shadow-md transform scale-105'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              <div className="flex items-center justify-center space-x-2">
                <i className="ri-store-line text-lg"></i>
                <span>일반 상점</span>
              </div>
              <p className="text-xs mt-1 opacity-75">기본 상점 기능</p>
            </button>
            <button
              onClick={() => setActiveMainTab('designated')}
              className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-200 cursor-pointer ${
                activeMainTab === 'designated'
                  ? 'bg-white text-purple-600 shadow-md transform scale-105'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              <div className="flex items-center justify-center space-x-2">
                <i className="ri-vip-crown-line text-lg"></i>
                <span>지정 상점</span>
              </div>
              <p className="text-xs mt-1 opacity-75">특수 아이템 필요</p>
            </button>
            <button
              onClick={() => setActiveMainTab('user')}
              className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-200 cursor-pointer ${
                activeMainTab === 'user'
                  ? 'bg-white text-green-600 shadow-md transform scale-105'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              <div className="flex items-center justify-center space-x-2">
                <i className="ri-user-line text-lg"></i>
                <span>유저 상점</span>
              </div>
              <p className="text-xs mt-1 opacity-75">유저간 거래</p>
            </button>
            <button
              onClick={() => setActiveMainTab('point')}
              className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-200 cursor-pointer ${
                activeMainTab === 'point'
                  ? 'bg-white text-purple-600 shadow-md transform scale-105'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              <div className="flex items-center justify-center space-x-2">
                <i className="ri-magic-line text-lg"></i>
                <span>스킬 상점</span>
              </div>
              <p className="text-xs mt-1 opacity-75">스킬 구매/해제</p>
            </button>
          </div>

          {/* 일반 상점 */}
          {activeMainTab === 'general' && (
            <div className="space-y-6">
              {/* 서브 탭 */}
              <div className="flex mb-4 bg-blue-50 rounded-lg p-1">
                <button
                  onClick={() => setActiveSubTab('buy')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'buy'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-blue-600 hover:text-blue-800'
                  }`}
                  type="button"
                >
                  🛒 구매
                </button>
                <button
                  onClick={() => setActiveSubTab('sell')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'sell'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-blue-600 hover:text-blue-800'
                  }`}
                  type="button"
                >
                  💰 판매
                </button>
              </div>

              {/* 검색 */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="아이템 검색..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* 구매 탭 */}
              {activeSubTab === 'buy' && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">구매 가능한 아이템</h3>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                      <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                    </div>
                  ) : shopItems.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-shopping-cart-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">구매 가능한 아이템이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {shopItems
                        .filter(
                          (item) =>
                            !searchQuery ||
                            item.name.toLowerCase().includes(searchQuery.toLowerCase())
                        )
                        .map((item) => (
                          <div
                            key={item.id}
                            className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow bg-white"
                          >
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-full h-32 object-cover rounded-lg mb-3"
                            />
                            <h4 className="font-medium text-sm mb-2">{item.name}</h4>
                            <p className="text-xs text-gray-600 mb-3 line-clamp-2">
                              {item.description}
                            </p>
                            <div className="flex justify-between items-center mb-3">
                              <span className="font-semibold text-blue-600">
                                {item.shop_buy_price?.toLocaleString()} {room?.currency_unit || 'G'}
                              </span>
                              <span
                                className={`text-xs px-2 py-1 rounded-full ${getRarityColor(
                                  item.rarity
                                )}`}
                              >
                                {item.rarity}
                              </span>
                            </div>
                            <button
                              onClick={() => setSelectedItem(item)}
                              className="w-full bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer"
                              type="button"
                            >
                              구매하기
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* 판매 탭 */}
              {activeSubTab === 'sell' && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">판매 가능한 아이템</h3>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                      <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                    </div>
                  ) : sellableItems.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-money-dollar-circle-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">판매 가능한 아이템이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {sellableItems
                        .filter(
                          (item) =>
                            !searchQuery ||
                            item.room_items.name.toLowerCase().includes(searchQuery.toLowerCase())
                        )
                        .map((inventoryItem) => (
                          <div
                            key={inventoryItem.id}
                            className="border border-gray-200 rounded-lg p-4 bg-white hover:shadow-md transition-shadow"
                          >
                            <div className="flex items-center space-x-3 mb-3">
                              <img
                                src={inventoryItem.room_items.image_url}
                                alt={inventoryItem.room_items.name}
                                className="w-12 h-12 rounded-lg object-cover"
                              />
                              <div className="flex-1">
                                <h4 className="font-medium text-sm">{inventoryItem.room_items.name}</h4>
                                <p className="text-xs text-gray-600">
                                  보유: {inventoryItem.quantity}개
                                </p>
                                <p className="text-xs text-green-600 font-medium">
                                  판매가: {inventoryItem.room_items.sell_price?.toLocaleString()}{' '}
                                  {room?.currency_unit || 'G'}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => sellItem(inventoryItem)}
                              className="w-full bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors cursor-pointer"
                              type="button"
                            >
                              판매하기
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 유저 상점 */}
          {activeMainTab === 'user' && (
            <div className="space-y-6">
              {/* 서브 탭 */}
              <div className="flex mb-4 bg-green-50 rounded-lg p-1">
                <button
                  onClick={() => setActiveSubTab('buy')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'buy'
                      ? 'bg-green-600 text-white shadow-sm'
                      : 'text-green-600 hover:text-green-800'
                  }`}
                  type="button"
                >
                  🛒 구매
                </button>
                <button
                  onClick={() => setActiveSubTab('sell')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'sell'
                      ? 'bg-green-600 text-white shadow-sm'
                      : 'text-green-600 hover:text-green-800'
                  }`}
                  type="button"
                >
                  💰 등록
                </button>
                <button
                  onClick={() => setActiveSubTab('manage')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'manage'
                      ? 'bg-green-600 text-white shadow-sm'
                      : 'text-green-600 hover:text-green-800'
                  }`}
                  type="button"
                >
                  📋 관리
                </button>
              </div>

              {/* 검색 */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="아이템 검색..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500"
                />
              </div>

              {/* 구매 탭 */}
              {activeSubTab === 'buy' && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">유저 등록 아이템</h3>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                      <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                    </div>
                  ) : filteredUserShopItems.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-user-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">등록된 아이템이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {filteredUserShopItems.map((userShopItem) => (
                        <div
                          key={userShopItem.id}
                          className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow bg-white"
                        >
                          <img
                            src={userShopItem.room_items.image_url}
                            alt={userShopItem.room_items.name}
                            className="w-full h-32 object-cover rounded-lg mb-3"
                          />
                          <h4 className="font-medium text-sm mb-2">{userShopItem.room_items.name}</h4>
                          <p className="text-xs text-gray-600 mb-2">
                            판매자: {userShopItem.seller_nickname}
                          </p>
                          <div className="flex justify-between items-center mb-3">
                            <span className="font-semibold text-green-600">
                              {userShopItem.price.toLocaleString()}{' '}
                              {room?.currency_unit || 'G'}
                            </span>
                            <div className="text-right">
                              <span
                                className={`text-xs px-2 py-1 rounded-full ${getRarityColor(
                                  userShopItem.room_items.rarity
                                )}`}
                              >
                                {userShopItem.room_items.rarity}
                              </span>
                              <p className="text-xs text-gray-600 mt-1">
                                수량: {userShopItem.quantity}개
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => buyUserShopItem(userShopItem)}
                            disabled={userShopItem.seller_id === participantId}
                            className="w-full bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                            type="button"
                          >
                            {userShopItem.seller_id === participantId ? '내 아이템' : '구매하기'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 등록 탭 */}
              {activeSubTab === 'sell' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-semibold text-lg">아이템 등록</h3>
                    <div className="text-sm text-gray-600">
                      등록 슬롯: {myListedItems.length}/
                      {userShopSettings.max_listings_per_user}
                    </div>
                  </div>

                  {myListedItems.length >= userShopSettings.max_listings_per_user ? (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <p className="text-yellow-800">
                        등록 슬롯이 가득 찼습니다. 기존 아이템을 취소한 후 새로운 아이템을 등록하세요.
                      </p>
                    </div>
                  ) : sellableItems.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-inbox-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">등록할 수 있는 아이템이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {sellableItems
                        .filter(
                          (item) =>
                            !searchQuery ||
                            item.room_items.name.toLowerCase().includes(searchQuery.toLowerCase())
                        )
                        .map((inventoryItem) => (
                          <div
                            key={inventoryItem.id}
                            className="border border-gray-200 rounded-lg p-4 bg-white hover:shadow-md transition-shadow"
                          >
                            <div className="flex items-center space-x-3 mb-3">
                              <img
                                src={inventoryItem.room_items.image_url}
                                alt={inventoryItem.room_items.name}
                                className="w-12 h-12 rounded-lg object-cover"
                              />
                              <div className="flex-1">
                                <h4 className="font-medium text-sm">
                                  {inventoryItem.room_items.name}
                                </h4>
                                <p className="text-xs text-gray-600">
                                  보유: {inventoryItem.quantity}개
                                </p>
                                <p className="text-xs text-blue-600">
                                  추천가:{' '}
                                  {inventoryItem.room_items.sell_price?.toLocaleString()}{' '}
                                  {room?.currency_unit || 'G'}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                setSelectedInventoryItem(inventoryItem);
                                setListingPrice(inventoryItem.room_items.sell_price || 0);
                                setListingQuantity(1);
                                setShowListItemModal(true);
                              }}
                              className="w-full bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors cursor-pointer"
                              type="button"
                            >
                              등록하기
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* 관리 탭 */}
              {activeSubTab === 'manage' && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">내 등록 아이템</h3>
                  {myListedItems.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-file-list-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">등록한 아이템이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {myListedItems.map((userShopItem) => (
                        <div
                          key={userShopItem.id}
                          className="border border-gray-200 rounded-lg p-4 bg-white"
                        >
                          <div className="flex items-center space-x-3 mb-3">
                            <img
                              src={userShopItem.room_items.image_url}
                              alt={userShopItem.room_items.name}
                              className="w-12 h-12 rounded-lg object-cover"
                            />
                            <div className="flex-1">
                              <h4 className="font-medium text-sm">
                                {userShopItem.room_items.name}
                              </h4>
                              <p className="text-xs text-green-600 font-medium">
                                {userShopItem.price.toLocaleString()}{' '}
                                {room?.currency_unit || 'G'}
                              </p>
                              <p className="text-xs text-gray-500">
                                수량: {userShopItem.quantity}개 | {new Date(userShopItem.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={async () => {
                              if (
                                confirm(
                                  '등록을 취소하시겠습니까? 아이템이 인벤토리로 돌아갑니다.'
                                )
                              ) {
                                try {
                                  await supabase
                                    .from('user_shop_listings')
                                    .update({ is_active: false })
                                    .eq('id', userShopItem.id);

                                  const { data: existingItem } = await supabase
                                    .from('participant_inventory')
                                    .select('*')
                                    .eq('participant_id', participantId)
                                    .eq('item_id', userShopItem.item_id)
                                    .single();

                                  if (existingItem) {
                                    await supabase
                                      .from('participant_inventory')
                                      .update({ quantity: existingItem.quantity + userShopItem.quantity })
                                      .eq('id', existingItem.id);
                                  } else {
                                    await supabase
                                      .from('participant_inventory')
                                      .insert({
                                        participant_id: participantId,
                                        item_id: userShopItem.item_id,
                                        quantity: userShopItem.quantity,
                                        received_at: new Date().toISOString(),
                                      });
                                  }

                                  alert('등록이 취소되었습니다.');
                                  fetchMyListedItems();
                                  fetchSellableItems();
                                } catch (error) {
                                  console.error('등록 취소 실패:', error);
                                  alert('등록 취소에 실패했습니다.');
                                }
                              }
                            }}
                            className="w-full bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer"
                            type="button"
                          >
                            등록 취소
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 포인트 상점 */}
          {activeMainTab === 'point' && (
            <div className="space-y-6">
              {/* 서브 탭 */}
              <div className="flex mb-4 bg-purple-50 rounded-lg p-1">
                <button
                  onClick={() => setActiveSubTab('buy')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'buy'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-purple-600 hover:text-purple-800'
                  }`}
                  type="button"
                >
                  🛒 스킬 구매
                </button>
                <button
                  onClick={() => setActiveSubTab('manage')}
                  className={`flex-1 py-2 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                    activeSubTab === 'manage'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-purple-600 hover:text-purple-800'
                  }`}
                  type="button"
                >
                  📋 보유 스킬
                </button>
              </div>

              {/* 필터 및 검색 부분 수정 */}
              <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="스킬 검색..."
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-500"
                  />
                  <select
                    value={skillFilter}
                    onChange={(e) => setSkillFilter(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-500 pr-8"
                  >
                    <option value="all">모든 분류</option>
                    {skillTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rarityFilter}
                    onChange={(e) => setRarityFilter(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-500 pr-8"
                  >
                    <option value="">모든 등급</option>
                    {skillGrades.map((grade) => (
                      <option key={grade.id} value={grade.id}>
                        {grade.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 스킬 구매 탭 */}
              {activeSubTab === 'buy' && (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">구매 가능한 스킬</h3>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                      <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                    </div>
                  ) : filteredSkillShopItems.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-magic-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">구매 가능한 스킬이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredSkillShopItems.map((shopItem) => {
                        const skill = shopItem.room_skills;
                        const isOwned = ownedSkills.some(
                          (owned) => owned.skill_id === skill.id
                        );
                        const canAfford = currentPoints >= shopItem.shop_price;
                        const withinLimit =
                          usedPoints + shopItem.shop_price <= maxPoints;

                        return (
                          <div
                            key={shopItem.id}
                            className={`border rounded-lg p-4 transition-shadow ${
                              isOwned
                                ? 'border-green-300 bg-green-50'
                                : 'border-gray-200 bg-white hover:shadow-md'
                            }`}
                          >
                            <div className="flex items-center space-x-3 mb-3">
                              <img
                                src={skill.image_url}
                                alt={skill.name}
                                className="w-12 h-12 rounded-lg object-cover"
                              />
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <span className="text-lg">
                                    {getSkillTypeIcon(skill.skill_type)}
                                  </span>
                                  <h4 className="font-medium text-sm">{skill.name}</h4>
                                </div>
                                <p className="text-xs text-gray-600 line-clamp-2">
                                  {skill.description}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2 mb-3">
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500">비용</span>
                                <span className="font-semibold text-purple-600">
                                  {shopItem.shop_price}
                                  {skillShopSettings.point_name}
                                </span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500">분류</span>
                                {skill.type_id ? (
                                  <span
                                    className={`text-xs px-2 py-1 rounded-full ${getTypeColor(skill.type_id)}`}
                                    style={{ backgroundColor: skillTypes.find(t => t.id === skill.type_id)?.color }}
                                  >
                                    {getTypeName(skill.type_id)}
                                  </span>
                                ) : (
                                  <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                                    {skill.skill_type}
                                  </span>
                                )}
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500">등급</span>
                                {skill.grade_id ? (
                                  <span
                                    className={`text-xs px-2 py-1 rounded-full ${getGradeColor(skill.grade_id)}`}
                                    style={{ backgroundColor: skillGrades.find(g => g.id === skill.grade_id)?.color }}
                                  >
                                    {getGradeName(skill.grade_id)}
                                  </span>
                                ) : (
                                  <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                                    일반
                                  </span>
                                )}
                              </div>
                              {skill.cooldown_minutes && (
                                <div className="flex justify-between items-center">
                                  <span className="text-xs text-gray-500">
                                    쿨타임
                                  </span>
                                  <span className="text-xs text-gray-600">
                                    {skill.cooldown_minutes}분
                                  </span>
                                </div>
                              )}
                            </div>

                            <button
                              onClick={() => buySkill(shopItem)}
                              disabled={isOwned || !canAfford || !withinLimit}
                              className={`w-full py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                                isOwned
                                  ? 'bg-green-100 text-green-800 cursor-not-allowed'
                                  : !canAfford || !withinLimit
                                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                  : 'bg-purple-600 text-white hover:bg-purple-700'
                              }`}
                              type="button"
                            >
                              {isOwned
                                ? '보유 중'
                                : !canAfford
                                ? `${skillShopSettings.point_name} 부족`
                                : !withinLimit
                                ? '한도 초과'
                                : '구매하기'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 보유 스킬 탭 */}
              {activeSubTab === 'manage' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-semibold text-lg">보유 스킬</h3>
                    <div className="text-sm text-gray-600">
                      사용 {skillShopSettings.point_name}: {usedPoints}/
                      {maxPoints}
                      {skillShopSettings.point_name}
                    </div>
                  </div>

                  {ownedSkills.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="ri-star-line text-4xl text-gray-300 mb-2 block"></i>
                      <p className="text-gray-600">보유한 스킬이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {ownedSkills.map((participantSkill) => {
                        const skill = participantSkill.room_skills;
                        const skillShopItem = skillShopItems.find(item => item.skill_id === skill.id);
                        const originalPrice = skillShopItem?.shop_price || skill.point_cost || 0;
                        const refundAmount = Math.floor(
                          (originalPrice * skillShopSettings.refund_rate) / 100
                        );

                        return (
                          <div
                            key={participantSkill.id}
                            className="border border-green-300 rounded-lg p-4 bg-green-50"
                          >
                            <div className="flex items-center space-x-3 mb-3">
                              <img
                                src={skill.image_url}
                                alt={skill.name}
                                className="w-12 h-12 rounded-lg object-cover"
                              />
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <span className="text-lg">
                                    {getSkillTypeIcon(skill.skill_type)}
                                  </span>
                                  <h4 className="font-medium text-sm">{skill.name}</h4>
                                </div>
                                <p className="text-xs text-gray-600 line-clamp-2">
                                  {skill.description}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2 mb-3">
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500">
                                  환급 {skillShopSettings.point_name}
                                </span>
                                <span className="text-xs text-green-600">
                                  {refundAmount}
                                  {skillShopSettings.point_name} ({skillShopSettings.refund_rate}
                                  %)
                                </span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500">획득일</span>
                                <span className="text-xs text-gray-600">
                                  {new Date(participantSkill.acquired_at).toLocaleDateString()}
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={() => sellSkill(participantSkill)}
                              className="w-full bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer"
                              type="button"
                            >
                              해제하기 ({refundAmount}
                              {skillShopSettings.point_name} 환급)
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 지정 상점 */}
          {activeMainTab === 'designated' && (
            <div className="space-y-6">
              {designatedShops.length === 0 ? (
                <div className="text-center py-12">
                  <i className="ri-vip-crown-line text-6xl text-gray-300 mb-4 block"></i>
                  <h3 className="text-xl font-semibold text-gray-600 mb-2">지정 상점이 없습니다</h3>
                  <p className="text-gray-500">관리자가 지정 상점을 설정하지 않았습니다.</p>
                </div>
              ) : !selectedDesignatedShop ? (
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg flex items-center">
                    <i className="ri-vip-crown-line mr-2 text-purple-600"></i>
                    지정 상점 목록
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {designatedShops.map((shop) => (
                      <button
                        key={shop.id}
                        onClick={async () => {
                          setSelectedDesignatedShop(shop);
                          await checkShopAccess(shop.id);
                          await fetchDesignatedShopItems(shop.id);
                        }}
                        className="p-6 border border-gray-200 rounded-xl hover:shadow-lg transition-all bg-white text-left group"
                        type="button"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center group-hover:bg-purple-200 transition-colors">
                            <i className={`${shop.icon || 'ri-store-line'} text-purple-600 text-xl`}></i>
                          </div>
                          <i className="ri-arrow-right-line text-gray-400 group-hover:text-gray-600"></i>
                        </div>
                        <h4 className="font-bold text-gray-800 mb-2">{shop.name}</h4>
                        <p className="text-sm text-gray-600 line-clamp-2">{shop.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* 상점 헤더 */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <button
                        onClick={() => {
                          setSelectedDesignatedShop(null);
                          setDesignatedShopItems([]);
                          setHasAccessToShop(false);
                        }}
                        className="w-10 h-10 flex items-center justify-center bg-gray-100 rounded-lg hover:bg-gray-200 cursor-pointer"
                        type="button"
                      >
                        <i className="ri-arrow-left-line text-gray-600"></i>
                      </button>
                      <div>
                        <h3 className="text-xl font-bold text-gray-800">{selectedDesignatedShop.name}</h3>
                        <p className="text-sm text-gray-600">{selectedDesignatedShop.description}</p>
                      </div>
                    </div>
                  </div>

                  {/* 접근 권한 확인 */}
                  {!hasAccessToShop ? (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                      <i className="ri-lock-line text-4xl text-red-400 mb-4 block"></i>
                      <h4 className="font-bold text-red-800 mb-2">접근 권한이 없습니다</h4>
                      <p className="text-red-700 mb-4">이 상점을 이용하려면 특정 아이템이 필요합니다.</p>
                      <button
                        onClick={() => checkShopAccess(selectedDesignatedShop.id)}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
                        type="button"
                      >
                        다시 확인
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <div className="flex items-center space-x-2">
                          <i className="ri-check-line text-green-600"></i>
                          <span className="text-green-800 font-medium">접근 권한이 확인되었습니다</span>
                        </div>
                      </div>

                      {/* 상점 아이템 목록 */}
                      {loading ? (
                        <div className="text-center py-8">
                          <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                          <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
                        </div>
                      ) : designatedShopItems.length === 0 ? (
                        <div className="text-center py-8">
                          <i className="ri-shopping-cart-line text-4xl text-gray-300 mb-2 block"></i>
                          <p className="text-gray-600">판매 중인 아이템이 없습니다.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                          {designatedShopItems.map((shopItem) => (
                            <div
                              key={shopItem.id}
                              className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow bg-white"
                            >
                              <img
                                src={shopItem.room_items.image_url}
                                alt={shopItem.room_items.name}
                                className="w-full h-32 object-cover rounded-lg mb-3"
                              />
                              <h4 className="font-medium text-sm mb-2">{shopItem.room_items.name}</h4>
                              <p className="text-xs text-gray-600 mb-3 line-clamp-2">
                                {shopItem.room_items.description}
                              </p>
                              <div className="flex justify-between items-center mb-3">
                                <span className="font-semibold text-purple-600">
                                  {shopItem.price.toLocaleString()} {room?.currency_unit || 'G'}
                                </span>
                                {shopItem.stock > 0 && (
                                  <span className="text-xs text-gray-500">
                                    재고: {shopItem.stock}개
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => purchaseDesignatedShopItem(shopItem)}
                                disabled={shopItem.stock === 0}
                                className="w-full bg-purple-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                                type="button"
                              >
                                {shopItem.stock === 0 ? '품절' : '구매하기'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 아이템 등록 모달 */}
          {showListItemModal && selectedInventoryItem && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-md">
                <div className="p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">아이템 등록</h3>
                    <button
                      onClick={() => {
                        setShowListItemModal(false);
                        setSelectedInventoryItem(null);
                        setListingPrice(0);
                        setListingQuantity(1);
                      }}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <img
                        src={selectedInventoryItem.room_items.image_url}
                        alt={selectedInventoryItem.room_items.name}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                      <div>
                        <h4 className="font-medium">{selectedInventoryItem.room_items.name}</h4>
                        <p className="text-sm text-gray-600">
                          보유: {selectedInventoryItem.quantity}개
                        </p>
                        <p className="text-sm text-blue-600">
                          추천가:{' '}
                          {selectedInventoryItem.room_items.sell_price?.toLocaleString()}{' '}
                          {room?.currency_unit || 'G'}
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">판매 가격</label>
                      <input
                        type="number"
                        value={listingPrice}
                        onChange={(e) => setListingPrice(parseInt(e.target.value) || 0)}
                        min="1"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500"
                        placeholder="판매 가격을 입력하세요"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">판매 수량</label>
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => setListingQuantity(Math.max(1, listingQuantity - 1))}
                          className="w-8 h-8 flex items-center justify-center bg-gray-200 rounded text-sm hover:bg-gray-300 cursor-pointer"
                          type="button"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          value={listingQuantity}
                          onChange={(e) => setListingQuantity(Math.max(1, Math.min(parseInt(e.target.value) || 1, selectedInventoryItem?.quantity || 1)))}
                          min="1"
                          max={selectedInventoryItem?.quantity || 1}
                          className="w-20 px-2 py-1 border border-gray-300 rounded text-center focus:outline-none focus:border-green-500"
                        />
                        <button
                          onClick={() => setListingQuantity(Math.min(listingQuantity + 1, selectedInventoryItem?.quantity || 1))}
                          className="w-8 h-8 flex items-center justify-center bg-gray-200 rounded text-sm hover:bg-gray-300 cursor-pointer"
                          type="button"
                        >
                          +
                        </button>
                        <button
                          onClick={() => setListingQuantity(selectedInventoryItem?.quantity || 1)}
                          className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 cursor-pointer"
                          type="button"
                        >
                          전체
                        </button>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">
                        최대: {selectedInventoryItem?.quantity}개
                      </p>
                    </div>

                    {userShopSettings.commission_rate > 0 && (
                      <div className="bg-yellow-50 p-3 rounded-lg">
                        <div className="flex justify-between items-center text-sm">
                          <span>
                            수수료 ({userShopSettings.commission_rate}%):
                          </span>
                          <span className="text-red-600">
                            -{Math.floor(listingPrice * userShopSettings.commission_rate / 100)}{' '}
                            {room?.currency_unit || 'G'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-sm font-medium mt-1">
                          <span>실제 수익:</span>
                          <span className="text-green-600">
                            {listingPrice - Math.floor(listingPrice * userShopSettings.commission_rate / 100)}{' '}
                            {room?.currency_unit || 'G'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-sm text-gray-600 mt-1">
                          <span>등록 수량:</span>
                          <span>{listingQuantity}개</span>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button
                        onClick={() => {
                          setShowListItemModal(false);
                          setSelectedInventoryItem(null);
                          setListingPrice(0);
                          setListingQuantity(1);
                        }}
                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer"
                        type="button"
                      >
                        취소
                      </button>
                      <button
                        onClick={listItemForSale}
                        disabled={loading || listingPrice <= 0 || listingQuantity <= 0 || listingQuantity > (selectedInventoryItem?.quantity || 0)}
                        className="flex-1 bg-green-600 text-white py-2 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                        type="button"
                      >
                        등록하기
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 구매 확인 모달 (일반 상점용) */}
          {selectedItem && activeMainTab === 'general' && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
              <div className="bg-white rounded-xl w-full max-w-md">
                <div className="p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">구매 확인</h3>
                    <button
                      onClick={() => setSelectedItem(null)}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-close-line text-xl"></i>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <img
                        src={selectedItem.image_url}
                        alt={selectedItem.name}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                      <div>
                        <h4 className="font-medium">{selectedItem.name}</h4>
                        <p className="text-sm text-gray-600">{selectedItem.description}</p>
                        <span className="text-sm font-semibold text-blue-600">
                          {selectedItem.shop_buy_price?.toLocaleString()}{' '}
                          {room?.currency_unit || 'G'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">구매 수량</label>
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => setPurchaseQuantity(Math.max(1, purchaseQuantity - 1))}
                          className="w-8 h-8 flex items-center justify-center bg-gray-200 rounded text-sm hover:bg-gray-300 cursor-pointer"
                          type="button"
                        >
                          -
                        </button>
                        <span className="w-12 text-center font-medium">{purchaseQuantity}</span>
                        <button
                          onClick={() => setPurchaseQuantity(purchaseQuantity + 1)}
                          className="w-8 h-8 flex items-center justify-center bg-gray-200 rounded text-sm hover:bg-gray-300 cursor-pointer"
                          type="button"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="bg-blue-50 p-3 rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm">총 가격:</span>
                        <span className="font-bold text-blue-600">
                          {((selectedItem.shop_buy_price || 0) * purchaseQuantity).toLocaleString()}{' '}
                          {room?.currency_unit || 'G'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-sm text-gray-600">
                        <span>보유 화폐:</span>
                        <span>
                          {currentCurrency.toLocaleString()} {room?.currency_unit || 'G'}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => setSelectedItem(null)}
                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-medium hover:bg-gray-600 transition-colors cursor-pointer"
                        type="button"
                      >
                        취소
                      </button>
                      <button
                        onClick={() => purchaseItem(selectedItem)}
                        disabled={loading || currentCurrency < (selectedItem.shop_buy_price || 0) * purchaseQuantity}
                        className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                        type="button"
                      >
                        구매하기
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

export default ShopModal;