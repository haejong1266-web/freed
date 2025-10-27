
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';

interface Room {
  id: string;
  name: string;
  password: string | null;
  owner_id: string;
  max_participants: number;
  participant_count: number;
  is_private?: boolean;
  private_code?: string;
}

const HomePage = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [joinPassword, setJoinPassword] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // 방 생성 상태
  const [roomName, setRoomName] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [isPrivate, setIsPrivate] = useState(false);
  const [privateCode, setPrivateCode] = useState('');

  useEffect(() => {
    if (!loading) {
      fetchRooms();
    }
  }, [loading]);

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      // 공개방만 가져오기 (비밀방은 코드로만 접근)
      const { data: roomsData, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('is_private', false)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // 각 방의 참가자 수 계산
      const roomsWithCount = await Promise.all(
        (roomsData || []).map(async (room) => {
          const { count } = await supabase
            .from('room_participants')
            .select('*', { count: 'exact', head: true })
            .eq('room_id', room.id);

          return {
            ...room,
            participant_count: count || 0,
          };
        })
      );

      setRooms(roomsWithCount);
    } catch (error) {
      console.error('방 목록 로드 실패:', error);
    } finally {
      setLoadingRooms(false);
    }
  };

  const generatePrivateCode = () => {
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    setPrivateCode(code);
  };

  const createRoom = async () => {
    if (!roomName.trim()) {
      alert('방 이름을 입력해주세요.');
      return;
    }

    if (!user) {
      alert('로그인이 필요합니다.');
      return;
    }

    try {
      const roomData = {
        name: roomName.trim(),
        password: roomPassword.trim() || null,
        owner_id: user.id,
        max_participants: maxParticipants,
        is_private: isPrivate,
        private_code: isPrivate ? privateCode : null,
        items_enabled: false,
        roulette_min_value: 1,
        roulette_max_value: 100,
      };

      const { data, error } = await supabase
        .from('rooms')
        .insert([roomData])
        .select()
        .single();

      if (error) throw error;

      // 방 생성 후 바로 입장
      navigate(`/room/${data.id}`);
    } catch (error) {
      console.error('방 생성 실패:', error);
      alert('방 생성에 실패했습니다.');
    }
  };

  const joinRoom = async (room: Room, password?: string) => {
    if (!user) {
      alert('로그인이 필요합니다.');
      return;
    }

    try {
      // 비밀번호가 있는 방인 경우 확인
      if (room.password && password !== room.password) {
        alert('비밀번호가 올바르지 않습니다.');
        return;
      }

      // 참가자 수 확인
      if (room.participant_count >= room.max_participants) {
        alert('방이 가득 찼습니다.');
        return;
      }

      navigate(`/room/${room.id}`);
    } catch (error) {
      console.error('방 입장 실패:', error);
      alert('방 입장에 실패했습니다.');
    }
  };

  const joinByCode = async () => {
    if (!searchQuery.trim()) {
      alert('방 코드를 입력해주세요.');
      return;
    }

    try {
      const { data: room, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('private_code', searchQuery.trim().toUpperCase())
        .single();

      if (error || !room) {
        alert('존재하지 않는 방 코드입니다.');
        return;
      }

      // 참가자 수 확인
      const { count } = await supabase
        .from('room_participants')
        .select('*', { count: 'exact', head: true })
        .eq('room_id', room.id);

      if ((count || 0) >= room.max_participants) {
        alert('방이 가득 찼습니다.');
        return;
      }

      navigate(`/room/${room.id}`);
    } catch (error) {
      console.error('방 코드 입장 실패:', error);
      alert('방 입장에 실패했습니다.');
    }
  };

  const handleRoomClick = async (room: Room) => {
    if (!user) {
      alert('로그인이 필요합니다.');
      return;
    }

    // 참가자 수 확인
    if (room.participant_count >= room.max_participants) {
      alert('방이 가득 찼습니다.');
      return;
    }

    // 방 소유자이거나 이미 참여 중인 방인지 확인
    if (room.owner_id === user.id) {
      // 방 소유자는 비밀번호 없이 바로 입장
      navigate(`/room/${room.id}`);
      return;
    }

    // 현재 사용자가 이미 참여 중인 방인지 확인
    try {
      const { data: participation, error } = await supabase
        .from('room_participants')
        .select('id')
        .eq('room_id', room.id)
        .eq('user_id', user.id)
        .single();

      if (!error && participation) {
        // 이미 참여 중인 방이면 비밀번호 없이 바로 입장
        navigate(`/room/${room.id}`);
        return;
      }
    } catch (error) {
      // 참여하지 않은 방이므로 계속 진행
    }

    // 비밀번호가 있는 방이면 비밀번호 입력 모달 표시
    if (room.password) {
      setSelectedRoom(room);
      setShowJoinModal(true);
    } else {
      // 공개방은 바로 입장
      navigate(`/room/${room.id}`);
    }
  };

  const filteredRooms = rooms.filter(room =>
    room.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 모바일 헤더 */}
      <div className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="px-3 py-3 sm:px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 sm:space-x-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <i className="ri-chat-3-line text-white text-base sm:text-lg"></i>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-gray-900">채팅방</h1>
            </div>
            
            {/* 모바일 메뉴 버튼 */}
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="sm:hidden w-9 h-9 flex items-center justify-center text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
              type="button"
            >
              <i className={`ri-${showMobileMenu ? 'close' : 'menu'}-line text-lg`}></i>
            </button>

            {/* 데스크톱 버튼들 */}
            <div className="hidden sm:flex items-center space-x-3">
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                type="button"
              >
                방 만들기
              </button>
              {user && (
                <div className="flex items-center space-x-2 px-3 py-2 bg-gray-100 rounded-lg">
                  <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                    <i className="ri-user-line text-white text-sm"></i>
                  </div>
                  <span className="text-sm font-medium text-gray-700">
                    {user.email?.split('@')[0] || '사용자'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 모바일 메뉴 */}
          {showMobileMenu && (
            <div className="sm:hidden mt-3 pt-3 border-t border-gray-200">
              <div className="space-y-3">
                <button
                  onClick={() => {
                    setShowCreateModal(true);
                    setShowMobileMenu(false);
                  }}
                  className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center justify-center space-x-2"
                  type="button"
                >
                  <i className="ri-add-line text-lg"></i>
                  <span>방 만들기</span>
                </button>
                
                {user && (
                  <div className="flex items-center space-x-3 px-4 py-3 bg-gray-100 rounded-lg">
                    <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                      <i className="ri-user-line text-white"></i>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {user.email?.split('@')[0] || '사용자'}
                      </p>
                      <p className="text-sm text-gray-500">로그인됨</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 메인 컨텐츠 */}
      <div className="px-3 py-4 sm:px-4 sm:py-6 max-w-6xl mx-auto">
        {/* 검색 및 필터 */}
        <div className="mb-4 sm:mb-6">
          <div className="flex flex-col gap-3">
            <div className="flex-1">
              <div className="relative">
                <i className="ri-search-line absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="방 이름 검색 또는 방 코드 입력"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm sm:text-base"
                />
              </div>
            </div>
            <button
              onClick={joinByCode}
              className="w-full sm:w-auto px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium whitespace-nowrap"
              type="button"
            >
              코드로 입장
            </button>
          </div>
        </div>

        {/* 방 목록 */}
        <div className="mb-4 sm:mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900">공개 방 목록</h2>
            <button
              onClick={fetchRooms}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              type="button"
              title="새로고침"
            >
              <i className="ri-refresh-line text-lg"></i>
            </button>
          </div>

          {loadingRooms ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">방 목록을 불러오는 중...</p>
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-chat-3-line text-2xl text-gray-400"></i>
              </div>
              <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-2">
                {searchQuery ? '검색 결과가 없습니다' : '생성된 방이 없습니다'}
              </h3>
              <p className="text-gray-600 mb-6 text-sm sm:text-base">
                {searchQuery ? '다른 검색어를 시도해보세요' : '새로운 방을 만들어 친구들과 채팅해보세요!'}
              </p>
              {!searchQuery && (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  type="button"
                >
                  첫 번째 방 만들기
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4">
              {filteredRooms.map((room) => (
                <div
                  key={room.id}
                  onClick={() => handleRoomClick(room)}
                  className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors text-sm sm:text-base">
                        {room.name}
                      </h3>
                      <div className="flex items-center space-x-2 mt-1">
                        <div className="flex items-center space-x-1 text-xs sm:text-sm text-gray-500">
                          <i className="ri-user-line text-xs"></i>
                          <span>{room.participant_count}/{room.max_participants}</span>
                        </div>
                        {room.password && (
                          <div className="flex items-center space-x-1 text-xs sm:text-sm text-amber-600">
                            <i className="ri-lock-line text-xs"></i>
                            <span>비밀방</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0 ml-3">
                      <div className={`w-3 h-3 rounded-full ${
                        room.participant_count >= room.max_participants 
                          ? 'bg-red-400' 
                          : room.participant_count > 0 
                            ? 'bg-green-400' 
                            : 'bg-gray-300'
                      }`}></div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-gray-500">
                      {room.participant_count >= room.max_participants ? '방이 가득함' : '입장 가능'}
                    </div>
                    <i className="ri-arrow-right-s-line text-gray-400 group-hover:text-blue-600 transition-colors"></i>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 도움말 */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <i className="ri-information-line text-blue-600 text-lg"></i>
            </div>
            <div>
              <h4 className="font-medium text-blue-900 mb-1 text-sm sm:text-base">사용 방법</h4>
              <ul className="text-xs sm:text-sm text-blue-800 space-y-1">
                <li>• 공개 방: 누구나 입장할 수 있는 방</li>
                <li>• 비밀방: 방 코드를 알아야 입장할 수 있는 방</li>
                <li>• 방 코드를 받았다면 검색창에 입력 후 "코드로 입장" 클릭</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 방 생성 모달 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3">
          <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-4 sm:p-6">
              <div className="flex justify-between items-center mb-4 sm:mb-6">
                <h2 className="text-lg sm:text-xl font-bold">새 방 만들기</h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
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
                    placeholder="방 이름을 입력하세요"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm sm:text-base"
                    maxLength={50}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">최대 참가자 수</label>
                  <select
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(parseInt(e.target.value))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm sm:text-base pr-8"
                  >
                    <option value={5}>5명</option>
                    <option value={10}>10명</option>
                    <option value={20}>20명</option>
                    <option value={50}>50명</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">방 비밀번호 (선택사항)</label>
                  <input
                    type="password"
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="비밀번호 없이 공개방으로 만들기"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm sm:text-base"
                  />
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="isPrivate"
                      checked={isPrivate}
                      onChange={(e) => {
                        setIsPrivate(e.target.checked);
                        if (e.target.checked && !privateCode) {
                          generatePrivateCode();
                        }
                      }}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <label htmlFor="isPrivate" className="ml-2 block text-sm font-medium">
                      🔒 비밀방으로 만들기
                    </label>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    비밀방은 방 목록에 표시되지 않으며, 코드로만 접근할 수 있습니다
                  </p>

                  {isPrivate && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-sm font-medium text-blue-800">방 코드</label>
                        <button
                          onClick={generatePrivateCode}
                          className="text-xs text-blue-600 hover:text-blue-800"
                          type="button"
                        >
                          새 코드 생성
                        </button>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          value={privateCode}
                          readOnly
                          className="flex-1 px-3 py-2 border border-blue-300 rounded-lg bg-gray-50 text-sm font-mono"
                          placeholder="자동 생성된 코드"
                        />
                        <button
                          onClick={() => navigator.clipboard.writeText(privateCode)}
                          className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-xs"
                          type="button"
                          title="코드 복사"
                        >
                          <i className="ri-file-copy-line"></i>
                        </button>
                      </div>
                      <p className="text-xs text-blue-700 mt-2">
                        ✅ 이 코드를 친구들에게 공유하세요
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={createRoom}
                  disabled={!roomName.trim()}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed text-sm sm:text-base"
                  type="button"
                >
                  방 만들기
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors text-sm sm:text-base"
                  type="button"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 비밀번호 입력 모달 */}
      {showJoinModal && selectedRoom && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3">
          <div className="bg-white rounded-xl w-full max-w-sm">
            <div className="p-4 sm:p-6">
              <div className="flex justify-between items-center mb-4 sm:mb-6">
                <h2 className="text-lg sm:text-xl font-bold">비밀번호 입력</h2>
                <button
                  onClick={() => setShowJoinModal(false)}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
                  type="button"
                >
                  <i className="ri-close-line text-xl"></i>
                </button>
              </div>

              <div className="mb-4">
                <p className="text-sm text-gray-600 mb-3">
                  <strong>{selectedRoom.name}</strong> 방에 입장하려면 비밀번호를 입력하세요.
                </p>
                <input
                  type="password"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  placeholder="비밀번호를 입력하세요"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm sm:text-base"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      joinRoom(selectedRoom, joinPassword);
                      setShowJoinModal(false);
                      setJoinPassword('');
                    }
                  }}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    joinRoom(selectedRoom, joinPassword);
                    setShowJoinModal(false);
                    setJoinPassword('');
                  }}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors text-sm sm:text-base"
                  type="button"
                >
                  입장하기
                </button>
                <button
                  onClick={() => {
                    setShowJoinModal(false);
                    setJoinPassword('');
                  }}
                  className="flex-1 bg-gray-500 text-white py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors text-sm sm:text-base"
                  type="button"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage;
