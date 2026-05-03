import { useState, useRef, ChangeEvent, useEffect } from 'react';
import { Upload, FileSpreadsheet, Trash2, Pencil, Check, X as CloseIcon } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Student } from '../types';
import { useFirebase } from '../contexts/FirebaseContext';

interface DataSiswaProps {
  onNavigate: (view: string) => void;
  activeTingkat?: string;
}

export default function DataSiswa({ onNavigate, activeTingkat }: DataSiswaProps) {
  const { students, addStudent, updateStudent, deleteStudent } = useFirebase();
  const [error, setError] = useState<string | null>(null);
  const [selectedTingkat, setSelectedTingkat] = useState<string>(activeTingkat || 'X');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Student>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);

  // Update selectedTingkat if prop changes (sidebar navigation)
  useEffect(() => {
    if (activeTingkat) setSelectedTingkat(activeTingkat);
  }, [activeTingkat]);

  const parseSheetName = (name: string): { tingkat: string; jurusan: string } | null => {
    const trimmed = name.trim();
    const match = trimmed.match(/^(X|XI|XII|XIII)(?:\s+|-)(.*)$/i);
    
    if (match) {
      const tingkat = match[1].toUpperCase();
      const jurusan = match[2].trim();
      return { tingkat, jurusan: jurusan || 'Umum' };
    }
    
    const parts = trimmed.split(/[\s-]+/);
    const tingkatFallback = parts[0].toUpperCase();
    if (['X', 'XI', 'XII', 'XIII'].includes(tingkatFallback)) {
      const jurusanFallback = parts.slice(1).join(' ');
      return { tingkat: tingkatFallback, jurusan: jurusanFallback || 'Umum' };
    }
    
    return null;
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  // Clear success message after 3 seconds
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!selectedTingkat) {
      setError('Silakan pilih Tingkat Kelas terlebih dahulu.');
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];
        
        const studentPromises = data.map((row, index) => {
          const nomorKey = Object.keys(row).find(k => k.toLowerCase().includes('nomor') || k.toLowerCase() === 'no');
          const namaKey = Object.keys(row).find(k => k.toLowerCase().includes('nama'));
          const jurusanKey = Object.keys(row).find(k => k.toLowerCase().includes('jurusan'));

          if (!nomorKey || !namaKey || !jurusanKey) {
            throw new Error(`Format tidak sesuai pada baris ${index + 2}. Pastikan ada kolom NOMOR, NAMA LENGKAP, dan JURUSAN.`);
          }

          return {
            id: `std_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            nomor: String(row[nomorKey]),
            nama: String(row[namaKey]),
            jurusan: String(row[jurusanKey]),
            tingkat: selectedTingkat
          } as Student;
        });

        // Add students in chunks
        for (let i = 0; i < studentPromises.length; i += 50) {
          await Promise.all(studentPromises.slice(i, i + 50).map(s => addStudent(s)));
        }

        setSuccessMsg(`Berhasil mengimport ${studentPromises.length} siswa.`);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (err: any) {
        setError(err.message || 'Gagal membaca file Excel.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        
        let importedCount = 0;
        let importedSheetCount = 0;

        const allStudentsToImport: Student[] = [];

        for (const sheetName of wb.SheetNames) {
          const info = parseSheetName(sheetName);
          if (info) {
            const ws = wb.Sheets[sheetName];
            const data = XLSX.utils.sheet_to_json(ws) as any[];
            
            for (let index = 0; index < data.length; index++) {
              const row = data[index];
              const nomorKey = Object.keys(row).find(k => k.toLowerCase().includes('nomor') || k.toLowerCase() === 'no');
              const namaKey = Object.keys(row).find(k => k.toLowerCase().includes('nama'));
              const jurusanKey = Object.keys(row).find(k => k.toLowerCase().includes('jurusan'));
              
              if (nomorKey && namaKey) {
                allStudentsToImport.push({
                  id: `std_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                  nomor: String(row[nomorKey]),
                  nama: String(row[namaKey]),
                  jurusan: info.jurusan || (jurusanKey ? String(row[jurusanKey]) : 'Umum'),
                  tingkat: info.tingkat
                });
              }
            }
            importedSheetCount++;
          }
        }

        // Add all students in chunks
        for (let i = 0; i < allStudentsToImport.length; i += 50) {
          await Promise.all(allStudentsToImport.slice(i, i + 50).map(s => addStudent(s)));
          importedCount += Math.min(50, allStudentsToImport.length - i);
        }

        if (importedSheetCount === 0) {
          throw new Error('Tidak ditemukan Sheet dengan nama yang diawali X, XI, XII, atau XIII (misal: "X TO 1").');
        }

        setSuccessMsg(`Berhasil mengimport ${importedCount} siswa dari ${importedSheetCount} sheet.`);
        if (bulkFileInputRef.current) bulkFileInputRef.current.value = '';
      } catch (err: any) {
        setError(err.message || 'Gagal membaca file Excel.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const confirmDeleteStudent = async (id: string) => {
    try {
      await deleteStudent(id);
      setSuccessMsg('Data siswa berhasil dihapus.');
      setDeletingId(null);
    } catch (err: any) {
      setError('Gagal menghapus data siswa. Silakan coba lagi.');
    }
  };

  const confirmDeleteClass = async () => {
    try {
      const studentsToDelete = students.filter(s => s.tingkat === selectedTingkat);
      for (const student of studentsToDelete) {
        await deleteStudent(student.id);
      }
      setSuccessMsg(`Data kelas ${selectedTingkat} telah dihapus.`);
      setIsDeletingAll(false);
    } catch (err: any) {
      setError('Gagal menghapus data kelas.');
    }
  };

  const startEditing = (student: Student) => {
    setEditingId(student.id);
    setEditForm({ ...student });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEdit = async () => {
    if (!editForm.id) return;
    await updateStudent(editForm as Student);
    setEditingId(null);
    setEditForm({});
  };

  const filteredStudents = students.filter(s => s.tingkat === selectedTingkat);

  return (
    <div className="space-y-6">
      {/* Tombol Bulk Import Global */}
      <div className="bg-blue-600 rounded-xl shadow-md p-6 text-white overflow-hidden relative">
        <div className="absolute right-0 top-0 opacity-10 -mr-8 -mt-8">
          <FileSpreadsheet size={200} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold mb-1">Bulk Import Semua Kelas</h2>
            <p className="text-blue-100 text-sm">
              Upload 1 file Excel berisi banyak sheet (X TO 1, X TO 2, XI TGP, dll.)
            </p>
          </div>
          <div className="flex space-x-2">
            <input
              type="file"
              accept=".xlsx, .xls"
              className="hidden"
              ref={bulkFileInputRef}
              onChange={handleBulkUpload}
            />
            <button
              onClick={() => bulkFileInputRef.current?.click()}
              className="bg-white text-blue-600 px-6 py-2.5 rounded-lg font-bold shadow-lg hover:bg-blue-50 transition-all flex items-center"
            >
              <FileSpreadsheet size={20} className="mr-2" />
              Pilih File Excel Bulk
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-800">Cek / Import Per Tingkat</h3>
            <p className="text-sm text-slate-500">Lihat data atau upload file Excel khusus untuk tingkat tertentu</p>
            
            <div className="mt-4 flex items-center space-x-4">
              <label className="text-sm font-medium text-slate-700">Tingkat Kelas:</label>
              <div className="flex bg-slate-100 p-1 rounded-lg">
                {['X', 'XI', 'XII', 'XIII'].map(t => (
                  <button
                    key={t}
                    onClick={() => setSelectedTingkat(t)}
                    className={`
                      px-4 py-1.5 text-sm font-bold rounded-md transition-all
                      ${selectedTingkat === t 
                        ? 'bg-blue-600 text-white shadow-sm' 
                        : 'text-slate-600 hover:text-slate-800'}
                    `}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="flex space-x-3 items-end">
            <input
              type="file"
              accept=".xlsx, .xls"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
            >
              <Upload size={18} className="mr-2" />
              Upload Excel {selectedTingkat}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-lg border border-red-200 text-sm flex justify-between items-center">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600"><CloseIcon size={16} /></button>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-4 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 text-sm flex justify-between items-center animate-in fade-in slide-in-from-top-2 duration-300">
            <span className="flex items-center"><Check size={18} className="mr-2" /> {successMsg}</span>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-400 hover:text-emerald-600"><CloseIcon size={16} /></button>
          </div>
        )}

        {filteredStudents.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-blue-600">
                Data Kelas {selectedTingkat} ({filteredStudents.length} Siswa)
              </span>
              
              {isDeletingAll ? (
                <div className="flex items-center space-x-2 bg-red-50 p-2 rounded-lg border border-red-200 animate-pulse">
                  <span className="text-xs font-bold text-red-600">Yakin hapus SEMUA siswa kelas {selectedTingkat}?</span>
                  <button onClick={confirmDeleteClass} className="text-[10px] bg-red-600 text-white px-2 py-1 rounded">Ya, Hapus</button>
                  <button onClick={() => setIsDeletingAll(false)} className="text-[10px] bg-slate-200 text-slate-600 px-2 py-1 rounded">Batal</button>
                </div>
              ) : (
                <button
                  onClick={() => setIsDeletingAll(true)}
                  className="text-xs text-red-600 hover:text-red-700 flex items-center bg-red-50 px-3 py-1.5 rounded-lg border border-red-100"
                >
                  <Trash2 size={14} className="mr-1" />
                  Hapus Kelas {selectedTingkat}
                </button>
              )}
            </div>
            
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider w-16">No</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Nama Lengkap</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Jurusan</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Aksi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-900 w-16">
                        {editingId === student.id ? (
                          <input 
                            className="border rounded px-2 py-1 w-12"
                            value={editForm.nomor}
                            onChange={e => setEditForm({...editForm, nomor: e.target.value})}
                          />
                        ) : student.nomor}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                        {editingId === student.id ? (
                          <input 
                            className="border rounded px-2 py-1 w-full"
                            value={editForm.nama}
                            onChange={e => setEditForm({...editForm, nama: e.target.value})}
                          />
                        ) : student.nama}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                        {editingId === student.id ? (
                          <input 
                            className="border rounded px-2 py-1 w-full"
                            value={editForm.jurusan}
                            onChange={e => setEditForm({...editForm, jurusan: e.target.value})}
                          />
                        ) : student.jurusan}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        {editingId === student.id ? (
                          <div className="flex justify-end space-x-2">
                            <button onClick={saveEdit} className="text-emerald-600 hover:text-emerald-700">
                              <Check size={18} />
                            </button>
                            <button onClick={cancelEditing} className="text-slate-400 hover:text-slate-500">
                              <CloseIcon size={18} />
                            </button>
                          </div>
                        ) : deletingId === student.id ? (
                          <div className="flex justify-end items-center space-x-1 animate-in zoom-in duration-200">
                             <div className="flex bg-red-50 p-1 rounded-lg border border-red-100 items-center">
                               <span className="text-[9px] text-red-600 font-black uppercase px-2">Hapus?</span>
                               <button 
                                 onClick={() => confirmDeleteStudent(student.id)} 
                                 className="bg-red-600 text-white px-3 py-1 rounded-md text-[10px] font-bold hover:bg-red-700 shadow-sm transition-colors"
                               >
                                 Ya
                               </button>
                               <button 
                                 onClick={() => setDeletingId(null)} 
                                 className="ml-1 bg-white text-slate-500 px-2 py-1 rounded-md text-[10px] font-bold border border-slate-200 hover:bg-slate-50 transition-colors"
                               >
                                 No
                               </button>
                             </div>
                          </div>
                        ) : (
                          <div className="flex justify-end space-x-2">
                            <button onClick={() => startEditing(student)} className="text-blue-600 hover:text-blue-800">
                              <Pencil size={18} />
                            </button>
                            <button onClick={() => setDeletingId(student.id)} className="text-red-600 hover:text-red-800">
                              <Trash2 size={18} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-lg">
            <FileSpreadsheet size={48} className="mx-auto text-slate-300 mb-4" />
            <p className="text-slate-500 font-medium">Belum ada data siswa untuk Kelas {selectedTingkat}.</p>
            <p className="text-sm text-slate-400 mt-1">Silakan upload file Excel atau pilih tingkat lain.</p>
          </div>
        )}
      </div>
    </div>
  );
}
