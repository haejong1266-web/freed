
import { useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface StoryCreatorWindowProps {
  roomId: string;
  onStoryCreated: () => void;
}

export const openStoryCreatorWindow = (roomId: string, onStoryCreated: () => void) => {
  const width = Math.min(1200, window.screen.width * 0.9);
  const height = Math.min(800, window.screen.height * 0.9);
  const left = (window.screen.width - width) / 2;
  const top = (window.screen.height - height) / 2;

  const storyWindow = window.open(
    '',
    'storyCreator',
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );

  if (storyWindow) {
    renderStoryCreatorWindow(storyWindow, roomId, onStoryCreated);
  }
};

const renderStoryCreatorWindow = (storyWindow: Window, roomId: string, onStoryCreated: () => void) => {
  const htmlContent = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>스토리 페이지 생성</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/npm/remixicon@3.5.0/fonts/remixicon.css" rel="stylesheet">
  <style>
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
      margin: 0;
      padding: 0;
    }
    .tab-active { 
      background-color: #2563eb !important; 
      color: white !important; 
    }
    .tab-inactive { 
      background-color: #e5e7eb !important; 
      color: #374151 !important; 
    }
    .tab-inactive:hover { 
      background-color: #d1d5db !important; 
    }
  </style>
</head>
<body class="bg-gray-50">
  <div id="story-creator-root" class="min-h-screen">
    <div class="bg-white shadow-sm border-b">
      <div class="max-w-6xl mx-auto px-6 py-4">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-bold text-gray-900">📖 새 스토리 페이지 생성</h1>
            <p class="text-sm text-gray-600 mt-1">인터랙티브한 스토리를 만들어보세요</p>
          </div>
          <div class="flex items-center space-x-3">
            <button id="preview-btn" class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
              <i class="ri-eye-line mr-2"></i>미리보기
            </button>
            <button id="save-btn" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              <i class="ri-save-line mr-2"></i>저장
            </button>
            <button id="close-btn" class="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors">
              <i class="ri-close-line mr-2"></i>닫기
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="max-w-6xl mx-auto px-6 py-6">
      <!-- 탭 메뉴 -->
      <div class="flex mb-6 bg-gray-100 rounded-lg p-1">
        <button id="basic-tab" class="flex-1 py-2 px-4 rounded-md font-medium transition-colors tab-active">
          <i class="ri-file-text-line mr-2"></i>기본 정보
        </button>
        <button id="choices-tab" class="flex-1 py-2 px-4 rounded-md font-medium transition-colors tab-inactive">
          <i class="ri-list-check-line mr-2"></i>선택지 관리
        </button>
      </div>

      <!-- 기본 정보 탭 -->
      <div id="basic-content" class="space-y-6">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- 왼쪽: 기본 설정 -->
          <div class="space-y-6">
            <div class="bg-white rounded-lg p-6 shadow-sm border">
              <h3 class="text-lg font-semibold mb-4 flex items-center">
                <i class="ri-settings-line mr-2 text-blue-600"></i>페이지 설정
              </h3>
              
              <div class="space-y-4">
                <div>
                  <label class="block text-sm font-medium mb-2">페이지 제목 *</label>
                  <input type="text" id="page-title" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500" placeholder="스토리 페이지의 제목을 입력하세요" maxlength="100">
                </div>

                <div>
                  <label class="block text-sm font-medium mb-2">표시 순서</label>
                  <input type="number" id="display-order" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500" value="1" min="1">
                  <p class="text-xs text-gray-500 mt-1">낮은 숫자일수록 먼저 표시됩니다</p>
                </div>

                <div class="flex items-center space-x-4">
                  <label class="flex items-center">
                    <input type="checkbox" id="is-start-page" class="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded">
                    <span class="ml-2 text-sm font-medium">시작 페이지로 설정</span>
                  </label>
                  <label class="flex items-center">
                    <input type="checkbox" id="is-active" class="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded" checked>
                    <span class="ml-2 text-sm font-medium">활성화</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="bg-white rounded-lg p-6 shadow-sm border">
              <h3 class="text-lg font-semibold mb-4 flex items-center">
                <i class="ri-image-line mr-2 text-green-600"></i>배경 이미지
              </h3>
              
              <div class="space-y-4">
                <div>
                  <label class="block text-sm font-medium mb-2">이미지 URL</label>
                  <input type="url" id="background-image" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500" placeholder="https://example.com/image.jpg">
                </div>

                <div>
                  <label class="block text-sm font-medium mb-2">또는 자동 생성</label>
                  <div class="flex space-x-2">
                    <input type="text" id="image-prompt" class="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500" placeholder="이미지 설명을 영어로 입력하세요">
                    <button id="generate-image-btn" class="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors">
                      생성
                    </button>
                  </div>
                  <p class="text-xs text-gray-500 mt-1">예: "mystical forest with glowing trees and magical atmosphere"</p>
                </div>

                <div id="image-preview" class="hidden">
                  <img id="preview-image" class="w-full h-32 object-cover rounded-lg border" alt="미리보기">
                </div>
              </div>
            </div>
          </div>

          <!-- 오른쪽: 스토리 내용 -->
          <div class="space-y-6">
            <div class="bg-white rounded-lg p-6 shadow-sm border">
              <h3 class="text-lg font-semibold mb-4 flex items-center">
                <i class="ri-quill-pen-line mr-2 text-purple-600"></i>스토리 내용
              </h3>
              
              <div>
                <label class="block text-sm font-medium mb-2">내용 *</label>
                <textarea id="page-content" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none" rows="12" placeholder="스토리의 내용을 작성하세요...

예시:
당신은 신비로운 숲의 입구에 서 있습니다. 
앞으로는 어둠 속으로 이어지는 길이 보이고, 
뒤로는 당신이 온 마을의 불빛이 희미하게 보입니다.

갑자기 숲 속에서 이상한 소리가 들려옵니다..."></textarea>
                <div class="flex justify-between items-center mt-2">
                  <p class="text-xs text-gray-500">최대 2000자</p>
                  <span id="content-counter" class="text-xs text-gray-400">0 / 2000</span>
                </div>
              </div>
            </div>

            <div class="bg-white rounded-lg p-6 shadow-sm border">
              <h3 class="text-lg font-semibold mb-4 flex items-center">
                <i class="ri-lightbulb-line mr-2 text-yellow-600"></i>작성 팁
              </h3>
              
              <div class="space-y-3 text-sm text-gray-600">
                <div class="flex items-start space-x-2">
                  <i class="ri-check-line text-green-500 mt-0.5"></i>
                  <span>몰입감 있는 상황 묘사로 시작하세요</span>
                </div>
                <div class="flex items-start space-x-2">
                  <i class="ri-check-line text-green-500 mt-0.5"></i>
                  <span>선택지로 이어질 수 있는 상황을 만드세요</span>
                </div>
                <div class="flex items-start space-x-2">
                  <i class="ri-check-line text-green-500 mt-0.5"></i>
                  <span>감정적 몰입을 위해 2인칭 시점을 사용하세요</span>
                </div>
                <div class="flex items-start space-x-2">
                  <i class="ri-check-line text-green-500 mt-0.5"></i>
                  <span>적절한 길이로 읽기 부담을 줄이세요</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 선택지 관리 탭 -->
      <div id="choices-content" class="hidden space-y-6">
        <div class="bg-white rounded-lg p-6 shadow-sm border">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold flex items-center">
              <i class="ri-list-check-line mr-2 text-blue-600"></i>선택지 관리
            </h3>
            <button id="add-choice-btn" class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
              <i class="ri-add-line mr-2"></i>선택지 추가
            </button>
          </div>

          <div id="choices-container" class="space-y-4">
            <!-- 선택지들이 여기에 동적으로 추가됩니다 -->
          </div>

          <div class="mt-4 p-4 bg-blue-50 rounded-lg">
            <h4 class="font-medium text-blue-800 mb-2">💡 선택지 작성 가이드</h4>
            <ul class="text-sm text-blue-700 space-y-1">
              <li>• 명확하고 구체적인 행동을 제시하세요</li>
              <li>• 각 선택지는 서로 다른 결과를 가져야 합니다</li>
              <li>• 보상은 선택의 난이도나 위험도에 맞게 설정하세요</li>
              <li>• 조건이 있는 선택지는 플레이어가 이해할 수 있게 명시하세요</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    // 전역 변수
    var currentChoices = [];
    var roomItems = [];
    var roomSkills = [];
    var existingPages = [];
    var roomId = '${roomId}';

    // 초기화
    document.addEventListener('DOMContentLoaded', function() {
      console.log('DOM 로드 완료, 초기화 시작');
      initializeStoryCreator();
    });

    function initializeStoryCreator() {
      try {
        console.log('스토리 생성기 초기화 시작');
        setupEventListeners();
        loadRoomData();
        addInitialChoice();
        updateContentCounter();
        console.log('스토리 생성기 초기화 완료');
      } catch (error) {
        console.error('초기화 오류:', error);
      }
    }

    function setupEventListeners() {
      try {
        // 탭 전환
        var basicTab = document.getElementById('basic-tab');
        var choicesTab = document.getElementById('choices-tab');
        if (basicTab) basicTab.addEventListener('click', function() { switchTab('basic'); });
        if (choicesTab) choicesTab.addEventListener('click', function() { switchTab('choices'); });

        // 버튼 이벤트
        var addChoiceBtn = document.getElementById('add-choice-btn');
        var generateImageBtn = document.getElementById('generate-image-btn');
        var previewBtn = document.getElementById('preview-btn');
        var saveBtn = document.getElementById('save-btn');
        var closeBtn = document.getElementById('close-btn');

        if (addChoiceBtn) addChoiceBtn.addEventListener('click', addChoice);
        if (generateImageBtn) generateImageBtn.addEventListener('click', generateImage);
        if (previewBtn) previewBtn.addEventListener('click', previewStory);
        if (saveBtn) saveBtn.addEventListener('click', saveStory);
        if (closeBtn) closeBtn.addEventListener('click', closeWindow);

        // 입력 이벤트
        var pageContent = document.getElementById('page-content');
        var imagePrompt = document.getElementById('image-prompt');
        
        if (pageContent) pageContent.addEventListener('input', updateContentCounter);
        if (imagePrompt) {
          imagePrompt.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') generateImage();
          });
        }

        // 창 닫기 이벤트
        window.addEventListener('beforeunload', function(e) {
          if (hasUnsavedChanges()) {
            e.preventDefault();
            e.returnValue = '';
          }
        });

        console.log('이벤트 리스너 설정 완료');
      } catch (error) {
        console.error('이벤트 리스너 설정 오류:', error);
      }
    }

    function switchTab(tab) {
      try {
        var basicTab = document.getElementById('basic-tab');
        var choicesTab = document.getElementById('choices-tab');
        var basicContent = document.getElementById('basic-content');
        var choicesContent = document.getElementById('choices-content');

        if (!basicTab || !choicesTab || !basicContent || !choicesContent) {
          console.error('탭 요소를 찾을 수 없습니다');
          return;
        }

        if (tab === 'basic') {
          basicTab.className = basicTab.className.replace('tab-inactive', 'tab-active');
          choicesTab.className = choicesTab.className.replace('tab-active', 'tab-inactive');
          basicContent.classList.remove('hidden');
          choicesContent.classList.add('hidden');
        } else {
          choicesTab.className = choicesTab.className.replace('tab-inactive', 'tab-active');
          basicTab.className = basicTab.className.replace('tab-active', 'tab-inactive');
          choicesContent.classList.remove('hidden');
          basicContent.classList.add('hidden');
        }
      } catch (error) {
        console.error('탭 전환 오류:', error);
      }
    }

    function addInitialChoice() {
      if (currentChoices.length === 0) {
        addChoice();
      }
    }

    function addChoice() {
      try {
        if (currentChoices.length >= 4) {
          alert('최대 4개의 선택지만 추가할 수 있습니다.');
          return;
        }

        var choiceId = 'choice_' + Date.now();
        var choice = {
          id: choiceId,
          choice_text: '',
          // 보상 설정
          reward_type: 'none',
          reward_currency_amount: 0,
          reward_item_id: null,
          reward_item_quantity: 1,
          reward_skill_id: null,
          reward_skill_experience: 10,
          // 조건 설정
          condition_type: 'none',
          condition_value: 0,
          condition_item_id: null,
          condition_item_quantity: 1,
          // 소비 아이템 설정
          consume_item_id: null,
          consume_item_quantity: 1,
          next_page_id: null,
          is_repeatable: true
        };

        currentChoices.push(choice);
        renderChoice(choice);
        console.log('선택지 추가됨:', choice);
      } catch (error) {
        console.error('선택지 추가 오류:', error);
      }
    }

    function renderChoice(choice) {
      try {
        var container = document.getElementById('choices-container');
        if (!container) {
          console.error('선택지 컨테이너를 찾을 수 없습니다');
          return;
        }

        var choiceDiv = document.createElement('div');
        choiceDiv.id = choice.id;
        choiceDiv.className = 'border border-gray-200 rounded-lg p-4 bg-gray-50';

        var choiceHtml = '<div class="flex items-center justify-between mb-4">' +
            '<h4 class="font-medium text-gray-800">선택지 ' + currentChoices.length + '</h4>' +
            '<button onclick="removeChoice(\\'' + choice.id + '\\')" class="text-red-600 hover:text-red-800">' +
              '<i class="ri-delete-bin-line"></i>' +
            '</button>' +
          '</div>' +
          '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
            // 첫 번째 열: 기본 설정
            '<div class="space-y-4">' +
              '<div>' +
                '<label class="block text-sm font-medium mb-2">선택지 텍스트 *</label>' +
                '<textarea onchange="updateChoice(\\'' + choice.id + '\\', \\'choice_text\\', this.value)" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none" rows="2" placeholder="예: 숲 속으로 들어간다">' + choice.choice_text + '</textarea>' +
              '</div>' +
              '<div>' +
                '<label class="block text-sm font-medium mb-2">다음 페이지</label>' +
                '<select onchange="updateChoice(\\'' + choice.id + '\\', \\'next_page_id\\', this.value)" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
                  '<option value="">스토리 종료</option>' +
                  '<!-- 기존 페이지 목록이 여기에 추가됩니다 -->' +
                '</select>' +
              '</div>' +
              '<div>' +
                '<label class="flex items-center">' +
                  '<input type="checkbox" onchange="updateChoice(\\'' + choice.id + '\\', \\'is_repeatable\\', this.checked)"' + (choice.is_repeatable ? ' checked' : '') + ' class="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded">' +
                  '<span class="ml-2 text-sm font-medium">반복 선택 가능</span>' +
                '</label>' +
              '</div>' +
            '</div>' +
            // 두 번째 열: 보상 설정
            '<div class="space-y-4">' +
              '<div>' +
                '<label class="block text-sm font-medium mb-2 text-green-700">🎁 보상 설정</label>' +
                '<select onchange="updateChoice(\\'' + choice.id + '\\', \\'reward_type\\', this.value); updateRewardFields(\\'' + choice.id + '\\')" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
                  '<option value="none"' + (choice.reward_type === 'none' ? ' selected' : '') + '>보상 없음</option>' +
                  '<option value="currency"' + (choice.reward_type === 'currency' ? ' selected' : '') + '>화폐</option>' +
                  '<option value="item"' + (choice.reward_type === 'item' ? ' selected' : '') + '>아이템</option>' +
                  '<option value="skill"' + (choice.reward_type === 'skill' ? ' selected' : '') + '>스킬 경험치</option>' +
                '</select>' +
              '</div>' +
              '<div id="reward-fields-' + choice.id + '">' +
                '<!-- 보상 필드가 여기에 동적으로 추가됩니다 -->' +
              '</div>' +
            '</div>' +
            // 세 번째 열: 조건 및 소비 아이템
            '<div class="space-y-4">' +
              '<div>' +
                '<label class="block text-sm font-medium mb-2 text-orange-700">⚠️ 조건 설정</label>' +
                '<select onchange="updateChoice(\\'' + choice.id + '\\', \\'condition_type\\', this.value); updateConditionFields(\\'' + choice.id + '\\')" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
                  '<option value="none"' + (choice.condition_type === 'none' ? ' selected' : '') + '>조건 없음</option>' +
                  '<option value="level"' + (choice.condition_type === 'level' ? ' selected' : '') + '>레벨</option>' +
                  '<option value="currency"' + (choice.condition_type === 'currency' ? ' selected' : '') + '>화폐</option>' +
                  '<option value="item"' + (choice.condition_type === 'item' ? ' selected' : '') + '>아이템 보유</option>' +
                '</select>' +
              '</div>' +
              '<div id="condition-fields-' + choice.id + '">' +
                '<!-- 조건 필드가 여기에 동적으로 추가됩니다 -->' +
              '</div>' +
              '<div>' +
                '<label class="block text-sm font-medium mb-2 text-red-700">🔥 소비 아이템</label>' +
                '<select onchange="updateChoice(\\'' + choice.id + '\\', \\'consume_item_id\\', this.value); updateConsumeFields(\\'' + choice.id + '\\')" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
                  '<option value="">소비 없음</option>';
        
        // 아이템 옵션 추가
        for (var i = 0; i < roomItems.length; i++) {
          var item = roomItems[i];
          var selected = choice.consume_item_id === item.id ? ' selected' : '';
          choiceHtml += '<option value="' + item.id + '"' + selected + '>' + item.name + ' (' + (item.rarity || '일반') + ')</option>';
        }
        
        choiceHtml += '</select>' +
              '</div>' +
              '<div id="consume-fields-' + choice.id + '">' +
                '<!-- 소비 필드가 여기에 동적으로 추가됩니다 -->' +
              '</div>' +
            '</div>' +
          '</div>';

        choiceDiv.innerHTML = choiceHtml;
        container.appendChild(choiceDiv);
        updateRewardFields(choice.id);
        updateConditionFields(choice.id);
        updateConsumeFields(choice.id);
        updateNextPageOptions();
      } catch (error) {
        console.error('선택지 렌더링 오류:', error);
      }
    }

    function updateChoice(choiceId, field, value) {
      try {
        for (var i = 0; i < currentChoices.length; i++) {
          if (currentChoices[i].id === choiceId) {
            currentChoices[i][field] = value;
            break;
          }
        }
      } catch (error) {
        console.error('선택지 업데이트 오류:', error);
      }
    }

    function removeChoice(choiceId) {
      try {
        if (currentChoices.length <= 1) {
          alert('최소 1개의 선택지는 있어야 합니다.');
          return;
        }

        currentChoices = currentChoices.filter(function(c) { return c.id !== choiceId; });
        var element = document.getElementById(choiceId);
        if (element) element.remove();
        
        // 선택지 번호 재정렬
        var container = document.getElementById('choices-container');
        if (container) {
          var choiceDivs = container.children;
          for (var i = 0; i < choiceDivs.length; i++) {
            var header = choiceDivs[i].querySelector('h4');
            if (header) {
              header.textContent = '선택지 ' + (i + 1);
            }
          }
        }
      } catch (error) {
        console.error('선택지 삭제 오류:', error);
      }
    }

    function updateRewardFields(choiceId) {
      try {
        var choice = null;
        for (var i = 0; i < currentChoices.length; i++) {
          if (currentChoices[i].id === choiceId) {
            choice = currentChoices[i];
            break;
          }
        }
        
        var container = document.getElementById('reward-fields-' + choiceId);
        if (!container || !choice) return;
        
        var html = '';
        switch (choice.reward_type) {
          case 'currency':
            html = '<div>' +
                '<label class="block text-sm font-medium mb-2">지급할 화폐</label>' +
                '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'reward_currency_amount\\', parseInt(this.value) || 0)" value="' + choice.reward_currency_amount + '" min="0" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '</div>';
            break;
          case 'item':
            var itemOptions = '<option value=""></option>';
            for (var i = 0; i < roomItems.length; i++) {
              var item = roomItems[i];
              var selected = choice.reward_item_id === item.id ? ' selected' : '';
              itemOptions += '<option value="' + item.id + '"' + selected + '>' + item.name + ' (' + (item.rarity || '일반') + ')</option>';
            }
            html = '<div>' +
                '<label class="block text-sm font-medium mb-2">지급할 아이템</label>' +
                '<select onchange="updateChoice(\\'' + choiceId + '\\', \\'reward_item_id\\', this.value)" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 mb-2">' +
                  itemOptions +
                '</select>' +
                '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'reward_item_quantity\\', parseInt(this.value) || 1)" value="' + choice.reward_item_quantity + '" min="1" placeholder="수량" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '</div>';
            break;
          case 'skill':
            var skillOptions = '<option value=""></option>';
            for (var i = 0; i < roomSkills.length; i++) {
              var skill = roomSkills[i];
              var selected = choice.reward_skill_id === skill.id ? ' selected' : '';
              skillOptions += '<option value="' + skill.id + '"' + selected + '>' + skill.name + '</option>';
            }
            html = '<div>' +
                '<label class="block text-sm font-medium mb-2">대상 스킬</label>' +
                '<select onchange="updateChoice(\\'' + choiceId + '\\', \\'reward_skill_id\\', this.value)" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 mb-2">' +
                  skillOptions +
                '</select>' +
                '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'reward_skill_experience\\', parseInt(this.value) || 10)" value="' + choice.reward_skill_experience + '" min="1" placeholder="경험치" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '</div>';
            break;
        }
        
        container.innerHTML = html;
      } catch (error) {
        console.error('보상 필드 업데이트 오류:', error);
      }
    }

    function updateConditionFields(choiceId) {
      try {
        var choice = null;
        for (var i = 0; i < currentChoices.length; i++) {
          if (currentChoices[i].id === choiceId) {
            choice = currentChoices[i];
            break;
          }
        }
        
        var container = document.getElementById('condition-fields-' + choiceId);
        if (!container || !choice) return;
        
        var html = '';
        switch (choice.condition_type) {
          case 'level':
            html = '<div>' +
                '<label class="block text-sm font-medium mb-2">필요 레벨</label>' +
                '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'condition_value\\', parseInt(this.value) || 1)" value="' + choice.condition_value + '" min="1" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '</div>';
            break;
          case 'currency':
            html = '<div>' +
                '<label class="block text-sm font-medium mb-2">필요 화폐</label>' +
                '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'condition_value\\', parseInt(this.value) || 0)" value="' + choice.condition_value + '" min="0" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '</div>';
            break;
          case 'item':
            var itemOptions = '<option value=""></option>';
            for (var i = 0; i < roomItems.length; i++) {
              var item = roomItems[i];
              var selected = choice.condition_item_id === item.id ? ' selected' : '';
              itemOptions += '<option value="' + item.id + '"' + selected + '>' + item.name + ' (' + (item.rarity || '일반') + ')</option>';
            }
            html = '<div>' +
                '<label class="block text-sm font-medium mb-2">필요 아이템</label>' +
                '<select onchange="updateChoice(\\'' + choiceId + '\\', \\'condition_item_id\\', this.value)" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 mb-2">' +
                  itemOptions +
                '</select>' +
                '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'condition_item_quantity\\', parseInt(this.value) || 1)" value="' + choice.condition_item_quantity + '" min="1" placeholder="필요 수량" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '</div>';
            break;
        }
        
        container.innerHTML = html;
      } catch (error) {
        console.error('조건 필드 업데이트 오류:', error);
      }
    }

    function updateConsumeFields(choiceId) {
      try {
        var choice = null;
        for (var i = 0; i < currentChoices.length; i++) {
          if (currentChoices[i].id === choiceId) {
            choice = currentChoices[i];
            break;
          }
        }
        
        var container = document.getElementById('consume-fields-' + choiceId);
        if (!container || !choice) return;
        
        var html = '';
        if (choice.consume_item_id) {
          html = '<div>' +
              '<label class="block text-sm font-medium mb-2">소비할 수량</label>' +
              '<input type="number" onchange="updateChoice(\\'' + choiceId + '\\', \\'consume_item_quantity\\', parseInt(this.value) || 1)" value="' + choice.consume_item_quantity + '" min="1" placeholder="소비 수량" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500">' +
              '<p class="text-xs text-red-600 mt-1">선택 시 해당 아이템이 소비됩니다</p>' +
            '</div>';
        }
        
        container.innerHTML = html;
      } catch (error) {
        console.error('소비 필드 업데이트 오류:', error);
      }
    }

    function updateContentCounter() {
      try {
        var content = document.getElementById('page-content');
        var counter = document.getElementById('content-counter');
        if (!content || !counter) return;
        
        var length = content.value.length;
        counter.textContent = length + ' / 2000';
        
        if (length > 2000) {
          counter.className = 'text-xs text-red-500';
        } else if (length > 1800) {
          counter.className = 'text-xs text-yellow-500';
        } else {
          counter.className = 'text-xs text-gray-400';
        }
      } catch (error) {
        console.error('글자 수 카운터 업데이트 오류:', error);
      }
    }

    function generateImage() {
      try {
        var promptInput = document.getElementById('image-prompt');
        var backgroundImageInput = document.getElementById('background-image');
        var previewImage = document.getElementById('preview-image');
        var imagePreview = document.getElementById('image-preview');
        
        if (!promptInput) return;
        
        var prompt = promptInput.value.trim();
        if (!prompt) {
          alert('이미지 설명을 입력해주세요.');
          return;
        }

        var imageUrl = 'https://readdy.ai/api/search-image?query=%20%20%20encodeURIComponent%28prompt%20%20%20%20fantasy%20story%20background%20scene%20atmospheric%20lighting%20detailed%20digital%20art%29%20%20%20&width=800&height=400&seq=story-' + Date.now() + '&orientation=landscape';
        
        if (backgroundImageInput) backgroundImageInput.value = imageUrl;
        if (previewImage) previewImage.src = imageUrl;
        if (imagePreview) imagePreview.classList.remove('hidden');
      } catch (error) {
        console.error('이미지 생성 오류:', error);
      }
    }

    function previewStory() {
      try {
        var titleInput = document.getElementById('page-title');
        var contentInput = document.getElementById('page-content');
        
        if (!titleInput || !contentInput) return;
        
        var title = titleInput.value.trim();
        var content = contentInput.value.trim();
        
        if (!title || !content) {
          alert('제목과 내용을 입력해주세요.');
          return;
        }

        // 미리보기 창 열기
        var previewWindow = window.open('', 'storyPreview', 'width=600,height=800,scrollbars=yes');
        if (!previewWindow) return;
        
        var backgroundImageInput = document.getElementById('background-image');
        var backgroundImage = backgroundImageInput ? backgroundImageInput.value : '';
        
        var previewHtml = '<!DOCTYPE html>' +
          '<html lang="ko">' +
          '<head>' +
            '<meta charset="UTF-8">' +
            '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
            '<title>스토리 미리보기</title>' +
            '<script src="https://cdn.tailwindcss.com"></script>' +
            '<link href="https://cdn.jsdelivr.net/npm/remixicon@3.5.0/fonts/remixicon.css" rel="stylesheet">' +
          '</head>' +
          '<body class="bg-gray-100">' +
            '<div class="max-w-2xl mx-auto bg-white min-h-screen">' +
              (backgroundImage ? 
                '<div class="h-32 bg-cover bg-center relative" style="background-image: url(' + backgroundImage + ')">' +
                  '<div class="absolute inset-0 bg-black/40"></div>' +
                  '<div class="absolute bottom-4 left-4">' +
                    '<h2 class="text-xl font-bold text-white">' + title + '</h2>' +
                  '</div>' +
                '</div>' :
                '<div class="p-6 border-b">' +
                  '<h2 class="text-xl font-bold">' + title + '</h2>' +
                '</div>'
              ) +
              '<div class="p-6">' +
                '<div class="bg-gray-50 rounded-lg p-4 mb-6">' +
                  '<p class="text-gray-800 leading-relaxed whitespace-pre-wrap">' + content + '</p>' +
                '</div>' +
                '<div class="space-y-3">' +
                  '<h3 class="font-semibold text-gray-800 mb-3">선택지를 골라주세요:</h3>';
        
        for (var i = 0; i < currentChoices.length; i++) {
          var choice = currentChoices[i];
          previewHtml += '<div class="p-4 border border-gray-200 rounded-lg bg-blue-50">' +
            '<p class="font-medium text-gray-800 mb-1">' + (i + 1) + '. ' + (choice.choice_text || '(선택지 텍스트 없음)') + '</p>';
          
          // 보상 표시
          if (choice.reward_type !== 'none') {
            var rewardText = '';
            switch (choice.reward_type) {
              case 'currency': rewardText = '💰 ' + choice.reward_currency_amount + ' G'; break;
              case 'item': rewardText = '🎁 아이템 x' + choice.reward_item_quantity; break;
              case 'skill': rewardText = '⭐ 스킬 경험치 +' + choice.reward_skill_experience; break;
            }
            previewHtml += '<p class="text-sm text-green-600">보상: ' + rewardText + '</p>';
          }
          
          // 조건 표시
          if (choice.condition_type !== 'none') {
            var conditionText = '';
            switch (choice.condition_type) {
              case 'level': conditionText = '레벨 ' + choice.condition_value + ' 이상'; break;
              case 'currency': conditionText = choice.condition_value + ' G 이상'; break;
              case 'item': conditionText = '특정 아이템 ' + choice.condition_item_quantity + '개 필요'; break;
            }
            previewHtml += '<p class="text-sm text-orange-600">조건: ' + conditionText + '</p>';
          }

          // 소비 아이템 표시
          if (choice.consume_item_id) {
            previewHtml += '<p class="text-sm text-red-600">소비: 아이템 ' + choice.consume_item_quantity + '개</p>';
          }
          
          previewHtml += '</div>';
        }
        
        previewHtml += '</div>' +
              '</div>' +
            '</div>' +
          '</body>' +
          '</html>';
        
        previewWindow.document.write(previewHtml);
        previewWindow.document.close();
      } catch (error) {
        console.error('미리보기 오류:', error);
      }
    }

    function saveStory() {
      try {
        var titleInput = document.getElementById('page-title');
        var contentInput = document.getElementById('page-content');
        
        if (!titleInput || !contentInput) return;
        
        var title = titleInput.value.trim();
        var content = contentInput.value.trim();
        
        if (!title) {
          alert('페이지 제목을 입력해주세요.');
          return;
        }
        
        if (!content) {
          alert('스토리 내용을 입력해주세요.');
          return;
        }

        if (content.length > 2000) {
          alert('스토리 내용이 너무 깁니다. (최대 2000자)');
          return;
        }

        // 선택지 검증
        for (var i = 0; i < currentChoices.length; i++) {
          var choice = currentChoices[i];
          if (!choice.choice_text.trim()) {
            alert('선택지 ' + (i + 1) + '의 텍스트를 입력해주세요.');
            return;
          }
        }

        // 저장 로직
        var backgroundImageInput = document.getElementById('background-image');
        var displayOrderInput = document.getElementById('display-order');
        var isStartPageInput = document.getElementById('is-start-page');
        var isActiveInput = document.getElementById('is-active');
        
        var storyData = {
          title: title,
          content: content,
          background_image: backgroundImageInput ? (backgroundImageInput.value.trim() || null) : null,
          display_order: displayOrderInput ? (parseInt(displayOrderInput.value) || 1) : 1,
          is_start_page: isStartPageInput ? isStartPageInput.checked : false,
          is_active: isActiveInput ? isActiveInput.checked : true,
          choices: currentChoices.filter(function(choice) { return choice.choice_text.trim(); })
        };

        console.log('저장할 스토리 데이터:', storyData);

        // 실제 저장 처리는 부모 창에서 처리
        if (window.opener && window.opener.handleStoryCreation) {
          console.log('부모 창 함수 호출 중...');
          window.opener.handleStoryCreation(storyData);
          window.close();
        } else {
          console.error('부모 창 연결 실패');
          alert('저장에 실패했습니다. 창을 닫고 다시 시도해주세요.');
        }
      } catch (error) {
        console.error('저장 오류:', error);
        alert('저장 중 오류가 발생했습니다: ' + error.message);
      }
    }

    function closeWindow() {
      try {
        if (hasUnsavedChanges()) {
          if (confirm('저장하지 않은 변경사항이 있습니다. 정말 닫으시겠습니까?')) {
            window.close();
          }
        } else {
          window.close();
        }
      } catch (error) {
        console.error('창 닫기 오류:', error);
        window.close();
      }
    }

    function hasUnsavedChanges() {
      try {
        var titleInput = document.getElementById('page-title');
        var contentInput = document.getElementById('page-content');
        
        var title = titleInput ? titleInput.value.trim() : '';
        var content = contentInput ? contentInput.value.trim() : '';
        
        return title || content || currentChoices.some(function(choice) { return choice.choice_text.trim(); });
      } catch (error) {
        console.error('변경사항 확인 오류:', error);
        return false;
      }
    }

    function loadRoomData() {
      try {
        // 부모 창에서 데이터 가져오기
        if (window.opener && window.opener.getRoomDataForStoryCreator) {
          console.log('부모 창에서 방 데이터 로드 중...');
          var data = window.opener.getRoomDataForStoryCreator();
          roomItems = data.items || [];
          roomSkills = data.skills || [];
          existingPages = data.pages || [];
          
          console.log('방 데이터 로드 완료:', { roomItems: roomItems, roomSkills: roomSkills, existingPages: existingPages });
          
          // 기존 페이지 목록을 다음 페이지 선택에 추가
          updateNextPageOptions();
        } else {
          console.warn('부모 창 데이터 로드 함수를 찾을 수 없습니다');
        }
      } catch (error) {
        console.error('방 데이터 로드 실패:', error);
      }
    }

    function updateNextPageOptions() {
      try {
        // 모든 선택지의 다음 페이지 옵션 업데이트
        for (var i = 0; i < currentChoices.length; i++) {
          var choice = currentChoices[i];
          var selects = document.querySelectorAll('select[onchange*="next_page_id"][onchange*="' + choice.id + '"]');
          for (var j = 0; j < selects.length; j++) {
            var select = selects[j];
            var currentValue = select.value;
            var optionsHtml = '<option value="">스토리 종료</option>';
            for (var k = 0; k < existingPages.length; k++) {
              var page = existingPages[k];
              var selected = currentValue === page.id ? ' selected' : '';
              optionsHtml += '<option value="' + page.id + '"' + selected + '>' + page.title + '</option>';
            }
            select.innerHTML = optionsHtml;
          }
        }
      } catch (error) {
        console.error('다음 페이지 옵션 업데이트 오류:', error);
      }
    }
  </script>
</body>
</html>`;

  storyWindow.document.write(htmlContent);
  storyWindow.document.close();
};
