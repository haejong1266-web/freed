
import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';

const HomePage = lazy(() => import('../pages/home/page'));
const RoomsPage = lazy(() => import('../pages/rooms/page'));
const RoomPage = lazy(() => import('../pages/room/page'));
const AdminPage = lazy(() => import('../pages/admin/page'));
const StoryManagerPage = lazy(() => import('../pages/story-manager/page'));
const NotFoundPage = lazy(() => import('../pages/NotFound'));

const LoadingSpinner = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
  </div>
);

const routes: RouteObject[] = [
  {
    path: '/',
    element: <Suspense fallback={<LoadingSpinner />}><RoomsPage /></Suspense>,
  },
  {
    path: '/home',
    element: <Suspense fallback={<LoadingSpinner />}><HomePage /></Suspense>,
  },
  {
    path: '/default-room',
    element: <Suspense fallback={<LoadingSpinner />}><RoomPage /></Suspense>,
  },
  {
    path: '/room/:roomId',
    element: <Suspense fallback={<LoadingSpinner />}><RoomPage /></Suspense>,
  },
  {
    path: '/room/:roomId/story-manager',
    element: <Suspense fallback={<LoadingSpinner />}><StoryManagerPage /></Suspense>,
  },
  {
    path: '/admin',
    element: <Suspense fallback={<LoadingSpinner />}><AdminPage /></Suspense>,
  },
  {
    path: '*',
    element: <Suspense fallback={<LoadingSpinner />}><NotFoundPage /></Suspense>,
  },
];

export default routes;
