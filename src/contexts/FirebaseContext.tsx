import React, { createContext, useContext, useEffect, useState } from 'react';
import { onSnapshot, query, orderBy, setDoc, deleteDoc, doc, serverTimestamp, where, getDoc, collection, getDocFromServer } from 'firebase/firestore';
import { 
  db, 
  storage, 
  ref, 
  uploadBytes, 
  getDownloadURL
} from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';
import { compressImage } from '../lib/imageUtils';
import { Student, StudentRecord } from '../types';

export interface CustomUser {
  uid: string;
  username: string;
  displayName: string;
}

interface FirebaseContextType {
  user: CustomUser | null;
  loading: boolean;
  students: Student[];
  records: StudentRecord[];
  availableUsers: { username: string; fullName: string }[];
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (username: string, password: string, fullName: string, recoveryPin: string) => Promise<void>;
  resetPassword: (username: string, recoveryPin: string, newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  addStudent: (student: Student) => Promise<void>;
  updateStudent: (student: Student) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  addRecord: (record: StudentRecord) => Promise<void>;
  updateRecord: (record: StudentRecord) => Promise<void>;
  deleteRecord: (id: string) => Promise<void>;
  uploadFile: (file: File, folder: string) => Promise<string>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CustomUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<StudentRecord[]>([]);
  const [availableUsers, setAvailableUsers] = useState<{ username: string; fullName: string }[]>([]);

  useEffect(() => {
    // Subscription to available users for login screen
    const unsubscribeUsers = onSnapshot(
      collection(db, 'users'), 
      (snapshot) => {
        const usersList = snapshot.docs.map(doc => ({
          username: doc.id,
          fullName: doc.data().fullName
        }));
        setAvailableUsers(usersList);
      },
      (error) => {
        console.error("Error fetching users list:", error);
      }
    );

    return () => unsubscribeUsers();
  }, []);

  useEffect(() => {
    // Safety timeout to ensure loading eventually turns false
    const safetyTimeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    async function initFirebase() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        console.log("Firestore connection test passed.");
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        } else {
          console.error("Firebase init error:", error);
        }
      } finally {
        setLoading(false);
        clearTimeout(safetyTimeout);
      }
    }
    initFirebase();

    // Check for existing session
    const savedUser = localStorage.getItem('konselor_session');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed && typeof parsed.username === 'string') {
          setUser(parsed);
        } else {
          localStorage.removeItem('konselor_session');
        }
      } catch (e) {
        localStorage.removeItem('konselor_session');
      }
    }
  }, []);

  useEffect(() => {
    // We allow fetching data if user is set in local state (Custom Auth)
    if (!user) {
      setStudents([]);
      setRecords([]);
      return;
    }

    // Subscribe to Students
    const studentsUnsubscribe = onSnapshot(
      query(collection(db, 'students'), where('visibility', '==', 'school')),
      (snapshot) => {
        const studentList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
        setStudents(studentList);
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'students')
    );

    // Subscribe to Records
    const recordsUnsubscribe = onSnapshot(
      query(
        collection(db, 'records'), 
        where('visibility', '==', 'school'),
        orderBy('createdAt', 'desc')
      ),
      (snapshot) => {
        const recordList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudentRecord));
        setRecords(recordList);
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'records')
    );

    return () => {
      studentsUnsubscribe();
      recordsUnsubscribe();
    };
  }, [user]);

  const signIn = async (username: string, password: string) => {
    const lowerUsername = username.toLowerCase().trim();
    const userRef = doc(db, 'users', lowerUsername);
    try {
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        throw new Error("Username tidak ditemukan.");
      }

      const userData = userDoc.data();
      if (userData.password !== password) {
        throw new Error("Password salah.");
      }

      const sessionUser = {
        uid: lowerUsername,
        username: lowerUsername,
        displayName: userData.fullName
      };

      setUser(sessionUser);
      localStorage.setItem('konselor_session', JSON.stringify(sessionUser));
    } catch (error: any) {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.GET, `users/${lowerUsername}`);
      }
      console.error("Sign in error", error);
      throw error;
    }
  };

  const signUp = async (username: string, password: string, fullName: string, recoveryPin: string) => {
    const lowerUsername = username.toLowerCase().trim();
    const userRef = doc(db, 'users', lowerUsername);
    try {
      const userDoc = await getDoc(userRef);

      if (userDoc.exists()) {
        throw new Error("Username sudah digunakan.");
      }

      const newUser = {
        username: lowerUsername,
        password: password,
        fullName: fullName,
        recoveryPin: recoveryPin,
        createdAt: serverTimestamp()
      };

      await setDoc(userRef, newUser);
      
      const sessionUser = {
        uid: lowerUsername,
        username: lowerUsername,
        displayName: fullName
      };

      setUser(sessionUser);
      localStorage.setItem('konselor_session', JSON.stringify(sessionUser));
    } catch (error: any) {
      if (error.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.WRITE, `users/${lowerUsername}`);
      }
      console.error("Sign up error", error);
      throw error;
    }
  };

  const resetPassword = async (username: string, recoveryPin: string, newPassword: string) => {
    try {
      const lowerUsername = username.toLowerCase().trim();
      const userRef = doc(db, 'users', lowerUsername);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        throw new Error("Username tidak ditemukan.");
      }

      const userData = userDoc.data();
      if (userData.recoveryPin !== recoveryPin) {
        throw new Error("PIN Pemulihan salah.");
      }

      await setDoc(userRef, {
        password: newPassword,
        updatedAt: serverTimestamp()
      }, { merge: true });

    } catch (error: any) {
      console.error("Reset password error", error);
      throw error;
    }
  };

  const signOut = async () => {
    setUser(null);
    localStorage.removeItem('konselor_session');
  };

  const addStudent = async (student: Student) => {
    const path = `students/${student.id}`;
    try {
      await setDoc(doc(db, 'students', student.id), {
        ...student,
        visibility: 'school',
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const updateStudent = async (student: Student) => {
    const path = `students/${student.id}`;
    try {
      await setDoc(doc(db, 'students', student.id), {
        ...student,
        visibility: 'school',
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const deleteStudent = async (id: string) => {
    const path = `students/${id}`;
    try {
      await deleteDoc(doc(db, 'students', id));
    } catch (error: any) {
      console.error("Error deleting student:", error);
      handleFirestoreError(error, OperationType.DELETE, path);
      throw error;
    }
  };

  const addRecord = async (record: StudentRecord) => {
    const recordId = record.id || Math.random().toString(36).substr(2, 9);
    const path = `records/${recordId}`;
    try {
      await setDoc(doc(db, 'records', recordId), {
        ...record,
        id: recordId,
        authorId: user?.uid || null,
        visibility: 'school',
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const updateRecord = async (record: StudentRecord) => {
    const path = `records/${record.id}`;
    try {
      const { createdAt, ...data } = record;
      await setDoc(doc(db, 'records', record.id), {
        ...data,
        authorId: user?.uid || null,
        visibility: 'school',
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const deleteRecord = async (id: string) => {
    const path = `records/${id}`;
    try {
      await deleteDoc(doc(db, 'records', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const uploadFile = async (file: File, folder: string): Promise<string> => {
    if (!user) throw new Error("User harus login untuk mengupload file.");
    
    // Create a unique file name
    const timestamp = Date.now();
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const storageRef = ref(storage, `${folder}/${timestamp}_${cleanFileName}`);
    
    try {
      // Optimize image files before upload
      let fileToUpload: Blob | File = file;
      const isImage = file.type.startsWith('image/');
      
      if (isImage) {
        try {
          // Smaller max dimensions and lower quality to ensure small file size for fallback
          fileToUpload = await compressImage(file, 1000, 1000, 0.4); 
          console.log(`Compressed ${file.name}: ${(fileToUpload.size / 1024).toFixed(1)} KB`);
        } catch (compressError) {
          console.warn("Kompression gagal, menggunakan file asli", compressError);
        }
      }

      // Helper function for Base64 conversion
      const convertToBase64 = (blob: Blob | File): Promise<string> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      };

      // Try Storage with a 5-second timeout
      const storageUploadTask = async () => {
        const snapshot = await uploadBytes(storageRef, fileToUpload);
        return await getDownloadURL(snapshot.ref);
      };

      const timeout = (ms: number) => new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('TIMEOUT')), ms);
      });

      try {
        // Use Promise.race to switch to Base64 if Storage takes too long
        return await Promise.race([
          storageUploadTask(),
          timeout(60000) // 60 second timeout for Storage (increased for stability with 10MB files)
        ]);
      } catch (storageError: any) {
        // Only log warning if it's a timeout and file is small enough for fallback
        if (storageError.message === 'TIMEOUT' && fileToUpload.size < 700 * 1024) {
          console.log("Storage upload taking long, using fallback for small file...");
        } else if (storageError.message !== 'TIMEOUT') {
          console.warn("Storage upload failed, falling back to Base64 if possible:", storageError.message);
        }
        
        // Final size check for Firestore (max doc size is 1MB, we want to stay well under that)
        if (fileToUpload.size < 700 * 1024) {
          return await convertToBase64(fileToUpload);
        } else if (isImage) {
          // If image is still too big, try one more ultra-compression
          console.log("Image still too big for Base64, ultra-compressing...");
          const ultraSmall = await compressImage(file, 600, 600, 0.3);
          if (ultraSmall.size < 700 * 1024) {
            return await convertToBase64(ultraSmall);
          }
        }
        
        throw new Error(storageError.message === 'TIMEOUT' 
          ? "Gagal mengunggah file (Timeout). Pastikan koneksi stabil." 
          : "Gagal mengunggah file ke Storage.");
      }
    } catch (error: any) {
      console.error("General Upload error", error);
      throw error;
    }
  };

  return (
    <FirebaseContext.Provider value={{ 
      user, 
      loading, 
      students, 
      records, 
      availableUsers,
      signIn, 
      signUp,
      resetPassword,
      signOut,
      addStudent,
      updateStudent,
      deleteStudent,
      addRecord,
      updateRecord,
      deleteRecord,
      uploadFile
    }}>
      {children}
    </FirebaseContext.Provider>
  );
};

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
};
