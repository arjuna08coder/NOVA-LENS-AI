import { Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import AnalyzePage from './pages/AnalyzePage'
import VerdictPage from './pages/VerdictPage'
import FamilyAlertPage from './pages/FamilyAlertPage'
import HistoryPage from './pages/HistoryPage'
import LoginPage from './pages/LoginPage'
import DatasetPage from './pages/DatasetPage'
import HelpPage from './pages/HelpPage'
import PracticePage from './pages/PracticePage'

export default function App() {
  return (
    <AppProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/analyze" element={<AnalyzePage />} />
          <Route path="/verdict" element={<VerdictPage />} />
          <Route path="/family-alert" element={<FamilyAlertPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dataset" element={<DatasetPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </AppProvider>
  )
}
