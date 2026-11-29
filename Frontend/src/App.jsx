import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ComplaintProvider } from './context/ComplaintContext'
import { NotificationProvider } from './context/NotificationContext'
import AdminLayout from './layouts/AdminLayout'
import StudentLayout from './layouts/StudentLayout'
import AdminComplaintDetailsPage from './pages/admin/AdminComplaintDetailsPage'
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import SignupPage from './pages/SignupPage'
import StudentDashboardPage from './pages/student/StudentDashboardPage'
import ComplaintDetailsPage from './pages/student/ComplaintDetailsPage'
import StudentComplaintsPage from './pages/student/StudentComplaintsPage'
import SubmitComplaintPage from './pages/student/SubmitComplaintPage'
import NotificationsPage from './pages/student/NotificationsPage'
import ProfilePage from './pages/student/ProfilePage'
import StaffLayout, { SupervisorLayout } from './layouts/StaffLayout'
import StaffDashboardPage from './pages/staff/StaffDashboardPage'
import StaffComplaintDetailsPage from './pages/staff/StaffComplaintDetailsPage'
import StaffNotificationsPage from './pages/staff/StaffNotificationsPage'
import AdminStaffPage from './pages/admin/AdminStaffPage'
import SupervisorDashboardPage from './pages/supervisor/SupervisorDashboardPage'
import SupervisorComplaintDetailsPage from './pages/supervisor/SupervisorComplaintDetailsPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <ComplaintProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/student" element={<StudentLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<StudentDashboardPage />} />
                <Route path="complaints" element={<StudentComplaintsPage />} />
                <Route path="complaints/new" element={<SubmitComplaintPage />} />
                <Route path="complaints/:complaintId" element={<ComplaintDetailsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<AdminDashboardPage />} />
                <Route path="complaints" element={<AdminComplaintsPage />} />
                <Route path="complaints/detail/:complaintId" element={<AdminComplaintDetailsPage />} />
                <Route path="complaints/:status" element={<AdminComplaintsPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="staff" element={<AdminStaffPage />} />
              </Route>

              <Route path="/staff" element={<StaffLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<StaffDashboardPage />} />
                <Route path="complaints/:complaintId" element={<StaffComplaintDetailsPage />} />
                <Route path="notifications" element={<StaffNotificationsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              <Route path="/supervisor" element={<SupervisorLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<SupervisorDashboardPage />} />
                <Route path="complaints/:complaintId" element={<SupervisorComplaintDetailsPage />} />
                <Route path="notifications" element={<StaffNotificationsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ComplaintProvider>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
