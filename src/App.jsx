import React, { useState, useEffect, Suspense, lazy } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import HomeView from './views/HomeView';
import AiCopilotModal from './components/AiCopilotModal';
import LoginView from './views/LoginView';
import { TAHUN_AKTIF_DEFAULT } from './data/dataTahun';

// Halaman selain Home dimuat saat dibuka agar muatan awal kecil (peta dan grafik cukup besar)
const PetaAdministrasiView = lazy(() => import('./views/PetaAdministrasiView'));
const DataStrategisView = lazy(() => import('./views/DataStrategisView'));
const ApbdView = lazy(() => import('./views/ApbdView'));
const Emergency112View = lazy(() => import('./views/Emergency112View'));
const PemantauanBeritaView = lazy(() => import('./views/PemantauanBeritaView'));
const ProfilDaerahView = lazy(() => import('./views/ProfilDaerahView'));
const SektoralView = lazy(() => import('./views/SektoralView'));
const TpidView = lazy(() => import('./views/TpidView'));
const Misi1View = lazy(() => import('./views/Misi1View'));
const Misi2View = lazy(() => import('./views/Misi2View'));
const Misi3View = lazy(() => import('./views/Misi3View'));
const Misi4View = lazy(() => import('./views/Misi4View'));

const PageFallback = () => (
  <div className="py-24 text-center text-sm text-slate-500 dark:text-slate-400" role="status">
    Memuat halaman…
  </div>
);

// true bila layar selebar tablet lanskap (>=1024px): sidebar tampil sebagai rail
function useIsLandscapeTablet() {
  const query = '(min-width: 1024px)';
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return matches;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [darkMode, setDarkMode] = useState(true);
  const [activeYear, setActiveYear] = useState(TAHUN_AKTIF_DEFAULT);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const isRail = useIsLandscapeTablet();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Home memakai tata letak satu layar di monitor besar; halaman lain tetap bisa di-scroll
  const isHomeTab = activeTab === 'home';
  // Status sesi dari server: 'checking' | 'in' | 'out'
  const [authState, setAuthState] = useState('checking');
  const [currentUser, setCurrentUser] = useState(null);

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setAuthState('in');
  };

  const endSession = () => {
    setCurrentUser(null);
    setAuthState('out');
    setIsAiOpen(false);
    setActiveTab('home');
  };

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' }).catch(() => {});
    endSession();
  };

  // Cek sesi ke server saat aplikasi dibuka (cookie HttpOnly, tidak terbaca JavaScript)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/session')
      .then((res) => (res.ok ? res.json() : { user: null }))
      .catch(() => ({ user: null }))
      .then(({ user }) => {
        if (cancelled) return;
        setCurrentUser(user);
        setAuthState(user ? 'in' : 'out');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  }, [darkMode]);

  // Memutar tablet (melewati 1024px): tutup laci agar tidak menutupi isi
  useEffect(() => {
    setSidebarOpen(false);
  }, [isRail]);

  const renderActiveView = () => {
    switch (activeTab) {
      case 'home':
        return <HomeView onNavigate={setActiveTab} onOpenAiCopilot={() => setIsAiOpen(true)} darkMode={darkMode} activeYear={activeYear} />;
      case 'peta':
        return <PetaAdministrasiView darkMode={darkMode} />;
      case 'misi-1':
        return <Misi1View darkMode={darkMode} onNavigate={setActiveTab} />;
      case 'misi-2':
        return <Misi2View darkMode={darkMode} onNavigate={setActiveTab} />;
      case 'misi-3':
        return <Misi3View darkMode={darkMode} onNavigate={setActiveTab} />;
      case 'misi-4':
        return <Misi4View darkMode={darkMode} onNavigate={setActiveTab} />;
      case 'misi-bupati':
      case 'strategis':
        return (
          <DataStrategisView
            darkMode={darkMode}
            currentUser={currentUser}
            onUnauthorized={endSession}
          />
        );
      case 'tpid-harga':
      case 'tpid-inflasi':
        return <TpidView activeSubView={activeTab} darkMode={darkMode} />;
      case 'apbd-ringkasan':
      case 'apbd-belanja':
      case 'apbd-pendapatan':
        return <ApbdView activeSubView={activeTab} activeYear={activeYear} />;
      case '112':
        return <Emergency112View />;
      case 'berita':
        return <PemantauanBeritaView onUnauthorized={endSession} />;
      case 'profil':
        return <ProfilDaerahView />;
      case 'sektoral':
        return <SektoralView />;
      default:
        return <HomeView onNavigate={setActiveTab} onOpenAiCopilot={() => setIsAiOpen(true)} darkMode={darkMode} activeYear={activeYear} />;
    }
  };

  if (authState === 'checking') {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-sm" role="status">
        Memeriksa sesi…
      </div>
    );
  }

  if (authState === 'out') {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className={`h-screen overflow-hidden ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-800'} font-sans flex flex-col`}>
      
      {/* Top Navbar */}
      <Navbar 
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        activeYear={activeYear}
        setActiveYear={setActiveYear}
        onOpenAiCopilot={() => setIsAiOpen(true)}
        toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        sidebarOpen={sidebarOpen}
        onGoHome={() => setActiveTab('home')}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Body Layout */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Sidebar Navigation */}
        <Sidebar 
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          isRail={isRail}
        />

        {/* Dynamic Content View Area: selalu bisa di-scroll (tablet) */}
        <main className={`flex-1 min-w-0 overflow-y-auto p-3 sm:p-4 lg:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] ${isHomeTab ? 'wall:overflow-hidden wall:p-4' : ''}`}>
          <div className={`max-w-[1400px] mx-auto w-full ${isHomeTab ? 'wall:max-w-none wall:h-full' : ''}`}>
            <Suspense fallback={<PageFallback />}>
              {renderActiveView()}
            </Suspense>
          </div>
        </main>

      </div>

      {/* AI Copilot Modal */}
      <AiCopilotModal 
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        onUnauthorized={endSession}
      />

    </div>
  );
}
