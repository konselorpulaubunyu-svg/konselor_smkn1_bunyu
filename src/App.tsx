/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  AlertTriangle, 
  Users, 
  Database,
  BookOpen,
  Building,
  Menu,
  X,
  LogIn,
  LogOut,
  User as UserIcon,
  Loader2,
  Eye,
  EyeOff,
  ChevronRight,
  ShieldCheck,
  Home
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Dashboard from './components/Dashboard';
import DataSiswa from './components/DataSiswa';
import Pelanggaran from './components/Pelanggaran';
import Bimbingan from './components/Bimbingan';
import BankData from './components/BankData';
import TataTertib from './components/TataTertib';
import SchoolProfile from './components/SchoolProfile';
import BackupRestore from './components/BackupRestore';
import MenuUtama from './components/MenuUtama';
import { useFirebase } from './contexts/FirebaseContext';

export default function App() {
  const { user, loading, signIn, signUp, resetPassword, signOut, availableUsers } = useFirebase();
  const [currentView, setCurrentView] = useState('welcome');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isAuthAttempt, setIsAuthAttempt] = useState(false);

  // Authentication states
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [recoveryPin, setRecoveryPin] = useState('');

  // Visibility states
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const passwordRef = useRef<HTMLInputElement>(null);

  const handleQuickLogin = (selectedUsername: string) => {
    setUsername(selectedUsername);
    setLoginError(null);
    // Focus password field after selection
    setTimeout(() => {
      passwordRef.current?.focus();
    }, 100);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (authMode === 'reset') {
      if (!username || !recoveryPin || !password) {
        setLoginError('Harap isi kriteria pemulihan.');
        return;
      }
    } else if (!username || !password || (authMode === 'register' && (!fullName || !recoveryPin))) {
      setLoginError('Harap isi semua bidang.');
      return;
    }

    setLoginError(null);
    setIsLoggingIn(true);
    try {
      if (authMode === 'login') {
        await signIn(username, password);
      } else if (authMode === 'register') {
        await signUp(username, password, fullName, recoveryPin);
      } else {
        await resetPassword(username, recoveryPin, password);
        setAuthMode('login');
        alert('Password berhasil diatur ulang. Silakan login kembali.');
      }
    } catch (error: any) {
      setLoginError(error.message || 'Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const APP_VERSION = "1.0.7"; 

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600 font-bold">Menyiapkan Sistem...</p>
        </div>
      </div>
    );
  }

  if (!user && isAuthAttempt) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-8 text-center relative">
          <button 
            onClick={() => setIsAuthAttempt(false)}
            className="absolute top-4 right-4 p-2 bg-slate-50 text-slate-400 hover:text-red-500 rounded-xl transition-all active:scale-95 group"
            title="Kembali ke Landing Page"
          >
            <X size={20} className="group-hover:rotate-90 transition-transform" />
          </button>
          <div className="bg-blue-50 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <LayoutDashboard className="text-blue-600" size={40} />
          </div>
          <h1 className="text-2xl font-black text-slate-900 mb-2 uppercase">
            {authMode === 'login' ? 'LOGIN KONSELOR' : authMode === 'register' ? 'PENDAFTARAN KONSELOR' : 'RESET PASSWORD'}
          </h1>
          <p className="text-slate-500 mb-4 font-medium">Sistem Administrasi Guru BK SMK Negeri 1 Bunyu</p>
          
          {authMode === 'login' && availableUsers.length > 0 && (
            <div className="mb-8">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Klik nama untuk masuk cepat:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {availableUsers.map((u) => (
                  <button
                    key={u.username}
                    type="button"
                    onClick={() => handleQuickLogin(u.username)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                      username === u.username 
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-105' 
                        : 'bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-100'
                    }`}
                  >
                    {u.fullName || u.username}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {loginError && (
            <div className={`mb-4 p-3 border text-sm font-bold rounded-xl ${loginError.includes('berhasil') ? 'bg-green-50 border-green-100 text-green-600' : 'bg-red-50 border-red-100 text-red-600'}`}>
              {loginError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4 text-left">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">Nama Lengkap</label>
                <input 
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Guru BK S.Pd"
                  className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:bg-white outline-none transition-all font-bold text-slate-700"
                  required
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">Username</label>
              <input 
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.trim())}
                placeholder="Masukkan username"
                className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:bg-white outline-none transition-all font-bold text-slate-700"
                required
              />
            </div>
            
            {(authMode === 'register' || authMode === 'reset') && (
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">PIN Pemulihan (6 Digit)</label>
                <div className="relative">
                  <input 
                    type={showPin ? "text" : "password"}
                    maxLength={6}
                    value={recoveryPin}
                    onChange={(e) => setRecoveryPin(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Contoh: 123456"
                    className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:bg-white outline-none transition-all font-bold text-slate-700 pr-12"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    {showPin ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">
                {authMode === 'reset' ? 'Password Baru' : 'Password'}
              </label>
              <div className="relative">
                <input 
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === 'reset' ? 'Masukkan password baru' : 'Masukkan password'}
                  className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 focus:bg-white outline-none transition-all font-bold text-slate-700 pr-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {authMode === 'login' && (
              <div className="text-right">
                <button 
                  type="button"
                  onClick={() => {
                    setAuthMode('reset');
                    setLoginError(null);
                  }}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Lupa Password?
                </button>
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoggingIn}
              className="w-full flex items-center justify-center space-x-3 px-6 py-4 bg-blue-600 text-white font-black rounded-2xl hover:bg-blue-700 transition-all active:scale-95 group disabled:opacity-50 mt-6 shadow-lg shadow-blue-200"
            >
              {isLoggingIn ? (
                <Loader2 className="animate-spin" size={24} />
              ) : (
                <LogIn size={24} />
              )}
              <span>
                {isLoggingIn 
                  ? 'MEMPROSES...' 
                  : (authMode === 'login' 
                    ? 'MASUK KE SISTEM' 
                    : authMode === 'register' 
                      ? 'DAFTAR SEKARANG' 
                      : 'RESET PASSWORD')}
              </span>
            </button>
          </form>
          
          <div className="mt-8 pt-8 border-t border-slate-100">
            <p className="text-sm text-slate-500 font-medium">
              {authMode === 'login' ? 'Belum punya akun?' : 'Atau kembali ke?'}
            </p>
            <button 
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setLoginError(null);
              }}
              className="mt-2 text-blue-600 font-black hover:underline"
            >
              {authMode === 'login' ? 'BUAT AKUN BARU' : 'HALAMAN LOGIN'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navigation = [
    { name: 'Dashboard', id: 'welcome', icon: Home },
    ...(user ? [
      { name: 'Data Siswa', id: 'data-siswa', icon: Database },
      { name: 'Pelanggaran', id: 'pelanggaran', icon: AlertTriangle },
      { name: 'Bimbingan', id: 'bimbingan', icon: Users },
      { name: 'Bank Data', id: 'bank-data', icon: Database },
    ] : []),
    { name: 'Tata Tertib', id: 'tata-tertib', icon: BookOpen },
    ...(user ? [
      { name: 'Manajemen Data', id: 'backup-restore', icon: ShieldCheck },
    ] : []),
    { name: 'Profil Sekolah', id: 'school-profile', icon: Building },
  ];

  const renderContent = () => {
    const commonProps = { onNavigate: setCurrentView };
    const authProps = { onLogin: () => setIsAuthAttempt(true), isLoggedIn: !!user };

    switch (currentView) {
      case 'welcome':
        return <Dashboard {...commonProps} {...authProps} />;
      case 'menu':
        return <MenuUtama onNavigate={setCurrentView} />;
      case 'data-siswa':
        return <DataSiswa onNavigate={setCurrentView} />;
      case 'pelanggaran':
        return <Pelanggaran onNavigate={setCurrentView} />;
      case 'bimbingan':
        return <Bimbingan onNavigate={setCurrentView} />;
      case 'bank-data':
        return <BankData onNavigate={setCurrentView} />;
      case 'tata-tertib':
        return <TataTertib onNavigate={setCurrentView} />;
      case 'backup-restore':
        return <BackupRestore onNavigate={setCurrentView} />;
      case 'school-profile':
        return <SchoolProfile onNavigate={setCurrentView} />;
      default:
        return <Dashboard {...commonProps} {...authProps} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-[60] bg-[#0F172A] text-white shadow-2xl overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 to-transparent pointer-events-none"></div>
        <div className="max-w-7xl mx-auto px-4 h-16 md:h-20 flex items-center justify-between relative z-10">
          <div className="flex items-center space-x-2">
            <button 
              className="md:hidden p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl transition-all active:scale-90"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              {isSidebarOpen ? <X size={22} strokeWidth={2.5} /> : <Menu size={22} strokeWidth={2.5} />}
            </button>
            <div 
              className="flex items-center space-x-3 cursor-pointer group" 
              onClick={() => setCurrentView('menu')}
            >
              <div className="bg-blue-600 p-2 rounded-xl group-hover:scale-110 transition-transform shadow-lg shadow-blue-600/20">
                <LayoutDashboard className="text-white" size={20} />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black tracking-tighter uppercase italic leading-none text-white">ADMIN BK</h1>
                <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest hidden md:block">SMK Negeri 1 Bunyu</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2 md:space-x-6">
            {!isOnline && (
              <div className="hidden sm:flex items-center bg-amber-500/20 text-amber-400 px-3 py-1.5 rounded-full text-[10px] font-black border border-amber-500/30 animate-pulse">
                <div className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-2"></div>
                OFFLINE
              </div>
            )}
            
            {user ? (
              <div className="hidden lg:flex items-center space-x-3 bg-white/5 px-4 py-2 rounded-2xl border border-white/10 backdrop-blur-md">
                 <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center overflow-hidden">
                   <UserIcon size={16} className="text-blue-400" />
                 </div>
                 <div className="text-left">
                   <p className="text-[10px] font-black text-slate-500 uppercase leading-none mb-1">Counselor</p>
                   <p className="text-xs font-black truncate max-w-[120px] leading-none uppercase">{user.displayName?.split(' ')[0] || user.username}</p>
                 </div>
              </div>
            ) : (
              <button 
                onClick={() => setIsAuthAttempt(true)}
                className="hidden lg:flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 px-5 py-2.5 rounded-2xl border border-blue-500 shadow-lg shadow-blue-600/20 transition-all active:scale-95"
              >
                <LogIn size={16} />
                <span className="text-xs font-black uppercase tracking-widest">Login Guru</span>
              </button>
            )}

            <nav className="hidden xl:flex items-center bg-white/5 rounded-2xl p-1 border border-white/10">
              {navigation.slice(0, user ? 5 : 2).map((item) => {
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setCurrentView(item.id)}
                    className={`
                      px-4 py-2 rounded-xl text-[11px] font-black uppercase transition-all tracking-wider
                      ${isActive 
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' 
                        : 'text-slate-400 hover:text-white hover:bg-white/5'}
                    `}
                  >
                    {item.name}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center space-x-1">
              {user && (
                <button 
                  onClick={() => signOut()}
                  className="hidden md:flex p-2.5 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/20 rounded-xl transition-all active:scale-90"
                  title="Logout"
                >
                  <LogOut size={20} />
                </button>
              )}
              {!user && (
                <button 
                  onClick={() => setIsAuthAttempt(true)}
                  className="md:hidden p-2.5 bg-blue-600 text-white rounded-xl transition-all active:scale-90"
                >
                  <LogIn size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Modern Mobile Drawer (Slide from Right) */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[70]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-[85%] max-w-sm bg-white z-[80] shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/20">
                    <LayoutDashboard className="text-white" size={20} />
                  </div>
                  <div>
                    <h2 className="font-black text-slate-900 uppercase italic">Menu Utama</h2>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aplikasi Konselor</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-2 bg-slate-100 rounded-xl text-slate-500"
                >
                  <X size={20} strokeWidth={2.5} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-1">
                {navigation.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setCurrentView(item.id);
                        setIsSidebarOpen(false);
                      }}
                      className={`
                        w-full flex items-center justify-between px-4 py-4 rounded-2xl transition-all group
                        ${isActive 
                          ? 'bg-blue-600 text-white shadow-xl shadow-blue-600/20' 
                          : 'text-slate-600 hover:bg-slate-50 hover:text-blue-600'}
                      `}
                    >
                      <div className="flex items-center space-x-4">
                        <div className={`p-2 rounded-xl ${isActive ? 'bg-white/20' : 'bg-slate-100 text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-500'}`}>
                          <Icon size={20} />
                        </div>
                        <span className="font-black uppercase tracking-tight text-sm">{item.name}</span>
                      </div>
                      <ChevronRight size={16} className={isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} />
                    </button>
                  );
                })}
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-100 space-y-3">
                {user ? (
                  <>
                    <div className="flex items-center space-x-3 px-4 py-3 bg-white rounded-2xl border border-slate-200">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-black overflow-hidden relative">
                        <UserIcon size={20} />
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">Counselor</p>
                        <p className="text-sm font-black text-slate-800 truncate uppercase mt-0.5">{user.fullName || user.username}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        signOut();
                        setIsSidebarOpen(false);
                      }}
                      className="w-full flex items-center justify-center space-x-3 px-4 py-4 bg-red-50 text-red-600 rounded-2xl font-black uppercase text-xs tracking-widest border border-red-100 hover:bg-red-600 hover:text-white transition-all shadow-sm"
                    >
                      <LogOut size={20} />
                      <span>Keluar Akun</span>
                    </button>
                  </>
                ) : (
                  <button 
                    onClick={() => {
                      setIsAuthAttempt(true);
                      setIsSidebarOpen(false);
                    }}
                    className="w-full flex items-center justify-center space-x-3 px-4 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg shadow-blue-200 active:scale-95 transition-all"
                  >
                    <LogIn size={20} />
                    <span>Masuk Konselor</span>
                  </button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      
      {/* Main Content Area */}
      <main className="flex-1 overflow-auto bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 py-6 md:py-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 space-y-4 md:space-y-0">
                <div>
                   <h2 className="text-3xl font-black text-slate-900 uppercase italic tracking-tighter leading-none mb-1">
                     {navigation.find(n => n.id === currentView)?.name || 'Dashboard'}
                   </h2>
                   <p className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center">
                     <span className="w-8 h-[2px] bg-blue-600 mr-2"></span>
                     {user ? `Selamat Datang, ${user.username}` : 'Sistem Administrasi BK'}
                   </p>
                </div>
                {user && (
                  <button
                    onClick={() => setCurrentView('menu')}
                    className="flex items-center justify-center px-6 py-3 bg-white border border-slate-200 text-slate-600 font-black rounded-2xl hover:bg-red-600 hover:text-white hover:border-red-600 transition-all shadow-sm active:scale-95 group text-xs uppercase tracking-widest"
                  >
                    <X size={18} className="mr-2 group-hover:rotate-90 transition-transform" />
                    Tutup Modul
                  </button>
                )}
              </div>
              
              <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
                {renderContent()}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Footer Branding */}
      <footer className="py-6 px-4 text-center border-t border-slate-100 bg-white">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
          &copy; {new Date().getFullYear()} KONSELOR SMKN 1 BUNYU • v{APP_VERSION}
        </p>
        <p className="text-[9px] font-bold text-blue-500 uppercase tracking-widest">
          Sistem Administrasi Guru Bimbingan Konseling {user && `• ${user.fullName || user.username}`}
        </p>
      </footer>
    </div>
  );
}
