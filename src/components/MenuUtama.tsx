import React from 'react';
import { 
  Database, 
  AlertTriangle, 
  Users, 
  BookOpen, 
  ShieldCheck, 
  Building,
  LayoutDashboard,
  ArrowRight
} from 'lucide-react';
import { motion } from 'motion/react';

interface MenuUtamaProps {
  onNavigate: (view: string) => void;
}

export default function MenuUtama({ onNavigate }: MenuUtamaProps) {
  const menus = [
    { name: 'Data Siswa', id: 'data-siswa', icon: Database, color: 'bg-blue-500', desc: 'Kelola basis data siswa' },
    { name: 'Pelanggaran', id: 'pelanggaran', icon: AlertTriangle, color: 'bg-amber-500', desc: 'Catat poin & kasus' },
    { name: 'Bimbingan', id: 'bimbingan', icon: Users, color: 'bg-emerald-500', desc: 'Konseling & pendampingan' },
    { name: 'Bank Data', id: 'bank-data', icon: Database, color: 'bg-indigo-500', desc: 'Arsip dokumen & file' },
    { name: 'Tata Tertib', id: 'tata-tertib', icon: BookOpen, color: 'bg-purple-500', desc: 'Aturan & pedoman sekolah' },
    { name: 'Manajemen', id: 'backup-restore', icon: ShieldCheck, color: 'bg-slate-700', desc: 'Backup & reset sistem' },
    { name: 'Profil Sekolah', id: 'school-profile', icon: Building, color: 'bg-rose-500', desc: 'Informasi instansi' },
  ];

  return (
    <div className="p-6 md:p-10 bg-white">
      <div className="flex items-center space-x-3 mb-10">
        <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
          <LayoutDashboard className="text-white" size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-black text-slate-900 uppercase italic leading-none">Menu Utama</h2>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Pilih modul administrasi</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {menus.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => onNavigate(item.id)}
              className="group relative flex flex-col items-start p-6 bg-slate-50 border border-slate-100 rounded-3xl hover:bg-white hover:shadow-2xl hover:shadow-slate-200 hover:border-blue-200 transition-all text-left overflow-hidden active:scale-95"
            >
              <div className={`p-3 rounded-2xl ${item.color} text-white mb-4 shadow-lg group-hover:scale-110 transition-transform`}>
                <Icon size={24} />
              </div>
              <h3 className="text-lg font-black text-slate-900 uppercase italic leading-none mb-2">{item.name}</h3>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">{item.desc}</p>
              
              <div className="absolute top-6 right-6 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                <ArrowRight className="text-blue-600" size={20} />
              </div>
              
              <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-slate-200/20 rounded-full blur-2xl group-hover:bg-blue-200/30 transition-all"></div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
