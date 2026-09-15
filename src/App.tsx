import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { CepaProvider } from './context/CepaContext'
import { FeedProvider } from './context/FeedContext'
import { PharmacyProvider } from './context/PharmacyContext'
import { PurchasesProvider } from './context/PurchasesContext'
import { SalesProvider } from './context/SalesContext'
import { ThemeProvider } from './context/ThemeContext'
import CepaPage from './pages/CepaPage'
import EngordePage from './pages/EngordePage'
import FeedPage from './pages/FeedPage'
import PharmacyPage from './pages/PharmacyPage'
import SalesPage from './pages/SalesPage'
import SettingsPage from './pages/SettingsPage'

export default function App() {
  return (
    <ThemeProvider>
      <PharmacyProvider>
        <FeedProvider>
          <CepaProvider>
            <SalesProvider>
              <PurchasesProvider>
              <BrowserRouter>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/" element={<PharmacyPage />} />
                    <Route path="/cepa" element={<CepaPage />} />
                    <Route path="/engorde" element={<EngordePage />} />
                    <Route path="/ventas" element={<SalesPage />} />
                    <Route path="/alimento" element={<FeedPage />} />
                    <Route path="/ajustes" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </BrowserRouter>
              </PurchasesProvider>
            </SalesProvider>
          </CepaProvider>
        </FeedProvider>
      </PharmacyProvider>
    </ThemeProvider>
  )
}
