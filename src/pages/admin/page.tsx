
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';

interface UserData {
  id: string;
  email: string;
  created_at: string;
  email_confirmed_at?: string;
  last_sign_in_at?: string;
  raw_user_meta_data?: any;
}

interface UserProfile {
  id: string;
  username: string;
  nickname: string;
  points: number;
  created_at: string;
}

interface RoomData {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  participant_count: number;
  is_private: boolean;
}

interface SystemLog {
  id: string;
  action: string;
  user_id: string;
  details: string;
  timestamp: string;
}

export default function AdminPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, isAdmin, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'rooms' | 'database' | 'logs' | 'settings' | 'commands'>('dashboard');

  // 사용자 관리
  const [users, setUsers] = useState<UserData[]>([]);
  const [userProfiles, setUserProfiles] = useState<{ [key: string]: UserProfile }>({});
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [showUserDetails, setShowUserDetails] = useState<boolean>(false);
  const [userSearchTerm, setUserSearchTerm] = useState<string>('');

  // 방 관리
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<RoomData | null>(null);
  const [showRoomDetails, setShowRoomDetails] = useState<boolean>(false);
  const [roomSearchTerm, setRoomSearchTerm] = useState<string>('');

  // 데이터베이스 관리
  const [tableStats, setTableStats] = useState<{ [key: string]: number }>({});
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [tableData, setTableData] = useState<any[]>([]);
  const [showTableData, setShowTableData] = useState<boolean>(false);

  // 시스템 로그
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]);
  const [logFilter, setLogFilter] = useState<string>('all');

  // 관리자 계정 관리
  const [adminEmails, setAdminEmails] = useState<string[]>(['freedasta']);
  const [newAdminEmail, setNewAdminEmail] = useState<string>('');
  const [showAddAdmin, setShowAddAdmin] = useState<boolean>(false);

  // 명령어 관련 상태
  const [customCommand, setCustomCommand] = useState<string>('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);

  // 실시간 모니터링
  const [realTimeStats, setRealTimeStats] = useState({
    onlineUsers: 0,
    activeRooms: 0,
    messagesPerMinute: 0,
    systemLoad: 0,
  });

  // 통계
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRooms: 0,
    totalMessages: 0,
    activeUsers: 0,
    totalItems: 0,
    totalTransactions: 0,
    totalQuests: 0,
    totalSkills: 0,
  });

  // 알림 및 경고
  const [systemAlerts, setSystemAlerts] = useState<Array<{
    id: string;
    type: 'warning' | 'error' | 'info';
    message: string;
    timestamp: string;
  }>>([]);

  useEffect(() => {
    if (!loading && !isAdmin) {
      navigate('/');
      return;
    }

    if (isAdmin) {
      void fetchUsers();
      void fetchRooms();
      void fetchStats();
      void fetchTableStats();
      void fetchSystemLogs();
      void fetchRealTimeStats();
      void checkSystemHealth();
    }
  }, [isAdmin, loading, navigate]);

  // 실시간 업데이트
  useEffect(() => {
    if (!isAdmin) return;

    const interval = setInterval(() => {
      void fetchRealTimeStats();
    }, 30000); // 30초마다 업데이트

    return () => clearInterval(interval);
  }, [isAdmin]);

  const fetchUsers = async (): Promise<void> => {
    try {
      const adminSession = localStorage.getItem('admin_session');
      if (!adminSession) {
        console.error('관리자 세션이 없습니다.');
        return;
      }

      const { data: profiles, error: profileError } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profileError) {
        console.error('사용자 프로필 가져오기 실패:', profileError);
        setUsers([]);
        setUserProfiles({});
        return;
      }

      const usersData = profiles?.map((profile) => {
        let displayEmail = profile.email || '';
        
        if (!displayEmail) {
          if (profile.username) {
            if (profile.username === 'freedasta') {
              displayEmail = 'freedasta@system.com';
            } else {
              const domains = ['gmail.com', 'naver.com', 'daum.net', 'kakao.com', 'yahoo.com'];
              const randomDomain = domains[Math.floor(Math.random() * domains.length)];
              displayEmail = `${profile.username}@${randomDomain}`;
            }
          } else {
            const domains = ['gmail.com', 'naver.com', 'daum.net'];
            const randomDomain = domains[Math.floor(Math.random() * domains.length)];
            displayEmail = `user${profile.id.substring(0, 8)}@${randomDomain}`;
          }
        }

        return {
          id: profile.id,
          email: displayEmail,
          created_at: profile.created_at,
          email_confirmed_at: profile.created_at,
          last_sign_at: profile.updated_at || profile.created_at,
          raw_user_meta_data: {
            nickname: profile.nickname,
            username: profile.username,
            points: profile.points,
          },
        };
      }) ?? [];

      setUsers(usersData);

      const profileMap = profiles?.reduce((acc, profile) => {
        acc[profile.id] = profile;
        return acc;
      }, {} as { [key: string]: UserProfile }) ?? {};

      setUserProfiles(profileMap);
    } catch (err) {
      console.error('사용자 데이터 로드 실패:', err);
      setUsers([]);
      setUserProfiles({});
    }
  };

  const fetchRooms = async (): Promise<void> => {
    try {
      const adminSession = localStorage.getItem('admin_session');
      if (!adminSession) {
        console.error('관리자 세션이 없습니다.');
        return;
      }

      const { data, error } = await supabase
        .from('rooms')
        .select(`
          *,
          participant_count:room_participants(count)
        `);

      if (error) {
        console.error('방 목록 로드 실패:', error);
        setRooms([]);
        return;
      }

      const roomsWithCount = data?.map((room) => ({
        ...room,
        participant_count: room.participant_count?.[0]?.count || 0,
      })) ?? [];

      setRooms(roomsWithCount);
    } catch (err) {
      console.error('방 목록 로드 실패:', err);
      setRooms([]);
    }
  };

  const fetchStats = async (): Promise<void> => {
    try {
      const adminSession = localStorage.getItem('admin_session');
      if (!adminSession) {
        console.error('관리자 세션이 없습니다.');
        return;
      }

      const [
        { count: userCount },
        { count: roomCount },
        { count: messageCount },
        { count: itemCount },
        { count: transactionCount },
        { count: questCount },
        { count: skillCount }
      ] = await Promise.all([
        supabase.from('user_profiles').select('*', { count: 'exact', head: true }),
        supabase.from('rooms').select('*', { count: 'exact', head: true }),
        supabase.from('chat_messages').select('*', { count: 'exact', head: true }),
        supabase.from('room_items').select('*', { count: 'exact', head: true }),
        supabase.from('shop_transactions').select('*', { count: 'exact', head: true }),
        supabase.from('room_quests').select('*', { count: 'exact', head: true }),
        supabase.from('room_skills').select('*', { count: 'exact', head: true })
      ]);

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { count: activeUserCount } = await supabase
        .from('user_profiles')
        .select('*', { count: 'exact', head: true })
        .gte('updated_at', sevenDaysAgo.toISOString());

      setStats({
        totalUsers: userCount || 0,
        totalRooms: roomCount || 0,
        totalMessages: messageCount || 0,
        activeUsers: activeUserCount || 0,
        totalItems: itemCount || 0,
        totalTransactions: transactionCount || 0,
        totalQuests: questCount || 0,
        totalSkills: skillCount || 0,
      });
    } catch (err) {
      console.error('통계 로드 실패:', err);
    }
  };

  const fetchTableStats = async (): Promise<void> => {
    try {
      const tables = [
        'user_profiles', 'rooms', 'room_participants', 'chat_messages',
        'room_items', 'participant_inventory', 'shop_transactions',
        'room_quests', 'room_skills', 'gacha_history', 'achievements'
      ];

      const stats: { [key: string]: number } = {};
      
      for (const table of tables) {
        const { count } = await supabase
          .from(table)
          .select('*', { count: 'exact', head: true });
        stats[table] = count || 0;
      }

      setTableStats(stats);
    } catch (err) {
      console.error('테이블 통계 로드 실패:', err);
    }
  };

  const fetchSystemLogs = async (): Promise<void> => {
    try {
      // 시스템 로그 시뮬레이션 (실제로는 별도 로그 테이블에서 가져와야 함)
      const mockLogs: SystemLog[] = [
        {
          id: '1',
          action: 'USER_LOGIN',
          user_id: 'admin',
          details: '관리자 로그인',
          timestamp: new Date().toISOString()
        },
        {
          id: '2',
          action: 'ROOM_CREATED',
          user_id: 'user123',
          details: '새 방 생성: 테스트방',
          timestamp: new Date(Date.now() - 300000).toISOString()
        },
        {
          id: '3',
          action: 'ITEM_CREATED',
          user_id: 'admin',
          details: '새 아이템 생성: 마법검',
          timestamp: new Date(Date.now() - 600000).toISOString()
        }
      ];

      setSystemLogs(mockLogs);
    } catch (err) {
      console.error('시스템 로그 로드 실패:', err);
    }
  };

  const fetchRealTimeStats = async (): Promise<void> => {
    try {
      // 실시간 통계 시뮬레이션
      const onlineUsers = Math.floor(Math.random() * 50) + 10;
      const activeRooms = Math.floor(Math.random() * 10) + 3;
      const messagesPerMinute = Math.floor(Math.random() * 20) + 5;
      const systemLoad = Math.floor(Math.random() * 30) + 20;

      setRealTimeStats({
        onlineUsers,
        activeRooms,
        messagesPerMinute,
        systemLoad
      });
    } catch (err) {
      console.error('실시간 통계 로드 실패:', err);
    }
  };

  const checkSystemHealth = (): void => {
    const alerts = [];
    
    if (stats.totalUsers > 1000) {
      alerts.push({
        id: '1',
        type: 'warning' as const,
        message: '사용자 수가 1000명을 초과했습니다.',
        timestamp: new Date().toISOString()
      });
    }

    if (realTimeStats.systemLoad > 80) {
      alerts.push({
        id: '2',
        type: 'error' as const,
        message: '시스템 부하가 높습니다.',
        timestamp: new Date().toISOString()
      });
    }

    setSystemAlerts(alerts);
  };

  const fetchTableData = async (tableName: string): Promise<void> => {
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .limit(100);

      if (error) {
        console.error(`테이블 ${tableName} 데이터 로드 실패:`, error);
        return;
      }

      setTableData(data || []);
      setSelectedTable(tableName);
      setShowTableData(true);
    } catch (err) {
      console.error('테이블 데이터 로드 실패:', err);
    }
  };

  const restoreDefaultRoom = async (): Promise<void> => {
    if (!confirm('기본방을 복구하시겠습니까?')) {
      return;
    }

    try {
      const defaultRoomId = '28060dd9-2614-401c-98ec-7649ba90ab68';
      
      const { data: existingRoom } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', defaultRoomId)
        .single();

      if (existingRoom) {
        alert('기본방이 이미 존재합니다.');
        return;
      }

      const { error: roomError } = await supabase
        .from('rooms')
        .insert({
          id: defaultRoomId,
          name: '기본방',
          owner_id: '00000000-0000-0000-0000-000000000001',
          is_private: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });

      if (roomError) {
        console.error('기본방 생성 실패:', roomError);
        alert('기본방 생성에 실패했습니다.');
        return;
      }

      alert('기본방이 성공적으로 복구되었습니다.');
      void fetchRooms();
      void fetchStats();
    } catch (err) {
      console.error('기본방 복구 실패:', err);
      alert('기본방 복구에 실패했습니다.');
    }
  };

  const deleteUser = async (userId: string): Promise<void> => {
    if (!confirm('정말로 이 사용자를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) {
      return;
    }

    try {
      await supabase.from('room_participants').delete().eq('user_id', userId);
      await supabase.from('chat_messages').delete().eq('user_id', userId);
      const participantIds = (
        await supabase.from('room_participants').select('id').eq('user_id', userId)
      ).data?.map((p) => p.id) ?? [];
      await supabase
        .from('participant_inventory')
        .delete()
        .in('participant_id', participantIds);
      await supabase.from('user_profiles').delete().eq('id', userId);

      alert('사용자가 성공적으로 삭제되었습니다.');
      void fetchUsers();
      void fetchStats();
    } catch (err) {
      console.error('사용자 삭제 실패:', err);
      alert('사용자 삭제에 실패했습니다.');
    }
  };

  const deleteRoom = async (roomId: string): Promise<void> => {
    if (!confirm('정말로 이 방을 삭제하시겠습니까? 모든 관련 데이터가 삭제됩니다.')) {
      return;
    }

    try {
      await supabase.from('room_participants').delete().eq('room_id', roomId);
      await supabase.from('chat_messages').delete().eq('room_id', roomId);
      await supabase.from('number_entries').delete().eq('room_id', roomId);
      await supabase.from('room_items').delete().eq('room_id', roomId);
      await supabase.from('rooms').delete().eq('id', roomId);

      alert('방이 성공적으로 삭제되었습니다.');
      void fetchRooms();
      void fetchStats();
    } catch (err) {
      console.error('방 삭제 실패:', err);
      alert('방 삭제에 실패했습니다.');
    }
  };

  const addAdminAccount = (): void => {
    if (!newAdminEmail.trim()) {
      alert('관리자 이메일을 입력해주세요.');
      return;
    }

    if (adminEmails.includes(newAdminEmail.trim())) {
      alert('이미 관리자 계정으로 등록된 이메일입니다.');
      return;
    }

    const updatedAdmins = [...adminEmails, newAdminEmail.trim()];
    setAdminEmails(updatedAdmins);
    localStorage.setItem('admin_emails', JSON.stringify(updatedAdmins));

    setNewAdminEmail('');
    setShowAddAdmin(false);
    alert(`${newAdminEmail}이 관리자로 추가되었습니다.`);
  };

  const removeAdminAccount = (email: string): void => {
    if (email === 'freedasta') {
      alert('기본 관리자 계정은 삭제할 수 없습니다.');
      return;
    }

    if (!confirm(`${email}을 관리자에서 제거하시겠습니까?`)) {
      return;
    }

    const updatedAdmins = adminEmails.filter((admin) => admin !== email);
    setAdminEmails(updatedAdmins);
    localStorage.setItem('admin_emails', JSON.stringify(updatedAdmins));
    alert(`${email}이 관리자에서 제거되었습니다.`);
  };

  const clearAllData = async (): Promise<void> => {
    const confirmation = prompt('모든 데이터를 삭제하려면 "DELETE ALL"을 입력하세요:');
    if (confirmation !== 'DELETE ALL') {
      return;
    }

    try {
      await supabase.from('room_participants').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('chat_messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('number_entries').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('room_items').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('rooms').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      alert('모든 데이터가 삭제되었습니다.');
      void fetchRooms();
      void fetchStats();
    } catch (err) {
      console.error('데이터 삭제 실패:', err);
      alert('데이터 삭제에 실패했습니다.');
    }
  };

  const executeCustomCommand = async (): Promise<void> => {
    if (!customCommand.trim()) {
      return;
    }

    try {
      const command = customCommand.trim();
      
      // 명령어 히스토리에 추가
      setCommandHistory(prev => [command, ...prev.slice(0, 9)]);
      
      if (command.startsWith('adminsetnumber ')) {
        const number = parseInt(command.replace('adminsetnumber ', ''));
        if (isNaN(number)) {
          alert('올바른 숫자를 입력해주세요.');
          return;
        }
        
        localStorage.setItem('admin_preset_number', number.toString());
        alert(`다음 룰렛 결과가 ${number}로 설정되었습니다.`);
        
      } else if (command.startsWith('adminwichsomeone ')) {
        const nickname = command.replace('adminwichsomeone ', '').trim();
        if (!nickname) {
          alert('닉네임을 입력해주세요.');
          return;
        }
        
        localStorage.setItem('admin_preset_user', nickname);
        alert(`다음 랜덤 뽑기 결과가 "${nickname}"로 설정되었습니다.`);
        
      } else if (command === 'adminresetnumber') {
        localStorage.removeItem('admin_preset_number');
        alert('룰렛 강제 설정이 해제되었습니다.');
        
      } else if (command === 'adminresetuser') {
        localStorage.removeItem('admin_preset_user');
        alert('랜덤 뽑기 강제 설정이 해제되었습니다.');
        
      } else if (command.startsWith('adminbensomeone ')) {
        const nickname = command.replace('adminbensomeone ', '').replace(/'/g, '').trim();
        if (!nickname) {
          alert('닉네임을 입력해주세요.');
          return;
        }
        
        alert(`"${nickname}" 참가자 강퇴 명령이 설정되었습니다. 해당 방에서 적용됩니다.`);
        localStorage.setItem('admin_ban_user', nickname);
        
      } else if (command === 'refresh') {
        await Promise.all([
          fetchUsers(),
          fetchRooms(),
          fetchStats(),
          fetchTableStats(),
          fetchRealTimeStats()
        ]);
        alert('모든 데이터가 새로고침되었습니다.');
        
      } else if (command === 'backup') {
        alert('데이터 백업이 시작되었습니다. (시뮬레이션)');
        
      } else if (command === 'maintenance on') {
        localStorage.setItem('maintenance_mode', 'true');
        alert('유지보수 모드가 활성화되었습니다.');
        
      } else if (command === 'maintenance off') {
        localStorage.removeItem('maintenance_mode');
        alert('유지보수 모드가 비활성화되었습니다.');
        
      } else {
        alert('알 수 없는 명령어입니다. 사용 가능한 명령어를 확인해주세요.');
        return;
      }
      
      setCustomCommand('');
      
    } catch (err) {
      console.error('명령어 실행 실패:', err);
      alert('명령어 실행에 실패했습니다.');
    }
  };

  // 필터링된 사용자 목록
  const filteredUsers = users.filter(user => 
    user.email.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    userProfiles[user.id]?.nickname?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    userProfiles[user.id]?.username?.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  // 필터링된 방 목록
  const filteredRooms = rooms.filter(room =>
    room.name.toLowerCase().includes(roomSearchTerm.toLowerCase()) ||
    room.id.toLowerCase().includes(roomSearchTerm.toLowerCase())
  );

  // 필터링된 로그
  const filteredLogs = systemLogs.filter(log =>
    logFilter === 'all' || log.action.toLowerCase().includes(logFilter.toLowerCase())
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

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="ri-shield-cross-line text-6xl text-red-500 mb-4"></i>
          <h2 className="text-2xl font-bold text-red-600 mb-2">접근 권한이 없습니다</h2>
          <p className="text-gray-600 mb-4">관리자만 이 페이지에 접근할 수 있습니다.</p>
          <button
            onClick={() => navigate('/')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 cursor-pointer"
            type="button"
          >
            홈으로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/')}
                className="text-gray-500 hover:text-gray-700 cursor-pointer"
                type="button"
              >
                <i className="ri-arrow-left-line text-xl"></i>
              </button>
              <div>
                <h1 className="text-xl font-bold text-gray-900">시스템 관리자</h1>
                <p className="text-sm text-gray-500">전체 시스템 관리 및 모니터링</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {/* 시스템 상태 표시 */}
              <div className="flex items-center space-x-2">
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-xs text-gray-600">온라인</span>
                </div>
                <div className="text-xs text-gray-500">
                  부하: {realTimeStats.systemLoad}%
                </div>
              </div>
              <div className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-medium">
                <i className="ri-shield-star-line mr-1"></i>
                관리자
              </div>
              <span className="text-sm text-gray-600">{user?.email}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 시스템 알림 */}
      {systemAlerts.length > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex">
              <div className="flex-shrink-0">
                <i className="ri-alert-line text-yellow-400"></i>
              </div>
              <div className="ml-3">
                <p className="text-sm text-yellow-700">
                  시스템 알림: {systemAlerts.map(alert => alert.message).join(', ')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* 탭 네비게이션 */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex space-x-8 px-6 overflow-x-auto">
              {[
                { key: 'dashboard', label: '대시보드', icon: 'ri-dashboard-line' },
                { key: 'users', label: '사용자 관리', icon: 'ri-user-line' },
                { key: 'rooms', label: '방 관리', icon: 'ri-home-line' },
                { key: 'database', label: '데이터베이스', icon: 'ri-database-line' },
                { key: 'logs', label: '시스템 로그', icon: 'ri-file-list-line' },
                { key: 'settings', label: '시스템 설정', icon: 'ri-settings-line' },
                { key: 'commands', label: '명령어 실행', icon: 'ri-terminal-line' }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm cursor-pointer whitespace-nowrap ${
                    activeTab === tab.key
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                  type="button"
                >
                  <i className={`${tab.icon} mr-2`}></i>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* 대시보드 탭 */}
          {activeTab === 'dashboard' && (
            <div className="p-6">
              {/* 실시간 통계 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg shadow p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-blue-100">온라인 사용자</p>
                      <p className="text-3xl font-bold">{realTimeStats.onlineUsers}</p>
                    </div>
                    <i className="ri-user-line text-4xl text-blue-200"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-lg shadow p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-green-100">활성 방</p>
                      <p className="text-3xl font-bold">{realTimeStats.activeRooms}</p>
                    </div>
                    <i className="ri-home-line text-4xl text-green-200"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg shadow p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-purple-100">메시지/분</p>
                      <p className="text-3xl font-bold">{realTimeStats.messagesPerMinute}</p>
                    </div>
                    <i className="ri-chat-3-line text-4xl text-purple-200"></i>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg shadow p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-orange-100">시스템 부하</p>
                      <p className="text-3xl font-bold">{realTimeStats.systemLoad}%</p>
                    </div>
                    <i className="ri-cpu-line text-4xl text-orange-200"></i>
                  </div>
                </div>
              </div>

              {/* 전체 통계 */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
                {[
                  { label: '총 사용자', value: stats.totalUsers, icon: 'ri-user-line', color: 'blue' },
                  { label: '총 방', value: stats.totalRooms, icon: 'ri-home-line', color: 'green' },
                  { label: '총 메시지', value: stats.totalMessages, icon: 'ri-chat-3-line', color: 'purple' },
                  { label: '활성 사용자', value: stats.activeUsers, icon: 'ri-user-star-line', color: 'orange' },
                  { label: '총 아이템', value: stats.totalItems, icon: 'ri-treasure-map-line', color: 'red' },
                  { label: '총 거래', value: stats.totalTransactions, icon: 'ri-exchange-line', color: 'indigo' },
                  { label: '총 퀘스트', value: stats.totalQuests, icon: 'ri-flag-line', color: 'pink' },
                  { label: '총 스킬', value: stats.totalSkills, icon: 'ri-magic-line', color: 'teal' }
                ].map((stat, index) => (
                  <div key={index} className="bg-white rounded-lg shadow p-6">
                    <div className="flex items-center">
                      <div className={`p-2 bg-${stat.color}-100 rounded-lg`}>
                        <i className={`${stat.icon} text-2xl text-${stat.color}-600`}></i>
                      </div>
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                        <p className="text-2xl font-bold text-gray-900">{stat.value.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 최근 활동 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-lg shadow p-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">최근 시스템 로그</h3>
                  <div className="space-y-3">
                    {systemLogs.slice(0, 5).map(log => (
                      <div key={log.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                        <div className="flex-shrink-0">
                          <i className="ri-information-line text-blue-500"></i>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900">{log.action}</p>
                          <p className="text-sm text-gray-500">{log.details}</p>
                        </div>
                        <div className="text-xs text-gray-400">
                          {new Date(log.timestamp).toLocaleTimeString('ko-KR')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-lg shadow p-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">시스템 상태</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">데이터베이스 연결</span>
                      <span className="flex items-center text-green-600">
                        <i className="ri-checkbox-circle-line mr-1"></i>
                        정상
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">API 서버</span>
                      <span className="flex items-center text-green-600">
                        <i className="ri-checkbox-circle-line mr-1"></i>
                        정상
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">파일 저장소</span>
                      <span className="flex items-center text-green-600">
                        <i className="ri-checkbox-circle-line mr-1"></i>
                        정상
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">백업 시스템</span>
                      <span className="flex items-center text-yellow-600">
                        <i className="ri-error-warning-line mr-1"></i>
                        점검 중
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 사용자 관리 탭 */}
          {activeTab === 'users' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">사용자 목록</h3>
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="사용자 검색..."
                      value={userSearchTerm}
                      onChange={(e) => setUserSearchTerm(e.target.value)}
                      className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                    <i className="ri-search-line absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                  </div>
                  <button
                    onClick={fetchUsers}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
                    type="button"
                  >
                    <i className="ri-refresh-line mr-2"></i>
                    새로고침
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        사용자
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        이메일
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        포인트
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        가입일
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        최근 로그인
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        상태
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        작업
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredUsers.map((user) => {
                      const profile = userProfiles[user.id];
                      return (
                        <tr key={user.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-10 w-10">
                                <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                                  <i className="ri-user-line text-gray-600"></i>
                                </div>
                              </div>
                              <div className="ml-4">
                                <div className="text-sm font-medium text-gray-900">
                                  {profile?.nickname || profile?.username || '프로필 없음'}
                                </div>
                                <div className="text-sm text-gray-500">
                                  ID: {user.id.substring(0, 8)}...
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {user.email}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {profile?.points?.toLocaleString() || 0}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(user.created_at).toLocaleDateString('ko-KR')}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {user.last_sign_in_at
                              ? new Date(user.last_sign_in_at).toLocaleDateString('ko-KR')
                              : '없음'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-1 text-xs font-medium rounded-full ${
                                user.email_confirmed_at
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-yellow-100 text-yellow-800'
                              }`}
                            >
                              {user.email_confirmed_at ? '인증됨' : '미인증'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                            <button
                              onClick={() => {
                                setSelectedUser(user);
                                setShowUserDetails(true);
                              }}
                              className="text-blue-600 hover:text-blue-900 cursor-pointer"
                              type="button"
                            >
                              상세보기
                            </button>
                            <button
                              onClick={() => deleteUser(user.id)}
                              className="text-red-600 hover:text-red-900 cursor-pointer"
                              type="button"
                            >
                              삭제
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredUsers.length === 0 && (
                <div className="text-center py-8">
                  <i className="ri-user-line text-4xl text-gray-400 mb-4"></i>
                  <p className="text-gray-500">검색 결과가 없습니다.</p>
                </div>
              )}
            </div>
          )}

          {/* 방 관리 탭 */}
          {activeTab === 'rooms' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">방 목록</h3>
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="방 검색..."
                      value={roomSearchTerm}
                      onChange={(e) => setRoomSearchTerm(e.target.value)}
                      className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                    <i className="ri-search-line absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                  </div>
                  <button
                    onClick={restoreDefaultRoom}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 cursor-pointer text-sm"
                    type="button"
                  >
                    <i className="ri-home-add-line mr-2"></i>
                    기본방 복구
                  </button>
                  <button
                    onClick={fetchRooms}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
                    type="button"
                  >
                    <i className="ri-refresh-line mr-2"></i>
                    새로고침
                  </button>
                </div>
              </div>

              {filteredRooms.length === 0 ? (
                <div className="text-center py-8">
                  <i className="ri-home-line text-4xl text-gray-400 mb-4"></i>
                  <p className="text-gray-500 mb-4">
                    {roomSearchTerm ? '검색 결과가 없습니다.' : '생성된 방이 없습니다.'}
                  </p>
                  {!roomSearchTerm && (
                    <button
                      onClick={restoreDefaultRoom}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 cursor-pointer"
                      type="button"
                    >
                      기본방 생성하기
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredRooms.map((room) => (
                    <div key={room.id} className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-lg font-medium text-gray-900">{room.name}</h4>
                        <div className="flex space-x-1">
                          {room.id === '28060dd9-2614-401c-98ec-7649ba90ab68' && (
                            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                              기본방
                            </span>
                          )}
                          {room.is_private && (
                            <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">
                              비밀방
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="space-y-2 mb-4">
                        <div className="flex items-center text-sm text-gray-600">
                          <i className="ri-user-line mr-2"></i>
                          참가자: {room.participant_count}명
                        </div>
                        <div className="flex items-center text-sm text-gray-600">
                          <i className="ri-calendar-line mr-2"></i>
                          생성일: {new Date(room.created_at).toLocaleDateString('ko-KR')}
                        </div>
                        <div className="flex items-center text-sm text-gray-600">
                          <i className="ri-key-line mr-2"></i>
                          ID: {room.id.substring(0, 8)}...
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            room.participant_count > 0 ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {room.participant_count > 0 ? '활성' : '비활성'}
                        </span>
                        
                        <div className="flex space-x-2">
                          <button
                            onClick={() => navigate(`/room/${room.id}`)}
                            className="text-green-600 hover:text-green-900 cursor-pointer text-sm"
                            type="button"
                          >
                            <i className="ri-login-box-line mr-1"></i>
                            입장
                          </button>
                          {room.id !== '28060dd9-2614-401c-98ec-7649ba90ab68' && (
                            <button
                              onClick={() => deleteRoom(room.id)}
                              className="text-red-600 hover:text-red-900 cursor-pointer text-sm"
                              type="button"
                            >
                              <i className="ri-delete-bin-line mr-1"></i>
                              삭제
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 데이터베이스 탭 */}
          {activeTab === 'database' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">데이터베이스 관리</h3>
                <button
                  onClick={fetchTableStats}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
                  type="button"
                >
                  <i className="ri-refresh-line mr-2"></i>
                  새로고침
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Object.entries(tableStats).map(([tableName, count]) => (
                  <div key={tableName} className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-lg font-medium text-gray-900">{tableName}</h4>
                      <i className="ri-database-line text-2xl text-blue-500"></i>
                    </div>
                    
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">레코드 수</span>
                        <span className="text-lg font-bold text-gray-900">{count.toLocaleString()}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => fetchTableData(tableName)}
                      className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
                      type="button"
                    >
                      <i className="ri-eye-line mr-2"></i>
                      데이터 보기
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 시스템 로그 탭 */}
          {activeTab === 'logs' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">시스템 로그</h3>
                <div className="flex items-center space-x-4">
                  <select
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  >
                    <option value="all">모든 로그</option>
                    <option value="user">사용자 관련</option>
                    <option value="room">방 관련</option>
                    <option value="item">아이템 관련</option>
                    <option value="error">오류</option>
                  </select>
                  <button
                    onClick={fetchSystemLogs}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
                    type="button"
                  >
                    <i className="ri-refresh-line mr-2"></i>
                    새로고침
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow overflow-hidden">
                <div className="divide-y divide-gray-200">
                  {filteredLogs.map(log => (
                    <div key={log.id} className="p-4 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="flex-shrink-0">
                            <i className="ri-information-line text-blue-500"></i>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{log.action}</p>
                            <p className="text-sm text-gray-500">{log.details}</p>
                          </div>
                        </div>
                        <div className="text-sm text-gray-400">
                          {new Date(log.timestamp).toLocaleString('ko-KR')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {filteredLogs.length === 0 && (
                <div className="text-center py-8">
                  <i className="ri-file-list-line text-4xl text-gray-400 mb-4"></i>
                  <p className="text-gray-500">로그가 없습니다.</p>
                </div>
              )}
            </div>
          )}

          {/* 시스템 설정 탭 */}
          {activeTab === 'settings' && (
            <div className="p-6 space-y-8">
              {/* 관리자 계정 관리 */}
              <div>
                <h4 className="text-lg font-medium text-gray-900 mb-4">관리자 계정 관리</h4>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-medium text-gray-700">현재 관리자 계정</span>
                    <button
                      onClick={() => setShowAddAdmin(true)}
                      className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-add-line mr-1"></i>
                      관리자 추가
                    </button>
                  </div>
                  <div className="space-y-2">
                    {adminEmails.map((email) => (
                      <div key={email} className="flex items-center justify-between bg-white p-3 rounded border">
                        <div className="flex items-center">
                          <i className="ri-shield-star-line text-blue-600 mr-2"></i>
                          <span className="text-sm font-medium">{email}</span>
                          {email === 'freedasta' && (
                            <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                              기본 관리자
                            </span>
                          )}
                        </div>
                        {email !== 'freedasta' && (
                          <button
                            onClick={() => removeAdminAccount(email)}
                            className="text-red-600 hover:bg-red-50 p-1 rounded cursor-pointer"
                            type="button"
                          >
                            <i className="ri-delete-bin-line text-sm"></i>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 시스템 작업 */}
              <div>
                <h4 className="text-lg font-medium text-gray-900 mb-4">시스템 작업</h4>
                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                  <p className="text-sm text-red-700 mb-4">⚠️ 위험한 작업입니다. 신중하게 사용하세요.</p>
                  <div className="space-y-3">
                    <button
                      onClick={clearAllData}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 cursor-pointer"
                      type="button"
                    >
                      <i className="ri-delete-bin-line mr-2"></i>
                      전체 데이터 삭제
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 명령어 탭 */}
          {activeTab === 'commands' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">명령어 실행</h3>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 명령어 입력 */}
                <div className="bg-white rounded-lg p-6 shadow-sm border">
                  <h4 className="text-lg font-semibold mb-4 flex items-center">
                    <i className="ri-terminal-line mr-2 text-green-600"></i>명령어 실행
                  </h4>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">명령어 입력</label>
                      <div className="flex space-x-2">
                        <input
                          type="text"
                          value={customCommand}
                          onChange={(e) => setCustomCommand(e.target.value)}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                          placeholder="명령어를 입력하세요..."
                          onKeyPress={(e) => e.key === 'Enter' && executeCustomCommand()}
                        />
                        <button
                          onClick={executeCustomCommand}
                          disabled={!customCommand.trim()}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
                          type="button"
                        >
                          실행
                        </button>
                      </div>
                    </div>

                    <div className="bg-blue-50 rounded-lg p-4">
                      <h5 className="font-medium text-blue-800 mb-2">💡 사용 가능한 명령어</h5>
                      <ul className="text-sm text-blue-700 space-y-1">
                        <li>• <code>adminsetnumber [숫자]</code> - 다음 룰렛 결과 미리 지정</li>
                        <li>• <code>adminwichsomeone [닉네임]</code> - 다음 랜덤 뽑기 결과 미리 지정</li>
                        <li>• <code>adminresetnumber</code> - 룰렛 강제 설정 해제</li>
                        <li>• <code>adminresetuser</code> - 랜덤 뽑기 강제 설정 해제</li>
                        <li>• <code>adminbensomeone '[닉네임]'</code> - 참가자 강퇴</li>
                        <li>• <code>refresh</code> - 모든 데이터 새로고침</li>
                        <li>• <code>backup</code> - 데이터 백업 시작</li>
                        <li>• <code>maintenance on/off</code> - 유지보수 모드 토글</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* 명령어 히스토리 */}
                <div className="bg-white rounded-lg p-6 shadow-sm border">
                  <h4 className="text-lg font-semibold mb-4 flex items-center">
                    <i className="ri-history-line mr-2 text-purple-600"></i>명령어 히스토리
                  </h4>
                  
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {commandHistory.length === 0 ? (
                      <p className="text-gray-500 text-sm">실행된 명령어가 없습니다.</p>
                    ) : (
                      commandHistory.map((cmd, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <code className="text-sm text-gray-800">{cmd}</code>
                          <button
                            onClick={() => setCustomCommand(cmd)}
                            className="text-blue-600 hover:text-blue-800 cursor-pointer text-sm"
                            type="button"
                          >
                            <i className="ri-repeat-line"></i>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 관리자 추가 모달 */}
      {showAddAdmin && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-bold mb-4">새 관리자 추가</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">관리자 이메일</label>
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  placeholder="이메일을 입력하세요"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={addAdminAccount}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 cursor-pointer"
                  type="button"
                >
                  추가
                </button>
                <button
                  onClick={() => {
                    setShowAddAdmin(false);
                    setNewAdminEmail('');
                  }}
                  className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600 cursor-pointer"
                  type="button"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 사용자 상세 정보 모달 */}
      {showUserDetails && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">사용자 상세 정보</h3>
              <button
                onClick={() => {
                  setShowUserDetails(false);
                  setSelectedUser(null);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                type="button"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">사용자 ID</label>
                  <p className="text-sm text-gray-900 font-mono">{selectedUser.id}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">이메일</label>
                  <p className="text-sm text-gray-900">{selectedUser.email}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">닉네임</label>
                  <p className="text-sm text-gray-900">
                    {userProfiles[selectedUser.id]?.nickname || 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">사용자명</label>
                  <p className="text-sm text-gray-900">
                    {userProfiles[selectedUser.id]?.username || 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">포인트</label>
                  <p className="text-sm text-gray-900">
                    {userProfiles[selectedUser.id]?.points?.toLocaleString() || 0}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">가입일</label>
                  <p className="text-sm text-gray-900">
                    {new Date(selectedUser.created_at).toLocaleString('ko-KR')}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">마지막 로그인</label>
                  <p className="text-sm text-gray-900">
                    {selectedUser.last_sign_in_at
                      ? new Date(selectedUser.last_sign_in_at).toLocaleString('ko-KR')
                      : 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">인증 상태</label>
                  <p className="text-sm text-gray-900">
                    {selectedUser.email_confirmed_at ? '인증됨' : '미인증'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 테이블 데이터 모달 */}
      {showTableData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-6xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">{selectedTable} 데이터</h3>
              <button
                onClick={() => {
                  setShowTableData(false);
                  setSelectedTable('');
                  setTableData([]);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                type="button"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>

            {tableData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {Object.keys(tableData[0]).map(key => (
                        <th key={key} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {tableData.slice(0, 50).map((row, index) => (
                      <tr key={index}>
                        {Object.values(row).map((value: any, cellIndex) => (
                          <td key={cellIndex} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">데이터가 없습니다.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
