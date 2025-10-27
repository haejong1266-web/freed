
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { openStoryCreatorWindow } from './StoryCreatorWindow';

interface Participant {
  id: string;
  user_id: string;
  nickname: string;
  profile_image: string;
  is_banned: boolean;
}

interface RoomSkill {
  id: string;
  name: string;
  description: string;
  image_url: string;
  skill_type: 'active' | 'passive';
  is_passive: boolean;
  category_id?: string;
  grade_id?: string;
  type_id?: string;
}

interface SkillCategory {
  id: string;
  name: string;
  description: string;
  color: string;
}

interface SkillGrade {
  id: string;
  name: string;
  description: string;
  color: string;
  min_level: number;
  max_level: number;
}

interface SkillType {
  id: string;
  name: string;
  description: string;
  color: string;
}

interface RoomItem {
  id: string;
  name: string;
  description: string;
  image_url: string;
  rarity: string;
  rarity_color: string;
}

interface SkillManagerModalProps {
  roomId: string;
  participants: Participant[];
  onClose: () => void;
}

const SkillManagerModal = ({
  roomId,
  participants,
  onClose,
}: SkillManagerModalProps) => {
  // 탭 상태 - 스킬 등급과 스킬 분류 탭 추가
  const [activeTab, setActiveTab] = useState<'skills' | 'grades' | 'types' | 'participants'>('skills');

  // 기존 상태 변수들
  const [skills, setSkills] = useState<RoomSkill[]>([]);
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [grades, setGrades] = useState<SkillGrade[]>([]);
  const [types, setTypes] = useState<SkillType[]>([]);
  const [roomItems, setRoomItems] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [showAddSkillForm, setShowAddSkillForm] = useState(false);
  const [newSkill, setNewSkill] = useState({
    name: '',
    description: '',
    image_url: '',
    skill_type: 'active' as 'active' | 'passive',
    category_id: '',
    grade_id: '',
    type_id: '',
  });
  
  const [showAddGradeForm, setShowAddGradeForm] = useState(false);
  const [newGrade, setNewGrade] = useState({
    name: '',
    description: '',
    color: '#6B7280',
    min_level: 1,
    max_level: 10,
  });
  
  const [showAddTypeForm, setShowAddTypeForm] = useState(false);
  const [newType, setNewType] = useState({
    name: '',
    description: '',
    color: '#6B7280',
  });
  
  const [selectedParticipantState, setSelectedParticipantState] = useState<Participant | null>(null);
  const [participantSkills, setParticipantSkills] = useState<any[]>([]);
  const [showGiveSkillForm, setShowGiveSkillForm] = useState(false);
  const [giveSkillData, setGiveSkillData] = useState({
    skill_id: '',
    level: 1,
    experience: 0,
  });

  // 기존 useEffect (초기 로드)
  useEffect(() => {
    fetchSkills();
    fetchCategories();
    fetchGrades();
    fetchTypes();
    fetchRoomItems();
  }, [roomId]);

  // 기존 함수들
  const fetchSkills = async () => {
    try {
      const { data, error } = await supabase
        .from('room_skills')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setSkills(data || []);
    } catch (error) {
      console.error('스킬 로드 실패:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('skill_categories')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      console.error('카테고리 로드 실패:', error);
    }
  };

  const fetchGrades = async () => {
    try {
      const { data, error } = await supabase
        .from('skill_grades')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setGrades(data || []);
    } catch (error) {
      console.error('스킬 등급 로드 실패:', error);
    }
  };

  const fetchTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('skill_types')
        .select('*')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setTypes(data || []);
    } catch (error) {
      console.error('스킬 분류 로드 실패:', error);
    }
  };

  // 방 아이템 로드 함수 추가
  const fetchRoomItems = async () => {
    try {
      const { data, error } = await supabase
        .from('room_items')
        .select('id, name, description, image_url, rarity, rarity_color')
        .eq('room_id', roomId)
        .order('name');

      if (error) throw error;
      setRoomItems(data || []);
    } catch (error) {
      console.error('방 아이템 로드 실패:', error);
    }
  };

  const fetchParticipantSkills = async (participantId?: string) => {
    const id = participantId || selectedParticipantState?.id;
    if (!id) {
      setParticipantSkills([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('participant_skills')
        .select(`
          *,
          room_skills (
            id,
            name,
            description,
            image_url,
            skill_type
          )
        `)
        .eq('participant_id', id)
        .eq('room_id', roomId);

      if (error) throw error;
      setParticipantSkills(data || []);
    } catch (error) {
      console.error('참가자 스킬 로드 실패:', error);
    }
  };

  // 수정된 addSkill 함수 - 불필요한 필드 제거
  const addSkill = async () => {
    if (!newSkill.name.trim()) {
      alert('스킬 이름을 입력해주세요.');
      return;
    }

    try {
      const skillData = {
        room_id: roomId,
        name: newSkill.name.trim(),
        description: newSkill.description.trim(),
        image_url: newSkill.image_url || `https://readdy.ai/api/search-image?query=$%7BencodeURIComponent%28newSkill.name%20%20%20%20skill%20icon%20magic%20fantasy%20game%29%7D&width=80&height=80&seq=${Date.now()}&orientation=squarish`,
        skill_type: 'active', // 기본값으로 설정
        is_passive: false, // 기본값으로 설정
        category_id: null, // 카테고리 제거
        grade_id: newSkill.grade_id || null,
        type_id: newSkill.type_id || null,
      };

      const { data: insertedSkill, error } = await supabase
        .from('room_skills')
        .insert([skillData])
        .select()
        .single();

      if (error) throw error;

      // 스킬 상점에 자동으로 등록
      const shopPrice = 100; // 기본 가격
      const { error: shopError } = await supabase
        .from('skill_shop_items')
        .insert([{
          room_id: roomId,
          skill_id: insertedSkill.id,
          shop_price: shopPrice,
          point_cost: shopPrice,
          is_active: true
        }]);

      if (shopError) {
        console.error('스킬 상점 등록 실패:', shopError);
      }

      alert('스킬이 추가되고 상점에 등록되었습니다.');
      setNewSkill({
        name: '',
        description: '',
        image_url: '',
        skill_type: 'active',
        category_id: '',
        grade_id: '',
        type_id: '',
      });
      setShowAddSkillForm(false);
      fetchSkills();
    } catch (error) {
      console.error('스킬 추가 실패:', error);
      alert('스킬 추가에 실패했습니다.');
    }
  };

  // 갤러리에서 이미지 가져오기 함수 수정 - 기기 갤러리에서 선택
  const openImageGallery = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const imageUrl = e.target?.result as string;
          setNewSkill({ ...newSkill, image_url: imageUrl });
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  // 기존 스킬 수정 함수 추가
  const [editingSkill, setEditingSkill] = useState<RoomSkill | null>(null);
  const [showEditSkillForm, setShowEditSkillForm] = useState(false);

  const startEditSkill = (skill: RoomSkill) => {
    setEditingSkill(skill);
    setShowEditSkillForm(true);
  };

  // 수정된 updateSkill 함수 - 불필요한 필드 제거
  const updateSkill = async () => {
    if (!editingSkill || !editingSkill.name.trim()) {
      alert('스킬 정보를 확인해주세요.');
      return;
    }

    try {
      const { error } = await supabase
        .from('room_skills')
        .update({
          name: editingSkill.name.trim(),
          description: editingSkill.description.trim(),
          image_url: editingSkill.image_url,
          skill_type: 'active', // 기본값으로 설정
          is_passive: false, // 기본값으로 설정
          category_id: null, // 카테고리 제거
          grade_id: editingSkill.grade_id || null,
          type_id: editingSkill.type_id || null,
        })
        .eq('id', editingSkill.id);

      if (error) throw error;

      alert('스킬이 수정되었습니다.');
      setEditingSkill(null);
      setShowEditSkillForm(false);
      fetchSkills();
    } catch (error) {
      console.error('스킬 수정 실패:', error);
      alert('스킬 수정에 실패했습니다.');
    }
  };

  const openEditImageGallery = () => {
    if (!editingSkill) return;
    
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const imageUrl = e.target?.result as string;
          setEditingSkill({ ...editingSkill, image_url: imageUrl });
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  const deleteSkill = async (skillId: string) => {
    if (!confirm('이 스킬을 삭제하시겠습니까? 상점에서도 제거됩니다.')) return;

    try {
      // 스킬 상점에서 먼저 제거
      await supabase
        .from('skill_shop_items')
        .delete()
        .eq('skill_id', skillId);

      // 참가자 스킬에서 제거
      await supabase
        .from('participant_skills')
        .delete()
        .eq('skill_id', skillId);

      // 스킬 삭제
      const { error } = await supabase
        .from('room_skills')
        .delete()
        .eq('id', skillId);

      if (error) throw error;

      alert('스킬이 삭제되었습니다.');
      fetchSkills();
    } catch (error) {
      console.error('스킬 삭제 실패:', error);
      alert('스킬 삭제에 실패했습니다.');
    }
  };

  // 스킬 등급 관련 함수들
  const addGrade = async () => {
    if (!newGrade.name.trim()) {
      alert('등급 이름을 입력해주세요.');
      return;
    }

    try {
      const { error } = await supabase.from('skill_grades').insert([
        {
          room_id: roomId,
          ...newGrade,
        },
      ]);

      if (error) throw error;

      alert('스킬 등급이 추가되었습니다.');
      setNewGrade({
        name: '',
        description: '',
        color: '#6B7280',
        min_level: 1,
        max_level: 10,
      });
      setShowAddGradeForm(false);
      fetchGrades();
    } catch (error) {
      console.error('스킬 등급 추가 실패:', error);
      alert('스킬 등급 추가에 실패했습니다.');
    }
  };

  const deleteGrade = async (gradeId: string) => {
    if (!confirm('이 스킬 등급을 삭제하시겠습니까?')) return;

    try {
      const { error } = await supabase.from('skill_grades').delete().eq('id', gradeId);

      if (error) throw error;

      alert('스킬 등급이 삭제되었습니다.');
      fetchGrades();
    } catch (error) {
      console.error('스킬 등급 삭제 실패:', error);
      alert('스킬 등급 삭제에 실패했습니다.');
    }
  };

  // 스킬 분류 관련 함수들
  const addType = async () => {
    if (!newType.name.trim()) {
      alert('분류 이름을 입력해주세요.');
      return;
    }

    try {
      const { error } = await supabase.from('skill_types').insert([
        {
          room_id: roomId,
          ...newType,
        },
      ]);

      if (error) throw error;

      alert('스킬 분류가 추가되었습니다.');
      setNewType({
        name: '',
        description: '',
        color: '#6B7280',
      });
      setShowAddTypeForm(false);
      fetchTypes();
    } catch (error) {
      console.error('스킬 분류 추가 실패:', error);
      alert('스킬 분류 추가에 실패했습니다.');
    }
  };

  const deleteType = async (typeId: string) => {
    if (!confirm('이 스킬 분류를 삭제하시겠습니까?')) return;

    try {
      const { error } = await supabase.from('skill_types').delete().eq('id', typeId);

      if (error) throw error;

      alert('스킬 분류가 삭제되었습니다.');
      fetchTypes();
    } catch (error) {
      console.error('스킬 분류 삭제 실패:', error);
      alert('스킬 분류 삭제에 실패했습니다.');
    }
  };

  const giveSkillToParticipant = async () => {
    if (!selectedParticipantState || !giveSkillData.skill_id) {
      alert('스킬을 선택해주세요.');
      return;
    }

    try {
      // 기존 스킬 확인
      const { data: existingSkill } = await supabase
        .from('participant_skills')
        .select('*')
        .eq('participant_id', selectedParticipantState.id)
        .eq('skill_id', giveSkillData.skill_id)
        .single();

      if (existingSkill) {
        // 기존 스킬 업데이트
        const { error } = await supabase
          .from('participant_skills')
          .update({
            level: giveSkillData.level,
            experience: giveSkillData.experience,
          })
          .eq('id', existingSkill.id);

        if (error) throw error;
      } else {
        // 새 스킬 추가
        const { error } = await supabase.from('participant_skills').insert([
          {
            participant_id: selectedParticipantState.id,
            room_id: roomId,
            skill_id: giveSkillData.skill_id,
            level: giveSkillData.level,
            experience: giveSkillData.experience,
            last_used: new Date().toISOString(),
          },
        ]);

        if (error) throw error;
      }

      alert('스킬이 성공적으로 지급되었습니다.');
      setGiveSkillData({
        skill_id: '',
        level: 1,
        experience: 0,
      });
      setShowGiveSkillForm(false);
      fetchParticipantSkills(selectedParticipantState.id);
    } catch (error) {
      console.error('스킬 지급 실패:', error);
      alert('스킬 지급에 실패했습니다.');
    }
  };

  // 스킬 추가 탭 렌더링 - 액티브/패시브 선택 제거, 분류 선택만 유지
  const renderSkillsTab = () => (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-purple-800">스킬 관리</h3>
        <button
          onClick={() => setShowAddSkillForm(true)}
          className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
          type="button"
        >
          스킬 추가
        </button>
      </div>

      {showAddSkillForm && (
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 space-y-4">
          <h4 className="font-semibold text-purple-800 text-sm">새 스킬 추가</h4>
          
          <input
            type="text"
            value={newSkill.name}
            onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
            placeholder="스킬 이름"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500"
          />
          
          <textarea
            value={newSkill.description}
            onChange={(e) => setNewSkill({ ...newSkill, description: e.target.value })}
            placeholder="스킬 설명"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 resize-none"
            rows={3}
          />
          
          <input
            type="text"
            value={newSkill.image_url}
            onChange={(e) => setNewSkill({ ...newSkill, image_url: e.target.value })}
            placeholder="이미지 URL (선택사항)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500"
          />
          
          <div className="flex gap-2 mt-2">
            <button
              onClick={openImageGallery}
              className="px-3 py-1 bg-gray-600 text-white rounded-lg text-sm hover:bg-gray-700 cursor-pointer"
              type="button"
            >
              갤러리에서 선택
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              value={newSkill.grade_id}
              onChange={(e) => setNewSkill({ ...newSkill, grade_id: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 pr-8"
            >
              <option value="">등급 선택 (선택사항)</option>
              {grades.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </select>
            
            <select
              value={newSkill.type_id}
              onChange={(e) => setNewSkill({ ...newSkill, type_id: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 pr-8"
            >
              <option value="">분류 선택 (선택사항)</option>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>
          
          <div className="flex justify-end space-x-2">
            <button
              onClick={() => setShowAddSkillForm(false)}
              className="px-3 py-1 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 cursor-pointer"
              type="button"
            >
              취소
            </button>
            <button
              onClick={addSkill}
              className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
              type="button"
            >
              추가
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {skills.map((skill) => (
          <div key={skill.id} className="border border-gray-200 rounded-lg p-4 bg-white">
            <div className="flex justify-between items-start">
              <div className="flex items-center space-x-3">
                <img
                  src={skill.image_url}
                  alt={skill.name}
                  className="w-12 h-12 rounded-lg object-cover"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = 'https://placehold.co/80x80?text=No+Image';
                  }}
                />
                <div>
                  <div className="flex items-center space-x-2">
                    <h4 className="font-semibold text-sm">{skill.name}</h4>
                    {skill.type_id && types.find(t => t.id === skill.type_id) && (
                      <span 
                        className="px-2 py-1 rounded text-xs text-white"
                        style={{ backgroundColor: types.find(t => t.id === skill.type_id)?.color }}
                      >
                        {types.find(t => t.id === skill.type_id)?.name}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{skill.description}</p>
                  <div className="flex items-center mt-2 space-x-2">
                    {skill.grade_id && grades.find(g => g.id === skill.grade_id) && (
                      <span 
                        className="px-2 py-1 rounded text-xs text-white"
                        style={{ backgroundColor: grades.find(g => g.id === skill.grade_id)?.color }}
                      >
                        {grades.find(g => g.id === skill.grade_id)?.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => startEditSkill(skill)}
                  className="text-blue-500 hover:text-blue-700 text-sm mr-2"
                  type="button"
                >
                  수정
                </button>
                <button
                  onClick={() => deleteSkill(skill.id)}
                  className="text-red-500 hover:text-red-700 text-sm"
                  type="button"
                >
                  삭제
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // 스킬 등급 탭 렌더링
  const renderGradesTab = () => (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-purple-800">스킬 등급</h3>
        <button
          onClick={() => setShowAddGradeForm(true)}
          className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
          type="button"
        >
          등급 추가
        </button>
      </div>

      {showAddGradeForm && (
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 space-y-4">
          <h4 className="font-semibold text-purple-800 text-sm">새 스킬 등급 추가</h4>
          
          <input
            type="text"
            value={newGrade.name}
            onChange={(e) => setNewGrade({ ...newGrade, name: e.target.value })}
            placeholder="등급 이름 (예: 초급, 중급, 고급)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500"
          />
          
          <textarea
            value={newGrade.description}
            onChange={(e) => setNewGrade({ ...newGrade, description: e.target.value })}
            placeholder="등급 설명"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 resize-none"
            rows={2}
          />
          
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-gray-600 mb-1">색상</label>
              <input
                type="color"
                value={newGrade.color}
                onChange={(e) => setNewGrade({ ...newGrade, color: e.target.value })}
                className="w-full h-10 border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">최소 레벨</label>
              <input
                type="number"
                value={newGrade.min_level}
                onChange={(e) => setNewGrade({ ...newGrade, min_level: parseInt(e.target.value) || 1 })}
                min="1"
                className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">최대 레벨</label>
              <input
                type="number"
                value={newGrade.max_level}
                onChange={(e) => setNewGrade({ ...newGrade, max_level: parseInt(e.target.value) || 10 })}
                min="1"
                className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>
          
          <div className="flex justify-end space-x-2">
            <button
              onClick={() => setShowAddGradeForm(false)}
              className="px-3 py-1 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 cursor-pointer"
              type="button"
            >
              취소
            </button>
            <button
              onClick={addGrade}
              className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
              type="button"
            >
              추가
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {grades.map((grade) => (
          <div 
            key={grade.id} 
            className="border border-gray-200 rounded-lg p-4 bg-white"
            style={{ borderLeft: `4px solid ${grade.color}` }}
          >
            <div className="flex justify-between items-start">
              <div>
                <h4 className="font-semibold text-sm">{grade.name}</h4>
                <p className="text-xs text-gray-600 mt-1">{grade.description}</p>
                <p className="text-xs text-gray-500 mt-2">
                  레벨 범위: {grade.min_level} ~ {grade.max_level}
                </p>
              </div>
              <button
                onClick={() => deleteGrade(grade.id)}
                className="text-red-500 hover:text-red-700 text-sm"
                type="button"
              >
                삭제
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // 스킬 분류 탭 렌더링
  const renderTypesTab = () => (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-purple-800">스킬 분류</h3>
        <button
          onClick={() => setShowAddTypeForm(true)}
          className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
          type="button"
        >
          분류 추가
        </button>
      </div>

      {showAddTypeForm && (
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 space-y-4">
          <h4 className="font-semibold text-purple-800 text-sm">새 스킬 분류 추가</h4>
          
          <input
            type="text"
            value={newType.name}
            onChange={(e) => setNewType({ ...newType, name: e.target.value })}
            placeholder="분류 이름 (예: 공격, 방어, 회복, 버프)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500"
          />
          
          <textarea
            value={newType.description}
            onChange={(e) => setNewType({ ...newType, description: e.target.value })}
            placeholder="분류 설명"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 resize-none"
            rows={2}
          />
          
          <div>
            <label className="block text-xs text-gray-600 mb-1">색상</label>
            <input
              type="color"
              value={newType.color}
              onChange={(e) => setNewType({ ...newType, color: e.target.value })}
              className="w-full h-10 border border-gray-300 rounded-lg"
            />
          </div>
          
          <div className="flex justify-end space-x-2">
            <button
              onClick={() => setShowAddTypeForm(false)}
              className="px-3 py-1 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 cursor-pointer"
              type="button"
            >
              취소
            </button>
            <button
              onClick={addType}
              className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
              type="button"
            >
              추가
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {types.map((type) => (
          <div 
            key={type.id} 
            className="border border-gray-200 rounded-lg p-4 bg-white"
            style={{ borderLeft: `4px solid ${type.color}` }}
          >
            <div className="flex justify-between items-start">
              <div>
                <h4 className="font-semibold text-sm">{type.name}</h4>
                <p className="text-xs text-gray-600 mt-1">{type.description}</p>
              </div>
              <button
                onClick={() => deleteType(type.id)}
                className="text-red-500 hover:text-red-700 text-sm"
                type="button"
              >
                삭제
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // 참가자 스킬 탭 렌더링
  const renderParticipantsTab = () => (
    <div className="space-y-4">
      <h3 className="font-semibold text-purple-800">참가자 스킬 관리</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {participants.map((participant) => (
          <div 
            key={participant.id} 
            className={`border rounded-lg p-4 cursor-pointer ${
              selectedParticipantState?.id === participant.id 
                ? 'border-purple-500 bg-purple-50' 
                : 'border-gray-200'
            }`}
            onClick={() => {
              setSelectedParticipantState(participant);
              fetchParticipantSkills(participant.id);
            }}
          >
            <div className="flex items-center space-x-3">
              <img
                src={participant.profile_image}
                alt={participant.nickname}
                className="w-10 h-10 rounded-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = 'https://placehold.co/40x40?text=No+Image';
                }}
              />
              <div>
                <h4 className="font-semibold text-sm">{participant.nickname}</h4>
                <p className="text-xs text-gray-600">
                  {participant.is_banned ? '차단됨' : '정상'}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedParticipantState && (
        <div className="mt-6">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-semibold text-purple-800">
              {selectedParticipantState.nickname}의 스킬
            </h4>
            <button
              onClick={() => setShowGiveSkillForm(true)}
              className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
              type="button"
            >
              스킬 지급
            </button>
          </div>

          {showGiveSkillForm && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 space-y-4 mb-4">
              <h5 className="font-semibold text-purple-800 text-sm">스킬 지급</h5>
              
              <select
                value={giveSkillData.skill_id}
                onChange={(e) => setGiveSkillData({ ...giveSkillData, skill_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 pr-8"
              >
                <option value="">스킬 선택</option>
                {skills.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name}
                  </option>
                ))}
              </select>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">레벨</label>
                  <input
                    type="number"
                    value={giveSkillData.level}
                    onChange={(e) => setGiveSkillData({ ...giveSkillData, level: parseInt(e.target.value) || 1 })}
                    min="1"
                    max="100"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-purple-500"
                  />
                </div>
                
                <div>
                  <label className="block text-xs text-gray-600 mb-1">경험치</label>
                  <input
                    type="number"
                    value={giveSkillData.experience}
                    onChange={(e) => setGiveSkillData({ ...giveSkillData, experience: parseInt(e.target.value) || 0 })}
                    min="0"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>
              
              <div className="flex justify-end space-x-2">
                <button
                  onClick={() => setShowGiveSkillForm(false)}
                  className="px-3 py-1 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 cursor-pointer"
                  type="button"
                >
                  취소
                </button>
                <button
                  onClick={giveSkillToParticipant}
                  className="px-3 py-1 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
                  type="button"
                >
                  지급
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {participantSkills.map((ps) => (
              <div key={ps.id} className="border border-gray-200 rounded-lg p-3 bg-white">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-3">
                    <img
                      src={ps.room_skills?.image_url || 'https://placehold.co/40x40?text=Skill'}
                      alt={ps.room_skills?.name}
                      className="w-8 h-8 rounded object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = 'https://placehold.co/40x40?text=No+Image';
                      }}
                    />
                    <div>
                      <h5 className="font-semibold text-sm">
                        {ps.room_skills?.name || 'Unknown Skill'}
                      </h5>
                      <p className="text-xs text-gray-600">
                        레벨: {ps.level} | 경험치: {ps.experience}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-800">스킬 관리</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
            type="button"
          >
            &times;
          </button>
        </div>

        <div className="flex border-b border-gray-200">
          <button
            className={`px-6 py-3 text-sm font-medium ${
              activeTab === 'skills'
                ? 'text-purple-600 border-b-2 border-purple-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab('skills')}
            type="button"
          >
            스킬 관리
          </button>
          <button
            className={`px-6 py-3 text-sm font-medium ${
              activeTab === 'grades'
                ? 'text-purple-600 border-b-2 border-purple-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab('grades')}
            type="button"
          >
            스킬 등급
          </button>
          <button
            className={`px-6 py-3 text-sm font-medium ${
              activeTab === 'types'
                ? 'text-purple-600 border-b-2 border-purple-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab('types')}
            type="button"
          >
            스킬 분류
          </button>
          <button
            className={`px-6 py-3 text-sm font-medium ${
              activeTab === 'participants'
                ? 'text-purple-600 border-b-2 border-purple-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab('participants')}
            type="button"
          >
            참가자 스킬
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'skills' && renderSkillsTab()}
          {activeTab === 'grades' && renderGradesTab()}
          {activeTab === 'types' && renderTypesTab()}
          {activeTab === 'participants' && renderParticipantsTab()}
        </div>
      </div>

      {/* 스킬 수정 폼 - 액티브/패시브 선택 제거, 분류 선택만 유지 */}
      {showEditSkillForm && editingSkill && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold">스킬 수정</h3>
                <button
                  onClick={() => {
                    setShowEditSkillForm(false);
                    setEditingSkill(null);
                  }}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>

              <div className="space-y-4">
                <input
                  type="text"
                  value={editingSkill.name}
                  onChange={(e) => setEditingSkill({ ...editingSkill, name: e.target.value })}
                  placeholder="스킬 이름"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500"
                />
                
                <textarea
                  value={editingSkill.description}
                  onChange={(e) => setEditingSkill({ ...editingSkill, description: e.target.value })}
                  placeholder="스킬 설명"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 resize-none"
                  rows={3}
                />
                
                <div>
                  <input
                    type="text"
                    value={editingSkill.image_url}
                    onChange={(e) => setEditingSkill({ ...editingSkill, image_url: e.target.value })}
                    placeholder="이미지 URL"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500"
                  />
                  <button
                    onClick={openEditImageGallery}
                    className="mt-2 px-3 py-1 bg-gray-600 text-white rounded-lg text-sm hover:bg-gray-700 cursor-pointer"
                    type="button"
                  >
                    갤러리에서 선택
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    value={editingSkill.grade_id || ''}
                    onChange={(e) => setEditingSkill({ ...editingSkill, grade_id: e.target.value })}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 pr-8"
                  >
                    <option value="">등급 선택</option>
                    {grades.map((grade) => (
                      <option key={grade.id} value={grade.id}>
                        {grade.name}
                      </option>
                    ))}
                  </select>
                  
                  <select
                    value={editingSkill.type_id || ''}
                    onChange={(e) => setEditingSkill({ ...editingSkill, type_id: e.target.value })}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-purple-500 pr-8"
                  >
                    <option value="">분류 선택</option>
                    {types.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end space-x-2">
                  <button
                    onClick={() => {
                      setShowEditSkillForm(false);
                      setEditingSkill(null);
                    }}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 cursor-pointer"
                    type="button"
                  >
                    취소
                  </button>
                  <button
                    onClick={updateSkill}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 cursor-pointer"
                    type="button"
                  >
                    수정 완료
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SkillManagerModal;
