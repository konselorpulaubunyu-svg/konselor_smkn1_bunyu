import React, { useState, useRef } from 'react';
import { StudentRecord, Attachment } from '../types';
import { Plus, Save, Download, FileText, Trash2, Pencil, Check, Printer, X as CloseIcon, Paperclip, Eye, File } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ImageRun } from 'docx';
import { saveAs } from 'file-saver';
import ReportView from './ReportView';
import { useFirebase } from '../contexts/FirebaseContext';

// Helper to fetch image data for docx
const fetchImageAsArrayBuffer = async (url: string): Promise<ArrayBuffer> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to fetch image');
  return await response.arrayBuffer();
};

interface PelanggaranProps {
  onNavigate: (view: string) => void;
}

export default function Pelanggaran({ onNavigate }: PelanggaranProps) {
  const { students, records, addRecord, updateRecord, deleteRecord, uploadFile } = useFirebase();
  const [activeTab, setActiveTab] = useState<'Ringan' | 'Sedang' | 'Berat'>('Ringan');
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [handlingMethod, setHandlingMethod] = useState('');
  const [date, setDate] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showReport, setShowReport] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [customHandling, setCustomHandling] = useState('');

  const tabs = ['Ringan', 'Sedang', 'Berat'] as const;

  // Clear notifications after 3s
  React.useEffect(() => {
    if (successMsg || errorMsg) {
      const timer = setTimeout(() => {
        setSuccessMsg(null);
        setErrorMsg(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [successMsg, errorMsg]);

  const filteredRecords = records.filter(
    r => r.category === 'Pelanggaran' && r.subCategory === activeTab
  );

  const uniqueClasses = Array.from(new Set(students.map(s => `${s.tingkat} ${s.jurusan}`))).sort(
    (a, b) => (a as string).localeCompare(b as string, undefined, { numeric: true, sensitivity: 'base' })
  ) as string[];

  const filteredStudentOptions = students.filter(
    s => selectedClassFilter === '' || `${s.tingkat} ${s.jurusan}` === selectedClassFilter
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    
    const uploadPromises = Array.from(files).map(async (file: File) => {
      // Limit file size (e.g., 10MB for storage) to prevent massive base64 conversion
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg(`File ${file.name} terlalu besar (maks 10MB).`);
        return null;
      }

      try {
        const result = await uploadFile(file, 'attachments/pelanggaran');
        const isBase64 = result.startsWith('data:');
        return {
          name: file.name,
          type: file.type,
          size: file.size,
          url: isBase64 ? null : result,
          data: isBase64 ? result : null
        } as Attachment;
      } catch (error: any) {
        console.error("Upload failed", error);
        setErrorMsg(error.message || `Gagal mengupload ${file.name}`);
        return null;
      }
    });

    try {
      const uploadedAttachments = await Promise.all(uploadPromises);
      const validAttachments = uploadedAttachments.filter((a): a is Attachment => a !== null);

      if (validAttachments.length > 0) {
        setAttachments(prev => [...prev, ...validAttachments]);
        setSuccessMsg(`${validAttachments.length} file berhasil ditambahkan.`);
      }
    } catch (err) {
      setErrorMsg("Terjadi kesalahan saat memproses file.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    if (window.confirm('Hapus lampiran ini?')) {
      setAttachments(prev => prev.filter((_, i) => i !== index));
    }
  };

  const handleSave = async () => {
    if (!selectedStudent || !notes || !date) {
      setErrorMsg('Mohon pilih siswa, isi catatan, dan tentukan tanggal.');
      return;
    }

    const student = students.find(s => s.id === selectedStudent);
    if (!student) return;

    const finalHandling = (handlingMethod === 'Lainnya' || handlingMethod === 'Teguran Lisan / Tulisan') 
      ? `${handlingMethod}: ${customHandling}` 
      : handlingMethod;

    try {
      if (editingId) {
        const existingRecord = records.find(r => r.id === editingId);
        if (!existingRecord) return;

        await updateRecord({
          ...existingRecord,
          studentNomor: student.nomor,
          studentNama: student.nama,
          studentJurusan: student.jurusan,
          studentTingkat: student.tingkat,
          date,
          notes,
          handlingMethod: finalHandling,
          attachments
        });
        setEditingId(null);
        setSuccessMsg('Data berhasil diperbarui!');
      } else {
        const newRecord: StudentRecord = {
          id: `rec_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          studentNomor: student.nomor,
          studentNama: student.nama,
          studentJurusan: student.jurusan,
          studentTingkat: student.tingkat,
          category: 'Pelanggaran',
          subCategory: activeTab,
          date,
          notes,
          handlingMethod: finalHandling,
          attachments
        };
        await addRecord(newRecord);
        setSuccessMsg('Data berhasil disimpan ke Bank Data!');
      }

      setNotes('');
      setHandlingMethod('');
      setCustomHandling('');
      setSelectedStudent('');
      setDate('');
      setAttachments([]);
    } catch (err) {
      setErrorMsg('Terjadi kesalahan saat menyimpan data.');
    }
  };

  const handleEdit = (record: StudentRecord) => {
    setEditingId(record.id);
    const matchingStudent = students.find(s => 
      s.nomor === record.studentNomor && 
      s.tingkat === record.studentTingkat && 
      s.jurusan === record.studentJurusan
    );
    if (matchingStudent) {
      setSelectedClassFilter(`${matchingStudent.tingkat} ${matchingStudent.jurusan}`);
      setSelectedStudent(matchingStudent.id);
    } else {
      setSelectedStudent('');
    }
    setNotes(record.notes);
    
    // Check for custom handling format
    if (record.handlingMethod?.includes(': ')) {
      const [type, ...rest] = record.handlingMethod.split(': ');
      if (type === 'Lainnya' || type === 'Teguran Lisan / Tulisan') {
        setHandlingMethod(type);
        setCustomHandling(rest.join(': '));
      } else {
        setHandlingMethod(record.handlingMethod);
        setCustomHandling('');
      }
    } else {
      setHandlingMethod(record.handlingMethod || '');
      setCustomHandling('');
    }
    
    setDate(record.date);
    setAttachments(record.attachments || []);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteRecord(id);
      setSuccessMsg('Catatan berhasil dihapus.');
      setDeletingId(null);
    } catch (err) {
      setErrorMsg('Gagal menghapus catatan.');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setSelectedStudent('');
    setSelectedClassFilter('');
    setNotes('');
    setHandlingMethod('');
    setCustomHandling('');
    setDate('');
    setAttachments([]);
  };

  const exportToExcel = () => {
    const dataToExport = filteredRecords.map(r => ({
      'Tanggal': r.date,
      'Tingkat': r.studentTingkat,
      'Nomor': r.studentNomor,
      'Nama Siswa': r.studentNama,
      'Jurusan': r.studentJurusan,
      'Kategori': r.subCategory,
      'Catatan Pelanggaran': r.notes,
      'Metode Penanganan': r.handlingMethod || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Pelanggaran ${activeTab}`);
    XLSX.writeFile(wb, `Data_Pelanggaran_${activeTab}.xlsx`);
  };

  const exportToWord = async () => {
    // Show loading or similar if needed
    const headerRow = new TableRow({
      children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Tanggal", bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Kelas", bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Nama Siswa", bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Jurusan", bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Catatan", bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Penanganan", bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Dokumentasi", bold: true })] })] }),
      ],
    });

    const dataRows = await Promise.all(filteredRecords.map(async (r) => {
      const docElements: any[] = [];
      
      if (r.attachments && r.attachments.length > 0) {
        for (const attachment of r.attachments) {
          if (attachment.type.startsWith('image/')) {
            try {
              const imageUrl = attachment.url || attachment.data;
              if (imageUrl) {
                const imageData = await fetchImageAsArrayBuffer(imageUrl);
                docElements.push(
                  new Paragraph({
                    children: [
                      new ImageRun({
                        data: imageData,
                        transformation: {
                          width: 100,
                          height: 100,
                        },
                      } as any),
                    ],
                  })
                );
              }
            } catch (err) {
              console.error("Failed to add image to docx", err);
              docElements.push(new Paragraph(`Error: ${attachment.name}`));
            }
          } else {
            docElements.push(new Paragraph({
              children: [new TextRun({ text: `File: ${attachment.name}`, size: 16, italics: true })]
            }));
          }
        }
      }

      if (docElements.length === 0) {
        docElements.push(new Paragraph("-"));
      }

      return new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: r.date, size: 20 })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: r.studentTingkat, size: 20 })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: r.studentNama, size: 20, bold: true })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: r.studentJurusan, size: 20 })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: r.notes, size: 20 })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: r.handlingMethod || '-', size: 20 })] })] }),
          new TableCell({ children: docElements }),
        ]
      });
    }));

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: `Laporan Pelanggaran ${activeTab}`, bold: true, size: 32 })
            ],
            spacing: { after: 400 }
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...dataRows]
          })
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `Laporan_Pelanggaran_${activeTab}.docx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex space-x-2 border-b border-slate-200">
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`
              px-6 py-3 text-sm font-medium border-b-2 transition-colors
              ${activeTab === tab 
                ? 'border-blue-600 text-blue-600' 
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'}
            `}
          >
            Pelanggaran {tab}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
          <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
            {editingId ? <Pencil size={20} className="mr-2 text-blue-600" /> : <Plus size={20} className="mr-2 text-blue-600" />}
            {editingId ? 'Edit Pelanggaran' : 'Input Pelanggaran'}
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal</label>
              <input 
                type="date" 
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border-slate-300 border p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Pilih Kelas</label>
                <select 
                  value={selectedClassFilter}
                  onChange={(e) => {
                    setSelectedClassFilter(e.target.value);
                    setSelectedStudent('');
                  }}
                  className="w-full rounded-lg border-slate-300 border p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {uniqueClasses.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Pilih Siswa</label>
                <select 
                  value={selectedStudent}
                  onChange={(e) => setSelectedStudent(e.target.value)}
                  className="w-full rounded-lg border-slate-300 border p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-slate-100 disabled:cursor-not-allowed"
                  disabled={!selectedClassFilter && uniqueClasses.length > 0}
                >
                  <option value="">-- Pilih Siswa --</option>
                  {filteredStudentOptions.sort((a,b) => a.nama.localeCompare(b.nama)).map(s => (
                    <option key={s.id} value={s.id}>{s.nama} (No: {s.nomor})</option>
                  ))}
                </select>
              </div>
            </div>
            {students.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">Data siswa kosong. Silakan import di menu Data Siswa.</p>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Catatan Pelanggaran</label>
              <textarea 
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tulis detail pelanggaran..."
                className="w-full rounded-lg border-slate-300 border p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Metode Penanganan</label>
              <select
                value={handlingMethod}
                onChange={(e) => {
                  setHandlingMethod(e.target.value);
                  setCustomHandling('');
                }}
                className="w-full rounded-lg border-slate-300 border p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none mb-1"
              >
                <option value="">-- Pilih Metode Penanganan --</option>
                <option value="Ruang BK / Intervensi Khusus">Ruang BK / Intervensi Khusus</option>
                <option value="Secara Kekeluargaan">Secara Kekeluargaan</option>
                <option value="Pemanggilan Orang Tua / Wali">Pemanggilan Orang Tua / Wali</option>
                <option value="Kunjungan ke Rumah (Home Visit)">Kunjungan ke Rumah (Home Visit)</option>
                <option value="Teguran Lisan / Tulisan">Teguran Lisan / Tulisan</option>
                <option value="Lainnya">Lainnya...</option>
              </select>
              {(handlingMethod === 'Lainnya' || handlingMethod === 'Teguran Lisan / Tulisan') && (
                <input
                  type="text"
                  placeholder={`Catatan untuk ${handlingMethod}...`}
                  value={customHandling}
                  onChange={(e) => setCustomHandling(e.target.value)}
                  className="w-full mt-2 rounded-lg border-slate-300 border p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">
                Upload Dokumentasi (Gambar/PDF)
              </label>
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 bg-slate-50/30">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                  {attachments.map((file, idx) => (
                    <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border border-slate-300 bg-white shadow-sm">
                      {file.type.startsWith('image/') ? (
                        <img 
                          src={file.url || file.data} 
                          alt="" 
                          className="w-full h-full object-cover" 
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-blue-50 text-blue-600">
                          <File size={24} />
                          <span className="text-[10px] mt-1 font-bold px-1 text-center truncate w-full">{file.name}</span>
                        </div>
                      )}
                      <button 
                        type="button"
                        onClick={(e) => removeAttachment(e, idx)}
                        className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-md z-10"
                      >
                        <CloseIcon size={14} />
                      </button>
                    </div>
                  ))}
                  
                  {/* Upload Button integrated in grid */}
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square flex flex-col items-center justify-center border-2 border-dashed border-blue-300 rounded-lg cursor-pointer hover:bg-blue-50 hover:border-blue-500 transition-all group"
                  >
                    <div className="bg-blue-100 p-2 rounded-full text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Plus size={20} />
                    </div>
                    <span className="text-[10px] font-bold text-blue-600 mt-2">Tambah File</span>
                  </div>
                </div>

                <input 
                  type="file" 
                  ref={fileInputRef}
                  className="hidden" 
                  multiple 
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                  onChange={handleFileChange}
                />
                
                <p className="text-[10px] text-slate-500 text-center italic">
                  Klik tombol "+" untuk menambah dokumentasi (Maks 10MB per file)
                </p>

                {isUploading && (
                  <div className="mt-3 flex items-center justify-center space-x-2 text-blue-600">
                    <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-bold animate-pulse">Sedang mengunggah...</span>
                  </div>
                )}
              </div>
            </div>

            <div className={`flex space-x-3 pt-2 ${!editingId && 'hidden'}`}>
              <button
                onClick={cancelEdit}
                className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
                disabled={isUploading}
              >
                Batal
              </button>
              <button
                onClick={handleSave}
                disabled={!selectedStudent || !notes || !date || isUploading}
                className="flex-1 flex items-center justify-center px-4 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
              >
                {isUploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <Check size={18} className="mr-2" />
                    Update
                  </>
                )}
              </button>
            </div>

            {!editingId && (
              <div className="pt-2">
                <button
                  onClick={handleSave}
                  disabled={!selectedStudent || !notes || !date || isUploading}
                  className="w-full flex items-center justify-center px-4 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                >
                  {isUploading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Save size={18} className="mr-2" />
                      Simpan ke Bank Data
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h3 className="text-lg font-semibold text-slate-800">
              Riwayat Pelanggaran {activeTab}
            </h3>
            <div className="flex space-x-2">
              <button
                onClick={() => setShowReport(true)}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center px-3 py-1.5 bg-slate-100 text-slate-700 text-sm font-bold rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                <Printer size={16} className="mr-1.5" />
                Cetak
              </button>
              <button
                onClick={exportToExcel}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center px-3 py-1.5 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-lg hover:bg-emerald-100 transition-colors disabled:opacity-50"
              >
                <Download size={16} className="mr-1.5" />
                Excel
              </button>
              <button
                onClick={exportToWord}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center px-3 py-1.5 bg-blue-50 text-blue-700 text-sm font-medium rounded-lg hover:bg-blue-100 transition-colors disabled:opacity-50"
              >
                <FileText size={16} className="mr-1.5" />
                Word
              </button>
            </div>
          </div>

          {filteredRecords.length > 0 ? (
            <div className="space-y-4">
              {filteredRecords.map(record => (
                <div key={record.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-300 transition-colors group text-left">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-bold text-slate-800">{record.studentNama}</h4>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Kelas {record.studentTingkat} • {record.studentJurusan} • {record.studentNomor}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="flex bg-white rounded-lg border border-slate-200">
                        <button 
                          type="button"
                          onClick={() => handleEdit(record)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-l-lg"
                        >
                          <Pencil size={14} />
                        </button>
                        {deletingId === record.id ? (
                          <button 
                            type="button"
                            onClick={() => handleDelete(record.id)}
                            className="bg-red-600 text-white text-[10px] font-bold px-2"
                          >
                            YA
                          </button>
                        ) : (
                          <button 
                            type="button"
                            onClick={() => setDeletingId(record.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-r-lg border-l border-slate-200"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                        {deletingId === record.id && (
                          <button 
                            onClick={() => setDeletingId(null)}
                            className="p-1.5 text-slate-400 border-l border-slate-200 hover:text-slate-600"
                          >
                            <CloseIcon size={14} />
                          </button>
                        )}
                      </div>
                      <span className="text-xs font-bold px-3 py-1 bg-white border border-slate-200 rounded-full text-blue-600 shadow-sm">
                        {new Date(record.date).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 mt-2 whitespace-pre-wrap leading-relaxed">{record.notes}</p>
                  {record.handlingMethod && (
                    <div className="mt-3 pt-3 border-t border-slate-200">
                      <span className="text-xs font-bold text-slate-500 uppercase">PENANGANAN:</span>
                      <p className="text-sm text-slate-800 font-medium">{record.handlingMethod}</p>
                    </div>
                  )}

                  {record.attachments && record.attachments.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200">
                      <span className="text-xs font-bold text-slate-500 uppercase block mb-2">LAMPIRAN / DOKUMENTASI:</span>
                      <div className="flex flex-wrap gap-2">
                        {record.attachments.map((file, idx) => (
                          <div key={idx} className="group/file relative">
                            {file.type.startsWith('image/') ? (
                              <div className="relative cursor-pointer" onClick={() => {
                                window.open(file.url || file.data, '_blank');
                              }}>
                                <img src={file.url || file.data} alt={file.name} className="w-16 h-16 object-cover rounded-lg border border-slate-300 hover:opacity-75 transition-opacity" />
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/file:opacity-100 transition-opacity">
                                  <Eye size={20} className="text-white drop-shadow-md" />
                                </div>
                              </div>
                            ) : (
                              <a 
                                href={file.url || file.data} 
                                target="_blank"
                                rel="noreferrer"
                                className="flex flex-col items-center justify-center w-16 h-16 bg-white border border-slate-200 rounded-lg hover:bg-blue-50 transition-colors text-blue-600"
                                title={file.name}
                              >
                                <File size={20} />
                                <span className="text-[8px] mt-1 text-center truncate w-full px-1">{file.name}</span>
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-lg">
              <p className="text-slate-500">Belum ada catatan pelanggaran {activeTab.toLowerCase()}.</p>
            </div>
          )}
        </div>
      </div>

      {showReport && (
        <ReportView 
          records={filteredRecords} 
          onClose={() => setShowReport(false)} 
        />
      )}
    </div>
  );
}
