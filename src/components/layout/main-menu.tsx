import {
  BookCopy,
  BookOpen,
  BarChart3,
  Component,
  FileDown,
  FlaskConical,
  Folders,
  Gamepad2Icon,
  LucideLayoutGrid,
  MegaphoneIcon,
  ShoppingCartIcon,
  Smartphone,
  Sparkles,
  ToggleRight,
  UsersIcon,
} from 'lucide-react';
import React from 'react';
import Menu, { IMenu } from './nav';

const overviewMenu: IMenu[] = [
  {
    id: 'dashboard',
    name: '대시보드',
    icon: <LucideLayoutGrid className='w-4 h-4' />,
    link: { path: '/dashboard/analytics' },
  },
  {
    id: 'dashboard-questions',
    name: '질문 대시보드',
    icon: <BookOpen className='w-4 h-4' />,
    link: { path: '/dashboard/questions' },
  },
  {
    id: 'stats-query',
    name: '조건별 통계',
    icon: <BarChart3 className='w-4 h-4' />,
    link: { path: '/stats' },
  },
];

const managementMenu: IMenu[] = [
  {
    id: 'users',
    name: '유저 및 공간 관리',
    icon: <UsersIcon className='w-4 h-4' />,
    submenu: [
      {
        id: 'user-list',
        name: '유저 관리',
        link: { path: '/user/list' },
      },
      {
        id: 'space-list',
        name: '공간 관리',
        link: { path: '/space/list' },
      },
    ],
  },
  {
    id: 'template',
    name: '템플릿 관리',
    icon: <Component className='w-4 h-4' />,
    submenu: [
      { id: 'card', name: '카드 템플릿', link: { path: '/template/card' } },
      { id: 'interior', name: '가구 템플릿', link: { path: '/template/interior' } },
      { id: 'room', name: '방 템플릿', link: { path: '/template/room' } },
      { id: 'pet-custom', name: '펫 커스텀', link: { path: '/template/custom' } },
      { id: 'pet-bubble', name: '펫 말풍선', link: { path: '/template/bubble' } },
      { id: 'exp', name: '펫 경험치', link: { path: '/template/exp' } },
      { id: 'snack', name: '펫 간식', link: { path: '/template/snack' } },
    ],
  },
  {
    id: 'product',
    name: '상품 관리',
    icon: <ShoppingCartIcon className='w-4 h-4' />,
    submenu: [
      { id: 'iap-purchase', name: '인앱 결제 관리', link: { path: '/product/purchase' } },
      { id: 'coupon', name: '쿠폰 관리', link: { path: '/product/coupon' } },
    ],
  },
  {
    id: 'game',
    name: '게임 관리',
    icon: <Gamepad2Icon className='w-4 h-4' />,
    submenu: [
      { id: 'game-list', name: '게임 관리', link: { path: '/game/list' } },
      { id: 'game-ranking-list', name: '게임 랭킹', link: { path: '/game/ranking/list' } },
      { id: 'game-reward-list', name: '게임 보상', link: { path: '/game/reward/list' } },
      { id: 'game-reward-policy-list', name: '보상 정책', link: { path: '/game/reward-policy/list' } },
    ],
  },
];

const contentMenu: IMenu[] = [
  {
    id: 'marketing',
    name: '마케팅 관리',
    icon: <MegaphoneIcon className='w-4 h-4' />,
    submenu: [
      { id: 'banner', name: '배너 관리', link: { path: '/marketing/banner' } },
      { id: 'push', name: '푸시 관리', link: { path: '/marketing/push/list' } },
    ],
  },
  {
    id: 'square-library',
    name: '라이브러리 관리',
    icon: <BookOpen className='w-4 h-4' />,
    submenu: [
      { id: 'info', name: '소식 관리', link: { path: '/square-library/info' } },
      { id: 'article', name: '아티클 관리', link: { path: '/square-library/article' } },
    ],
  },
  {
    id: 'special-question',
    name: '스페셜 질문',
    icon: <Sparkles className='w-4 h-4' />,
    link: { path: '/special-question' },
  },
];

const systemMenu: IMenu[] = [
  {
    id: 'resource',
    name: '리소스 관리',
    icon: <Folders className='w-4 h-4' />,
    submenu: [
      { id: 'assets', name: '이미지 관리', link: { path: '/resource/assets' } },
      { id: 'locales', name: '다국어 관리', link: { path: '/resource/locales' } },
    ],
  },
  {
    id: 'app-version',
    name: '앱 버전 관리',
    icon: <Smartphone className='w-4 h-4' />,
    link: { path: '/app-version' },
  },
  {
    id: 'feature-flags',
    name: '앱 기능 관리',
    icon: <ToggleRight className='w-4 h-4' />,
    link: { path: '/feature-flags' },
  },
  {
    id: 'sandbox-testers',
    name: '샌드박스 테스터',
    icon: <FlaskConical className='w-4 h-4' />,
    link: { path: '/sandbox-testers' },
  },
  {
    id: 'pdf-export',
    name: 'PDF 내보내기 관리',
    icon: <FileDown className='w-4 h-4' />,
    link: { path: '/pdf-export' },
  },
  {
    id: 'book-order',
    name: '책 제작 발주',
    icon: <BookOpen className='w-4 h-4' />,
    link: { path: '/book-order' },
  },
  {
    id: 'sample-books',
    name: '샘플 책',
    icon: <BookCopy className='w-4 h-4' />,
    link: { path: '/sample-books' },
  },
];

// 커맨드 팔레트 등 외부에서 메뉴 트리를 소비할 수 있도록 export
export const allAdminMenus: IMenu[] = [...overviewMenu, ...managementMenu, ...contentMenu, ...systemMenu];

const MainMenu = () => {
  return (
    <nav className='pb-2'>
      <Menu data={overviewMenu} label='개요' />
      <Menu data={managementMenu} label='관리' />
      <Menu data={contentMenu} label='콘텐츠' />
      <Menu data={systemMenu} label='시스템' />
    </nav>
  );
};

export default React.memo(MainMenu);
