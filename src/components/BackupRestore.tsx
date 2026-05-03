import React from 'react';
import { 
  ArrowLeft, 
  Download, 
  Upload, 
  Database, 
  RefreshCw, 
  AlertTriangle,
  Cloud,
  CloudUpload,
  CloudDownload,
  Loader2,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion } from 'motion/react';
import { useFirebase } from '../contexts/FirebaseContext';
import { Student, StudentRecord } from '../types';
import { uploadToDrive, listBackups, downloadFromDrive } from '../lib/googleDrive';

interface BackupRestoreProps {
  onNavigate: (view: string) => void;
}

export default function BackupRestore({ onNavigate }: BackupRestoreProps) {
  const { students, records, addStudent, updateStudent, addRecord, updateRecord, user, resetPassword } = useFirebase();
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [newPass, setNewPass] = React.useState('');
  const [confirmPin, setConfirmPin] = React.useState('');
  
  const [showPass, setShowPass] = React.useState(false);
  const [showPin, setShowPin] = React.useState(false);
  
  const handlePassReset = async () => {
    if (!newPass || !confirmPin) {
      alert('Harap isi PIN dan Password baru.');
      return;
    }
    try {
      setIsSyncing(true);
      await resetPassword(user!.username, confirmPin, newPass);
      alert('Password berhasil diubah!');
      setNewPass('');
      setConfirmPin('');
    } catch (error: any) {
      alert(error.message || 'Gagal mengubah password.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetLocal = () => {
    if (confirm('Ini akan menghapus pengaturan lokal (Logo, TTD) di browser ini. Data di Cloud (Siswa & Riwayat) TIDAK akan terhapus. Lanjutkan?')) {
      localStorage.clear();
      alert('Pengaturan lokal telah dihapus. Halaman akan dimuat ulang.');
      window.location.reload();
    }
  };

  const getExportData = () => {
    return {
      students,
      records,
      school_logo: localStorage.getItem('school_logo'),
      principal_signature: localStorage.getItem('principal_signature'),
      principal_name: localStorage.getItem('principal_name'),
      principal_nip: localStorage.getItem('principal_nip'),
      school_name: localStorage.getItem('school_name'),
      export_date: new Date().toISOString(),
      user_email: user?.username,
      app_version: "1.0.8"
    };
  };

  const exportAllData = () => {
    const data = getExportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_bk_konselor_cloud_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const processImport = async (data: any) => {
    try {
      setIsSyncing(true);
      // 1. Handle Local Settings
      if (data.school_logo) localStorage.setItem('school_logo', data.school_logo);
      if (data.principal_signature) localStorage.setItem('principal_signature', data.principal_signature);
      if (data.principal_name) localStorage.setItem('principal_name', data.principal_name);
      if (data.principal_nip) localStorage.setItem('principal_nip', data.principal_nip);
      if (data.school_name) localStorage.setItem('school_name', data.school_name);
      
      // 2. Handle Students
      if (Array.isArray(data.students)) {
        const studentPromises = (data.students as Student[]).map(async (s) => {
          const existing = students.find(curr => curr.id === s.id || curr.nomor === s.nomor);
          if (existing) {
            return updateStudent({ ...s, id: existing.id });
          } else {
            return addStudent(s);
          }
        });
        // Process in chunks of 50 to avoid hitting limits or overwhelming the client
        for (let i = 0; i < studentPromises.length; i += 50) {
          await Promise.all(studentPromises.slice(i, i + 50));
        }
      }

      // 3. Handle Records
      if (Array.isArray(data.records)) {
        const recordPromises = (data.records as StudentRecord[]).map(async (r) => {
          const existing = records.find(curr => curr.id === r.id);
          if (existing) {
            return updateRecord({ ...r, id: existing.id });
          } else {
            return addRecord(r);
          }
        });
        // Process in chunks of 50
        for (let i = 0; i < recordPromises.length; i += 50) {
          await Promise.all(recordPromises.slice(i, i + 50));
        }
      }
      
      alert('Data berhasil dipulihkan dan disinkronkan ke Cloud! Aplikasi akan memuat ulang.');
      window.location.reload();
    } catch (err) {
      console.error('Import error:', err);
      alert('Terjadi kesalahan saat mengimpor data ke Cloud.');
    } finally {
      setIsSyncing(false);
    }
  };

  const importAllData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (confirm('PERINGATAN: Mengimpor data akan Menggabungkan/Memperbarui data di Cloud dengan data dari file backup. Lanjutkan?')) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const data = JSON.parse(event.target?.result as string);
          await processImport(data);
        } catch (err) {
          alert('Gagal mendeteksi data yang valid. Pastikan file yang Anda unggah adalah file backup .json yang benar.');
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-4xl mx-auto space-y-6 pb-20 px-4 md:px-0"
    >
      <div className="bg-blue-900 px-6 py-5 flex items-center justify-between text-white rounded-t-2xl shadow-xl">
        <div className="flex items-center space-x-3">
          <Database size={24} className="text-blue-300" />
          <h2 className="text-xl font-black uppercase tracking-tighter">Manajemen & Backup Data</h2>
        </div>
        <button 
          onClick={() => onNavigate('welcome')}
          className="bg-white/10 hover:bg-white/20 p-2 rounded-lg transition-colors border border-white/20"
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Section 0: Change Password (Internal Reset) */}
        <div className="bg-white p-8 rounded-3xl shadow-lg border border-slate-200">
          <div className="flex items-center space-x-3 mb-6 text-slate-800">
            <RefreshCw size={24} className="text-blue-600" />
            <h3 className="font-black uppercase tracking-tighter text-xl">Pengaturan Keamanan (Reset Password)</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">PIN Pemulihan</label>
              <div className="relative">
                <input 
                  type={showPin ? "text" : "password"}
                  maxLength={6}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Masukkan 6 digit PIN"
                  className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-700 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                >
                  {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">Password Baru</label>
              <div className="relative">
                <input 
                  type={showPass ? "text" : "password"}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Password Baru"
                  className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-700 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div className="md:col-span-2">
              <button 
                onClick={handlePassReset}
                disabled={isSyncing}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-xl font-black text-base transition-all shadow-lg active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {isSyncing ? <Loader2 size={24} className="animate-spin" /> : <RefreshCw size={20} />}
                <span>SIMPAN PASSWORD BARU</span>
              </button>
            </div>
          </div>
        </div>

        {/* Section 1: Sinkronisasi Utama (Recommended) */}
        <div className="bg-gradient-to-br from-indigo-700 via-blue-800 to-slate-900 p-8 rounded-3xl shadow-2xl border border-white/10 text-white overflow-hidden relative group">
          <div className="absolute top-0 right-0 -m-12 opacity-10 group-hover:rotate-12 transition-transform duration-700 pointer-events-none">
            <Cloud size={300} />
          </div>
          
          <div className="relative z-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
              <div className="flex items-center space-x-5">
                <div className="p-4 bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20">
                  <Database size={40} className="text-blue-200" />
                </div>
                <div>
                  <h2 className="text-3xl font-black uppercase tracking-tighter italic leading-none mb-1">Pusat Sinkronisasi</h2>
                  <p className="text-blue-200/70 text-sm font-bold uppercase tracking-widest flex items-center">
                    <Cloud className="mr-2" size={14} /> Link dengan: {user?.username}
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-white/10 p-4 rounded-xl border border-white/10">
               <p className="text-xs font-bold text-blue-100/80">Data Anda disinkronkan secara otomatis ke database Cloud.</p>
            </div>
          </div>
        </div>

        {/* Section 2: Backup & Pulihkan Manual (Offline) */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter flex items-center space-x-2">
              <Download size={24} className="text-slate-600" />
              <span>Opsi Cadangan Offline (Perangkat)</span>
            </h3>
            <button 
              onClick={() => window.location.reload()}
              className="text-[10px] font-black underline uppercase tracking-widest text-blue-600 hover:text-blue-800 transition-colors"
            >
              Cek Ulang Koneksi
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-8 rounded-3xl shadow-lg border-2 border-slate-100 group">
              <div className="flex items-center space-x-4 mb-6">
                <div className="p-3 bg-slate-100 text-slate-600 rounded-2xl group-hover:bg-slate-900 group-hover:text-white transition-colors">
                  <Download size={28} />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 uppercase italic text-xl">Simpan Offline</h3>
                  <p className="text-sm text-slate-500 font-medium">Unduh file backup ke HP/PC saja.</p>
                </div>
              </div>
              <button 
                onClick={exportAllData}
                disabled={isSyncing}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-5 rounded-2xl font-black text-lg transition-all shadow-sm active:scale-95 flex items-center justify-center space-x-3"
              >
                <Download size={22} />
                <span>DOWNLOAD FILE JSON</span>
              </button>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-lg border-2 border-slate-100 group">
              <div className="flex items-center space-x-4 mb-6">
                <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl group-hover:bg-amber-600 group-hover:text-white transition-colors">
                  <Upload size={28} />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 uppercase italic text-xl">Pulihkan File</h3>
                  <p className="text-sm text-slate-500 font-medium">Muat data dari file JSON manual.</p>
                </div>
              </div>
              <label className="w-full cursor-pointer bg-amber-500 hover:bg-amber-600 text-white py-5 rounded-2xl font-black text-lg transition-all shadow-xl active:scale-95 flex items-center justify-center space-x-3 text-center border-b-4 border-amber-700">
                <Upload size={22} />
                <span>PILIH FILE BACKUP</span>
                <input type="file" className="hidden" accept=".json" onChange={importAllData} disabled={isSyncing} />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-white p-8 rounded-2xl shadow-md border border-red-100 overflow-hidden relative">
        <div className="absolute top-0 left-0 w-2 h-full bg-red-600"></div>
        <div className="flex items-center space-x-3 mb-4 text-red-700">
          <AlertTriangle size={24} />
          <h3 className="font-black uppercase tracking-tighter">Zona Bahaya (Danger Zone)</h3>
        </div>
        
        <div className="bg-red-50 border border-red-100 p-4 rounded-xl mb-6">
          <p className="text-sm text-red-800 leading-relaxed font-medium">
            Fitur reset ini hanya akan menghapus pengaturan lokal (Logo, TTD) di browser ini. Data Anda di Cloud tetap aman.
          </p>
        </div>
        
        <button 
          onClick={handleResetLocal}
          className="flex items-center justify-center space-x-2 w-full border-2 border-red-200 text-red-600 py-4 rounded-xl font-bold hover:bg-red-600 hover:text-white hover:border-red-600 transition-all shadow-sm"
        >
          <RefreshCw size={20} />
          <span>HAPUS PENGATURAN LOKAL</span>
        </button>
      </div>
    </motion.div>
  );
}
