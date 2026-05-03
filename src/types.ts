export interface Student {
  id: string;
  nomor: string;
  nama: string;
  jurusan: string;
  tingkat: string;
  createdAt?: any; 
  updatedAt?: any;
  visibility?: string;
}

export interface Attachment {
  name: string;
  type: string;
  size: number;
  data?: string | null; // base64 (legacy)
  url?: string | null;  // storage url
}

export interface StudentRecord {
  id: string;
  studentNomor: string;
  studentNama: string;
  studentJurusan: string;
  studentTingkat: string;
  category: 'Pelanggaran' | 'Bimbingan';
  subCategory: string;
  date: string;
  notes: string;
  handlingMethod?: string; // e.g. "Kunjungan ke rumah", "Ruang BK", "Secara kekeluargaan"
  attachments?: Attachment[];
  createdAt?: any;
  updatedAt?: any;
  visibility?: string;
}
