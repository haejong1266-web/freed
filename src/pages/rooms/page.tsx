
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import AuthModal from '../../components/auth/AuthModal';
import ProfileSetup from '../../components/room/ProfileSetup';

interface Room {
  id: string;
  name: string;
  password?: string;
  min_value?: number;
  max_value?: number;
  destroy_password?: string;
  chat_enabled?: boolean;
  clear_password?: string;
  created_at: string;
  // 비밀방 관련 필드 추가
  is_private?: boolean;
  private_code?: string;
}

interface UserProfile {
  username: string;
  nickname: string;
  points: number;
}

export default function RoomsPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [filteredRooms, setFilteredRooms] = useState<Room[]>([]);
  const [userRooms, setUserRooms] = useState<string[]>([]);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'all' | 'my'>('all'); // 뷰 모드 상태
  // 검색 관련 상태 추가
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<Room[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  
  // 프로필 설정 관련 상태 추가
  const [showProfileSetup, setShowProfileSetup] = useState<boolean>(false);
  const [selectedRoomForEntry, setSelectedRoomForEntry] = useState<Room | null>(null);
  
  const [newRoom, setNewRoom] = useState({
    name: '',
    password: '',
    minValue: '',
    maxValue: '',
    destroyPassword: '',
    chatEnabled: false,
    clearPassword: '',
    // 비밀방 설정 추가
    isPrivate: false,
    privateCode: '',
    // 룰렛 설정 추가
    rouletteMinValue: '1',
    rouletteMaxValue: '100',
  });

  // 비밀방으로 설정할 때 자동으로 코드 생성
  const generatePrivateCodeForNewRoom = () => {
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();
    setNewRoom({ ...newRoom, privateCode: code });
  };

  // 비밀방 체크박스 변경 시 코드 생성
  const handleNewRoomPrivateChange = (checked: boolean) => {
    setNewRoom({ ...newRoom, isPrivate: checked });
    if (checked && !newRoom.privateCode) {
      generatePrivateCodeForNewRoom();
    }
  };

  const [passwordInputs, setPasswordInputs] = useState<{ [key: string]: string }>({});
  const [error, setError] = useState<string>('');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // 관리자 상태 확인 함수 수정
  const isAdmin = user?.id === '00000000-0000-0000-0000-000000000001';

  useEffect(() => {
    void fetchRooms();
  }, []);

  useEffect(() => {
    if (user) {
      void fetchUserProfile(user.id);
      void fetchUserRooms(user.id);
    } else {
      setUserProfile(null);
      setUserRooms([]);
    }
  }, [user]);

  // 뷰 모드가 변경될 때마다 방 목록 필터링
  useEffect(() => {
    filterRooms();
  }, [rooms, userRooms, viewMode]);

  // 검색 기능 추가
  useEffect(() => {
    if (searchQuery.trim()) {
      handleSearch();
    } else {
      setSearchResults([]);
      setIsSearching(false);
    }
  }, [searchQuery, rooms]);

  const fetchUserProfile = async (userId: string): Promise<void> => {
    try {
      // 관리자 계정인 경우 특별 처리
      if (userId === '00000000-0000-0000-0000-000000000001') {
        setUserProfile({
          username: 'freedasta',
          nickname: '관리자',
          points: 0
        });
        return;
      }

      const { data, error } = await supabase
        .from('user_profiles')
        .select('username, nickname, points')
        .eq('id', userId)
        .single();

      if (error) {
        // 프로필이 없는 경우 기본 프로필 생성
        if (error.code === 'PGRST116') {
          // 사용자 기본 정보로 프로필 생성 시도
          const userEmail = user?.email || '';
          const username = userEmail.split('@')[0] || 'user';
          
          const { data: newProfile, error: createError } = await supabase
            .from('user_profiles')
            .insert({
              id: userId,
              username: username,
              nickname: username,
              points: 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .select('username, nickname, points')
            .single();

          if (createError) throw createError;
          setUserProfile(newProfile);
          return;
        }
        throw error;
      }
      setUserProfile(data);
    } catch (err) {
      console.error('사용자 프로필 로드 실패:', err);
      // 관리자인 경우 기본값 설정
      if (userId === '00000000-0000-0000-0000-000000000001') {
        setUserProfile({
          username: 'freedasta',
          nickname: '관리자',
          points: 0
        });
      } else {
        // 일반 사용자도 기본값 설정
        const userEmail = user?.email || '';
        const username = userEmail.split('@')[0] || 'user';
        setUserProfile({
          username: username,
          nickname: username,
          points: 0
        });
      }
    }
  };

  const fetchUserRooms = async (userId: string): Promise<void> => {
    try {
      // 관리자 계정인 경우 특별 처리
      if (userId === '00000000-0000-0000-0000-000000000001') {
        setUserRooms([]);
        return;
      }

      // 사용자가 참가중인 방들의 ID 가져오기
      const { data, error } = await supabase
        .from('room_participants')
        .select('room_id')
        .eq('user_id', userId);

      if (error) throw error;
      
      const roomIds = data?.map(item => item.room_id) || [];
      setUserRooms(roomIds);
    } catch (err) {
      console.error('사용자 방 목록 로드 실패:', err);
      // 에러가 발생해도 빈 배열로 설정하여 계속 진행
      setUserRooms([]);
    }
  };

  const filterRooms = (): void => {
    if (viewMode === 'my') {
      // 내 세계: 사용자가 참가중인 방들만 표시 (비밀방 포함)
      const myRoomsList = rooms.filter(room => userRooms.includes(room.id));
      setFilteredRooms(myRoomsList);
    } else {
      // 모든 세계: 비밀방이 아닌 방들만 표시
      const publicRooms = rooms.filter(room => !room.is_private);
      setFilteredRooms(publicRooms);
    }
  };

  // 검색 기능 구현
  const handleSearch = (): void => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    // 초성 검색을 위한 한글 초성 매핑
    const getInitialConsonant = (char: string): string => {
      const code = char.charCodeAt(0) - 44032;
      if (code < 0 || code > 11171) return char;
      return String.fromCharCode(Math.floor(code / 588) + 4352);
    };

    const extractInitials = (text: string): string => {
      return text.split('').map(char => getInitialConsonant(char)).join('');
    };

    const results = rooms.filter(room => {
      // 비밀방인 경우 코드가 정확히 일치하는 경우만 표시
      if (room.is_private) {
        return room.private_code && room.private_code.toLowerCase() === query.toUpperCase();
      }

      // 일반 방인 경우 이름, 초성으로 검색
      const roomName = room.name.toLowerCase();
      const roomInitials = extractInitials(room.name).toLowerCase();
      
      return roomName.includes(query) || roomInitials.includes(query);
    });

    setSearchResults(results);
  };

  const fetchRooms = async (): Promise<void> => {
    try {
      // 관리자 세션 확인
      const adminSession = localStorage.getItem('admin_session');
      if (adminSession) {
        // 관리자는 인증 없이 데이터 조회
        const { data, error } = await supabase
          .from('rooms')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.warn('관리자 방 목록 로드 중 오류:', error);
          // 관리자는 오류가 있어도 빈 배열로 설정
          setRooms([]);
        } else {
          setRooms(data || []);
        }
        return;
      }

      // 일반 사용자 처리
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRooms(data || []);
    } catch (err) {
      console.error('방 목록 로드 실패:', err);
      // 오류 발생 시 빈 배열로 설정하여 앱이 계속 동작하도록 함
      setRooms([]);
    }
  };

  const createRoom = async (): Promise<void> => {
    if (!newRoom.name.trim()) {
      setError('방 이름을 입력해주세요.');
      return;
    }

    // adminallblockclear 명령어 처리
    if (newRoom.name.trim() === 'adminallblockclear') {
      await handleAllRoomsClear();
      setNewRoom({
        name: '',
        password: '',
        minValue: '',
        maxValue: '',
        destroyPassword: '',
        chatEnabled: false,
        clearPassword: '',
        // 비밀방 설정 초기화
        isPrivate: false,
        privateCode: '',
        // 룰렛 설정 초기화
        rouletteMinValue: '1',
        rouletteMaxValue: '100',
      });
      return;
    }

    // 방폭파 비밀번호 입력 확인
    const destroyMatch = newRoom.name.match(/^roomdestroy\[(.+)\]$/);
    if (destroyMatch) {
      const destroyPassword = destroyMatch[1];
      await handleRoomDestroy(destroyPassword);
      return;
    }

    try {
      // 에러 메시지 초기화
      setError('');

      // 입력값 검증
      const minVal = newRoom.minValue ? parseInt(newRoom.minValue) : null;
      const maxVal = newRoom.maxValue ? parseInt(newRoom.maxValue) : null;

      if (newRoom.minValue && (isNaN(minVal!) || minVal! < 0)) {
        setError('최솟값은 0 이상의 숫자여야 합니다.');
        return;
      }

      if (newRoom.maxValue && (isNaN(maxVal!) || maxVal! < 0)) {
        setError('최댓값은 0 이상의 숫자여야 합니다.');
        return;
      }

      if (minVal !== null && maxVal !== null && minVal >= maxVal) {
        setError('최솟값은 최댓값보다 작아야 합니다.');
        return;
      }

      // 방 이름 중복 확인
      const { data: existingRooms, error: checkError } = await supabase
        .from('rooms')
        .select('id')
        .eq('name', newRoom.name.trim())
        .limit(1);

      if (checkError) {
        console.error('방 이름 중복 확인 실패:', checkError);
        // 중복 확인 실패해도 계속 진행
      } else if (existingRooms && existingRooms.length > 0) {
        setError('이미 같은 이름의 방이 존재합니다. 다른 이름을 사용해주세요.');
        return;
      }

      const roomData: Record<string, any> = {
        name: newRoom.name.trim(),
        chat_enabled: newRoom.chatEnabled,
        created_at: new Date().toISOString(),
        owner_id: user?.id || null,
        items_enabled: false,
        is_private: newRoom.isPrivate, // 비밀방 설정 적용
        // 룰렛 설정 추가
        roulette_min_value: newRoom.rouletteMinValue ? parseInt(newRoom.rouletteMinValue) : 1,
        roulette_max_value: newRoom.rouletteMaxValue ? parseInt(newRoom.rouletteMaxValue) : 100,
      };

      // 선택적 필드 추가 (빈 문자열 제외)
      if (newRoom.password?.trim()) {
        roomData.password = newRoom.password.trim();
      }
      if (minVal !== null) {
        roomData.min_value = minVal;
      }
      if (maxVal !== null) {
        roomData.max_value = maxVal;
      }
      if (newRoom.destroyPassword?.trim()) {
        roomData.destroy_password = newRoom.destroyPassword.trim();
      }
      if (newRoom.clearPassword?.trim()) {
        roomData.clear_password = newRoom.clearPassword.trim();
      }
      // 비밀방 코드 추가
      if (newRoom.isPrivate && newRoom.privateCode) {
        roomData.private_code = newRoom.privateCode;
      }

      console.log('방 생성 데이터:', roomData);

      const { data, error } = await supabase
        .from('rooms')
        .insert([roomData])
        .select()
        .single();

      if (error) {
        console.error('방 생성 에러:', error);
        throw error;
      }

      if (!data) {
        throw new Error('방 생성에 성공했지만 데이터를 받지 못했습니다.');
      }

      // 성공 처리
      setNewRoom({
        name: '',
        password: '',
        minValue: '',
        maxValue: '',
        destroyPassword: '',
        chatEnabled: false,
        clearPassword: '',
        // 비밀방 설정 초기화
        isPrivate: false,
        privateCode: '',
        // 룰렛 설정 초기화
        rouletteMinValue: '1',
        rouletteMaxValue: '100',
      });
      setShowCreateForm(false);
      setError('');

      // 방 목록 새로고침
      await fetchRooms();

      // 생성된 방으로 바로 이동
      navigate(`/room/${data.id}`);
    } catch (err: any) {
      console.error('방 생성 실패:', err);

      // 구체적인 에러 메시지 제공
      let errorMessage = '방 생성에 실패했습니다.';

      if (err?.code === '23505') {
        errorMessage = '같은 이름의 방이 이미 존재합니다.';
      } else if (err?.code === '42501') {
        errorMessage = '방 생성 권한이 없습니다. 로그인을 확인해주세요.';
      } else if (err?.code === '23514') {
        errorMessage = '입력된 값이 올바르지 않습니다. 숫자 값을 확인해주세요.';
      } else if (err?.message?.includes('JWT')) {
        errorMessage = '로그인이 만료되었습니다. 다시 로그인해주세요.';
      } else if (err?.message?.includes('network')) {
        errorMessage = '네트워크 연결을 확인해주세요.';
      } else if (err?.message) {
        errorMessage = `방 생성 실패: ${err.message}`;
      }

      setError(errorMessage);

      // 5초 후 에러 메시지 자동 삭제
      setTimeout(() => {
        setError('');
      }, 5000);
    }
  };

  const handleRoomDestroy = async (destroyPassword: string): Promise<void> => {
    try {
      // 입력된 방폭파 비밀번호와 일치하는 방 찾기
      const { data: roomsToDestroy, error: findError } = await supabase
        .from('rooms')
        .select('*')
        .eq('destroy_password', destroyPassword);

      if (findError) throw findError;

      if (!roomsToDestroy || roomsToDestroy.length === 0) {
        setError('일치하는 방폭파 비밀번호가 없습니다.');
        setNewRoom({
          name: '',
          password: '',
          minValue: '',
          maxValue: '',
          destroyPassword: '',
          chatEnabled: false,
          clearPassword: '',
          // 비밀방 설정 초기화
          isPrivate: false,
          privateCode: '',
          // 룰렛 설정 초기화
          rouletteMinValue: '1',
          rouletteMaxValue: '100',
        });
        return;
      }

      // 방 삭제
      for (const room of roomsToDestroy) {
        // 방의 참가자 삭제
        await supabase.from('room_participants').delete().eq('room_id', room.id);

        // 방의 기록 삭제
        await supabase.from('number_entries').delete().eq('room_id', room.id);

        // 채팅 메시지 삭제
        await supabase.from('chat_messages').delete().eq('room_id', room.id);

        // 방 삭제
        await supabase.from('rooms').delete().eq('id', room.id);
      }

      setError('');
      setNewRoom({
        name: '',
        password: '',
        minValue: '',
        maxValue: '',
        destroyPassword: '',
        chatEnabled: false,
        clearPassword: '',
        // 비밀방 설정 초기화
        isPrivate: false,
        privateCode: '',
        // 룰렛 설정 초기화
        rouletteMinValue: '1',
        rouletteMaxValue: '100',
      });
      alert(`${roomsToDestroy.length}개의 방이 삭제되었습니다.`);
      void fetchRooms();
    } catch (err) {
      console.error('방 삭제 실패:', err);
      setError('방 삭제에 실패했습니다.');
    }
  };

  const handleRoomAccess = async (room: Room): Promise<void> => {
    // 비밀번호가 있는 방인 경우 비밀번호 확인
    if (room.password) {
      const inputPassword = passwordInputs[room.id];
      if (!inputPassword) {
        setError('비밀번호를 입력해주세요.');
        setTimeout(() => setError(''), 3000);
        return;
      }
      if (inputPassword !== room.password) {
        setError('비밀번호가 올바르지 않습니다.');
        setTimeout(() => setError(''), 3000);
        return;
      }
    }

    // 로그인하지 않은 경우 로그인 모달 표시
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    // 이미 참가중인 방인지 확인
    try {
      const { data: existingParticipant, error } = await supabase
        .from('room_participants')
        .select('*')
        .eq('room_id', room.id)
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('참가자 확인 실패:', error);
      }

      // 이미 참가중인 경우 바로 입장
      if (existingParticipant) {
        navigate(`/room/${room.id}`);
        return;
      }

      // 새로 참가하는 경우 프로필 설정 모달 표시
      setSelectedRoomForEntry(room);
      setShowProfileSetup(true);
    } catch (err) {
      console.error('방 입장 처리 실패:', err);
      setError('방 입장 처리 중 오류가 발생했습니다.');
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleProfileSetupComplete = async (nickname: string, profileImage: string): Promise<void> => {
    if (!selectedRoomForEntry || !user) return;

    try {
      // 새 참가자 생성
      const { error } = await supabase
        .from('room_participants')
        .insert({
          room_id: selectedRoomForEntry.id,
          user_id: user.id,
          nickname: nickname,
          profile_image: profileImage,
          joined_at: new Date().toISOString()
        });

      if (error) throw error;

      // 프로필 설정 모달 닫기
      setShowProfileSetup(false);
      setSelectedRoomForEntry(null);

      // 방으로 이동
      navigate(`/room/${selectedRoomForEntry.id}`);
    } catch (error) {
      console.error('참가자 생성 실패:', error);
      setError('방 참가에 실패했습니다.');
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleProfileSetupCancel = (): void => {
    setShowProfileSetup(false);
    setSelectedRoomForEntry(null);
  };

  const handleAllRoomsClear = async (): Promise<void> => {
    const confirmed = confirm('정말로 모든 방을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.');
    if (!confirmed) return;

    try {
      // 모든 방의 참가자 삭제
      await supabase
        .from('room_participants')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      // 모든 방의 기록 삭제
      const { error: entriesError } = await supabase.from('number_entries').delete().not('room_id', 'is', null);
      if (entriesError) throw entriesError;

      // 모든 방의 채팅 메시지 삭제
      const { error: chatError } = await supabase.from('chat_messages').delete().neq('room_id', 'never-match');
      if (chatError) throw chatError;

      // 모든 방 삭제
      const { error: roomsError } = await supabase.from('rooms').delete().neq('id', 'never-match');
      if (roomsError) throw roomsError;

      setRooms([]);
      setError('');
      alert('모든 방이 삭제되었습니다.');
      setNewRoom({
        name: '',
        password: '',
        minValue: '',
        maxValue: '',
        destroyPassword: '',
        chatEnabled: false,
        clearPassword: '',
        // 비밀방 설정 초기화 추가
        isPrivate: false,
        privateCode: '',
        // 룰렛 설정 초기화 추가
        rouletteMinValue: '1',
        rouletteMaxValue: '100',
      });
    } catch (err) {
      console.error('모든 방 삭제 실패:', err);
      setError('모든 방 삭제에 실패했습니다.');
    }
  };

  const handleAuthChange = (): void => {
    // Auth 상태가 변경되면 자동으로 useAuth가 업데이트됨
  };

  const handleDefaultRoomEntry = (): void => {
    // 로그인하지 않은 경우 로그인 모달 표시
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    
    // 로그인한 경우 기본 방으로 이동
    navigate('/home');
  };

  // 표시할 방 목록 결정
  const displayRooms = isSearching ? searchResults : filteredRooms;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* 헤더에 로그인 버튼 추가 */}
        <div className="flex items-center justify-between mb-8">
          <div className="text-center flex-1">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">유토피아</h1>
            <p className="text-gray-600">방을 선택하거나 새로 만들어보세요</p>
          </div>

          <div className="flex items-center gap-4">
            {user && userProfile ? (
              <div
                onClick={() => setShowAuthModal(true)}
                className="flex items-center gap-3 bg-white rounded-lg shadow-md px-4 py-2 cursor-pointer hover:shadow-lg transition-shadow"
              >
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                  <i className="ri-user-line text-white text-sm"></i>
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-gray-800">{userProfile.nickname}</div>
                  <div className="text-xs text-yellow-600 font-medium">{userProfile.points}P</div>
                </div>
                {/* 관리자 표시를 완전히 숨김 - 은밀하게 */}
                {isAdmin && (
                  <div 
                    className="ml-2 w-2 h-2 bg-red-500 rounded-full opacity-50 cursor-pointer hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate('/admin');
                    }}
                    title="관리자 패널"
                  >
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-2 rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 transition-all cursor-pointer whitespace-nowrap"
                type="button"
              >
                <i className="ri-user-line mr-2"></i>
                로그인
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {/* 기본 방 */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-gray-800">기본 방</h3>
              <p className="text-gray-600">누구와 자유롭게 사용할 수 있는 기본 방입니다</p>
            </div>
            <button
              onClick={handleDefaultRoomEntry}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer"
              type="button"
            >
              입장하기
            </button>
          </div>
        </div>

        {/* 검색창 추가 */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center space-x-4">
            <div className="flex-1 relative">
              <i className="ri-search-line absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="방 이름, 초성 또는 비밀방 코드를 입력하세요..."
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              />
            </div>
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setIsSearching(false);
                }}
                className="px-4 py-3 text-gray-500 hover:text-gray-700 cursor-pointer"
                type="button"
                title="검색 초기화"
              >
                <i className="ri-close-line text-lg"></i>
              </button>
            )}
          </div>
          {isSearching && (
            <div className="mt-3 text-sm text-gray-600">
              <i className="ri-search-line mr-1"></i>
              "{searchQuery}" 검색 결과: {searchResults.length}개
              {searchResults.some(room => room.is_private) && (
                <span className="ml-2 text-blue-600">
                  <i className="ri-lock-line mr-1"></i>
                  비밀방 포함
                </span>
              )}
            </div>
          )}
        </div>

        {/* 세계 선택 탭 (검색 중이 아닐 때만 표시) */}
        {!isSearching && (
          <div className="text-center mb-6">
            <div className="flex bg-gray-100 rounded-lg p-1 max-w-md mx-auto">
              <button
                onClick={() => setViewMode('all')}
                className={`flex-1 py-3 px-4 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'all'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
                type="button"
              >
                <i className="ri-global-line mr-2"></i>
                모든 세계
              </button>
              <button
                onClick={() => setViewMode('my')}
                className={`flex-1 py-3 px-4 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'my'
                    ? 'bg-white text-purple-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
                type="button"
                disabled={!user}
              >
                <i className="ri-user-location-line mr-2"></i>
                내 세계
              </button>
            </div>
            {viewMode === 'my' && !user && (
              <p className="text-sm text-gray-500 mt-2">내 세계를 보려면 로그인이 필요합니다.</p>
            )}
          </div>
        )}

        {/* 방 생성 폼 */}
        {showCreateForm && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h3 className="text-xl font-semibold text-gray-800 mb-4">새 방 만들기</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">방 이름 *</label>
                <input
                  type="text"
                  value={newRoom.name}
                  onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  placeholder="방 이름을 작성해주세요"
                />
              </div>

              {/* 채팅 활성화 체크박스 */}
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="chatEnabled"
                  checked={newRoom.chatEnabled}
                  onChange={(e) => setNewRoom({ ...newRoom, chatEnabled: e.target.checked })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                />
                <label htmlFor="chatEnabled" className="ml-2 block text-sm text-gray-700 cursor-pointer">
                  💬 채팅창 활성화
                </label>
              </div>

              {/* 비밀방 설정 추가 */}
              <div className="border-t pt-4">
                <div className="flex items-center mb-3">
                  <input
                    type="checkbox"
                    id="isPrivateNew"
                    checked={newRoom.isPrivate}
                    onChange={(e) => handleNewRoomPrivateChange(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                  />
                  <label htmlFor="isPrivateNew" className="ml-2 block text-sm font-medium cursor-pointer">
                    🔒 비밀방으로 설정
                  </label>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                  비밀방으로 설정하면 방 목록에 표시되지 않으며, 코드로만 접근할 수 있습니다
                </p>
                
                {newRoom.isPrivate && (
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-blue-800">방 코드</label>
                      <button
                        onClick={generatePrivateCodeForNewRoom}
                        className="text-xs text-blue-600 hover:text-blue-800 cursor-pointer"
                        type="button"
                      >
                        새 코드 생성
                      </button>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="text"
                        value={newRoom.privateCode}
                        onChange={(e) => setNewRoom({ ...newRoom, privateCode: e.target.value.toUpperCase() })}
                        className="flex-1 px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm font-mono bg-white"
                        placeholder="코드를 입력하세요"
                        maxLength={20}
                      />
                      <button
                        onClick={() => navigator.clipboard.writeText(newRoom.privateCode)}
                        className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer text-xs"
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">비밀번호 (선택사항)</label>
                  <input
                    type="number"
                    value={newRoom.password}
                    onChange={(e) => setNewRoom({ ...newRoom, password: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="방 입장 비밀번호 (숫자)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    방폭파 비밀번호 (선택사항)
                  </label>
                  <input
                    type="number"
                    value={newRoom.destroyPassword}
                    onChange={(e) => setNewRoom({ ...newRoom, destroyPassword: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="방 삭제용 비밀번호 (숫자)"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    기록 삭제 비밀번호 (선택사항)
                  </label>
                  <input
                    type="number"
                    value={newRoom.clearPassword}
                    onChange={(e) => setNewRoom({ ...newRoom, clearPassword: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="기록 삭제용 비밀번호 (숫자)"
                  />
                </div>
                <div>{/* 빈 공간 - 레이아웃 균형을 위해 */}</div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    최솟값 (선택사항)
                  </label>
                  <input
                    type="number"
                    value={newRoom.minValue}
                    onChange={(e) => setNewRoom({ ...newRoom, minValue: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    최댓값 (선택사항)
                  </label>
                  <input
                    type="number"
                    value={newRoom.maxValue}
                    onChange={(e) => setNewRoom({ ...newRoom, maxValue: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="9999"
                  />
                </div>
              </div>

              {/* 룰렛 설정 추가 */}
              <div className="border-t pt-4">
                <label className="block text-sm font-medium text-gray-700 mb-3">🎲 룰렛 기본 설정</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">룰렛 최솟값</label>
                    <input
                      type="number"
                      value={newRoom.rouletteMinValue}
                      onChange={(e) => setNewRoom({ ...newRoom, rouletteMinValue: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      placeholder="1"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">룰렛 최댓값</label>
                    <input
                      type="number"
                      value={newRoom.rouletteMaxValue}
                      onChange={(e) => setNewRoom({ ...newRoom, rouletteMaxValue: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      placeholder="100"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  방 참가자들이 룰렛을 사용할 때 기본으로 설정되는 값입니다.
                </p>
              </div>

              <button
                onClick={createRoom}
                className="w-full bg-green-500 hover:bg-green-600 text-white py-3 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer"
                type="button"
              >
                방 만들기
              </button>
            </div>
          </div>
        )}

        {/* 방 목록 */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-gray-800">
              {isSearching ? '검색 결과' : viewMode === 'all' ? '모든 세계의 방' : '내가 참가중인 방'}
              <span className="text-lg text-gray-500 ml-2">({displayRooms.length}개)</span>
            </h2>
          </div>
          
          {displayRooms.length === 0 ? (
            <div className="bg-white rounded-xl shadow-lg p-8 text-center">
              {isSearching ? (
                <div>
                  <i className="ri-search-line text-6xl text-gray-300 mb-4"></i>
                  <p className="text-gray-500 mb-2">검색 결과가 없습니다.</p>
                  <p className="text-sm text-gray-400">다른 검색어를 시도해보세요.</p>
                </div>
              ) : viewMode === 'all' ? (
                <p className="text-gray-500">아직 생성된 방이 없습니다.</p>
              ) : user ? (
                <div>
                  <i className="ri-user-location-line text-6xl text-gray-300 mb-4"></i>
                  <p className="text-gray-500 mb-2">참가중인 방이 없습니다.</p>
                  <p className="text-sm text-gray-400">새로운 방에 참가해보세요!</p>
                </div>
              ) : (
                <div>
                  <i className="ri-lock-line text-6xl text-gray-300 mb-4"></i>
                  <p className="text-gray-500 mb-2">로그인이 필요합니다.</p>
                  <p className="text-sm text-gray-400">내 세계를 보려면 먼저 로그인해주세요.</p>
                </div>
              )}
            </div>
          ) : (
            displayRooms.map((room) => (
              <div key={room.id} className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                      {room.name}
                      {room.password && <i className="ri-lock-line text-yellow-500"></i>}
                      {room.chat_enabled && <i className="ri-chat-3-line text-green-500"></i>}
                      {room.is_private && (
                        <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">
                          <i className="ri-eye-off-line mr-1"></i>
                          비밀방
                        </span>
                      )}
                      {viewMode === 'my' && userRooms.includes(room.id) && (
                        <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">참가중</span>
                      )}
                    </h3>
                    <div className="text-sm text-gray-500 mt-1">
                      {room.min_value !== undefined && room.max_value !== undefined && (
                        <span className="inline-block bg-blue-100 text-blue-800 px-2 py-1 rounded mr-2">
                          범위: {room.min_value}~{room.max_value}
                        </span>
                      )}
                      {room.chat_enabled && (
                        <span className="inline-block bg-green-100 text-green-800 px-2 py-1 rounded mr-2">
                          💬 챗팅 가능
                        </span>
                      )}
                      {room.is_private && room.private_code && isSearching && (
                        <span className="inline-block bg-purple-100 text-purple-800 px-2 py-1 rounded mr-2">
                          코드: {room.private_code}
                        </span>
                      )}
                      <span>생성일: {new Date(room.created_at).toLocaleDateString('ko-KR')}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {room.password && (
                      <input
                        type="number"
                        placeholder="비밀번호 (숫자)"
                        value={passwordInputs[room.id] || ''}
                        onChange={(e) => setPasswordInputs({ ...passwordInputs, [room.id]: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        onKeyPress={(e) => e.key === 'Enter' && handleRoomAccess(room)}
                      />
                    )}
                    <button
                      onClick={() => handleRoomAccess(room)}
                      className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      type="button"
                    >
                      입장하기
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 플로팅 방 만들기 버튼 (오른쪽 아래) */}
      <button
        onClick={() => setShowCreateForm(!showCreateForm)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-green-500 hover:bg-green-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 cursor-pointer flex items-center justify-center"
        title="방 만들기"
        type="button"
      >
        <i className={`text-2xl transition-transform duration-300 ${showCreateForm ? 'ri-close-line rotate-90' : 'ri-add-line'}`}></i>
      </button>

      {/* 인증 모달 */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        user={user}
        onAuthChange={handleAuthChange}
      />

      {/* 프로필 설정 모달 */}
      {showProfileSetup && (
        <ProfileSetup
          onComplete={handleProfileSetupComplete}
          onCancel={handleProfileSetupCancel}
        />
      )}
    </div>
  );
}
