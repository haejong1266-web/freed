
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';

interface StoryScenario {
  id: string;
  title: string;
  description?: string;
  background_image?: string;
  display_order: number;
  room_id: string;
  is_active: boolean;
  created_at: string;
  story_pages?: StoryPage[];
  // 새로운 필드 - 분 단위로 변경
  allow_repeat?: boolean;
  repeat_cooldown_minutes?: number;
  max_repeat_count?: number; // 추가: 최대 반복 횟수
}

interface StoryPage {
  id: string;
  title: string;
  content: string;
  background_image?: string;
  display_order: number;
  room_id: string;
  scenario_id?: string;
  is_start_page: boolean;
  is_active: boolean;
  created_at: string;
  story_choices?: StoryChoice[];
}

interface StoryChoice {
  id: string;
  story_page_id: string;
  choice_text: string;
  next_page_id?: string;
  reward_type: string;
  reward_currency_amount: number;
  reward_item_id?: string;
  reward_item_quantity: number;
  reward_skill_id?: string;
  reward_skill_experience: number;
  condition_type: string;
  condition_value: number;
  condition_item_id?: string;
  is_repeatable: boolean;
  display_order: number;
  next_page?: { title: string };
  reward_item?: { name: string; image_url?: string };
  reward_skill?: { name: string; image_url?: string };
  // 소모 관련 필드 추가
  consume_type?: string;
  consume_currency_amount?: number;
  consume_item_id?: string;
  consume_item_quantity?: number;
}

export default function StoryManagerPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [scenarios, setScenarios] = useState<StoryScenario[]>([]);
  const [selectedScenario, setSelectedScenario] = useState<StoryScenario | null>(null);
  const [storyPages, setStoryPages] = useState<StoryPage[]>([]);
  const [roomItems, setRoomItems] = useState<any[]>([]);
  const [roomSkills, setRoomSkills] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPage, setSelectedPage] = useState<StoryPage | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCreatorModal, setShowCreatorModal] = useState(false);
  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [currentView, setCurrentView] = useState<'scenarios' | 'pages'>('scenarios');
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingPage, setEditingPage] = useState<StoryPage | null>(null);
  const [editingScenario, setEditingScenario] = useState<StoryScenario | null>(null);
  const [showScenarioEditModal, setShowScenarioEditModal] = useState(false);
  const [showImageGallery, setShowImageGallery] = useState(false);
  const [galleryType, setGalleryType] = useState<'scenario' | 'story'>('scenario');

  const openScenarioEditor = (scenario: StoryScenario) => {
    setEditingScenario(scenario);
    setScenarioForm({
      title: scenario.title,
      description: scenario.description || '',
      background_image: scenario.background_image || '',
      display_order: scenario.display_order,
      is_active: scenario.is_active,
      image_prompt: '',
      allow_repeat: scenario.allow_repeat || false,
      repeat_cooldown_minutes: scenario.repeat_cooldown_minutes || 0, // 분 단위로 변경
      max_repeat_count: scenario.max_repeat_count || 0
    });
    setShowScenarioEditModal(true);
  };

  const handleScenarioUpdate = async () => {
    if (!editingScenario) return;
    
    if (!scenarioForm.title.trim()) {
      alert('시나리오 제목을 입력해주세요.');
      return;
    }
    
    setLoading(true);
    try {
      const { error } = await supabase
        .from('story_scenarios')
        .update({
          title: scenarioForm.title,
          description: scenarioForm.description.trim() || null,
          background_image: scenarioForm.background_image.trim() || null,
          display_order: scenarioForm.display_order,
          is_active: scenarioForm.is_active,
          allow_repeat: scenarioForm.allow_repeat,
          repeat_cooldown_minutes: scenarioForm.repeat_cooldown_minutes, // 분 단위로 변경
          max_repeat_count: scenarioForm.max_repeat_count
        })
        .eq('id', editingScenario.id);

      if (error) throw error;

      await fetchScenarios();
      setShowScenarioEditModal(false);
      setEditingScenario(null);
      alert('✨ 시나리오가 수정되었습니다!');
      
    } catch (error) {
      console.error('시나리오 수정 실패:', error);
      alert('시나리오 수정에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const [scenarioForm, setScenarioForm] = useState({
    title: '',
    description: '',
    background_image: '',
    display_order: 1,
    is_active: true,
    image_prompt: '',
    allow_repeat: false,
    repeat_cooldown_minutes: 0, // 분 단위로 변경, 0이면 무한반복
    max_repeat_count: 0 // 추가: 최대 반복 횟수
  });

  const [storyForm, setStoryForm] = useState({
    title: '',
    content: '',
    background_image: '',
    display_order: 1,
    is_start_page: false,
    is_active: true,
    image_prompt: ''
  });

  const [choices, setChoices] = useState([{
    id: 'choice_1',
    choice_text: '',
    reward_type: 'none',
    reward_currency_amount: 0,
    reward_item_id: null,
    reward_item_quantity: 1,
    reward_skill_id: null,
    reward_skill_experience: 10,
    condition_type: 'none',
    condition_value: 0,
    condition_item_id: null,
    next_page_id: null,
    is_repeatable: true,
    // 소모 관련 필드 추가
    consume_type: 'none',
    consume_currency_amount: 0,
    consume_item_id: null,
    consume_item_quantity: 1
  }]);

  const [activeTab, setActiveTab] = useState('basic');
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageGallery] = useState([
    {
      id: 1,
      url: 'https://readdy.ai/api/search-image?query=mystical%20enchanted%20forest%20with%20glowing%20magical%20trees%20and%20ethereal%20mist%20fantasy%20atmosphere&width=800&height=400&seq=gallery-1&orientation=landscape',
      title: '신비한 숲',
      category: 'fantasy'
    },
    {
      id: 2,
      url: 'https://readdy.ai/api/search-image?query=ancient%20stone%20temple%20ruins%20with%20mysterious%20glowing%20crystals%20archaeological%20site&width=800&height=400&seq=gallery-2&orientation=landscape',
      title: '고대 유적',
      category: 'ruins'
    },
    {
      id: 3,
      url: 'https://readdy.ai/api/search-image?query=medieval%20fantasy%20village%20with%20cozy%20cottages%20and%20warm%20lights%20peaceful%20atmosphere&width=800&height=400&seq=gallery-3&orientation=landscape',
      title: '마을 풍경',
      category: 'village'
    },
    {
      id: 4,
      url: 'https://readdy.ai/api/search-image?query=dark%20mysterious%20cave%20entrance%20with%20glowing%20crystals%20and%20ancient%20symbols&width=800&height=400&seq=gallery-4&orientation=landscape',
      title: '신비한 동굴',
      category: 'cave'
    },
    {
      id: 5,
      url: 'https://readdy.ai/api/search-image?query=majestic%20dragon%20lair%20with%20treasure%20hoard%20and%20volcanic%20background%20fantasy%20scene&width=800&height=400&seq=gallery-5&orientation=landscape',
      title: '드래곤 둥지',
      category: 'dragon'
    },
    {
      id: 6,
      url: 'https://readdy.ai/api/search-image?query=magical%20library%20with%20floating%20books%20and%20glowing%20orbs%20mystical%20knowledge%20sanctuary&width=800&height=400&seq=gallery-6&orientation=landscape',
      title: '마법 도서관',
      category: 'magic'
    },
    {
      id: 7,
      url: 'https://readdy.ai/api/search-image?query=underwater%20palace%20with%20coral%20decorations%20and%20bioluminescent%20creatures%20ocean%20fantasy&width=800&height=400&seq=gallery-7&orientation=landscape',
      title: '바다 궁전',
      category: 'ocean'
    },
    {
      id: 8,
      url: 'https://readdy.ai/api/search-image?query=floating%20sky%20islands%20with%20waterfalls%20and%20clouds%20magical%20aerial%20landscape&width=800&height=400&seq=gallery-8&orientation=landscape',
      title: '하늘 섬',
      category: 'sky'
    },
    {
      id: 9,
      url: 'https://readdy.ai/api/search-image?query=haunted%20gothic%20castle%20on%20cliff%20with%20storm%20clouds%20dark%20fantasy%20atmosphere&width=800&height=400&seq=gallery-9&orientation=landscape',
      title: '고딕 성',
      category: 'castle'
    },
    {
      id: 10,
      url: 'https://readdy.ai/api/search-image?query=serene%20japanese%20garden%20with%20cherry%20blossoms%20and%20traditional%20architecture%20peaceful%20zen&width=800&height=400&seq=gallery-10&orientation=landscape',
      title: '일본 정원',
      category: 'garden'
    },
    {
      id: 11,
      url: 'https://readdy.ai/api/search-image?query=steampunk%20airship%20dock%20with%20mechanical%20gears%20and%20brass%20pipes%20industrial%20fantasy&width=800&height=400&seq=gallery-11&orientation=landscape',
      title: '스팀펑크 항구',
      category: 'steampunk'
    },
    {
      id: 12,
      url: 'https://readdy.ai/api/search-image?query=crystal%20cavern%20with%20rainbow%20reflections%20and%20magical%20gemstones%20underground%20wonder&width=800&height=400&seq=gallery-12&orientation=landscape',
      title: '크리스탈 동굴',
      category: 'crystal'
    }
  ]);

  useEffect(() => {
    if (roomId) {
      fetchScenarios();
      fetchRoomData();
    }
  }, [roomId]);

  const fetchScenarios = async () => {
    if (!roomId) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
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
        .eq('room_id', roomId)
        .order('display_order');

      if (error) throw error;
      setScenarios(data || []);
    } catch (error) {
      console.error('시나리오 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStoryPages = async (scenarioId?: string) => {
    if (!roomId) return;
    
    setLoading(true);
    try {
      let query = supabase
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
        .eq('room_id', roomId);

      if (scenarioId) {
        query = query.eq('scenario_id', scenarioId);
      } else {
        query = query.is('scenario_id', null);
      }

      const { data, error } = await query.order('display_order');

      if (error) throw error;
      setStoryPages(data || []);
    } catch (error) {
      console.error('스토리 페이지 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomData = async () => {
    if (!roomId) return;
    
    try {
      const { data: itemsData, error: itemsError } = await supabase
        .from('room_items')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (itemsError) throw itemsError;
      setRoomItems(itemsData || []);

      const { data: skillsData, error: skillsError } = await supabase
        .from('room_skills')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (skillsError) throw skillsError;
      setRoomSkills(skillsData || []);
    } catch (error) {
      console.error('방 데이터 로드 실패:', error);
    }
  };

  const openScenarioCreator = () => {
    setScenarioForm({
      title: '',
      description: '',
      background_image: '',
      display_order: scenarios.length + 1,
      is_active: true,
      image_prompt: '',
      allow_repeat: false,
      repeat_cooldown_minutes: 0, // 분 단위로 변경, 0이면 무한반복
      max_repeat_count: 0
    });
    setShowScenarioModal(true);
  };

  const openStoryCreator = () => {
    const currentPages = selectedScenario ? selectedScenario.story_pages || [] : storyPages;
    setStoryForm({
      title: '',
      content: '',
      background_image: '',
      display_order: currentPages.length + 1,
      is_start_page: currentPages.length === 0,
      is_active: true,
      image_prompt: ''
    });
    setChoices([{
      id: 'choice_1',
      choice_text: '',
      reward_type: 'none',
      reward_currency_amount: 0,
      reward_item_id: null,
      reward_item_quantity: 1,
      reward_skill_id: null,
      reward_skill_experience: 10,
      condition_type: 'none',
      condition_value: 0,
      condition_item_id: null,
      next_page_id: null,
      is_repeatable: true,
      // 소모 설정 초기값
      consume_type: 'none',
      consume_currency_amount: 0,
      consume_item_id: null,
      consume_item_quantity: 1
    }]);
    setActiveTab('basic');
    setIsEditMode(false);
    setEditingPage(null);
    setShowCreatorModal(true);
  };

  const openStoryEditor = async (page: StoryPage) => {
    setEditingPage(page);
    setIsEditMode(true);
    
    setStoryForm({
      title: page.title,
      content: page.content,
      background_image: page.background_image || '',
      display_order: page.display_order,
      is_start_page: page.is_start_page,
      is_active: page.is_active,
      image_prompt: ''
    });

    if (page.story_choices && page.story_choices.length > 0) {
      const loadedChoices = page.story_choices.map((choice, index) => ({
        id: choice.id,
        choice_text: choice.choice_text,
        reward_type: choice.reward_type,
        reward_currency_amount: choice.reward_currency_amount,
        reward_item_id: choice.reward_item_id,
        reward_item_quantity: choice.reward_item_quantity,
        reward_skill_id: choice.reward_skill_id,
        reward_skill_experience: choice.reward_skill_experience,
        condition_type: choice.condition_type,
        condition_value: choice.condition_value,
        condition_item_id: choice.condition_item_id,
        next_page_id: choice.next_page_id,
        is_repeatable: choice.is_repeatable,
        // 소모 필드 초기값 (default)
        consume_type: choice.consume_type || 'none',
        consume_currency_amount: choice.consume_currency_amount || 0,
        consume_item_id: choice.consume_item_id || null,
        consume_item_quantity: choice.consume_item_quantity || 1
      }));
      setChoices(loadedChoices);
    } else {
      setChoices([{
        id: 'choice_1',
        choice_text: '',
        reward_type: 'none',
        reward_currency_amount: 0,
        reward_item_id: null,
        reward_item_quantity: 1,
        reward_skill_id: null,
        reward_skill_experience: 10,
        condition_type: 'none',
        condition_value: 0,
        condition_item_id: null,
        next_page_id: null,
        is_repeatable: true,
        // 소모 필드 초기값
        consume_type: 'none',
        consume_currency_amount: 0,
        consume_item_id: null,
        consume_item_quantity: 1
      }]);
    }

    setActiveTab('basic');
    setShowCreatorModal(true);
  };

  const generateImage = async (type: 'scenario' | 'story') => {
    const prompt = type === 'scenario' ? scenarioForm.image_prompt : storyForm.image_prompt;
    
    if (!prompt.trim()) {
      alert('이미지 설명을 입력해주세요.');
      return;
    }

    setGeneratingImage(true);
    try {
      const imageUrl = `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28prompt%20%20%20%20fantasy%20story%20background%20scene%20atmospheric%20lighting%20detailed%20digital%20art%29%7D&width=800&height=400&seq=${type}-${Date.now()}&orientation=landscape`;
      
      if (type === 'scenario') {
        setScenarioForm(prev => ({ ...prev, background_image: imageUrl }));
      } else {
        setStoryForm(prev => ({ ...prev, background_image: imageUrl }));
      }
    } catch (error) {
      console.error('이미지 생성 실패:', error);
      alert('이미지 생성에 실패했습니다.');
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleScenarioCreation = async () => {
    if (!roomId) return;
    
    if (!scenarioForm.title.trim()) {
      alert('시나리오 제목을 입력해주세요.');
      return;
    }
    
    setLoading(true);
    try {
      const { error } = await supabase
        .from('story_scenarios')
        .insert({
          room_id: roomId,
          title: scenarioForm.title,
          description: scenarioForm.description.trim() || null,
          background_image: scenarioForm.background_image.trim() || null,
          display_order: scenarioForm.display_order,
          is_active: scenarioForm.is_active,
          allow_repeat: scenarioForm.allow_repeat,
          repeat_cooldown_minutes: scenarioForm.repeat_cooldown_minutes, // 분 단위로 변경
          max_repeat_count: scenarioForm.max_repeat_count
        });

      if (error) throw error;

      await fetchScenarios();
      setShowScenarioModal(false);
      alert('✨ 새로운 시나리오가 생성되었습니다!');
      
    } catch (error) {
      console.error('시나리오 생성 실패:', error);
      alert('시나리오 생성에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const addChoice = () => {
    if (choices.length >= 6) {
      alert('최대 6개의 선택지만 추가할 수 있습니다.');
      return;
    }

    const newChoice = {
      id: `choice_${Date.now()}`,
      choice_text: '',
      reward_type: 'none',
      reward_currency_amount: 0,
      reward_item_id: null,
      reward_item_quantity: 1,
      reward_skill_id: null,
      reward_skill_experience: 10,
      condition_type: 'none',
      condition_value: 0,
      condition_item_id: null,
      next_page_id: null,
      is_repeatable: true,
      // 소모 초기값
      consume_type: 'none',
      consume_currency_amount: 0,
      consume_item_id: null,
      consume_item_quantity: 1
    };

    setChoices(prev => [...prev, newChoice]);
  };

  const removeChoice = (choiceId: string) => {
    if (choices.length <= 1) {
      alert('최소 1개의 선택지는 있어야 합니다.');
      return;
    }
    setChoices(prev => prev.filter(c => c.id !== choiceId));
  };

  const updateChoice = (choiceId: string, field: string, value: any) => {
    setChoices(prev => prev.map(choice => 
      choice.id === choiceId ? { ...choice, [field]: value } : choice
    ));
  };

  const previewStory = () => {
    if (!storyForm.title.trim() || !storyForm.content.trim()) {
      alert('제목과 내용을 입력해주세요.');
      return;
    }

    setPreviewData({
      ...storyForm,
      choices: choices.filter(c => c.choice_text.trim())
    });
    setShowPreviewModal(true);
  };

  const handleStoryCreation = async () => {
    if (!roomId) return;
    
    if (!storyForm.title.trim()) {
      alert('페이지 제목을 입력해주세요.');
      return;
    }
    
    if (!storyForm.content.trim()) {
      alert('스토리 내용을 입력해주세요.');
      return;
    }

    if (storyForm.content.length > 2000) {
      alert('스토리 내용이 너무 깁니다. (최대 2000자)');
      return;
    }

    const validChoices = choices.filter(c => c.choice_text.trim());
    if (validChoices.length === 0) {
      alert('최소 1개의 선택지 있어야 합니다.');
      return;
    }

    for (let i = 0; i < validChoices.length; i++) {
      const choice = validChoices[i];
      if (choice.reward_type === 'item' && !choice.reward_item_id) {
        alert(`선택지 ${i + 1}: 아이템 보상을 설정했지만 아이템을 선택하지 않았습니다.`);
        return;
      }
      if (choice.reward_type === 'skill' && !choice.reward_skill_id) {
        alert(`선택지 ${i + 1}: 스킬 보상을 설정했지만 스킬을 선택하지 않았습니다.`);
        return;
      }
      if (choice.condition_type === 'item' && !choice.condition_item_id) {
        alert(`선택지 ${i + 1}: 아이템 조건을 설정했지만 아이템을 선택하지 않았습니다.`);
        return;
      }
    }
    
    setLoading(true);
    try {
      if (isEditMode && editingPage) {
        const { error: pageError } = await supabase
          .from('story_pages')
          .update({
            title: storyForm.title,
            content: storyForm.content,
            background_image: storyForm.background_image.trim() || null,
            display_order: storyForm.display_order,
            is_start_page: storyForm.is_start_page,
            is_active: storyForm.is_active
          })
          .eq('id', editingPage.id);

        if (pageError) throw pageError;

        // 기존 선택지 삭제
        await supabase
          .from('story_choices')
          .delete()
          .eq('page_id', editingPage.id); // story_page_id 대신 page_id 사용

        // 새 선택지 추가
        if (validChoices.length > 0) {
          const choicesData = validChoices.map((choice, index) => ({
            page_id: editingPage.id, // story_page_id 대신 page_id 사용
            choice_text: choice.choice_text,
            next_page_id: choice.next_page_id || null,
            reward_type: choice.reward_type,
            reward_currency_amount: choice.reward_currency_amount,
            reward_item_id: choice.reward_item_id,
            reward_item_quantity: choice.reward_item_quantity,
            reward_skill_id: choice.reward_skill_id,
            reward_skill_experience: choice.reward_skill_experience,
            condition_type: choice.condition_type,
            condition_value: choice.condition_value,
            condition_item_id: choice.condition_item_id,
            is_repeatable: choice.is_repeatable,
            consume_type: choice.consume_type,
            consume_currency_amount: choice.consume_currency_amount,
            consume_item_id: choice.consume_item_id,
            consume_item_quantity: choice.consume_item_quantity,
            display_order: index + 1
          }));

          const { error: choicesError } = await supabase
            .from('story_choices')
            .insert(choicesData);

          if (choicesError) throw choicesError;
        }

        alert('✨ 스토리 페이지가 수정되었습니다!');
      } else {
        // 새 페이지 생성
        const { data: newPage, error: pageError } = await supabase
          .from('story_pages')
          .insert({
            room_id: roomId,
            scenario_id: selectedScenario?.id || null,
            title: storyForm.title,
            content: storyForm.content,
            background_image: storyForm.background_image.trim() || null,
            display_order: storyForm.display_order,
            is_start_page: storyForm.is_start_page,
            is_active: storyForm.is_active
          })
          .select()
          .single();

        if (pageError) throw pageError;

        // 선택지 추가
        if (validChoices.length > 0) {
          const choicesData = validChoices.map((choice, index) => ({
            page_id: newPage.id, // story_page_id 대신 page_id 사용
            choice_text: choice.choice_text,
            next_page_id: choice.next_page_id || null,
            reward_type: choice.reward_type,
            reward_currency_amount: choice.reward_currency_amount,
            reward_item_id: choice.reward_item_id,
            reward_item_quantity: choice.reward_item_quantity,
            reward_skill_id: choice.reward_skill_id,
            reward_skill_experience: choice.reward_skill_experience,
            condition_type: choice.condition_type,
            condition_value: choice.condition_value,
            condition_item_id: choice.condition_item_id,
            is_repeatable: choice.is_repeatable,
            consume_type: choice.consume_type,
            consume_currency_amount: choice.consume_currency_amount,
            consume_item_id: choice.consume_item_id,
            consume_item_quantity: choice.consume_item_quantity,
            display_order: index + 1
          }));

          const { error: choicesError } = await supabase
            .from('story_choices')
            .insert(choicesData);

          if (choicesError) throw choicesError;
        }

        alert('✨ 새로운 스토리 페이지가 생성되었습니다!');
      }

      if (selectedScenario) {
        await fetchScenarios();
      } else {
        await fetchStoryPages();
      }
      
      setShowCreatorModal(false);
      setIsEditMode(false);
      setEditingPage(null);
      
    } catch (error) {
      console.error('스토리 페이지 저장 실패:', error);
      alert('스토리 페이지 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const selectScenario = (scenario: StoryScenario) => {
    setSelectedScenario(scenario);
    setCurrentView('pages');
    fetchStoryPages(scenario.id);
  };

  const backToScenarios = () => {
    setSelectedScenario(null);
    setCurrentView('scenarios');
    setStoryPages([]);
  };

  const deleteScenario = async (scenarioId: string) => {
    if (!confirm('이 시나리오를 삭제하시겠습니까? 포함된 모든 스토리 페이지도 함께 삭제됩니다.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('story_scenarios')
        .delete()
        .eq('id', scenarioId);

      if (error) throw error;

      alert('시나리오가 삭제되었습니다.');
      fetchScenarios();
    } catch (error) {
      console.error('시나리오 삭제 실패:', error);
      alert('시나리오 삭제에 실패했습니다.');
    }
  };

  const togglePageStatus = async (pageId: string, field: 'is_active' | 'is_start_page', value: boolean) => {
    try {
      const { error } = await supabase
        .from('story_pages')
        .update({ [field]: value })
        .eq('id', pageId);

      if (error) throw error;

      if (selectedScenario) {
        fetchScenarios();
      } else {
        fetchStoryPages();
      }
    } catch (error) {
      console.error('페이지 상태 변경 실패:', error);
      alert('페이지 상태 변경에 실패했습니다.');
    }
  };

  const deletePage = async (pageId: string) => {
    if (!confirm('이 스토리 페이지를 삭제하시겠습니까? 관련된 선택지도 모두 삭제됩니다.')) {
      return;
    }

    try {
      await supabase
        .from('story_choices')
        .delete()
        .eq('page_id', pageId); // story_page_id 대신 page_id 사용

      const { error } = await supabase
        .from('story_pages')
        .delete()
        .eq('id', pageId);

      if (error) throw error;

      alert('스토리 페이지가 삭제되었습니다.');
      
      if (selectedScenario) {
        fetchScenarios();
      } else {
        fetchStoryPages();
      }
    } catch (error) {
      console.error('페이지 삭제 실패:', error);
      alert('페이지 삭제에 실패했습니다.');
    }
  };

  const duplicatePage = async (page: StoryPage) => {
    if (!confirm('이 페이지를 복사하시겠습니까?')) return;

    try {
      setLoading(true);
      
      const { data: newPage, error: pageError } = await supabase
        .from('story_pages')
        .insert({
          room_id: roomId,
          scenario_id: selectedScenario?.id || null,
          title: `${page.title} (복사본)`,
          content: page.content,
          background_image: page.background_image,
          display_order: (selectedScenario ? (selectedScenario.story_pages?.length || 0) : storyPages.length) + 1,
          is_start_page: false,
          is_active: false
        })
        .select()
        .single();

      if (pageError) throw pageError;

      if (page.story_choices && page.story_choices.length > 0) {
        const choicesData = page.story_choices.map((choice, index) => ({
          page_id: newPage.id, // story_page_id 대신 page_id 사용
          choice_text: choice.choice_text,
          next_page_id: choice.next_page_id,
          reward_type: choice.reward_type,
          reward_currency_amount: choice.reward_currency_amount,
          reward_item_id: choice.reward_item_id,
          reward_item_quantity: choice.reward_item_quantity,
          reward_skill_id: choice.reward_skill_id,
          reward_skill_experience: choice.reward_skill_experience,
          condition_type: choice.condition_type,
          condition_value: choice.condition_value,
          condition_item_id: choice.condition_item_id,
          is_repeatable: choice.is_repeatable,
          display_order: index + 1,
          // 소모 필드 포함
          consume_type: choice.consume_type || 'none',
          consume_currency_amount: choice.consume_currency_amount || 0,
          consume_item_id: choice.consume_item_id || null,
          consume_item_quantity: choice.consume_item_quantity || 1
        }));
        await supabase.from('story_choices').insert(choicesData);
      }

      if (selectedScenario) {
        await fetchScenarios();
      } else {
        await fetchStoryPages();
      }
      alert('페이지가 복사되었습니다.');
    } catch (error) {
      console.error('페이지 복사 실패:', error);
      alert('페이지 복사에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const showPageDetail = (page: StoryPage) => {
    setSelectedPage(page);
    setShowDetailModal(true);
  };

  const goBackToRoom = () => {
    navigate(`/room/${roomId}`);
  };

  const openImageGallery = (type: 'scenario' | 'story') => {
    setGalleryType(type);
    setShowImageGallery(true);
  };

  const selectGalleryImage = (imageUrl: string) => {
    if (galleryType === 'scenario') {
      setScenarioForm(prev => ({ ...prev, background_image: imageUrl }));
    } else {
      setStoryForm(prev => ({ ...prev, background_image: imageUrl }));
    }
    setShowImageGallery(false);
  };

  const getStoryTemplates = () => [
    {
      title: "신비한 숲의 입구",
      content: "당신은 어두움이 깃든 숲 앞에 서 있습니다. 나무들 사이로 희미한 빛이 새어 나오고, 어디선가 신비로운 소리가 들려옵니다. 이곳은 전설 속에서만 들어봤던 마법의 숼인 것 같습니다.\n\n숲에서 나오는 소리는 점점 가까워지고 있고, 당신의 마음은 호기심과 두려움 사이에서 흔들리고 있습니다.\n\n갑자기 숲 속에서 이상한 빛이 번쩍이며, 무언가가 당신을 부르는 듯한 느낌이 듭니다.",
      image_prompt: "mystical enchanted forest entrance with glowing lights between dark trees, fantasy atmosphere, magical mist",
      choices: [
        { text: "조심스럽게 숲으로 들어간다", reward: "currency", amount: 30 },
        { text: "큰 소리로 누구인지 물어본다", reward: "skill", amount: 15 },
        { text: "일단 뒤로 물러나 상황을 관찰한다", reward: "none", amount: 0 }
      ]
    },
    {
      title: "고대 유적 발견",
      content: "모래바람이 거친 사막을 헤매던 중, 당신은 거대한 석조 구조물을 발견했습니다. 고대 문명의 유적으로 보이는 이 건물은 세월의 흔적을 고스란히 담고 있습니다.\n\n입구 앞에는 고대 문자로 쓰인 경고문이 새겨져 있고, 내부에서는 이상한 에너지가 느껴집니다. 이곳에는 분명 무언가 특별한 것이 숨겨져 있을 것입니다.\n\n유적 주변에는 이상한 보석들이 흩어져 있고, 바람에 실려오는 소리가 마치 고대의 목소리 같습니다.",
      image_prompt: "ancient stone ruins in desert with mysterious glowing entrance, archaeological site, mystical energy",
      choices: [
        { text: "경고문을 무시하고 들어간다", reward: "item", amount: 1 },
        { text: "주변의 보석들을 먼저 조사한다", reward: "currency", amount: 50 },
        { text: "경고문을 해독하려고 시도한다", reward: "skill", amount: 25 }
      ]
    },
    {
      title: "마을의 의뢰",
      content: "작은 마을의 촌장이 당신을 찾아왔습니다. 그의 표정은 심각하고, 손에는 낡은 지도 한 장을 들고 있습니다.\n\n\"마을 근처에 이상한 일들이 일어나고 있습니다. 가축들이 사라지고, 밤마다 기괴한 소리가 들립니다. 이 지도에 표시된 곳을 조사해 주실 수 있나요?\"\n\n촌장의 간절한 눈빛이 당신을 바라보고 있습니다. 지도를 보니 마을에서 북쪽으로 약 1km 떨어진 곳에 'X' 표시가 되어 있습니다.",
      image_prompt: "medieval village with cozy cottages and warm lights peaceful atmosphere",
      choices: [
        { text: "즉시 조사하러 떠난다", reward: "currency", amount: 100 },
        { text: "더 자세한 정보를 요구한다", reward: "skill", amount: 20 },
        { text: "다른 모험가들과 함께 가자고 제안한다", reward: "item", amount: 1 }
      ]
    },
    {
      title: "드래곤의 둥지",
      content: "험준한 산길을 오르던 중, 당신은 거대한 동굴 입구를 발견했습니다. 동굴 안에서는 뜨거운 열기가 뿜어 나오고, 어디선가 거대한 생명체의 숨소리가 들려옵니다.\n\n전설 속의 드래곤이 이곳에 살고 있다는 소문이 사실인 것 같습니다. 동굴 입구 주변에는 녹아내린 금속 조각들과 타버린 나무들이 흩어져 있습니다.\n\n갑자기 동굴 깊은 곳에서 황금빛이 반짝이는 것이 보입니다. 보물일까요, 아니면 드래곤의 눈일까요?",
      image_prompt: "dragon lair cave entrance with treasure glimpses and scorching earth, fantasy adventure scene",
      choices: [
        { text: "용감하게 동굴로 들어간다", reward: "item", amount: 2 },
        { text: "동굴 입구에서 드래곤을 불러본다", reward: "skill", amount: 30 },
        { text: "주변을 더 탐색해본다", reward: "currency", amount: 75 }
      ]
    },
    {
      title: "마법사의 탑",
      content: "높은 언덕 위에 우뚝 솟은 탑이 보입니다. 탑의 꼭대기에서는 이상한 빛이 번쩍이고 있고, 주변 공기가 마법의 기운으로 가득합니다.\n\n탑 앞에는 마법진이 그려져 있고, 그 위에는 '지혜로운 자만이 들어올 수 있다'는 문구가 새겨져 있습니다. 탑의 문은 굳게 잠겨 있지만, 마법진 위에 서면 무언가 일어날 것 같습니다.\n\n갑자기 탑 위에서 누군가가 당신을 내려다보는 것 같은 느낌이 듭니다.",
      image_prompt: "wizard tower on hill with magical aura and glowing windows, fantasy magic academy atmosphere",
      choices: [
        { text: "마법진 위에 서본다", reward: "skill", amount: 40 },
        { text: "탑 주변을 돌며 다른 입구를 찾는다", reward: "currency", amount: 60 },
        { text: "큰 소리로 마법사를 부른다", reward: "item", amount: 1 }
      ]
    },
    {
      title: "잃어버린 도시",
      content: "짙은 안개 속에서 거대한 도시의 윤곽이 드러납니다. 이곳은 오래전에 사라진 전설의 도시인 것 같습니다. 건물들은 이상한 재료로 만들어져 있고, 거리에는 아무도 없지만 어디선가 희미한 음악 소리가 들려옵니다.\n\n도시 중앙에는 거대한 분수가 있고, 그 물은 은빛으로 반짝이고 있습니다. 분수 주변에는 이상한 조각상들이 서 있는데, 마치 살아있는 것처럼 보입니다.\n\n갑자기 안개가 더 짙어지면서 길을 잃을 위험이 있어 보입니다.",
      image_prompt: "lost ancient city in mist with mysterious architecture and glowing fountain, abandoned fantasy metropolis",
      choices: [
        { text: "분수로 직진한다", reward: "item", amount: 2 },
        { text: "건물들을 하나씩 탐색한다", reward: "currency", amount: 120 },
        { text: "음악 소리가 나는 방향으로 간다", reward: "skill", amount: 35 }
      ]
    }
  ];

  const applyTemplate = (template: any) => {
    setStoryForm(prev => ({
      ...prev,
      title: template.title,
      content: template.content,
      image_prompt: template.image_prompt
    }));
    
    const templateChoices = template.choices.map((choice: any, index: number) => ({
      id: `choice_${index + 1}`,
      choice_text: choice.text,
      reward_type: choice.reward,
      reward_currency_amount: choice.reward === 'currency' ? choice.amount : 0,
      reward_item_id: null,
      reward_item_quantity: choice.reward === 'item' ? choice.amount : 1,
      reward_skill_id: null,
      reward_skill_experience: choice.reward === 'skill' ? choice.amount : 10,
      condition_type: 'none',
      condition_value: 0,
      condition_item_id: null,
      next_page_id: null,
      is_repeatable: true,
      // 소모 필드 초기값
      consume_type: 'none',
      consume_currency_amount: 0,
      consume_item_id: null,
      consume_item_quantity: 1
    }));
    
    setChoices(templateChoices);
  };

  const renderImageGallery = () => (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold flex items-center">
                <i className="ri-image-line mr-3 text-purple-600"></i>
                이미지 갤러리
              </h2>
              <p className="text-sm text-gray-600 mt-1">원하는 이미지를 선택하세요</p>
            </div>
            <button
              onClick={() => setShowImageGallery(false)}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {imageGallery.map((image) => (
              <div
                key={image.id}
                className="relative group cursor-pointer rounded-lg overflow-hidden border-2 border-transparent hover:border-blue-500 transition-all duration-200"
                onClick={() => selectGalleryImage(image.url)}
              >
                <img
                  src={image.url}
                  alt={image.title}
                  className="w-full h-32 object-cover group-hover:scale-105 transition-transform duration-200"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-200 flex items-center justify-center">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <i className="ri-check-line text-white text-2xl bg-blue-600 rounded-full p-2"></i>
                  </div>
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                  <p className="text-white text-xs font-medium truncate">{image.title}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <h4 className="font-medium text-blue-800 mb-2">💡 이미지 선택 가이드</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• 스토리의 분위기와 어울리는 이미지를 선택하세요</li>
              <li>• 이미지는 배경으로 사용되므로 텍스트가 잘 보이는 것을 고려하세요</li>
              <li>• 클릭하면 즉시 적용되며 언제든지 변경할 수 있습니다</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );

  const renderScenarioModal = () => (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold flex items-center">
                <i className="ri-folder-add-line mr-3 text-blue-600"></i>
                새 시나리오 생성
              </h2>
              <p className="text-sm text-gray-600 mt-1">스토리를 체계적으로 관리할 시나리오를 만드세요</p>
            </div>
            <button
              onClick={() => setShowScenarioModal(false)}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2">시나리오 제목 *</label>
              <input
                type="text"
                value={scenarioForm.title}
                onChange={(e) => setScenarioForm(prev => ({ ...prev, title: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                placeholder="예: 마법의 숲 탐험, 고대 유적 발굴, 드래곤 퇴치"
                maxLength={200}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">시나리오 설명</label>
              <textarea
                value={scenarioForm.description}
                onChange={(e) => setScenarioForm(prev => ({ ...prev, description: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                rows={3}
                placeholder="이 시나리오에 대한 간단한 설명을 입력하세요..."
                maxLength={500}
              />
            </div>

            {/* 반복 설정 추가 */}
            <div className="border-t pt-4">
              <div className="flex items-center mb-4">
                <label htmlFor="allowRepeat" className="flex items-center cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="allowRepeat"
                      checked={scenarioForm.allow_repeat}
                      onChange={(e) => setScenarioForm(prev => ({ ...prev, allow_repeat: e.target.checked }))}
                      className="sr-only"
                    />
                    <div 
                      className={`w-6 h-6 border-2 rounded-md cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                        scenarioForm.allow_repeat 
                          ? 'bg-purple-600 border-purple-600 shadow-md' 
                          : 'bg-white border-gray-300 hover:border-purple-400 hover:shadow-sm'
                      }`}
                    >
                      {scenarioForm.allow_repeat && (
                        <i className="ri-check-line text-white text-sm font-bold"></i>
                      )}
                    </div>
                  </div>
                  <span className="ml-3 text-sm font-medium select-none">반복 플레이 허용</span>
                </label>
              </div>

              {scenarioForm.allow_repeat && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-9">
                  <div>
                    <label className="block text-sm font-medium mb-2">반복 대기 시간 (분)</label>
                    <input
                      type="number"
                      value={scenarioForm.repeat_cooldown_minutes}
                      onChange={(e) => setScenarioForm(prev => ({ ...prev, repeat_cooldown_minutes: parseInt(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      min="0"
                      placeholder="0"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      완료 후 다시 플레이할 수 있을 때까지의 대기 시간
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">최대 반복 횟수</label>
                    <input
                      type="number"
                      value={scenarioForm.max_repeat_count || 0}
                      onChange={(e) => setScenarioForm(prev => ({ ...prev, max_repeat_count: parseInt(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      min="0"
                      placeholder="0"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      <span className="text-blue-600 font-medium">0으로 설정하면 무제한 반복</span>
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">배경 이미지</label>
              <div className="space-y-3">
                <input
                  type="url"
                  value={scenarioForm.background_image}
                  onChange={(e) => setScenarioForm(prev => ({ ...prev, background_image: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  placeholder="https://example.com/image.jpg"
                />
                
                <div className="flex space-x-2">
                  <button
                    onClick={() => openImageGallery('scenario')}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer flex items-center space-x-2"
                    type="button"
                  >
                    <i className="ri-gallery-line"></i>
                    <span>갤러리에서 선택</span>
                  </button>
                  <input
                    type="text"
                    value={scenarioForm.image_prompt}
                    onChange={(e) => setScenarioForm(prev => ({ ...prev, image_prompt: e.target.value }))}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    placeholder="또는 AI 이미지 생성 설명 (영어)"
                    onKeyPress={(e) => e.key === 'Enter' && generateImage('scenario')}
                  />
                  <button
                    onClick={() => generateImage('scenario')}
                    disabled={generatingImage}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors cursor-pointer disabled:opacity-50"
                    type="button"
                  >
                    {generatingImage ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                    ) : (
                      '생성'
                    )}
                  </button>
                </div>

                {scenarioForm.background_image && (
                  <div className="mt-3">
                    <img
                      src={scenarioForm.background_image}
                      alt="미리보기"
                      className="w-full h-32 object-cover rounded-lg border"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">표시 순서</label>
                <input
                  type="number"
                  value={scenarioForm.display_order}
                  onChange={(e) => setScenarioForm(prev => ({ ...prev, display_order: parseInt(e.target.value) || 1 }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  min="1"
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={scenarioForm.is_active}
                      onChange={(e) => setScenarioForm(prev => ({ ...prev, is_active: e.target.checked }))}
                      className="sr-only"
                    />
                    <div 
                      className={`w-6 h-6 border-2 rounded-md cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                        scenarioForm.is_active 
                          ? 'bg-green-600 border-green-600 shadow-md' 
                          : 'bg-white border-gray-300 hover:border-green-400 hover:shadow-sm'
                      }`}
                    >
                      {scenarioForm.is_active && (
                        <i className="ri-check-line text-white text-sm font-bold"></i>
                      )}
                    </div>
                  </div>
                  <span className="ml-3 text-sm font-medium select-none">활성화</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 mt-8">
            <button
              onClick={() => setShowScenarioModal(false)}
              className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors cursor-pointer"
              type="button"
            >
              취소
            </button>
            <button
              onClick={handleScenarioCreation}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
              type="button"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                  생성 중...
                </>
              ) : (
                '시나리오 생성'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStoryCreatorModal = () => (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold flex items-center">
                <i className={`${isEditMode ? 'ri-edit-line' : 'ri-book-open-line'} mr-3 text-purple-600`}></i>
                {isEditMode ? '스토리 페이지 수정' : '새 스토리 페이지 생성'}
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                {isEditMode ? '기존 스토리를 수정하세요' : '인터랙티브한 스토리 시스템을 구축해보세요'}
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={previewStory}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors cursor-pointer flex items-center space-x-2"
                type="button"
              >
                <i className="ri-eye-line"></i>
                <span>미리보기</span>
              </button>
              <button
                onClick={handleStoryCreation}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer flex items-center space-x-2"
                type="button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>{isEditMode ? '수정' : '저장'}</span>
                  </>
                ) : (
                  <>
                    <i className="ri-save-line"></i>
                    <span>{isEditMode ? '수정' : '저장'}</span>
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  setShowCreatorModal(false);
                  setIsEditMode(false);
                  setEditingPage(null);
                }}
                className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors cursor-pointer flex items-center space-x-2"
                type="button"
              >
                <i className="ri-close-line"></i>
                <span>닫기</span>
              </button>
            </div>
          </div>

          {/* 탭 메뉴 */}
          <div className="flex mb-6 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('basic')}
              className={`flex-1 py-3 px-4 rounded-md font-medium transition-colors cursor-pointer flex items-center justify-center space-x-2 ${
                activeTab === 'basic' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              <i className="ri-file-text-line"></i>
              <span>기본 정보</span>
            </button>
            <button
              onClick={() => setActiveTab('choices')}
              className={`flex-1 py-3 px-4 rounded-md font-medium transition-colors cursor-pointer flex items-center justify-center space-x-2 ${
                activeTab === 'choices' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'
              }`}
              type="button"
            >
              <i className="ri-list-check-line"></i>
              <span>선택지 관리 ({choices.filter(c => c.choice_text.trim()).length})</span>
            </button>
            {!isEditMode && (
              <button
                onClick={() => setActiveTab('templates')}
                className={`flex-1 py-3 px-4 rounded-md font-medium transition-colors cursor-pointer flex items-center justify-center space-x-2 ${
                  activeTab === 'templates' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'
                }`}
                type="button"
              >
                <i className="ri-layout-line"></i>
                <span>템플릿</span>
              </button>
            )}
          </div>

          {/* 기본 정보 탭 */}
          {activeTab === 'basic' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* 왼쪽: 기본 설정 */}
              <div className="space-y-6">
                <div className="bg-white rounded-lg p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <i className="ri-settings-line mr-2 text-blue-600"></i>페이지 설정
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">페이지 제목 *</label>
                      <input
                        type="text"
                        value={storyForm.title}
                        onChange={(e) => setStoryForm(prev => ({ ...prev, title: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        placeholder="스토리 페이지의 제목을 입력하세요"
                        maxLength={100}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">표시 순서</label>
                      <input
                        type="number"
                        value={storyForm.display_order}
                        onChange={(e) => setStoryForm(prev => ({ ...prev, display_order: parseInt(e.target.value) || 1 }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        min="1"
                      />
                      <p className="text-xs text-gray-500 mt-1">낮은 숫자일수록 먼저 표시됩니다</p>
                    </div>

                    {/* 스타일링된 체크박스 */}
                    <div className="flex items-center space-x-4">
                      <label className="flex items-center cursor-pointer group">
                        <div className="relative">
                          <input
                            type="checkbox"
                            checked={storyForm.is_start_page}
                            onChange={(e) => setStoryForm(prev => ({ ...prev, is_start_page: e.target.checked }))}
                            className="sr-only"
                          />
                          <div 
                            className={`w-6 h-6 border-2 rounded-md cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                              storyForm.is_start_page 
                                ? 'bg-blue-600 border-blue-600 shadow-md' 
                                : 'bg-white border-gray-300 hover:border-blue-400 hover:shadow-sm'
                            }`}
                          >
                            {storyForm.is_start_page && (
                              <i className="ri-check-line text-white text-sm font-bold"></i>
                            )}
                          </div>
                        </div>
                        <span className="ml-3 text-sm font-medium select-none">시작 페이지로 설정</span>
                      </label>
                      <label className="flex items-center cursor-pointer group">
                        <div className="relative">
                          <input
                            type="checkbox"
                            checked={storyForm.is_active}
                            onChange={(e) => setStoryForm(prev => ({ ...prev, is_active: e.target.checked }))}
                            className="sr-only"
                          />
                          <div 
                            className={`w-6 h-6 border-2 rounded-md cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                              storyForm.is_active 
                                ? 'bg-green-600 border-green-600 shadow-md' 
                                : 'bg-white border-gray-300 hover:border-green-400 hover:shadow-sm'
                            }`}
                          >
                            {storyForm.is_active && (
                              <i className="ri-check-line text-white text-sm font-bold"></i>
                            )}
                          </div>
                        </div>
                        <span className="ml-3 text-sm font-medium select-none">활성화</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <i className="ri-image-line mr-2 text-green-600"></i>배경 이미지
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">이미지 URL</label>
                      <input
                        type="url"
                        value={storyForm.background_image}
                        onChange={(e) => setStoryForm(prev => ({ ...prev, background_image: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        placeholder="https://example.com/image.jpg"
                      />
                    </div>

                    <div className="flex space-x-2">
                      <button
                        onClick={() => openImageGallery('story')}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer flex items-center space-x-2"
                        type="button"
                      >
                        <i className="ri-gallery-line"></i>
                        <span>갤러리</span>
                      </button>
                      <input
                        type="text"
                        value={storyForm.image_prompt}
                        onChange={(e) => setStoryForm(prev => ({ ...prev, image_prompt: e.target.value }))}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        placeholder="또는 AI 이미지 생성 설명 (영어)"
                        onKeyPress={(e) => e.key === 'Enter' && generateImage('story')}
                      />
                      <button
                        onClick={() => generateImage('story')}
                        disabled={generatingImage}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors cursor-pointer disabled:opacity-50"
                        type="button"
                      >
                        {generatingImage ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          '생성'
                        )}
                      </button>
                    </div>

                    {storyForm.background_image && (
                      <div className="mt-4">
                        <img
                          src={storyForm.background_image}
                          alt="미리보기"
                          className="w-full h-32 object-cover rounded-lg border"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 오른쪽: 스토리 내용 */}
              <div className="space-y-6">
                <div className="bg-white rounded-lg p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <i className="ri-quill-pen-line mr-2 text-purple-600"></i>스토리 내용
                  </h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">내용 *</label>
                    <textarea
                      value={storyForm.content}
                      onChange={(e) => setStoryForm(prev => ({ ...prev, content: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                      rows={12}
                      placeholder="스토리의 내용을 작성하세요...

예시:
당신은 신비로운 숲의 입구에 서 있습니다. 
앞으로는 어둠 속으로 이어지는 길이 보이고, 
뒤로는 당신이 온 마을의 불빛이 희미하게 보입니다.

갑자기 숲 속에서 이상한 소리가 들려옵니다..."
                      maxLength={2000}
                    />
                    <div className="flex justify-between items-center mt-2">
                      <p className="text-xs text-gray-500">최대 2000자</p>
                      <span className={`text-xs ${storyForm.content.length > 1800 ? 'text-red-500' : 'text-gray-400'}`}>
                        {storyForm.content.length} / 2000
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-6 shadow-sm border">
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <i className="ri-lightbulb-line mr-2 text-yellow-600"></i>작성 팁
                  </h3>
                  
                  <div className="space-y-3 text-sm text-gray-600">
                    <div className="flex items-start space-x-2">
                      <i className="ri-check-line text-green-500 mt-0.5"></i>
                      <span>몰입감 있는 상황 묘사로 시작하세요</span>
                    </div>
                    <div className="flex items-start space-x-2">
                      <i className="ri-check-line text-green-500 mt-0.5"></i>
                      <span>선택지와 보상 시스템으로 더욱 흥미진진한 스토리를 만들어보세요</span>
                    </div>
                    <div className="flex items-start space-x-2">
                      <i className="ri-check-line text-green-500 mt-0.5"></i>
                      <span>각 선택지는 유의미한 결과를 가져야 합니다</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 선택지 관리 탭 */}
          {activeTab === 'choices' && (
            <div className="space-y-6">
              <div className="bg-white rounded-lg p-6 shadow-sm border">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold flex items-center">
                    <i className="ri-list-check-line mr-2 text-blue-600"></i>
                    선택지 관리
                  </h3>
                  <button
                    onClick={addChoice}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors cursor-pointer flex items-center space-x-2"
                    type="button"
                  >
                    <i className="ri-add-line"></i>
                    <span>선택지 추가</span>
                  </button>
                </div>

                <div className="space-y-6">
                  {choices.map((choice, index) => (
                    <div key={choice.id} className="border border-gray-200 rounded-lg p-6 bg-gray-50">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="font-medium text-gray-800 flex items-center">
                          <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-sm font-semibold mr-2">
                            {index + 1}
                          </span>
                          선택지 {index + 1}
                        </h4>
                        {choices.length > 1 && (
                          <button
                            onClick={() => removeChoice(choice.id)}
                            className="text-red-600 hover:text-red-800 cursor-pointer p-1"
                            type="button"
                          >
                            <i className="ri-delete-bin-line"></i>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* 왼쪽: 기본 설정 */}
                        <div className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium mb-2">선택지 텍스트 *</label>
                            <textarea
                              value={choice.choice_text}
                              onChange={(e) => updateChoice(choice.id, 'choice_text', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                              rows={2}
                              placeholder="예: 숲 속으로 들어간다"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-medium mb-2">보상 유형</label>
                            <select
                              value={choice.reward_type}
                              onChange={(e) => updateChoice(choice.id, 'reward_type', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            >
                              <option value="none">보상 없음</option>
                              <option value="currency">화폐</option>
                              <option value="item">아이템</option>
                              <option value="skill">스킬 경험치</option>
                            </select>
                          </div>

                          {choice.reward_type === 'currency' && (
                            <div>
                              <label className="block text-sm font-medium mb-2">지급할 화폐</label>
                              <input
                                type="number"
                                value={choice.reward_currency_amount}
                                onChange={(e) => updateChoice(choice.id, 'reward_currency_amount', parseInt(e.target.value) || 0)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                min="0"
                              />
                            </div>
                          )}

                          {choice.reward_type === 'item' && (
                            <div className="space-y-2">
                              <div>
                                <label className="block text-sm font-medium mb-2">지급할 아이템</label>
                                <select
                                  value={choice.reward_item_id || ''}
                                  onChange={(e) => updateChoice(choice.id, 'reward_item_id', e.target.value || null)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                >
                                  <option value="">아이템 선택</option>
                                  {roomItems.map(item => (
                                    <option key={item.id} value={item.id}>
                                      {item.name} ({item.rarity || '일반'})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-medium mb-2">수량</label>
                                <input
                                  type="number"
                                  value={choice.reward_item_quantity}
                                  onChange={(e) => updateChoice(choice.id, 'reward_item_quantity', parseInt(e.target.value) || 1)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                  min="1"
                                />
                              </div>
                            </div>
                          )}

                          {choice.reward_type === 'skill' && (
                            <div className="space-y-2">
                              <div>
                                <label className="block text-sm font-medium mb-2">대상 스킬</label>
                                <select
                                  value={choice.reward_skill_id || ''}
                                  onChange={(e) => updateChoice(choice.id, 'reward_skill_id', e.target.value || null)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                >
                                  <option value="">스킬 선택</option>
                                  {roomSkills.map(skill => (
                                    <option key={skill.id} value={skill.id}>
                                      {skill.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-medium mb-2">경험치</label>
                                <input
                                  type="number"
                                  value={choice.reward_skill_experience}
                                  onChange={(e) => updateChoice(choice.id, 'reward_skill_experience', parseInt(e.target.value) || 10)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                  min="1"
                                />
                              </div>
                            </div>
                          )}

                          {/* 소모 설정 추가 */}
                          <div>
                            <label className="block text-sm font-medium mb-2">소모 유형</label>
                            <select
                              value={choice.consume_type}
                              onChange={(e) => updateChoice(choice.id, 'consume_type', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            >
                              <option value="none">소모 없음</option>
                              <option value="currency">화폐</option>
                              <option value="item">아이템</option>
                            </select>
                          </div>

                          {choice.consume_type === 'currency' && (
                            <div>
                              <label className="block text-sm font-medium mb-2">소모할 화폐</label>
                              <input
                                type="number"
                                value={choice.consume_currency_amount}
                                onChange={(e) => updateChoice(choice.id, 'consume_currency_amount', parseInt(e.target.value) || 0)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                min="0"
                              />
                            </div>
                          )}

                          {choice.consume_type === 'item' && (
                            <div className="space-y-2">
                              <div>
                                <label className="block text-sm font-medium mb-2">소모할 아이템</label>
                                <select
                                  value={choice.consume_item_id || ''}
                                  onChange={(e) => updateChoice(choice.id, 'consume_item_id', e.target.value || null)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                >
                                  <option value="">아이템 선택</option>
                                  {roomItems.map(item => (
                                    <option key={item.id} value={item.id}>
                                      {item.name} ({item.rarity || '일반'})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-medium mb-2">소모 수량</label>
                                <input
                                  type="number"
                                  value={choice.consume_item_quantity}
                                  onChange={(e) => updateChoice(choice.id, 'consume_item_quantity', parseInt(e.target.value) || 1)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                  min="1"
                                />
                              </div>
                            </div>
                          )}

                          {/* 반복 가능 체크박스 커스텀 */}
                          <div>
                            <label className="flex items-center cursor-pointer group">
                              <div className="relative">
                                <input
                                  type="checkbox"
                                  checked={choice.is_repeatable}
                                  onChange={(e) => updateChoice(choice.id, 'is_repeatable', e.target.checked)}
                                  className="sr-only"
                                />
                                <div 
                                  className={`w-5 h-5 border-2 rounded cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                                    choice.is_repeatable 
                                      ? 'bg-blue-600 border-blue-600 shadow-sm' 
                                      : 'bg-white border-gray-300 hover:border-blue-400'
                                  }`}
                                >
                                  {choice.is_repeatable && (
                                    <i className="ri-check-line text-white text-xs font-bold"></i>
                                  )}
                                </div>
                              </div>
                              <span className="ml-3 text-sm font-medium select-none">반복 선택 가능</span>
                            </label>
                          </div>
                        </div>

                        {/* 오른쪽: 조건 및 연결 설정 */}
                        <div className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium mb-2">조건 유형</label>
                            <select
                              value={choice.condition_type}
                              onChange={(e) => updateChoice(choice.id, 'condition_type', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            >
                              <option value="none">조건 없음</option>
                              <option value="level">레벨</option>
                              <option value="currency">화폐</option>
                              <option value="item">아이템</option>
                            </select>
                          </div>

                          {choice.condition_type === 'level' && (
                            <div>
                              <label className="block text-sm font-medium mb-2">필요 레벨</label>
                              <input
                                type="number"
                                value={choice.condition_value}
                                onChange={(e) => updateChoice(choice.id, 'condition_value', parseInt(e.target.value) || 1)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                min="1"
                              />
                            </div>
                          )}

                          {choice.condition_type === 'currency' && (
                            <div>
                              <label className="block text-sm font-medium mb-2">필요 화폐</label>
                              <input
                                type="number"
                                value={choice.condition_value}
                                onChange={(e) => updateChoice(choice.id, 'condition_value', parseInt(e.target.value) || 0)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                min="0"
                              />
                            </div>
                          )}

                          {choice.condition_type === 'item' && (
                            <div className="space-y-2">
                              <div>
                                <label className="block text-sm font-medium mb-2">필요 아이템</label>
                                <select
                                  value={choice.condition_item_id || ''}
                                  onChange={(e) => updateChoice(choice.id, 'condition_item_id', e.target.value || null)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                >
                                  <option value="">아이템 선택</option>
                                  {roomItems.map(item => (
                                    <option key={item.id} value={item.id}>
                                      {item.name} ({item.rarity || '일반'})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-medium mb-2">필요 수량</label>
                                <input
                                  type="number"
                                  value={choice.condition_value}
                                  onChange={(e) => updateChoice(choice.id, 'condition_value', parseInt(e.target.value) || 1)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                                  min="1"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="block text-sm font-medium mb-2">다음 페이지</label>
                            <select
                              value={choice.next_page_id || ''}
                              onChange={(e) => updateChoice(choice.id, 'next_page_id', e.target.value || null)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            >
                              <option value="">스토리 종료</option>
                              {storyPages.filter(page => page.id !== editingPage?.id).map(page => (
                                <option key={page.id} value={page.id}>
                                  {page.title}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center">
                            <label className="flex items-center">
                              <input
                                type="checkbox"
                                checked={choice.is_repeatable}
                                onChange={(e) => updateChoice(choice.id, 'is_repeatable', e.target.checked)}
                                className="sr-only"
                              />
                              <div 
                                className={`w-5 h-5 border-2 rounded cursor-pointer flex items-center justify-center transition-all duration-200 ${
                                  choice.is_repeatable 
                                    ? 'bg-black border-black' 
                                    : 'bg-white border-gray-300 hover:border-gray-400'
                                }`}
                              >
                                {choice.is_repeatable && (
                                  <i className="ri-check-line text-white text-sm"></i>
                                )}
                              </div>
                              <span className="ml-2 text-sm font-medium">반복 가능</span>
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-medium text-blue-800 mb-2">💡 선택지 작성 가이드</h4>
                  <ul className="text-sm text-blue-700 space-y-1">
                    <li>• 명확하고 구체적인 행동을 제시하세요</li>
                    <li>• 각 선택지는 유의미한 결과를 가져야 합니다</li>
                    <li>• 보상은 선택의 난이도나 위험도에 맞게 설정하세요</li>
                    <li>• 조건이 있는 선택지는 플레이어가 이해할 수 있게 명시하세요</li>
                    <li>• 다음 페이지를 연결하여 스토리의 흐름을 만드세요</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* 템플릿 탭 (수정 모드에서는 숨김) */}
          {activeTab === 'templates' && !isEditMode && (
            <div className="space-y-6">
              <div className="bg-white rounded-lg p-6 shadow-sm border">
                <h3 className="text-lg font-semibold mb-4 flex items-center">
                  <i className="ri-layout-line mr-2 text-purple-600"></i>스토리 템플릿
                </h3>
                <p className="text-sm text-gray-600 mb-6">미리 준비된 템플릿으로 빠르게 스토리를 시작하세요</p>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {getStoryTemplates().map((template, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-all duration-200 cursor-pointer hover:border-purple-300" onClick={() => applyTemplate(template)}>
                      <h4 className="font-semibold mb-2 text-gray-800">{template.title}</h4>
                      <p className="text-sm text-gray-600 mb-3 line-clamp-3 leading-relaxed">
                        {template.content.substring(0, 120)}...
                      </p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                            {template.choices.length}개 선택지
                          </span>
                        </div>
                        <div className="flex items-center text-purple-600 text-sm">
                          <span>적용</span>
                          <i className="ri-arrow-right-s-line ml-1"></i>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 bg-purple-50 rounded-lg">
                  <h4 className="font-medium text-purple-800 mb-2">🎨 템플릿 사용법</h4>
                  <ul className="text-sm text-purple-700 space-y-1">
                    <li>• 템플릿을 클릭하면 기본 정보와 선택지가 자동으로 입력됩니다</li>
                    <li>• 내용을 자유롭게 수정하여 원하는 스토리로 만드세요</li>
                    <li>• 각 템플릿마다 적절한 보상과 선택지가 미리 설정되어 있습니다</li>
                    <li>• AI 이미지 생성 프롬프트도 포함되어 있어 바로 이미지를 생성할 수 있습니다</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderPreviewModal = () => (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold flex items-center">
              <i className="ri-eye-line mr-2 text-green-600"></i>
              스토리 미리보기
            </h3>
            <button
              onClick={() => setShowPreviewModal(false)}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              type="button"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          {previewData.background_image && (
            <div 
              className="h-48 bg-cover bg-center rounded-lg mb-6"
              style={{ backgroundImage: `url(${previewData.background_image})` }}
            />
          )}

          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <h4 className="font-bold text-lg mb-3">{previewData.title}</h4>
            <p className="text-gray-800 leading-relaxed whitespace-pre-wrap text-base">
              {previewData.content}
            </p>
          </div>

          {previewData.choices && previewData.choices.length > 0 && (
            <div>
              <h4 className="font-semibold text-lg mb-4">선택지 ({previewData.choices.length}개)</h4>
              <div className="space-y-4">
                {previewData.choices.map((choice, index) => (
                  <div key={`preview_${index}`} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                    <p className="font-medium mb-3 text-base">{index + 1}. {choice.choice_text}</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        {choice.reward_type !== 'none' && (
                          <div className="text-green-600 mb-2">
                            <strong>보상:</strong> {
                              choice.reward_type === 'currency' ? `💰 ${choice.reward_currency_amount} G` :
                              choice.reward_type === 'item' ? `🎁 ${choice.reward_item?.name || '아이템'} x${choice.reward_item_quantity}` :
                              choice.reward_type === 'skill' ? `⭐ ${choice.reward_skill?.name || '스킬'} 경험치 +${choice.reward_skill_experience}` :
                              '없음'
                            }
                          </div>
                        )}
                        
                        {choice.condition_type !== 'none' && (
                          <div className="text-orange-600">
                            <strong>조건:</strong> {
                              choice.condition_type === 'level' ? `레벨 ${choice.condition_value} 이상` :
                              choice.condition_type === 'currency' ? `${choice.condition_value} G 이상` :
                              choice.condition_type === 'item' ? `특정 아이템 ${choice.condition_value}개 필요` :
                              '없음'
                            }
                          </div>
                        )}
                      </div>
                      
                      <div className="text-gray-600">
                        <strong>반복 가능:</strong> {choice.is_repeatable ? '예' : '아니오'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={goBackToRoom}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 cursor-pointer"
                type="button"
              >
                <i className="ri-arrow-left-line text-xl"></i>
                <span>방으로 돌아가기</span>
              </button>
              <div className="h-6 w-px bg-gray-300"></div>
              <div>
                <div className="flex items-center space-x-2">
                  {selectedScenario && (
                    <button
                      onClick={backToScenarios}
                      className="flex items-center space-x-1 text-blue-600 hover:text-blue-800 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-folder-line"></i>
                      <span>시나리오</span>
                      <i className="ri-arrow-right-s-line"></i>
                    </button>
                  )}
                  <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                    <i className="ri-book-open-line mr-3 text-purple-600"></i>
                    {selectedScenario ? selectedScenario.title : '스토리 관리'}
                  </h1>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {selectedScenario 
                    ? `${selectedScenario.story_pages?.length || 0}개의 스토리 페이지`
                    : `${scenarios.length}개의 시나리오`
                  }
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {currentView === 'scenarios' ? (
                <button
                  onClick={openScenarioCreator}
                  className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 cursor-pointer flex items-center space-x-2 shadow-lg"
                  type="button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                      <span>생성 중...</span>
                    </>
                  ) : (
                    <>
                      <i className="ri-folder-add-line"></i>
                      <span>시나리오 추가</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={openStoryCreator}
                  className="px-6 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all duration-200 cursor-pointer flex items-center space-x-2 shadow-lg"
                  type="button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                      <span>생성 중...</span>
                    </>
                  ) : (
                    <>
                      <i className="ri-add-line"></i>
                      <span>페이지 추가</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <p className="mt-4 text-sm text-gray-600">로딩 중...</p>
          </div>
        ) : currentView === 'scenarios' ? (
          scenarios.length === 0 ? (
            <div className="text-center py-16">
              <i className="ri-folder-line text-8xl text-gray-300 mb-6"></i>
              <div className="max-w-2xl mx-auto">
                <p className="text-gray-500 text-xl font-medium mb-3">시나리오를 만들어 스토리를 체계적으로 관리하세요</p>
                <p className="text-gray-400 text-base mb-8 leading-relaxed">
                  시나리오별로 스토리 페이지를 분류하여 더욱 체계적이고 효율적인 스토리 관리가 가능합니다.<br/>
                  각 시나리오마다 독립적인 스토리 라인을 구성해보세요.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <i className="ri-folder-line text-2xl text-blue-600 mb-2"></i>
                    <h3 className="font-medium mb-1">체계적 관리</h3>
                    <p className="text-sm text-gray-600">시나리오별로 스토리를 분류하여 관리</p>
                  </div>
                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <i className="ri-route-line text-2xl text-green-600 mb-2"></i>
                    <h3 className="font-medium mb-1">독립적 스토리</h3>
                    <p className="text-sm text-gray-600">각 시나리오마다 고유한 스토리 라인</p>
                  </div>
                  <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <i className="ri-image-line text-2xl text-purple-600 mb-2"></i>
                    <h3 className="font-medium mb-1">시각적 구분</h3>
                    <p className="text-sm text-gray-600">배경 이미지로 시나리오 구분</p>
                  </div>
                </div>
                
                <button
                  onClick={openScenarioCreator}
                  className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 cursor-pointer text-lg shadow-lg transform hover:scale-105"
                  type="button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2 inline-block"></div>
                      시나리오 생성 중...
                    </>
                  ) : (
                    <>
                      <i className="ri-folder-add-line mr-2"></i>
                      첫 번째 시나리오 만들기
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {scenarios.map((scenario) => (
                <div
                  key={scenario.id}
                  className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 cursor-pointer"
                  onClick={() => selectScenario(scenario)}
                >
                  {scenario.background_image ? (
                    <div 
                      className="h-48 bg-cover bg-center relative cursor-pointer"
                      style={{ backgroundImage: `url(${scenario.background_image})` }}
                      onClick={() => selectScenario(scenario)}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute top-3 right-3 flex space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium shadow-lg ${
                          scenario.is_active ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'
                        }`}>
                          {scenario.is_active ? '활성' : '비활성'}
                        </span>
                        {scenario.allow_repeat && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-500 text-white shadow-lg">
                            반복가능
                          </span>
                        )}
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="font-bold text-white text-xl leading-tight drop-shadow-lg">{scenario.title}</h3>
                      </div>
                    </div>
                  ) : (
                    <div className="h-48 bg-gradient-to-br from-blue-100 to-purple-100 relative flex items-center justify-center cursor-pointer" onClick={() => selectScenario(scenario)}>
                      <i className="ri-folder-line text-6xl text-gray-400"></i>
                      <div className="absolute top-3 right-3 flex space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          scenario.is_active ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'
                        }`}>
                          {scenario.is_active ? '활성' : '비활성'}
                        </span>
                        {scenario.allow_repeat && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-500 text-white">
                            반복가능
                          </span>
                        )}
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="font-bold text-gray-800 text-xl">{scenario.title}</h3>
                      </div>
                    </div>
                  )}
                  
                  <div className="p-5">
                    {scenario.description && (
                      <p className="text-sm text-gray-600 line-clamp-2 mb-4 leading-relaxed">
                        {scenario.description.length > 100 ? `${scenario.description.substring(0, 100)}...` : scenario.description}
                      </p>
                    )}
                    
                    <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                      <div className="flex items-center space-x-3">
                        <span className="flex items-center">
                          <i className="ri-file-text-line mr-1"></i>
                          {scenario.story_pages?.length || 0}개 페이지
                        </span>
                        <span className="text-gray-300">•</span>
                        <span className="bg-gray-100 px-2 py-1 rounded text-xs">#{scenario.display_order}</span>
                        {scenario.allow_repeat && (
                          <>
                            <span className="text-gray-300">•</span>
                            <span className="text-blue-600 text-xs">
                              {scenario.repeat_cooldown_minutes === 0 
                                ? '무한반복' 
                                : `${scenario.repeat_cooldown_minutes}분 쿨다운`
                              }
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="text-blue-600 text-sm font-medium cursor-pointer" onClick={() => selectScenario(scenario)}>
                        클릭하여 스토리 관리 →
                      </div>
                      
                      <div className="flex space-x-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openScenarioEditor(scenario)}
                          className="px-2 py-1 bg-green-100 text-green-700 rounded-md text-xs font-medium hover:bg-green-200 cursor-pointer transition-colors"
                          type="button"
                          title="수정"
                        >
                          <i className="ri-edit-line"></i>
                        </button>
                        <button
                          onClick={() => deleteScenario(scenario.id)}
                          className="px-2 py-1 bg-red-100 text-red-700 rounded-md text-xs font-medium hover:bg-red-200 cursor-pointer transition-colors"
                          type="button"
                          title="삭제"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          storyPages.length === 0 ? (
            <div className="text-center py-16">
              <i className="ri-book-open-line text-8xl text-gray-300 mb-6"></i>
              <div className="max-w-2xl mx-auto">
                <p className="text-gray-500 text-xl font-medium mb-3">
                  {selectedScenario ? `"${selectedScenario.title}" 시나리오의 첫 번째 스토리를 만드세요` : '스토리를 시작하세요'}
                </p>
                <p className="text-gray-400 text-base mb-8 leading-relaxed">
                  인터랙티브한 스토리 시스템을 구축하여 참가자들에게 몰입감 있는 경험을 제공하세요.<br/>
                  선택지와 보상 시스템으로 더욱 흥미진진한 스토리를 만들어보세요.
                </p>
                
                <button
                  onClick={openStoryCreator}
                  className="px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all duration-200 cursor-pointer text-lg shadow-lg transform hover:scale-105"
                  type="button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2 inline-block"></div>
                      스토리 생성 중...
                    </>
                  ) : (
                    <>
                      <i className="ri-add-line mr-2"></i>
                      첫 번째 스토리 페이지 만들기
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {storyPages.map((page) => (
                <div
                  key={page.id}
                  className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1"
                >
                  {page.background_image ? (
                    <div 
                      className="h-40 bg-cover bg-center relative"
                      style={{ backgroundImage: `url(${page.background_image})` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute top-3 right-3 flex space-x-2">
                        {page.is_start_page && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-500 text-white shadow-lg">
                            <i className="ri-play-circle-line mr-1"></i>시작
                          </span>
                        )}
                        <span className={`px-2 py-1 rounded-full text-xs font-medium shadow-lg ${
                          page.is_active ? 'bg-blue-500 text-white' : 'bg-gray-500 text-white'
                        }`}>
                          {page.is_active ? '활성' : '비활성'}
                        </span>
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="font-bold text-white text-lg leading-tight drop-shadow-lg">{page.title}</h3>
                      </div>
                    </div>
                  ) : (
                    <div className="h-40 bg-gradient-to-br from-purple-100 to-blue-100 relative flex items-center justify-center">
                      <i className="ri-image-line text-4xl text-gray-400"></i>
                      <div className="absolute top-3 right-3 flex space-x-2">
                        {page.is_start_page && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-500 text-white">
                            시작
                          </span>
                        )}
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          page.is_active ? 'bg-blue-500 text-white' : 'bg-gray-500 text-white'
                        }`}>
                          {page.is_active ? '활성' : '비활성'}
                        </span>
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="font-bold text-gray-800 text-lg">{page.title}</h3>
                      </div>
                    </div>
                  )}
                  
                  <div className="p-5">
                    <p className="text-sm text-gray-600 line-clamp-3 mb-4 leading-relaxed">
                      {page.content.length > 120 ? `${page.content.substring(0, 120)}...` : page.content}
                    </p>
                    
                    <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                      <div className="flex items-center space-x-3">
                        <span className="flex items-center">
                          <i className="ri-list-check-line mr-1"></i>
                          {page.story_choices?.length || 0}개 선택지
                        </span>
                        <span className="text-gray-300">•</span>
                        <span className="bg-gray-100 px-2 py-1 rounded text-xs">#{page.display_order}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex space-x-1">
                        <button
                          onClick={() => togglePageStatus(page.id, 'is_active', !page.is_active)}
                          className={`px-2 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            page.is_active 
                              ? 'bg-red-100 text-red-700 hover:bg-red-200' 
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                          type="button"
                          title={page.is_active ? '비활성화' : '활성화'}
                        >
                          {page.is_active ? (
                            <><i className="ri-pause-line mr-1"></i>비활성</>
                          ) : (
                            <><i className="ri-play-line mr-1"></i>활성</>
                          )}
                        </button>
                        <button
                          onClick={() => togglePageStatus(page.id, 'is_start_page', !page.is_start_page)}
                          className={`px-2 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            page.is_start_page 
                              ? 'bg-orange-100 text-orange-700 hover:bg-orange-200' 
                              : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                          }`}
                          type="button"
                          title={page.is_start_page ? '시작 페이지 해제' : '시작 페이지 설정'}
                        >
                          {page.is_start_page ? (
                            <><i className="ri-star-fill mr-1"></i>시작</>
                          ) : (
                            <><i className="ri-star-line mr-1"></i>시작</>
                          )}
                        </button>
                        <button
                          onClick={() => duplicatePage(page)}
                          className="px-2 py-1 bg-gray-100 text-gray-700 rounded-md text-xs font-medium hover:bg-gray-200 cursor-pointer"
                          type="button"
                          title="복사"
                        >
                          <i className="ri-file-copy-line"></i>
                        </button>
                      </div>
                      
                      <div className="flex space-x-1">
                        <button
                          onClick={() => showPageDetail(page)}
                          className="px-2 py-1 bg-blue-100 text-blue-700 rounded-md text-xs font-medium hover:bg-blue-200 cursor-pointer"
                          type="button"
                          title="상세 보기"
                        >
                          <i className="ri-eye-line"></i>
                        </button>
                        <button
                          onClick={() => openStoryEditor(page)}
                          className="px-2 py-1 bg-green-100 text-green-700 rounded-md text-xs font-medium hover:bg-green-200 cursor-pointer"
                          type="button"
                          title="수정"
                        >
                          <i className="ri-edit-line"></i>
                        </button>
                        <button
                          onClick={() => deletePage(page.id)}
                          className="px-2 py-1 bg-red-100 text-red-700 rounded-md text-xs font-medium hover:bg-red-200 cursor-pointer"
                          type="button"
                          title="삭제"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* 이미지 갤러리 모달 */}
      {showImageGallery && renderImageGallery()}

      {/* 시나리오 생성 모달 */}
      {showScenarioModal && renderScenarioModal()}

      {/* 스토리 생성 모달 */}
      {showCreatorModal && renderStoryCreatorModal()}

      {/* 미리보기 모달 */}
      {showPreviewModal && previewData && renderPreviewModal()}

      {/* 상세 보기 모달 */}
      {showDetailModal && selectedPage && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold">{selectedPage.title}</h3>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>

              {selectedPage.background_image && (
                <div 
                  className="h-48 bg-cover bg-center rounded-lg mb-6"
                  style={{ backgroundImage: `url(${selectedPage.background_image})` }}
                />
              )}

              <div className="bg-gray-50 rounded-lg p-6 mb-6">
                <p className="text-gray-800 leading-relaxed whitespace-pre-wrap text-base">
                  {selectedPage.content}
                </p>
              </div>

              {selectedPage.story_choices && selectedPage.story_choices.length > 0 && (
                <div>
                  <h4 className="font-semibold text-lg mb-4">선택지 ({selectedPage.story_choices.length}개)</h4>
                  <div className="space-y-4">
                    {selectedPage.story_choices.map((choice, index) => (
                      <div key={choice.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                        <p className="font-medium mb-3 text-base">{index + 1}. {choice.choice_text}</p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            {choice.reward_type !== 'none' && (
                              <div className="text-green-600 mb-2">
                                <strong>보상:</strong> {
                                  choice.reward_type === 'currency' ? `💰 ${choice.reward_currency_amount} G` :
                                  choice.reward_type === 'item' ? `🎁 ${choice.reward_item?.name || '아이템'} x${choice.reward_item_quantity}` :
                                  choice.reward_type === 'skill' ? `⭐ ${choice.reward_skill?.name || '스킬'} 경험치 +${choice.reward_skill_experience}` :
                                  '없음'
                                }
                              </div>
                            )}
                            
                            {choice.condition_type !== 'none' && (
                              <div className="text-orange-600">
                                <strong>조건:</strong> {
                                  choice.condition_type === 'level' ? `레벨 ${choice.condition_value} 이상` :
                                  choice.condition_type === 'currency' ? `${choice.condition_value} G 이상` :
                                  choice.condition_type === 'item' ? `특정 아이템 ${choice.condition_value}개 필요` :
                                  '없음'
                                }
                              </div>
                            )}
                          </div>
                          
                          <div className="text-gray-600">
                            <strong>반복 가능:</strong> {choice.is_repeatable ? '예' : '아니오'}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 시나리오 수정 모달 */}
      {showScenarioEditModal && editingScenario && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-2xl font-bold flex items-center">
                    <i className="ri-edit-line mr-3 text-green-600"></i>
                    시나리오 수정
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">기존 시나리오 정보를 수정하세요</p>
                </div>
                <button
                  onClick={() => {
                    setShowScenarioEditModal(false);
                    setEditingScenario(null);
                  }}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2">시나리오 제목 *</label>
                  <input
                    type="text"
                    value={scenarioForm.title}
                    onChange={(e) => setScenarioForm(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    placeholder="예: 마법의 숲 탐험, 고대 유적 발굴, 드래곤 퇴치"
                    maxLength={200}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">시나리오 설명</label>
                  <textarea
                    value={scenarioForm.description}
                    onChange={(e) => setScenarioForm(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                    rows={3}
                    placeholder="이 시나리오에 대한 간단한 설명을 입력하세요..."
                    maxLength={500}
                  />
                </div>

                {/* 반복 설정 추가 */}
                <div className="border-t pt-4">
                  <label htmlFor="editAllowRepeat" className="flex items-center cursor-pointer group mb-4">
                    <div className="relative">
                      <input
                        type="checkbox"
                        id="editAllowRepeat"
                        checked={scenarioForm.allow_repeat}
                        onChange={(e) => setScenarioForm(prev => ({ ...prev, allow_repeat: e.target.checked }))}
                        className="sr-only"
                      />
                      <div 
                        className={`w-6 h-6 border-2 rounded-md cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                          scenarioForm.allow_repeat 
                            ? 'bg-purple-600 border-purple-600 shadow-md' 
                            : 'bg-white border-gray-300 hover:border-purple-400 hover:shadow-sm'
                        }`}
                      >
                        {scenarioForm.allow_repeat && (
                          <i className="ri-check-line text-white text-sm font-bold"></i>
                        )}
                      </div>
                    </div>
                    <span className="ml-3 text-sm font-medium select-none">반복 플레이 허용</span>
                  </label>
                  
                  {scenarioForm.allow_repeat && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-9">
                      <div>
                        <label className="block text-sm font-medium mb-2">반복 대기 시간 (분)</label>
                        <input
                          type="number"
                          value={scenarioForm.repeat_cooldown_minutes}
                          onChange={(e) => setScenarioForm(prev => ({ ...prev, repeat_cooldown_minutes: parseInt(e.target.value) || 0 }))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          min="0"
                          placeholder="0"
                        />
                        <p className="text-xs text-gray-500 mt-1">완료 후 다시 플레이할 수 있을 때까지의 대기 시간</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">최대 반복 횟수</label>
                        <input
                          type="number"
                          value={scenarioForm.max_repeat_count || 0}
                          onChange={(e) => setScenarioForm(prev => ({ ...prev, max_repeat_count: parseInt(e.target.value) || 0 }))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          min="0"
                          placeholder="0"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          <span className="text-blue-600 font-medium">0으로 설정하면 무제한 반복</span>
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">배경 이미지</label>
                  <div className="space-y-3">
                    <input
                      type="url"
                      value={scenarioForm.background_image}
                      onChange={(e) => setScenarioForm(prev => ({ ...prev, background_image: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      placeholder="https://example.com/image.jpg"
                    />
                    
                    <div className="flex space-x-2">
                      <button
                        onClick={() => openImageGallery('scenario')}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer flex items-center space-x-2"
                        type="button"
                      >
                        <i className="ri-gallery-line"></i>
                        <span>갤러리에서 선택</span>
                      </button>
                      <input
                        type="text"
                        value={scenarioForm.image_prompt}
                        onChange={(e) => setScenarioForm(prev => ({ ...prev, image_prompt: e.target.value }))}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                        placeholder="또는 AI 이미지 생성 설명 (영어)"
                        onKeyPress={(e) => e.key === 'Enter' && generateImage('scenario')}
                      />
                      <button
                        onClick={() => generateImage('scenario')}
                        disabled={generatingImage}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors cursor-pointer disabled:opacity-50"
                        type="button"
                      >
                        {generatingImage ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          '생성'
                        )}
                      </button>
                    </div>

                    {scenarioForm.background_image && (
                      <div className="mt-3">
                        <img
                          src={scenarioForm.background_image}
                          alt="미리보기"
                          className="w-full h-32 object-cover rounded-lg border"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">표시 순서</label>
                    <input
                      type="number"
                      value={scenarioForm.display_order}
                      onChange={(e) => setScenarioForm(prev => ({ ...prev, display_order: parseInt(e.target.value) || 1 }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      min="1"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center cursor-pointer group">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={scenarioForm.is_active}
                          onChange={(e) => setScenarioForm(prev => ({ ...prev, is_active: e.target.checked }))}
                          className="sr-only"
                        />
                        <div 
                          className={`w-6 h-6 border-2 rounded-md cursor-pointer flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
                            scenarioForm.is_active 
                              ? 'bg-green-600 border-green-600 shadow-md' 
                              : 'bg-white border-gray-300 hover:border-green-400 hover:shadow-sm'
                          }`}
                        >
                          {scenarioForm.is_active && (
                            <i className="ri-check-line text-white text-sm font-bold"></i>
                          )}
                        </div>
                      </div>
                      <span className="ml-3 text-sm font-medium select-none">활성화</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-8">
                <button
                  onClick={() => {
                    setShowScenarioEditModal(false);
                    setEditingScenario(null);
                  }}
                  className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors cursor-pointer"
                  type="button"
                >
                  취소
                </button>
                <button
                  onClick={handleScenarioUpdate}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors cursor-pointer"
                  type="button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                      수정 중...
                    </>
                  ) : (
                    '수정 완료'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
