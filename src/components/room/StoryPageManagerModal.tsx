
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';

interface StoryPage {
  id: string;
  title: string;
  content: string;
  image_url?: string;
  order_index: number;
  room_id: string;
  created_at: string;
}

interface StoryChoice {
  id: string;
  story_page_id: string;
  choice_text: string;
  target_page_id?: string;
  order_index: number;
}

interface StoryPageManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  onStoryPagesUpdate?: () => void;
}

export default function StoryPageManagerModal({ isOpen, onClose, roomId, onStoryPagesUpdate }: StoryPageManagerModalProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [storyPages, setStoryPages] = useState<StoryPage[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchStoryPages();
  }, [roomId]);

  const fetchStoryPages = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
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
        .eq('room_id', roomId)
        .order('display_order');

      if (error) throw error;
      setStoryPages(data || []);
    } catch (error) {
      console.error('스토리 페이지 로드 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  const openStoryManager = () => {
    navigate(`/room/${roomId}/story-manager`);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-bold flex items-center">
                <i className="ri-book-open-line mr-2 text-purple-600"></i>
                스토리 페이지 관리
              </h2>
              <p className="text-sm text-gray-600 mt-1">인터랙티브한 스토리 페이지를 생성하고 관리하세요</p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={openStoryManager}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors cursor-pointer flex items-center space-x-2"
                type="button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>로딩 중...</span>
                  </>
                ) : (
                  <>
                    <i className="ri-add-line"></i>
                    <span>페이지 추가</span>
                  </>
                )}
              </button>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
                type="button"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>
          </div>

          <div className="overflow-y-auto max-h-[70vh]">
            {loading ? (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                <p className="mt-2 text-sm text-gray-600">로딩 중...</p>
              </div>
            ) : storyPages.length === 0 ? (
              <div className="text-center py-12">
                <i className="ri-book-open-line text-6xl text-gray-300 mb-4"></i>
                <p className="text-gray-500 text-lg font-medium mb-2">이 방에서 스토리를 시작하세요</p>
                <p className="text-gray-400 text-sm mb-6">별도의 관리 페이지에서 인터랙티브한 스토리 시스템을 구축할 수 있습니다</p>
                <button
                  onClick={openStoryManager}
                  className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors cursor-pointer"
                  type="button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                      로딩 중...
                    </>
                  ) : (
                    <>
                      <i className="ri-external-link-line mr-2"></i>
                      스토리 관리 페이지로 이동
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-blue-800 mb-1">스토리 페이지 {storyPages.length}개가 있습니다</h3>
                      <p className="text-sm text-blue-600">더 자세한 관리를 위해 전용 페이지로 이동하세요</p>
                    </div>
                    <button
                      onClick={openStoryManager}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer flex items-center space-x-2"
                      type="button"
                    >
                      <i className="ri-external-link-line"></i>
                      <span>관리 페이지로 이동</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {storyPages.slice(0, 6).map((page) => (
                    <div
                      key={page.id}
                      className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-all duration-200"
                    >
                      {page.image_url && (
                        <div 
                          className="h-24 bg-cover bg-center relative"
                          style={{ backgroundImage: `url(${page.image_url})` }}
                        >
                          <div className="absolute inset-0 bg-black/40" />
                          <div className="absolute top-2 right-2 flex space-x-1">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${page.order_index === 0 ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'}`}>
                              {page.order_index === 0 ? '시작' : '비활성'}
                            </span>
                          </div>
                        </div>
                      )}
                      
                      <div className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold text-gray-800 truncate text-sm">{page.title}</h3>
                          <span className="text-xs text-gray-500">#{page.order_index}</span>
                        </div>
                        
                        <p className="text-xs text-gray-600 line-clamp-2 mb-2">
                          {page.content.length > 60 ? `${page.content.substring(0, 60)}...` : page.content}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs text-gray-500">
                          <span>선택지: {page.story_choices?.length || 0}개</span>
                          <span>{new Date(page.created_at).toLocaleDateString('ko-KR')}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {storyPages.length > 6 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500 mb-3">
                      {storyPages.length - 6}개의 추가 스토리 페이지가 있습니다
                    </p>
                    <button
                      onClick={openStoryManager}
                      className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors cursor-pointer"
                      type="button"
                    >
                      모든 페이지 보기
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
