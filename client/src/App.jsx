import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AnalysisPage } from './pages/AnalysisPage.jsx';
import { StaffOnly, ReportsPage, StatsPage, UsersPage } from './pages/AdminPages.jsx';
import { ArchivePage } from './pages/ArchivePage.jsx';
import { ClubDetailPage } from './pages/ClubDetailPage.jsx';
import { ClubsPage } from './pages/ClubsPage.jsx';
import { FriendsPage } from './pages/FriendsPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { JoinChallengePage } from './pages/JoinChallengePage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { LiveGamePage } from './pages/LiveGamePage.jsx';
import { LocalPlayPage } from './pages/LocalPlayPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { PlayComputerPage } from './pages/PlayComputerPage.jsx';
import { PlayCoachPage } from './pages/PlayCoachPage.jsx';
import { PlayLandingPage } from './pages/PlayLandingPage.jsx';
import { PlayPage } from './pages/PlayPage.jsx';
import { VariantsPage } from './pages/VariantsPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { PuzzleLevelsPage } from './pages/PuzzleLevelsPage.jsx';
import { PuzzleDailySetPage } from './pages/PuzzleDailySetPage.jsx';
import { PuzzleRushPage } from './pages/PuzzleRushPage.jsx';
import { PuzzleCustomPage } from './pages/PuzzleCustomPage.jsx';
import { CoursesPage, CourseDetailPage } from './pages/CoursesPage.jsx';
import { LessonsPage } from './pages/LessonsPage.jsx';
import { LessonDetailPage } from './pages/LessonDetailPage.jsx';
import { OpeningsPage } from './pages/OpeningsPage.jsx';
import { PuzzlesPage } from './pages/PuzzlesPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ReplayPage } from './pages/ReplayPage.jsx';
import { GameReviewPage } from './pages/GameReviewPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { IllegalMoveToast } from './components/chess/IllegalMoveToast.jsx';

export function App() {
  return (
    <AuthProvider>
      <IllegalMoveToast />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<Layout />}>
          <Route
            path="/home"
            element={
              <ProtectedRoute>
                <HomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/play"
            element={
              <ProtectedRoute>
                <PlayLandingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/play/online"
            element={
              <ProtectedRoute>
                <PlayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/play/computer"
            element={
              <ProtectedRoute>
                <PlayComputerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/play/coach"
            element={
              <ProtectedRoute>
                <PlayCoachPage />
              </ProtectedRoute>
            }
          />
          <Route path="/play/local" element={<LocalPlayPage />} />
          <Route path="/variants" element={<ProtectedRoute><VariantsPage /></ProtectedRoute>} />
          <Route path="/game/:id" element={<LiveGamePage />} />
          <Route path="/game/:id/replay" element={<ReplayPage />} />
          <Route path="/game/:id/review" element={<GameReviewPage />} />
          <Route path="/games/archive" element={<ArchivePage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/puzzles" element={<PuzzleLevelsPage />} />
          <Route path="/puzzles/daily" element={<PuzzleDailySetPage />} />
          <Route path="/puzzles/rush" element={<PuzzleRushPage />} />
          <Route path="/puzzles/custom" element={<PuzzleCustomPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/courses/:id" element={<CourseDetailPage />} />
          <Route path="/learn" element={<LessonsPage />} />
          <Route path="/learn/:id" element={<LessonDetailPage />} />
          <Route path="/learn/openings" element={<OpeningsPage />} />
          <Route path="/watch/videos" element={<LessonsPage />} />
          <Route path="/watch/videos/:id" element={<LessonDetailPage />} />
          <Route path="/puzzles/rated" element={<PuzzlesPage mode="rated" />} />
          <Route path="/clubs" element={<ClubsPage />} />
          <Route path="/club/:slug" element={<ClubDetailPage />} />
          <Route path="/analysis" element={<AnalysisPage />} />
          <Route path="/admin/reports" element={<StaffOnly><ReportsPage /></StaffOnly>} />
          <Route path="/admin/stats" element={<StaffOnly admin><StatsPage /></StaffOnly>} />
          <Route path="/admin/users" element={<StaffOnly admin><UsersPage /></StaffOnly>} />
          <Route
            path="/friends"
            element={
              <ProtectedRoute>
                <FriendsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/join/:token"
            element={
              <ProtectedRoute>
                <JoinChallengePage />
              </ProtectedRoute>
            }
          />
          <Route path="/member/:username" element={<ProfilePage />} />
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
