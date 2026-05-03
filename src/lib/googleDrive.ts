
const SCOPES = 'https://www.googleapis.com/auth/drive.file';

export const uploadToDrive = async (filename: string, content: string, token: string) => {
  const metadata = {
    name: filename,
    mimeType: 'application/json',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([content], { type: 'application/json' }));

  const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  if (!response.ok) {
    const error = await response.json();
    // Jika token kadaluarsa (unauthorized), beri tahu user
    if (response.status === 401) {
      throw new Error('Sesi Google Drive berakhir. Silakan Logout lalu Login kembali.');
    }
    throw new Error('Gagal mengunggah ke Drive: ' + (error.error?.message || response.statusText));
  }

  return await response.json();
};

export const listBackups = async (token: string) => {
  const q = encodeURIComponent("name contains 'backup_bk_konselor' and mimeType = 'application/json' and trashed = false");
  
  const response = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&fields=files(id, name, createdTime)`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    if (response.status === 401) {
      throw new Error('Sesi Google Drive berakhir. Silakan Logout lalu Login kembali.');
    }
    throw new Error('Gagal mengambil daftar file di Drive: ' + (error.error?.message || response.statusText));
  }

  const data = await response.json();
  return data.files;
};

export const downloadFromDrive = async (fileId: string, token: string) => {
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Sesi Google Drive berakhir. Silakan Logout lalu Login kembali.');
    }
    throw new Error('Gagal mengunduh file dari Drive');
  }

  return await response.json();
};
