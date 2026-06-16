import React, { useState, useEffect, useMemo } from 'react';
import { 
  Home, Users, BookOpen, Calendar, FileText, 
  BarChart2, CheckSquare, Printer, LogOut, Menu, X, 
  Plus, Edit, Trash2, Download, Search, Upload, Settings, Camera, Image as ImageIcon, Bell, AlertTriangle
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  LineChart, Line, PieChart, Pie, Cell 
} from 'recharts';

// ==========================================
// 🔴 PENTING: GANTI URL DI BAWAH INI 🔴
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycbzAoMWxiTotJ-o2ZSCPX1O06c__mnhDv9LUTMSp1GLrh_A7Fw_fpBdxbz22rQYqLlvgkw/exec";

// Mock Data (Digunakan sebagai Fallback jika Database Gagal Diakses / Mode Offline)
const mockClasses = [{ id: 'C01', name: 'VII A', teacher: 'Ahmad, S.Pd', year: '2025/2026' }, { id: 'C02', name: 'VII B', teacher: 'Budi, S.Pd', year: '2025/2026' }];
const mockStudents = [{ nisn: '0011223344', name: 'Andi Saputra', gender: 'L', classId: 'VII A' }, { nisn: '0011223345', name: 'Bunga Lestari', gender: 'P', classId: 'VII A' }];
const mockAgendas = [{ id: 1, date: new Date().toISOString().split('T')[0], kegiatan: 'Materi Geografi', time: '07:30-09:00', class: 'VII A' }];
const mockJournals = [{ id: 1, date: new Date().toISOString().split('T')[0], class: 'VII A', material: 'Letak Geografis', present: 30, absent: 2, activities: 'Diskusi kelompok', assignment: 'LKS Hal 10', obstacles: '-', followup: '-' }];
const mockGrades = [{ nisn: '0011223344', name: 'Andi Saputra', class: 'VII A', uh: 80, pts: 75, pas: 80, praktik: 80, proyek: 85, produk: 80 }];
const mockAttendances = [{ date: new Date().toISOString().split('T')[0], nisn: '0011223344', name: 'Andi Saputra', class: 'VII A', status: 'Hadir' }];

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false); // State untuk mendeteksi error koneksi
  
  // Custom Confirm Modal State
  const [confirmConfig, setConfirmConfig] = useState({ isOpen: false, message: '', onConfirm: null });

  // System States
  const [adminCredentials, setAdminCredentials] = useState({ username: 'admin', password: 'admin123' });
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [appLogo, setAppLogo] = useState(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Data States
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [agendas, setAgendas] = useState([]);
  const [journals, setJournals] = useState([]);
  const [grades, setGrades] = useState([]);
  const [attendances, setAttendances] = useState([]);

  // Fungsi Pembantu untuk Mengirim Data ke Google Sheets (POST)
  const syncToDatabase = async (sheetName, actionMethod, payloadData) => {
    if (API_URL.includes("MASUKKAN_URL") || isOfflineMode) return; 
    
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8', // Menggunakan text/plain mencegah error CORS preflight di Apps Script
        },
        body: JSON.stringify({
          action: sheetName,
          method: actionMethod,
          payload: payloadData
        }),
      });
    } catch (error) {
      console.warn(`Peringatan: Gagal sinkronisasi ke sheet ${sheetName}. Mode lokal aktif.`);
      showToast('⚠️ Gagal menyimpan ke Database (Masalah Koneksi)');
    }
  };

  // ==========================================
  // MENARIK DATA DARI GOOGLE SHEETS SAAT LOGIN
  // ==========================================
  useEffect(() => {
    if (!isAuthenticated) return;
    if (API_URL.includes("MASUKKAN_URL")) {
      // Jika URL belum diganti, langsung mode offline
      setIsOfflineMode(true);
      setClasses(mockClasses); setStudents(mockStudents); setAgendas(mockAgendas); setJournals(mockJournals); setGrades(mockGrades); setAttendances(mockAttendances);
      return;
    }

    const fetchAllData = async () => {
      setIsLoading(true);
      try {
        const [resKelas, resSiswa, resAgenda, resJurnal, resNilai, resAbsensi] = await Promise.all([
          fetch(`${API_URL}?action=Kelas`),
          fetch(`${API_URL}?action=Siswa`),
          fetch(`${API_URL}?action=Agenda`),
          fetch(`${API_URL}?action=Jurnal`),
          fetch(`${API_URL}?action=Nilai`),
          fetch(`${API_URL}?action=Absensi`)
        ]);

        // Cek apakah response berupa HTML (biasanya terjadi jika deployment GAS salah permission)
        const checkContentType = (res) => {
           const type = res.headers.get('content-type');
           if (type && type.includes('text/html')) throw new Error('API mengembalikan HTML (Masalah Permission Apps Script)');
           if (!res.ok) throw new Error('Network response not ok');
        };

        checkContentType(resKelas);

        setClasses(await resKelas.json() || []);
        setStudents(await resSiswa.json() || []);
        setAgendas(await resAgenda.json() || []);
        setJournals(await resJurnal.json() || []);
        setGrades(await resNilai.json() || []);
        setAttendances(await resAbsensi.json() || []);
        setIsOfflineMode(false);

      } catch (error) {
        // Menggunakan console.warn agar tidak memunculkan overlay error merah di layar pengguna
        console.warn("Beralih ke mode offline. API Google Sheets gagal diakses. Pastikan Deployment URL valid dan akses diset ke 'Anyone'.");
        setIsOfflineMode(true);
        // Load data palsu agar aplikasi tidak kosong & rusak saat dites
        setClasses(mockClasses); setStudents(mockStudents); setAgendas(mockAgendas); setJournals(mockJournals); setGrades(mockGrades); setAttendances(mockAttendances);
        showToast("⚠️ Beralih ke Mode Lokal: Gagal terhubung ke Database API.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllData();
  }, [isAuthenticated]);

  const downloadAsPDF = (filename) => {
    showToast('Sedang men-generate PDF, mohon tunggu sebentar...');
    
    const executePDFDownload = () => {
      const element = document.getElementById('print-area');
      if (!element) return window.print(); // Fallback jika id tidak ditemukan
      
      const opt = {
        margin:       [0.5, 0.5, 0.5, 0.5],
        filename:     `${filename.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true, logging: false },
        jsPDF:        { unit: 'in', format: 'a4', orientation: 'landscape' }
      };
      
      window.html2pdf().set(opt).from(element).save().then(() => {
        showToast('Dokumen PDF berhasil diunduh!');
      });
    };

    if (window.html2pdf) {
      executePDFDownload();
    } else {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      script.onload = executePDFDownload;
      document.head.appendChild(script);
    }
  };

  const exportToCSV = (filename, data, columns) => {
    const csvContent = [
      columns.map(col => col.header).join(','),
      ...data.map(row => columns.map(col => `"${row[col.key] !== undefined ? row[col.key] : ''}"`).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename + '.csv';
    link.click();
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const requestConfirm = (message, onConfirmCallback) => {
    setConfirmConfig({ isOpen: true, message, onConfirm: onConfirmCallback });
  };

  if (!isAuthenticated) {
    return <LoginScreen onLogin={() => setIsAuthenticated(true)} credentials={adminCredentials} appLogo={appLogo} />;
  }

  if (isLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-blue-50">
         <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-4"></div>
         <h2 className="text-xl font-bold text-blue-800">Menghubungkan ke Database...</h2>
         <p className="text-gray-500 text-sm mt-2">Menarik data dari Google Sheets API</p>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard classes={classes} students={students} agendas={agendas} journals={journals} grades={grades} attendances={attendances} profilePhoto={profilePhoto} isOfflineMode={isOfflineMode} />;
      case 'kelas': return <DataKelas classes={classes} setClasses={setClasses} exportCSV={exportToCSV} showToast={showToast} requestConfirm={requestConfirm} syncToDatabase={syncToDatabase} />;
      case 'siswa': return <DataSiswa students={students} setStudents={setStudents} classes={classes} exportCSV={exportToCSV} showToast={showToast} requestConfirm={requestConfirm} syncToDatabase={syncToDatabase} />;
      case 'agenda-guru': return <AgendaGuru agendas={agendas} setAgendas={setAgendas} classes={classes} downloadAsPDF={downloadAsPDF} showToast={showToast} requestConfirm={requestConfirm} syncToDatabase={syncToDatabase} />;
      case 'jurnal': return <JurnalMengajar journals={journals} setJournals={setJournals} classes={classes} downloadAsPDF={downloadAsPDF} exportCSV={exportToCSV} showToast={showToast} students={students} requestConfirm={requestConfirm} syncToDatabase={syncToDatabase} />;
      case 'penilaian': return <PenilaianSiswa grades={grades} setGrades={setGrades} students={students} classes={classes} journals={journals} showToast={showToast} requestConfirm={requestConfirm} syncToDatabase={syncToDatabase} />;
      case 'rekap': return <RekapNilai grades={grades} exportCSV={exportToCSV} downloadAsPDF={downloadAsPDF} classes={classes} journals={journals} />;
      case 'absensi': return <AbsensiSiswa attendances={attendances} setAttendances={setAttendances} students={students} classes={classes} showToast={showToast} syncToDatabase={syncToDatabase} />;
      case 'laporan': return <LaporanOtomatis downloadAsPDF={downloadAsPDF} showToast={showToast} exportCSV={exportToCSV} agendas={agendas} journals={journals} attendances={attendances} grades={grades} students={students} classes={classes} setActiveTab={setActiveTab} />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row font-sans overflow-hidden">
      <div className="md:hidden bg-blue-800 text-white p-4 flex justify-between items-center shadow-md z-50">
        <div className="flex items-center space-x-2">
          {appLogo && <img src={appLogo} alt="Logo" className="w-8 h-8 rounded" />}
          <h1 className="text-xl font-bold">Edu Teach</h1>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar */}
      <div className={`${isMobileMenuOpen ? 'flex' : 'hidden'} md:flex flex-col bg-blue-900 text-white shadow-xl flex-shrink-0 z-50 transition-all duration-300 ease-in-out w-full ${isSidebarCollapsed ? 'md:w-20' : 'md:w-64'} h-[calc(100vh-60px)] md:h-screen`}>
        <div className={`p-6 hidden md:block border-b border-blue-800 transition-all duration-300 h-[88px] overflow-hidden ${isSidebarCollapsed ? 'text-center px-2' : 'flex items-center space-x-3'}`}>
          {!isSidebarCollapsed ? (
             <div className="flex items-center space-x-3 whitespace-nowrap">
               {appLogo ? <img src={appLogo} alt="Logo" className="w-10 h-10 object-contain rounded bg-white p-1" /> : <div className="w-10 h-10 bg-blue-700 rounded-lg flex items-center justify-center font-bold text-lg border border-blue-600 shadow-sm">ET</div>}
               <div>
                <h1 className="text-xl font-bold tracking-wide">Edu Teach</h1>
                <p className="text-blue-300 text-xs mt-0.5">Teacher App</p>
               </div>
             </div>
          ) : (
            appLogo ? <img src={appLogo} alt="Logo" className="w-10 h-10 mx-auto object-contain rounded bg-white p-1 mt-1" /> : <h1 className="text-2xl font-bold tracking-wider mt-2">ET</h1>
          )}
        </div>
        <nav className="p-4 space-y-1 overflow-y-auto flex-1">
          <NavItem icon={<Home size={20}/>} label="Dashboard" isActive={activeTab === 'dashboard'} onClick={() => {setActiveTab('dashboard'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<BookOpen size={20}/>} label="Data Kelas" isActive={activeTab === 'kelas'} onClick={() => {setActiveTab('kelas'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<Users size={20}/>} label="Data Siswa" isActive={activeTab === 'siswa'} onClick={() => {setActiveTab('siswa'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<Calendar size={20}/>} label="Agenda Guru" isActive={activeTab === 'agenda-guru'} onClick={() => {setActiveTab('agenda-guru'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<FileText size={20}/>} label="Jurnal Mengajar" isActive={activeTab === 'jurnal'} onClick={() => {setActiveTab('jurnal'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<CheckSquare size={20}/>} label="Penilaian Siswa" isActive={activeTab === 'penilaian'} onClick={() => {setActiveTab('penilaian'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<BarChart2 size={20}/>} label="Rekap Nilai" isActive={activeTab === 'rekap'} onClick={() => {setActiveTab('rekap'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<Users size={20}/>} label="Absensi Siswa" isActive={activeTab === 'absensi'} onClick={() => {setActiveTab('absensi'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
          <NavItem icon={<Printer size={20}/>} label="Laporan Otomatis" isActive={activeTab === 'laporan'} onClick={() => {setActiveTab('laporan'); setIsMobileMenuOpen(false)}} isCollapsed={isSidebarCollapsed} />
        </nav>
        <div className="p-4 border-t border-blue-800 bg-blue-900 mt-auto">
          <button onClick={() => setIsAuthenticated(false)} className={`flex items-center w-full py-2 text-red-300 hover:bg-blue-800 hover:text-red-100 rounded transition-colors ${isSidebarCollapsed ? 'justify-center px-0' : 'px-4'}`} title="Logout">
            <LogOut size={20} className={isSidebarCollapsed ? '' : 'mr-3'} /> 
            {!isSidebarCollapsed && "Logout"}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="bg-white shadow-sm p-4 flex justify-between items-center print:hidden">
          <div className="flex items-center">
            <button onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)} className="hidden md:flex items-center justify-center mr-4 p-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 focus:outline-none transition-colors border border-blue-100 shadow-sm" title="Sembunyikan/Tampilkan Menu">
              <Menu size={20} />
            </button>
            <h2 className="text-xl font-semibold text-gray-800 capitalize">{activeTab.replace('-', ' ')}</h2>
            {isOfflineMode && <span className="ml-3 bg-orange-100 text-orange-700 text-xs font-bold px-2 py-1 rounded border border-orange-200 hidden sm:inline-flex items-center"><AlertTriangle size={14} className="mr-1"/> Offline Mode</span>}
          </div>
          <div className="flex items-center space-x-4">
            <div className="relative cursor-pointer text-gray-500 hover:text-blue-600 transition">
              <Bell size={20} />
              <span className="absolute -top-1 -right-1 bg-red-500 w-2.5 h-2.5 rounded-full border-2 border-white"></span>
            </div>
            <div onClick={() => setIsProfileModalOpen(true)} className="flex items-center space-x-3 cursor-pointer hover:bg-gray-50 p-1.5 rounded-lg transition border border-transparent hover:border-gray-200">
              {profilePhoto ? (
                <img src={profilePhoto} alt="Profile" className="w-9 h-9 rounded-full object-cover border-2 border-blue-100 shadow-sm" />
              ) : (
                <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold shadow-sm border border-blue-200">MH</div>
              )}
              <div className="hidden sm:block text-right">
                <span className="block text-sm font-bold text-gray-700 leading-tight">Syahril Hamsin</span>
                <span className="block text-xs text-gray-500">Administrator</span>
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-4 md:p-6 print:p-0 print:bg-white pb-24 md:pb-6 relative scroll-smooth">
          {renderContent()}
        </main>
      </div>
      
      {toastMsg && (
        <div className="fixed bottom-4 right-4 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg z-[200] transition-all duration-300 font-medium max-w-sm">
          {toastMsg}
        </div>
      )}

      {confirmConfig.isOpen && (
        <ConfirmModal 
          message={confirmConfig.message} 
          onConfirm={() => {
            if(confirmConfig.onConfirm) confirmConfig.onConfirm();
            setConfirmConfig({ isOpen: false, message: '', onConfirm: null });
          }} 
          onCancel={() => setConfirmConfig({ isOpen: false, message: '', onConfirm: null })} 
        />
      )}

      {isProfileModalOpen && (
        <ProfileSettingsModal 
          onClose={() => setIsProfileModalOpen(false)} 
          adminCredentials={adminCredentials}
          setAdminCredentials={setAdminCredentials}
          profilePhoto={profilePhoto}
          setProfilePhoto={setProfilePhoto}
          appLogo={appLogo}
          setAppLogo={setAppLogo}
          showToast={showToast}
        />
      )}
    </div>
  );
}

const NavItem = ({ icon, label, isActive, onClick, isCollapsed }) => (
  <button
    onClick={onClick}
    title={isCollapsed ? label : ""}
    className={`flex items-center w-full py-3 rounded-lg mb-1 transition-all duration-300 overflow-hidden ${isCollapsed ? 'justify-center px-0' : 'px-4'} ${
      isActive ? 'bg-blue-800 text-white border-l-4 border-blue-400' : 'text-blue-100 hover:bg-blue-800 hover:text-white'
    }`}
  >
    <span className={isCollapsed ? '' : 'mr-3'}>{icon}</span>
    {!isCollapsed && <span className="font-medium text-sm whitespace-nowrap">{label}</span>}
  </button>
);

const LoginScreen = ({ onLogin, credentials, appLogo }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    if (username === credentials.username && password === credentials.password) {
      onLogin();
    } else {
      setError(`Username atau password salah!`);
    }
  };

  return (
    <div className="min-h-screen bg-blue-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-blue-600"></div>
        <div className="text-center mb-8">
           {appLogo ? (
             <img src={appLogo} alt="Logo" className="h-20 mx-auto mb-4 object-contain" />
           ) : (
             <div className="w-16 h-16 bg-blue-600 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-md">
               <BookOpen size={32} className="text-white" />
             </div>
           )}
          <h1 className="text-3xl font-bold text-gray-800 mb-1">Edu Teach</h1>
          <p className="text-gray-500 font-medium">Sistem Manajemen Pembelajaran</p>
        </div>
        {error && <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-3 rounded mb-6 text-sm">{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="mb-5">
            <label className="block text-gray-700 text-sm font-bold mb-2">Username Admin</label>
            <input type="text" value={username} onChange={e => setUsername(e.target.value)} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" placeholder="Masukkan username" required />
          </div>
          <div className="mb-8">
            <label className="block text-gray-700 text-sm font-bold mb-2">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" placeholder="Masukkan password" required />
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white font-bold py-3.5 px-4 rounded-lg hover:bg-blue-700 shadow-md hover:shadow-lg transition-all duration-200">
            Masuk Ke Sistem
          </button>
        </form>
      </div>
    </div>
  );
};

const ProfileSettingsModal = ({ onClose, adminCredentials, setAdminCredentials, profilePhoto, setProfilePhoto, appLogo, setAppLogo, showToast }) => {
  const [username, setUsername] = useState(adminCredentials.username);
  const [password, setPassword] = useState(adminCredentials.password);

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setProfilePhoto(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setAppLogo(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    setAdminCredentials({ username, password });
    showToast('Profil dan pengaturan berhasil disimpan!');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[200] p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl">
          <h2 className="text-xl font-bold flex items-center text-gray-800"><Settings size={20} className="mr-2 text-blue-600"/> Pengaturan Sistem</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition"><X size={24}/></button>
        </div>
        
        <form onSubmit={handleSave} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Foto Profil Guru</label>
            <div className="flex items-center space-x-4">
               {profilePhoto ? <img src={profilePhoto} alt="Preview" className="w-16 h-16 rounded-full object-cover border shadow-sm" /> : <div className="w-16 h-16 bg-gray-100 border-2 border-dashed border-gray-300 rounded-full flex items-center justify-center text-gray-400"><Camera size={24}/></div>}
               <label className="cursor-pointer bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition shadow-sm font-medium">
                 Ganti Foto
                 <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
               </label>
               {profilePhoto && <button type="button" onClick={() => setProfilePhoto(null)} className="text-red-500 text-sm hover:underline">Hapus</button>}
            </div>
          </div>

          <div className="border-t pt-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Logo Aplikasi / Sekolah</label>
            <div className="flex items-center space-x-4">
               {appLogo ? <img src={appLogo} alt="Logo Preview" className="w-16 h-16 rounded object-contain border bg-gray-50 shadow-sm p-1" /> : <div className="w-16 h-16 bg-gray-100 border-2 border-dashed border-gray-300 rounded flex items-center justify-center text-gray-400"><ImageIcon size={24}/></div>}
               <label className="cursor-pointer bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition shadow-sm font-medium">
                 Pilih Logo
                 <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
               </label>
               {appLogo && <button type="button" onClick={() => setAppLogo(null)} className="text-red-500 text-sm hover:underline">Hapus</button>}
            </div>
          </div>

          <div className="border-t pt-4 space-y-4">
             <h3 className="text-sm font-bold text-blue-600 mb-3 uppercase tracking-wider">Kredensial Admin</h3>
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Username Login</label>
               <input type="text" required value={username} onChange={e => setUsername(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow bg-gray-50" />
             </div>
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Password Baru</label>
               <input type="text" required value={password} onChange={e => setPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow bg-gray-50" />
             </div>
          </div>

          <div className="pt-4 flex justify-end space-x-3">
             <button type="button" onClick={onClose} className="px-5 py-2.5 border rounded-lg hover:bg-gray-50 font-medium">Batal</button>
             <button type="submit" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-md">Simpan Pengaturan</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const ConfirmModal = ({ message, onConfirm, onCancel }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[300] p-4 backdrop-blur-sm transition-opacity">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 transform transition-all scale-100">
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4 shadow-sm border border-red-200">
            <Trash2 size={28} />
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Konfirmasi Penghapusan</h2>
          <p className="text-gray-600 text-sm mb-6 px-2">{message}</p>
          <div className="flex w-full space-x-3">
             <button onClick={onCancel} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-semibold transition">Batal</button>
             <button onClick={onConfirm} className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold shadow-md transition">Ya, Hapus!</button>
          </div>
        </div>
      </div>
    </div>
  )
}

const Dashboard = ({ classes, students, agendas, journals, grades, attendances, profilePhoto, isOfflineMode }) => {
  const pieData = [
    { name: 'Hadir', value: attendances.filter(a => a.status === 'Hadir').length || 1 },
    { name: 'Izin/Sakit', value: attendances.filter(a => a.status === 'Izin' || a.status === 'Sakit').length || 0 },
    { name: 'Alpha', value: attendances.filter(a => a.status === 'Alpha').length || 0 },
  ];
  const COLORS = ['#10B981', '#F59E0B', '#EF4444'];

  const barData = [
    { name: 'Agenda Guru', pertemuan: agendas.length },
    { name: 'Jurnal Terisi', pertemuan: journals.length },
  ];

  const todayDate = new Date();
  const upcomingAgendas = [...agendas].filter(a => {
    return new Date(a.date) >= todayDate || a.date === todayDate.toISOString().split('T')[0];
  }).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 3);

  const formatDateIndo = (dateStr) => {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('id-ID', options);
  };

  return (
    <div className="space-y-6">
      {isOfflineMode && (
        <div className="bg-orange-50 border-l-4 border-orange-500 p-4 rounded-xl text-orange-800 mb-6 font-bold shadow-sm flex items-start gap-3">
          <AlertTriangle className="flex-shrink-0 mt-0.5 text-orange-500" />
          <div>
            <p>MODE LOKAL AKTIF</p>
            <p className="text-sm font-normal mt-1">
              Gagal terhubung ke Database Google Sheets API. Pastikan Deployment URL Anda benar dan opsi <strong>Who has access</strong> diset ke <strong>Anyone</strong> (Siapa saja). 
              <br/><em>Catatan: Data yang ditampilkan saat ini adalah data contoh dan perubahan tidak akan tersimpan secara permanen.</em>
            </p>
          </div>
        </div>
      )}
      
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl opacity-50 -mr-20 -mt-20"></div>
        <div className="flex items-center space-x-5 z-10">
          {profilePhoto ? (
            <img src={profilePhoto} alt="Profile" className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-lg" />
          ) : (
            <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center text-blue-700 text-3xl font-bold shadow-md border-2 border-white">MH</div>
          )}
          <div>
            <h2 className="text-3xl font-extrabold text-gray-800">Muh. Syahril Hamsin, M.Pd</h2>
            <p className="text-blue-600 font-medium mt-1">Mata Pelajaran: Ilmu Pengetahuan Sosial (IPS)</p>
          </div>
        </div>
        <div className="mt-6 md:mt-0 text-center md:text-right bg-gray-50 p-4 rounded-xl border z-10 w-full md:w-auto">
          <p className="text-sm text-gray-500 mb-1">Tahun Pelajaran: <span className="font-bold text-gray-800">2025/2026</span></p>
          <p className="text-sm text-gray-500">Semester: <span className="font-bold text-gray-800">Ganjil</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Jumlah Kelas" value={classes.length} icon={<BookOpen size={24} className="text-blue-500"/>} color="bg-blue-50 border-blue-100" />
        <StatCard title="Jumlah Siswa" value={students.length} icon={<Users size={24} className="text-green-500"/>} color="bg-green-50 border-green-100" />
        <StatCard title="Agenda Guru" value={agendas.length} icon={<Calendar size={24} className="text-purple-500"/>} color="bg-purple-50 border-purple-100" />
        <StatCard title="Jurnal Terisi" value={journals.length} icon={<FileText size={24} className="text-yellow-500"/>} color="bg-yellow-50 border-yellow-100" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:col-span-1 flex flex-col">
          <h3 className="text-lg font-bold mb-4 text-gray-800 flex items-center border-b pb-2"><Calendar size={20} className="mr-2 text-blue-600" /> Agenda Terdekat</h3>
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {upcomingAgendas.length > 0 ? upcomingAgendas.map((ag, idx) => (
              <div key={idx} className="bg-blue-50/50 border border-blue-100 p-4 rounded-xl hover:shadow-md transition duration-300">
                <div className="flex justify-between items-start mb-2">
                  <span className="bg-blue-600 text-white text-xs px-2.5 py-1 rounded-full font-bold shadow-sm">{ag.class === '-' ? 'Umum' : `Kelas ${ag.class}`}</span>
                  <span className="text-xs font-bold text-blue-800 bg-blue-100 px-2 py-1 rounded">{ag.time}</span>
                </div>
                <h4 className="font-bold text-gray-800 mb-1">{ag.kegiatan}</h4>
                <p className="text-xs text-gray-500 flex items-center"><Calendar size={12} className="mr-1"/> {formatDateIndo(ag.date)}</p>
              </div>
            )) : (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 py-10">
                <Calendar size={48} className="mb-3 opacity-20" />
                <p className="text-sm">Tidak ada agenda terdekat.</p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-bold mb-4 text-gray-800 border-b pb-2">Kehadiran Siswa (Overall)</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={5} dataKey="value">
                    {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{borderRadius: '8px', border:'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'}} />
                  <Legend iconType="circle" wrapperStyle={{fontSize: '12px', paddingTop: '10px'}} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-bold mb-4 text-gray-800 border-b pb-2">Trend Aktivitas</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{top: 10, right: 10, left: -20, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#6b7280'}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#6b7280'}} />
                  <Tooltip cursor={{fill: '#f3f4f6'}} contentStyle={{borderRadius: '8px', border:'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'}} />
                  <Bar dataKey="pertemuan" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, color }) => (
  <div className={`bg-white p-6 rounded-xl shadow-sm border-b-4 flex items-center transition-transform hover:-translate-y-1 hover:shadow-md ${color.split(' ')[1]}`}>
    <div className={`p-4 rounded-xl ${color.split(' ')[0]} mr-4 shadow-inner`}>{icon}</div>
    <div>
      <p className="text-sm text-gray-500 font-medium mb-1">{title}</p>
      <h3 className="text-3xl font-black text-gray-800">{value}</h3>
    </div>
  </div>
);

const DataKelas = ({ classes, setClasses, exportCSV, showToast, requestConfirm, syncToDatabase }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  
  const filtered = classes.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const handleDelete = (id) => {
    requestConfirm('Apakah Anda yakin ingin menghapus kelas ini beserta seluruh konfigurasinya?', () => {
      setClasses(classes.filter(c => c.id !== id));
      showToast('Kelas berhasil dihapus!');
      syncToDatabase('Kelas', 'DELETE', { id: id }); 
    });
  };

  const handleSave = (data) => {
    if (editData) {
      setClasses(classes.map(c => c.id === editData.id ? { ...c, ...data } : c));
      showToast('Kelas berhasil diupdate!');
      syncToDatabase('Kelas', 'UPDATE', data); 
    } else {
      const newData = { ...data, id: data.id || `C${Date.now().toString().slice(-3)}` };
      setClasses([...classes, newData]);
      showToast('Kelas baru berhasil ditambahkan!');
      syncToDatabase('Kelas', 'CREATE', newData); 
    }
  };

  const fields = [
    { key: 'id', label: 'ID Kelas', required: true },
    { key: 'name', label: 'Nama Kelas', required: true },
    { key: 'teacher', label: 'Wali Kelas', required: true },
    { key: 'year', label: 'Tahun Pelajaran', required: true }
  ];

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <h3 className="text-lg font-bold">Manajemen Kelas</h3>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
            <input type="text" placeholder="Cari kelas..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none w-full bg-gray-50" />
          </div>
          <button onClick={() => { setEditData(null); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700 font-medium flex-shrink-0 shadow-sm">
            <Plus size={18} className="mr-2 hidden sm:block" /> Tambah
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-t text-sm text-gray-600">
              <th className="p-4 font-semibold">ID Kelas</th>
              <th className="p-4 font-semibold">Nama Kelas</th>
              <th className="p-4 font-semibold">Wali Kelas</th>
              <th className="p-4 font-semibold">Tahun Pelajaran</th>
              <th className="p-4 font-semibold text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c, i) => (
              <tr key={i} className="border-b hover:bg-gray-50 transition">
                <td className="p-4">{c.id}</td>
                <td className="p-4 font-bold text-gray-800">{c.name}</td>
                <td className="p-4">{c.teacher}</td>
                <td className="p-4">{c.year}</td>
                <td className="p-4 flex justify-center space-x-2">
                  <button onClick={() => { setEditData(c); setIsModalOpen(true); }} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition" title="Edit"><Edit size={16}/></button>
                  <button onClick={() => handleDelete(c.id)} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded transition" title="Hapus"><Trash2 size={16}/></button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan="5" className="p-8 text-center text-gray-500 bg-gray-50">Belum ada data kelas.</td></tr>}
          </tbody>
        </table>
      </div>
      <FormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editData ? "Edit Kelas" : "Tambah Kelas"} fields={fields} initialData={editData} onSubmit={handleSave} />
    </div>
  );
};

const DataSiswa = ({ students, setStudents, classes, exportCSV, showToast, requestConfirm, syncToDatabase }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilterClass, setSelectedFilterClass] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkClass, setBulkClass] = useState('');
  const [editData, setEditData] = useState(null);

  const filtered = students.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.nisn.includes(searchTerm);
    const matchClass = selectedFilterClass ? s.classId === selectedFilterClass : true;
    return matchSearch && matchClass;
  });

  const handleDelete = (nisn) => {
    requestConfirm('Hapus data siswa ini secara permanen dari sistem?', () => {
      setStudents(students.filter(s => s.nisn !== nisn));
      showToast('Data siswa berhasil dihapus!');
      syncToDatabase('Siswa', 'DELETE', { nisn: nisn });
    });
  };

  const handleSave = (data) => {
    if (editData) {
      setStudents(students.map(s => s.nisn === editData.nisn ? { ...s, ...data } : s));
      showToast('Data siswa berhasil diupdate!');
      syncToDatabase('Siswa', 'UPDATE', data);
    } else {
      setStudents([...students, data]);
      showToast('Siswa baru berhasil ditambahkan!');
      syncToDatabase('Siswa', 'CREATE', data);
    }
  };

  const handleBulkSave = (e) => {
    e.preventDefault();
    if(!bulkClass) {
        showToast('Pilih kelas terlebih dahulu!');
        return;
    }
    const lines = bulkText.split('\n');
    const newStudents = [];
    lines.forEach(line => {
        const parts = line.split('\t');
        if(parts.length >= 2) {
            newStudents.push({
                nisn: parts[0].trim(),
                name: parts[1].trim(),
                gender: parts[2] ? parts[2].trim() : 'L',
                classId: bulkClass
            });
        }
    });

    if(newStudents.length > 0) {
        setStudents([...students, ...newStudents]);
        showToast(`${newStudents.length} siswa berhasil diimport ke kelas ${bulkClass}!`);
        newStudents.forEach(stu => syncToDatabase('Siswa', 'CREATE', stu)); 
        
        setIsBulkModalOpen(false);
        setBulkText('');
    } else {
        showToast('Format data tidak valid. Pastikan copy dari Excel (NISN, Nama, L/P)');
    }
  };

  const classOptions = classes.map(c => ({ value: c.name, label: c.name }));
  const fields = [
    { key: 'nisn', label: 'NISN', required: true },
    { key: 'name', label: 'Nama Lengkap', required: true },
    { key: 'gender', label: 'Jenis Kelamin', type: 'select', options: [{value:'L', label:'Laki-laki'}, {value:'P', label:'Perempuan'}], required: true },
    { key: 'classId', label: 'Kelas', type: 'select', options: classOptions, required: true }
  ];

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <h3 className="text-lg font-bold">Data Induk Siswa</h3>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select value={selectedFilterClass} onChange={e => setSelectedFilterClass(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm bg-white font-medium flex-1 md:flex-none">
            <option value="">Semua Kelas</option>
            {classes.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
          <div className="relative flex-1 md:flex-none">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
            <input type="text" placeholder="Cari NISN/Nama..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border rounded-lg outline-none w-full shadow-sm" />
          </div>
          <button onClick={() => setIsBulkModalOpen(true)} className="bg-yellow-500 text-white px-4 py-2 rounded-lg flex items-center hover:bg-yellow-600 font-medium shadow-sm transition flex-1 md:flex-none justify-center">
            <Upload size={18} className="mr-2" /> Import
          </button>
          <button onClick={() => { setEditData(null); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700 font-medium shadow-sm transition flex-1 md:flex-none justify-center">
            <Plus size={18} className="mr-2" /> Tambah
          </button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 border-b text-gray-600">
              <th className="p-4 font-bold">NISN</th>
              <th className="p-4 font-bold">Nama Lengkap</th>
              <th className="p-4 font-bold">L/P</th>
              <th className="p-4 font-bold">Kelas</th>
              <th className="p-4 font-bold text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s, i) => (
              <tr key={i} className="border-b hover:bg-blue-50/30 transition">
                <td className="p-4 text-gray-600">{s.nisn}</td>
                <td className="p-4 font-bold text-gray-800">{s.name}</td>
                <td className="p-4">{s.gender}</td>
                <td className="p-4"><span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-md text-xs font-bold border border-blue-200">{s.classId}</span></td>
                <td className="p-4 flex justify-center space-x-2">
                  <button onClick={() => { setEditData(s); setIsModalOpen(true); }} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition" title="Edit"><Edit size={16}/></button>
                  <button onClick={() => handleDelete(s.nisn)} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded transition" title="Hapus"><Trash2 size={16}/></button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan="5" className="p-8 text-center text-gray-500 bg-gray-50">Belum ada data siswa.</td></tr>}
          </tbody>
        </table>
      </div>
      <FormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editData ? "Edit Siswa" : "Tambah Siswa"} fields={fields} initialData={editData} onSubmit={handleSave} />
      
      {/* Bulk Import Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[200] p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                <div className="p-6 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-800">Import Data Siswa</h2>
                    <button onClick={() => setIsBulkModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition"><X size={20}/></button>
                </div>
                <form onSubmit={handleBulkSave} className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">Pilih Kelas Tujuan</label>
                        <select required value={bulkClass} onChange={e => setBulkClass(e.target.value)} className="w-full border rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 transition-shadow">
                            <option value="">-- Pilih Kelas --</option>
                            {classes.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-2">Paste Data dari Excel</label>
                        <p className="text-xs text-gray-500 mb-2">Copy 3 kolom dari Excel secara berurutan: <strong className="text-blue-600">NISN, Nama Lengkap, L/P</strong> lalu paste di kotak bawah ini.</p>
                        <textarea required value={bulkText} onChange={e => setBulkText(e.target.value)} rows="8" className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm bg-gray-50 whitespace-pre" placeholder="0011223344&#9;Andi Saputra&#9;L&#10;0011223345&#9;Bunga Lestari&#9;P"></textarea>
                    </div>
                    <div className="flex justify-end space-x-3 pt-2">
                        <button type="button" onClick={() => setIsBulkModalOpen(false)} className="px-5 py-2.5 border rounded-lg hover:bg-gray-50 font-medium">Batal</button>
                        <button type="submit" className="px-5 py-2.5 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 font-medium shadow-md">Import Data</button>
                    </div>
                </form>
            </div>
        </div>
      )}
    </div>
  );
};

const PenilaianSiswa = ({ grades, setGrades, students, classes, journals, showToast, requestConfirm, syncToDatabase }) => {
  const [selectedClass, setSelectedClass] = useState(classes[0]?.name || '');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);

  const calculateAvgTugas = (nisn) => {
    const studentJournals = journals.filter(j => j.grades && j.grades[nisn] !== undefined);
    if (studentJournals.length === 0) return 0;
    const total = studentJournals.reduce((sum, j) => sum + j.grades[nisn], 0);
    return Math.round(total / studentJournals.length);
  };

  const calculateFinal = (g, avgTugas) => {
    return (0.3 * avgTugas) + (0.2 * (g.uh || 0)) + (0.25 * (g.pts || 0)) + (0.25 * (g.pas || 0));
  };

  const getPredicate = (score) => {
    if (score >= 90) return 'A';
    if (score >= 80) return 'B';
    if (score >= 70) return 'C';
    return 'D';
  };

  const classStudents = students.filter(s => s.classId === selectedClass);
  const displayGrades = classStudents.map(s => {
    const g = grades.find(gr => gr.nisn === s.nisn) || { uh: 0, pts: 0, pas: 0, praktik: 0, proyek: 0, produk: 0 };
    const avgTugas = calculateAvgTugas(s.nisn);
    const final = calculateFinal(g, avgTugas);
    return { ...s, ...g, avgTugas, final, predicate: getPredicate(final) };
  }).sort((a, b) => b.final - a.final);

  const handleDeleteGrade = (nisn) => {
      requestConfirm('Reset semua nilai ujian siswa ini menjadi 0?', () => {
          setGrades(grades.filter(g => g.nisn !== nisn));
          showToast('Nilai berhasil direset!');
          syncToDatabase('Nilai', 'DELETE', { nisn: nisn });
      });
  };

  const handleSave = (data) => {
    const existing = grades.find(g => g.nisn === data.nisn);
    if (existing) {
      setGrades(grades.map(g => g.nisn === data.nisn ? { ...g, ...data } : g));
      showToast('Nilai ujian berhasil diupdate!');
      syncToDatabase('Nilai', 'UPDATE', data);
    } else {
      const newGrade = {
        nisn: data.nisn, name: data.name, class: data.classId,
        uh: data.uh, pts: data.pts, pas: data.pas,
        praktik: data.praktik, proyek: data.proyek, produk: data.produk
      };
      setGrades([...grades, newGrade]);
      showToast('Nilai ujian berhasil disimpan!');
      syncToDatabase('Nilai', 'CREATE', newGrade);
    }
  };

  const fields = [
    { key: 'uh', label: 'Nilai UH (20%)', type: 'number' },
    { key: 'pts', label: 'Nilai PTS (25%)', type: 'number' },
    { key: 'pas', label: 'Nilai PAS (25%)', type: 'number' },
    { key: 'praktik', label: 'Nilai Praktik', type: 'number' },
    { key: 'proyek', label: 'Nilai Proyek', type: 'number' },
    { key: 'produk', label: 'Nilai Produk', type: 'number' },
  ];

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h3 className="text-lg font-bold text-gray-800">Penilaian Siswa</h3>
          <p className="text-sm text-gray-500 mt-1">Bobot Akhir: Tugas Jurnal(30%), UH(20%), PTS(25%), PAS(25%)</p>
        </div>
        <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm font-bold text-gray-700 bg-gray-50">
          {classes.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
      </div>
      
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-center border-collapse text-sm">
          <thead>
            <tr>
              <th rowSpan="2" className="border-r border-b p-3 bg-gray-50 text-left font-bold text-gray-800">Nama Lengkap Siswa</th>
              <th colSpan="4" className="border-r border-b p-2 bg-blue-50 text-blue-900 font-bold border-blue-100">Pengetahuan</th>
              <th colSpan="3" className="border-r border-b p-2 bg-green-50 text-green-900 font-bold border-green-100">Keterampilan</th>
              <th rowSpan="2" className="border-r border-b p-3 bg-purple-50 text-purple-900 font-black">N. Akhir</th>
              <th rowSpan="2" className="border-r border-b p-3 bg-purple-50 text-purple-900 font-bold">Pred.</th>
              <th rowSpan="2" className="border-r border-b p-3 bg-yellow-50 text-yellow-900 font-bold">Rank</th>
              <th rowSpan="2" className="border-b p-3 bg-gray-50 text-gray-800 font-bold">Aksi</th>
            </tr>
            <tr className="text-xs text-gray-600 bg-gray-50">
              <th className="border-r border-b p-2 bg-blue-50/50" title="Rata-rata Penugasan (Diambil dari Jurnal)">Rata Tgs</th>
              <th className="border-r border-b p-2 bg-blue-50/50">UH</th>
              <th className="border-r border-b p-2 bg-blue-50/50">PTS</th>
              <th className="border-r border-b p-2 bg-blue-50/50">PAS</th>
              <th className="border-r border-b p-2 bg-green-50/50">Prktk</th>
              <th className="border-r border-b p-2 bg-green-50/50">Proy.</th>
              <th className="border-r border-b p-2 bg-green-50/50">Prod.</th>
            </tr>
          </thead>
          <tbody>
            {displayGrades.map((g, i) => (
              <tr key={i} className="hover:bg-blue-50/30 transition border-b">
                <td className="border-r p-3 text-left font-bold text-gray-800">{g.name}</td>
                <td className="border-r p-2 font-bold text-blue-700 bg-blue-50/10" title="Nilai didapatkan dari rata-rata tugas di Jurnal">{g.avgTugas}</td>
                <td className="border-r p-2">{g.uh}</td>
                <td className="border-r p-2">{g.pts}</td>
                <td className="border-r p-2">{g.pas}</td>
                <td className="border-r p-2">{g.praktik}</td>
                <td className="border-r p-2">{g.proyek}</td>
                <td className="border-r p-2">{g.produk}</td>
                <td className="border-r p-2 font-black text-purple-700 bg-purple-50/20 text-base">{g.final.toFixed(1)}</td>
                <td className="border-r p-2 font-bold text-gray-700">{g.predicate}</td>
                <td className="border-r p-2 font-bold text-yellow-700 bg-yellow-50/30">{i + 1}</td>
                <td className="p-2 flex justify-center space-x-2">
                  <button onClick={() => { setEditData(g); setIsModalOpen(true); }} className="p-1.5 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition shadow-sm border border-blue-100" title="Edit Nilai Ujian"><Edit size={14}/></button>
                  <button onClick={() => handleDeleteGrade(g.nisn)} className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded transition shadow-sm border border-red-100" title="Reset/Hapus Nilai"><Trash2 size={14}/></button>
                </td>
              </tr>
            ))}
            {displayGrades.length === 0 && (
               <tr><td colSpan="12" className="p-6 text-center text-gray-500">Tidak ada siswa di kelas ini.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <FormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={`Input Nilai Ujian: ${editData?.name || ''}`} fields={fields} initialData={editData} onSubmit={handleSave} />
    </div>
  );
};

const AgendaGuru = ({ agendas, setAgendas, classes, downloadAsPDF, showToast, requestConfirm, syncToDatabase }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);

  const handleDelete = (id) => {
    requestConfirm('Hapus jadwal agenda ini dari daftar?', () => {
      setAgendas(agendas.filter(a => a.id !== id));
      showToast('Agenda berhasil dihapus!');
      syncToDatabase('Agenda', 'DELETE', { id: id }); 
    });
  };

  const handleSave = (data) => {
    if (editData) {
      setAgendas(agendas.map(a => a.id === editData.id ? { ...a, ...data } : a));
      showToast('Agenda berhasil diupdate!');
      syncToDatabase('Agenda', 'UPDATE', data);
    } else {
      let newAgendas = [...agendas];
      const repeatCount = data.repeat ? parseInt(data.repeat) : 1;
      let currentDate = new Date(data.date);

      for (let i = 0; i < repeatCount; i++) {
        const newData = {
          id: Date.now() + i,
          date: currentDate.toISOString().split('T')[0],
          kegiatan: data.kegiatan,
          time: data.time,
          class: data.class
        };
        newAgendas.push(newData);
        syncToDatabase('Agenda', 'CREATE', newData); 
        currentDate.setDate(currentDate.getDate() + 7);
      }
      setAgendas(newAgendas);
      showToast(repeatCount > 1 ? `${repeatCount} Agenda berulang berhasil dibuat!` : 'Agenda berhasil ditambahkan!');
    }
  };

  const sortedAgendas = [...agendas].sort((a, b) => new Date(a.date) - new Date(b.date));
  
  const classOptions = [{ value: '-', label: '- (Bukan Kegiatan Kelas)' }, ...classes.map(c => ({ value: c.name, label: c.name }))];
  
  const fields = [
    { key: 'date', label: 'Tanggal', type: 'date', required: true },
    { key: 'kegiatan', label: 'Kegiatan', placeholder: 'Contoh: Mengajar / Rapat / dll', required: true },
    { key: 'time', label: 'Jam (Contoh: 07:30-09:00)', required: true },
    { key: 'class', label: 'Kelas', type: 'select', options: classOptions, required: true },
  ];

  if (!editData) {
    fields.push({ key: 'repeat', label: 'Ulangi Jadwal Tiap Minggu (Berapa Kali? Isi 1 jika tidak diulang)', type: 'number', placeholder: '1' });
  }

  return (
    <div id="print-area" className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4" data-html2canvas-ignore="true">
        <div>
          <h3 className="text-lg font-bold text-gray-800">Agenda Kegiatan Guru</h3>
          <p className="text-sm text-gray-500 mt-1">Kelola jadwal kegiatan & jam mengajar</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
           <button onClick={() => downloadAsPDF('Agenda_Guru')} className="bg-gray-800 text-white px-4 py-2 rounded-lg flex items-center hover:bg-gray-900 font-medium flex-1 sm:flex-none justify-center shadow-sm transition">
            <Printer size={18} className="mr-2 hidden sm:block" /> Cetak PDF
          </button>
          <button onClick={() => { setEditData(null); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700 font-medium flex-1 sm:flex-none justify-center shadow-sm transition">
            <Plus size={18} className="mr-2 hidden sm:block" /> Buat Jadwal
          </button>
        </div>
      </div>
      <div className="overflow-x-auto print:overflow-visible rounded-lg border border-gray-200">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 border-b text-gray-600">
              <th className="p-4 font-bold w-16">No</th>
              <th className="p-4 font-bold">Tanggal</th>
              <th className="p-4 font-bold w-1/3">Kegiatan</th>
              <th className="p-4 font-bold">Jam</th>
              <th className="p-4 font-bold">Kelas</th>
              <th className="p-4 font-bold text-center print:hidden" data-html2canvas-ignore="true">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {sortedAgendas.length > 0 ? sortedAgendas.map((a, i) => (
              <tr key={a.id} className="border-b hover:bg-blue-50/30 transition">
                <td className="p-4 text-gray-500">{i + 1}</td>
                <td className="p-4 whitespace-nowrap font-semibold text-gray-800">{a.date}</td>
                <td className="p-4 font-bold text-blue-800">{a.kegiatan}</td>
                <td className="p-4 text-gray-700 font-mono">{a.time}</td>
                <td className="p-4 font-bold text-gray-800">
                  <span className={`rounded-md px-3 py-1 text-xs border ${a.class === '-' ? 'bg-gray-100 text-gray-600 border-gray-200' : 'bg-blue-100 text-blue-800 border-blue-200'}`}>{a.class}</span>
                </td>
                <td className="p-4 flex justify-center space-x-2 print:hidden" data-html2canvas-ignore="true">
                  <button onClick={() => { setEditData(a); setIsModalOpen(true); }} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition" title="Edit"><Edit size={16}/></button>
                  <button onClick={() => handleDelete(a.id)} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded transition" title="Hapus"><Trash2 size={16}/></button>
                </td>
              </tr>
            )) : <tr><td colSpan="6" className="p-8 text-center text-gray-500 bg-gray-50">Belum ada agenda yang dijadwalkan.</td></tr>}
          </tbody>
        </table>
      </div>
      <FormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editData ? "Edit Agenda" : "Buat Jadwal Baru"} fields={fields} initialData={editData} onSubmit={handleSave} />
    </div>
  );
};

const JurnalMengajar = ({ journals, setJournals, classes, downloadAsPDF, showToast, students, requestConfirm, syncToDatabase }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGradeModalOpen, setIsGradeModalOpen] = useState(false);
  const [selectedJournal, setSelectedJournal] = useState(null);
  const [tempGrades, setTempGrades] = useState({});
  const [editData, setEditData] = useState(null);

  const handleDelete = (id) => {
    requestConfirm('Hapus catatan jurnal mengajar ini?', () => {
      setJournals(journals.filter(j => j.id !== id));
      showToast('Jurnal berhasil dihapus!');
      syncToDatabase('Jurnal', 'DELETE', { id: id }); 
    });
  };

  const handleSave = (data) => {
    if (editData) {
      setJournals(journals.map(j => j.id === editData.id ? { ...j, ...data } : j));
      showToast('Jurnal berhasil diupdate!');
      syncToDatabase('Jurnal', 'UPDATE', data);
    } else {
      const newData = { ...data, id: Date.now() };
      setJournals([...journals, newData]);
      showToast('Jurnal baru berhasil ditambahkan!');
      syncToDatabase('Jurnal', 'CREATE', newData); 
    }
  };

  const openGradeModal = (journal) => {
    setSelectedJournal(journal);
    const initialTemp = {};
    const classStudents = students.filter(s => s.classId === journal.class);
    
    classStudents.forEach(s => {
      initialTemp[s.nisn] = journal.grades?.[s.nisn] !== undefined ? journal.grades[s.nisn] : '';
    });
    
    setTempGrades(initialTemp);
    setIsGradeModalOpen(true);
  };

  const handleSaveGrades = (e) => {
    e.preventDefault();
    let journalToUpdate = null;
    const updatedJournals = journals.map(j => {
      if (j.id === selectedJournal.id) {
        const newGrades = {};
        Object.keys(tempGrades).forEach(nisn => {
          if (tempGrades[nisn] !== '') {
            newGrades[nisn] = Number(tempGrades[nisn]);
          }
        });
        journalToUpdate = { ...j, grades: newGrades };
        return journalToUpdate;
      }
      return j;
    });
    
    setJournals(updatedJournals);
    showToast(`Nilai tugas disimpan! Rata-rata terhitung otomatis di menu Penilaian.`);
    setIsGradeModalOpen(false);
    if(journalToUpdate) syncToDatabase('Jurnal', 'UPDATE', journalToUpdate); 
  };

  const classOptions = classes.map(c => ({ value: c.name, label: c.name }));
  const fields = [
    { key: 'date', label: 'Tanggal', type: 'date', required: true },
    { key: 'class', label: 'Kelas', type: 'select', options: classOptions, required: true },
    { key: 'material', label: 'Materi Pokok', required: true },
    { key: 'activities', label: 'Uraian Kegiatan Pembelajaran', type: 'textarea' },
    { key: 'assignment', label: 'Penugasan Harian (Opsional)', type: 'text', placeholder: 'Contoh: LKS Bab 2 (Akan muncul tombol input nilai)' },
    { key: 'present', label: 'Jumlah Hadir', type: 'number', required: true },
    { key: 'absent', label: 'Jumlah Tidak Hadir', type: 'number', required: true },
    { key: 'obstacles', label: 'Kendala yang dihadapi', type: 'textarea' },
    { key: 'followup', label: 'Tindak Lanjut', type: 'textarea' }
  ];

  return (
    <div id="print-area" className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
       <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4" data-html2canvas-ignore="true">
        <h3 className="text-lg font-bold text-gray-800">Jurnal & Penugasan Harian</h3>
        <div className="flex gap-2">
           <button onClick={() => downloadAsPDF('Jurnal_Mengajar')} className="bg-red-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-red-700 font-medium shadow-sm transition">
            <Download size={18} className="mr-2 hidden sm:block" /> Ekspor PDF
          </button>
          <button onClick={() => { setEditData(null); setIsModalOpen(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700 font-medium shadow-sm transition">
            <Plus size={18} className="mr-2" /> Isi Jurnal Baru
          </button>
        </div>
      </div>
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-t text-gray-600">
              <th className="p-3 font-bold">Tanggal/Kelas</th>
              <th className="p-3 font-bold w-1/3">Materi & Penugasan</th>
              <th className="p-3 font-bold text-center">Hadir</th>
              <th className="p-3 font-bold text-center">Alpa/Izin</th>
              <th className="p-3 font-bold w-1/4">Kendala & TL</th>
              <th className="p-3 font-bold text-center print:hidden" data-html2canvas-ignore="true">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {journals.length > 0 ? journals.map((j, i) => (
              <tr key={i} className="border-b hover:bg-gray-50 align-top transition">
                <td className="p-4">
                  <div className="font-bold text-gray-800">{j.date}</div>
                  <div className="text-blue-600 font-black text-xs bg-blue-50 inline-block px-2 py-0.5 rounded mt-1 border border-blue-100">{j.class}</div>
                </td>
                <td className="p-4">
                  <div className="font-bold text-gray-800">{j.material}</div>
                  <div className="text-xs text-gray-600 mt-1 leading-relaxed">{j.activities}</div>
                  {j.assignment && (
                    <div className="mt-3 bg-yellow-50 text-yellow-800 p-2.5 rounded-lg flex justify-between items-center border border-yellow-200 shadow-sm">
                      <div className="text-xs"><span className="font-black bg-yellow-200 px-1.5 py-0.5 rounded text-yellow-900 mr-1 uppercase text-[10px]">Tugas</span> {j.assignment}</div>
                      <button onClick={() => openGradeModal(j)} className="text-xs bg-yellow-500 text-white px-2.5 py-1.5 rounded-md hover:bg-yellow-600 flex items-center font-bold shadow transition whitespace-nowrap ml-2">
                        <CheckSquare size={12} className="mr-1"/> Input Nilai
                      </button>
                    </div>
                  )}
                </td>
                <td className="p-4 text-center text-green-600 font-bold text-lg bg-green-50/30">{j.present}</td>
                <td className="p-4 text-center text-red-600 font-bold text-lg bg-red-50/30">{j.absent}</td>
                <td className="p-4 text-xs">
                  <div className="mb-1"><span className="font-bold text-red-500 bg-red-50 px-1 rounded mr-1">K</span> {j.obstacles || '-'}</div>
                  <div><span className="font-bold text-green-500 bg-green-50 px-1 rounded mr-1">TL</span> {j.followup || '-'}</div>
                </td>
                <td className="p-4 flex justify-center space-x-2 print:hidden" data-html2canvas-ignore="true">
                  <button onClick={() => { setEditData(j); setIsModalOpen(true); }} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition" title="Edit"><Edit size={16}/></button>
                  <button onClick={() => handleDelete(j.id)} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded transition" title="Hapus"><Trash2 size={16}/></button>
                </td>
              </tr>
            )) : <tr><td colSpan="6" className="p-8 text-center text-gray-500 bg-gray-50">Belum ada jurnal yang diisi.</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Modal Input Nilai Tugas Jurnal */}
      {isGradeModalOpen && selectedJournal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[200] p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
            <div className="p-5 sm:p-6 border-b bg-gray-50 rounded-t-2xl">
              <h2 className="text-xl font-bold text-gray-800">Input Nilai Penugasan</h2>
              <div className="flex items-center space-x-2 mt-2 text-sm text-gray-600">
                <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-bold border border-blue-200">{selectedJournal.class}</span>
                <span>Tugas: <span className="font-bold">{selectedJournal.assignment}</span></span>
              </div>
              <p className="text-xs text-blue-600 mt-3 flex items-center bg-blue-50 p-2 rounded-lg border border-blue-100"><CheckSquare size={14} className="mr-1"/> Nilai akan dirata-rata & terhubung otomatis ke menu Penilaian Siswa.</p>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-white">
              <form id="gradeForm" onSubmit={handleSaveGrades} className="space-y-3">
                {students.filter(s => s.classId === selectedJournal.class).map((s) => (
                  <div key={s.nisn} className="flex justify-between items-center bg-gray-50 p-3.5 rounded-xl border border-gray-100 shadow-sm hover:border-blue-200 transition">
                    <div>
                      <div className="font-bold text-sm text-gray-800">{s.name}</div>
                      <div className="text-xs font-mono text-gray-500 mt-0.5">{s.nisn}</div>
                    </div>
                    <input 
                      type="number" 
                      min="0" max="100" 
                      className="w-20 border border-gray-300 rounded-lg px-2 py-1.5 text-center font-bold outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm" 
                      placeholder="0-100"
                      value={tempGrades[s.nisn] !== undefined ? tempGrades[s.nisn] : ''}
                      onChange={e => setTempGrades({...tempGrades, [s.nisn]: e.target.value})}
                    />
                  </div>
                ))}
                {students.filter(s => s.classId === selectedJournal.class).length === 0 && (
                   <div className="text-center text-gray-500 py-10 flex flex-col items-center">
                     <Users size={32} className="mb-2 opacity-30" />
                     <p className="text-sm">Belum ada data siswa terdaftar di kelas ini.</p>
                   </div>
                )}
              </form>
            </div>
            <div className="p-5 border-t flex justify-end space-x-3 bg-gray-50 rounded-b-2xl">
              <button onClick={() => setIsGradeModalOpen(false)} className="px-5 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-100 font-medium transition text-gray-700">Tutup</button>
              <button form="gradeForm" type="submit" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-md transition">Simpan & Sinkronisasi</button>
            </div>
          </div>
        </div>
      )}

      <FormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editData ? "Edit Jurnal" : "Isi Jurnal Baru"} fields={fields} initialData={editData} onSubmit={handleSave} />
    </div>
  );
};

const RekapNilai = ({ grades, exportCSV, downloadAsPDF, classes, journals }) => {
  const [selectedClass, setSelectedClass] = useState(classes[0]?.name || '');

  const calculateAvgTugas = (nisn) => {
    const studentJournals = journals.filter(j => j.grades && j.grades[nisn] !== undefined);
    if (studentJournals.length === 0) return 0;
    const total = studentJournals.reduce((sum, j) => sum + j.grades[nisn], 0);
    return Math.round(total / studentJournals.length);
  };

  const calculateFinal = (g, avgTugas) => {
    return (0.3 * avgTugas) + (0.2 * (g.uh || 0)) + (0.25 * (g.pts || 0)) + (0.25 * (g.pas || 0));
  };

  const dataToExport = selectedClass ? grades.filter(g => g.class === selectedClass) : grades;
  const processedData = dataToExport.map(g => {
    const avgTugas = calculateAvgTugas(g.nisn);
    return {
      ...g,
      tugas: avgTugas,
      final: calculateFinal(g, avgTugas).toFixed(1)
    }
  }).sort((a, b) => b.final - a.final);

  const handleExport = () => {
    const columns = [
      { key: 'name', header: 'Nama Siswa' },
      { key: 'class', header: 'Kelas' },
      { key: 'tugas', header: 'Rata-Rata Tugas' },
      { key: 'uh', header: 'Nilai UH' },
      { key: 'pts', header: 'Nilai PTS' },
      { key: 'pas', header: 'Nilai PAS' },
      { key: 'final', header: 'Nilai Akhir (Raport)' },
    ];
    exportCSV(`Rekap_Nilai_${selectedClass || 'Semua_Kelas'}`, processedData, columns);
  };

  return (
    <div id="print-area" className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4 print:hidden bg-gradient-to-r from-blue-50 to-white p-6 rounded-xl border border-blue-100" data-html2canvas-ignore="true">
        <div>
          <h3 className="text-2xl font-black text-blue-900">Pusat Rekapitulasi Nilai</h3>
          <p className="text-sm text-gray-600 mt-1">Sistem akan secara otomatis menyusun leger nilai lengkap berdasarkan Kelas.</p>
        </div>
        <div className="flex gap-3 flex-wrap w-full sm:w-auto">
          <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2 outline-none flex-1 sm:flex-none bg-white font-bold text-gray-700 shadow-sm focus:ring-2 focus:ring-blue-500">
            <option value="">Semua Kelas</option>
            {classes.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
          <button onClick={handleExport} className="bg-green-600 text-white px-5 py-2 rounded-lg flex items-center font-bold hover:bg-green-700 transition shadow-sm">
            <Download size={18} className="mr-2" /> Excel
          </button>
          <button onClick={() => downloadAsPDF(`Leger_Nilai_${selectedClass || 'Semua_Kelas'}`)} className="bg-red-600 text-white px-5 py-2 rounded-lg flex items-center font-bold hover:bg-red-700 transition shadow-sm">
            <Printer size={18} className="mr-2" /> Cetak PDF
          </button>
        </div>
      </div>

      <div className="mb-6 text-center border-b-2 border-gray-200 pb-4">
        <h2 className="text-2xl font-black uppercase tracking-wider text-gray-800">Laporan Leger Nilai Siswa</h2>
        <p className="text-gray-600 font-bold mt-1 text-lg">Mata Pelajaran IPS - Tahun Pelajaran 2025/2026</p>
        <p className="text-blue-700 font-black text-lg mt-1">Kelas: {selectedClass || 'Semua Kelas'}</p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-center border-collapse text-sm">
          <thead>
            <tr className="bg-gray-100 border-b text-gray-800">
              <th className="border-r p-4 text-left font-bold w-12">No</th>
              <th className="border-r p-4 text-left font-bold">Nama Lengkap Siswa</th>
              <th className="border-r p-4 font-bold">Kelas</th>
              <th className="border-r p-4 font-bold text-blue-800 bg-blue-50">Rata Tugas (30%)</th>
              <th className="border-r p-4 font-bold text-blue-800 bg-blue-50">UH (20%)</th>
              <th className="border-r p-4 font-bold text-blue-800 bg-blue-50">PTS (25%)</th>
              <th className="border-r p-4 font-bold text-blue-800 bg-blue-50">PAS (25%)</th>
              <th className="p-4 font-black text-purple-900 bg-purple-100 text-base">Nilai Akhir</th>
            </tr>
          </thead>
          <tbody>
            {processedData.length > 0 ? processedData.map((g, i) => (
              <tr key={i} className="hover:bg-blue-50/30 border-b transition">
                <td className="border-r p-3 text-left text-gray-600">{i + 1}</td>
                <td className="border-r p-3 text-left font-bold text-gray-800">{g.name}</td>
                <td className="border-r p-3 font-bold text-gray-600">{g.class}</td>
                <td className="border-r p-3 font-semibold text-gray-700 bg-blue-50/10">{g.tugas}</td>
                <td className="border-r p-3 font-semibold text-gray-700">{g.uh}</td>
                <td className="border-r p-3 font-semibold text-gray-700">{g.pts}</td>
                <td className="border-r p-3 font-semibold text-gray-700">{g.pas}</td>
                <td className="p-3 font-black text-purple-700 bg-purple-50/30 text-base">{g.final}</td>
              </tr>
            )) : <tr><td colSpan="8" className="p-8 text-center text-gray-500 bg-gray-50">Tidak ada data rekapitulasi nilai untuk kelas ini.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AbsensiSiswa = ({ attendances, setAttendances, students, classes, showToast, syncToDatabase }) => {
  const [viewMode, setViewMode] = useState('input'); // 'input' atau 'rekap'
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedClass, setSelectedClass] = useState(classes[0]?.name || '');

  const classStudents = students.filter(s => s.classId === selectedClass);

  const handleStatusChange = (nisn, name, status) => {
    const existingIdx = attendances.findIndex(a => a.nisn === nisn && a.date === selectedDate);
    if (existingIdx >= 0) {
      const newAtt = [...attendances];
      newAtt[existingIdx].status = status;
      setAttendances(newAtt);
      syncToDatabase('Absensi', 'UPDATE', newAtt[existingIdx]); 
    } else {
      const newRecord = { date: selectedDate, nisn, name, class: selectedClass, status };
      setAttendances([...attendances, newRecord]);
      syncToDatabase('Absensi', 'CREATE', newRecord); 
    }
  };

  const handleSaveAll = () => {
    showToast(`Data absensi tanggal ${selectedDate} kelas ${selectedClass} tersimpan secara otomatis.`);
  };

  const rekapData = classStudents.map(s => {
    const studentAtts = attendances.filter(a => a.nisn === s.nisn);
    return {
      ...s,
      hadir: studentAtts.filter(a => a.status === 'Hadir').length,
      izin: studentAtts.filter(a => a.status === 'Izin').length,
      sakit: studentAtts.filter(a => a.status === 'Sakit').length,
      alpha: studentAtts.filter(a => a.status === 'Alpha').length,
    };
  });

  return (
    <div id="print-area" className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
       <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-5 print:hidden" data-html2canvas-ignore="true">
        <div>
          <h3 className="text-xl font-bold text-gray-800">Manajemen Kehadiran Siswa</h3>
          <div className="flex space-x-2 mt-3 bg-gray-100 p-1 rounded-lg inline-flex border border-gray-200">
            <button onClick={() => setViewMode('input')} className={`px-5 py-2 rounded-md text-sm font-bold transition shadow-sm ${viewMode === 'input' ? 'bg-white text-blue-700' : 'text-gray-500 hover:text-gray-700'}`}>Input Harian</button>
            <button onClick={() => setViewMode('rekap')} className={`px-5 py-2 rounded-md text-sm font-bold transition shadow-sm ${viewMode === 'rekap' ? 'bg-white text-blue-700' : 'text-gray-500 hover:text-gray-700'}`}>Rekap Semester</button>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-3 w-full md:w-auto bg-gray-50 p-3 rounded-xl border border-gray-100">
          {viewMode === 'input' && (
             <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2 outline-none flex-1 md:flex-none bg-white font-medium focus:ring-2 focus:ring-blue-500 shadow-sm" />
          )}
          <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2 outline-none flex-1 md:flex-none bg-white font-bold text-gray-700 focus:ring-2 focus:ring-blue-500 shadow-sm">
            {classes.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        </div>
      </div>
      
      {viewMode === 'rekap' && (
        <div className="mb-4 text-center border-b-2 border-gray-200 pb-3">
          <h2 className="text-xl font-black uppercase tracking-wider text-gray-800">Rekapitulasi Absensi Semester</h2>
          <p className="text-blue-700 font-black text-md mt-1">Kelas: {selectedClass}</p>
        </div>
      )}

      {viewMode === 'input' ? (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-gray-100 border-b text-gray-800">
                <th className="p-4 font-bold w-16">No</th>
                <th className="p-4 font-bold">Nama Siswa</th>
                <th className="p-4 font-bold text-center">Status Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              {classStudents.map((s, i) => {
                const existingRecord = attendances.find(a => a.nisn === s.nisn && a.date === selectedDate);
                const status = existingRecord ? existingRecord.status : 'Hadir';

                return (
                  <tr key={i} className="border-b hover:bg-blue-50/30 transition">
                    <td className="p-4 text-gray-600">{i + 1}</td>
                    <td className="p-4 font-bold text-gray-800">{s.name}</td>
                    <td className="p-4">
                      <div className="flex justify-center space-x-4">
                        {['Hadir', 'Izin', 'Sakit', 'Alpha'].map(opt => (
                          <label key={opt} className="flex items-center space-x-2 cursor-pointer bg-white px-3 py-1.5 rounded-lg border shadow-sm hover:border-blue-300 transition">
                            <input type="radio" name={`status-${s.nisn}`} value={opt} checked={status === opt} onChange={() => handleStatusChange(s.nisn, s.name, opt)} className="text-blue-600 focus:ring-blue-500 w-4 h-4" />
                            <span className={`text-sm ${status === opt ? 'font-bold text-blue-700' : 'text-gray-600'}`}>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-center border-collapse text-sm">
            <thead>
              <tr className="bg-gray-100 border-b text-gray-800">
                <th className="p-3 border-r text-left font-bold w-16">No</th>
                <th className="p-3 border-r text-left font-bold">Nama Lengkap Siswa</th>
                <th className="p-3 border-r font-bold text-green-800 bg-green-50">Hadir</th>
                <th className="p-3 border-r font-bold text-blue-800 bg-blue-50">Izin</th>
                <th className="p-3 border-r font-bold text-yellow-800 bg-yellow-50">Sakit</th>
                <th className="p-3 font-bold text-red-800 bg-red-50">Alpha</th>
              </tr>
            </thead>
            <tbody>
              {rekapData.length > 0 ? rekapData.map((s, i) => (
                <tr key={i} className="hover:bg-gray-50 border-b transition">
                    <td className="p-3 border-r text-left text-gray-600">{i + 1}</td>
                    <td className="p-3 border-r text-left font-bold text-gray-800">{s.name}</td>
                    <td className="p-3 border-r font-black text-green-700 bg-green-50/30 text-base">{s.hadir}</td>
                    <td className="p-3 border-r font-black text-blue-700 bg-blue-50/30 text-base">{s.izin}</td>
                    <td className="p-3 border-r font-black text-yellow-700 bg-yellow-50/30 text-base">{s.sakit}</td>
                    <td className="p-3 font-black text-red-700 bg-red-50/30 text-base">{s.alpha}</td>
                  </tr>
                )) : <tr><td colSpan="6" className="p-8 text-center text-gray-500 bg-gray-50">Siswa tidak ditemukan untuk kelas ini.</td></tr>}
              </tbody>
            </table>
         </div>
      )}
    </div>
  );
};

const LaporanOtomatis = ({ downloadAsPDF, showToast, exportCSV, agendas, journals, attendances, grades, students, classes, setActiveTab }) => {
  const [selectedReport, setSelectedReport] = useState(null);

  const reports = [
    { id: 'agenda', title: 'Agenda Kegiatan Guru', desc: 'Laporan rekap agenda/kegiatan guru', icon: <Calendar size={28} />, targetTab: 'agenda-guru' },
    { id: 'jurnal', title: 'Jurnal Mengajar Harian', desc: 'Laporan pelaksanaan KBM lengkap', icon: <FileText size={28} />, targetTab: 'jurnal' },
    { id: 'absensi', title: 'Daftar Hadir Siswa', desc: 'Rekapitulasi absensi per bulan/semester', icon: <Users size={28} />, targetTab: 'absensi' },
    { id: 'leger', title: 'Leger Nilai Lengkap', desc: 'Dokumen rekap nilai siap cetak untuk rapor', icon: <BookOpen size={28} />, targetTab: 'rekap' },
  ];

  const calculateAvgTugas = (nisn) => {
    const studentJournals = journals.filter(j => j.grades && j.grades[nisn] !== undefined);
    if (studentJournals.length === 0) return 0;
    const total = studentJournals.reduce((sum, j) => sum + j.grades[nisn], 0);
    return Math.round(total / studentJournals.length);
  };

  const handleDownloadExcel = (reportId) => {
    showToast('Menyiapkan file Excel...');
    switch(reportId) {
      case 'agenda':
        exportCSV('Laporan_Agenda_Guru', agendas, [
          {key: 'date', header: 'Tanggal'}, {key: 'time', header: 'Jam'}, {key: 'class', header: 'Kelas'}, {key: 'kegiatan', header: 'Kegiatan'}
        ]);
        break;
      case 'jurnal':
        exportCSV('Laporan_Jurnal_Mengajar', journals, [
          {key: 'date', header: 'Tanggal'}, {key: 'class', header: 'Kelas'}, {key: 'material', header: 'Materi Pokok'}, 
          {key: 'present', header: 'Jml Hadir'}, {key: 'absent', header: 'Jml Tidak Hadir'}, {key: 'activities', header: 'Kegiatan'}, {key: 'obstacles', header: 'Kendala'}, {key: 'followup', header: 'Tindak Lanjut'}
        ]);
        break;
      case 'absensi':
        exportCSV('Laporan_Absensi_Siswa', attendances, [
          {key: 'date', header: 'Tanggal'}, {key: 'class', header: 'Kelas'}, {key: 'nisn', header: 'NISN'}, 
          {key: 'name', header: 'Nama Siswa'}, {key: 'status', header: 'Status Kehadiran'}
        ]);
        break;
      case 'leger':
        const processedGrades = grades.map(g => {
          const avgTugas = calculateAvgTugas(g.nisn);
          const final = (0.3 * avgTugas) + (0.2 * (g.uh || 0)) + (0.25 * (g.pts || 0)) + (0.25 * (g.pas || 0));
          return { ...g, tugas: avgTugas, final: final.toFixed(1) };
        });
        exportCSV('Laporan_Leger_Nilai', processedGrades, [
          {key: 'nisn', header: 'NISN'}, {key: 'name', header: 'Nama Siswa'}, {key: 'class', header: 'Kelas'},
          {key: 'tugas', header: 'Rata Tugas'}, {key: 'uh', header: 'Nilai UH'}, {key: 'pts', header: 'Nilai PTS'}, {key: 'pas', header: 'Nilai PAS'}, {key: 'final', header: 'Nilai Akhir (Raport)'}
        ]);
        break;
      default:
        break;
    }
    setSelectedReport(null);
  };

  const handlePrintPDF = (targetTab, reportTitle) => {
    setSelectedReport(null);
    setActiveTab(targetTab);
    showToast(`Menyiapkan data tabel ${reportTitle}...`);
    setTimeout(() => {
      downloadAsPDF(reportTitle);
    }, 1200); 
  };

  return (
    <div>
      <div className="mb-8 bg-blue-900 text-white p-8 rounded-2xl shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600 rounded-full blur-3xl opacity-50 -mr-20 -mt-20"></div>
        <h3 className="text-2xl font-black relative z-10">Pusat Cetak Laporan Terintegrasi</h3>
        <p className="text-blue-200 mt-2 text-base relative z-10 max-w-2xl">Sistem akan men-generate laporan secara otomatis berdasarkan data yang telah Anda masukkan. Klik pada panel di bawah ini untuk mengunduh atau mencetak dokumen ke PDF.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reports.map((r) => (
          <div key={r.id} onClick={() => setSelectedReport(r)} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between group hover:border-blue-300 hover:shadow-lg transition-all duration-300 cursor-pointer transform hover:-translate-y-1">
            <div className="flex items-center space-x-5">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors duration-300 shadow-sm border border-blue-100">
                {r.icon}
              </div>
              <div>
                <h4 className="font-bold text-lg text-gray-800 group-hover:text-blue-700 transition-colors">{r.title}</h4>
                <p className="text-sm text-gray-500 mt-0.5">{r.desc}</p>
              </div>
            </div>
            <button className="p-4 text-gray-400 hover:text-white bg-gray-50 hover:bg-blue-600 rounded-full transition shadow-sm border border-gray-100 group-hover:border-transparent">
              <Download size={24} />
            </button>
          </div>
        ))}
      </div>

      {/* Modal Pemilihan Ekspor */}
      {selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[200] p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-fade-in">
            <div className="p-5 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
              <h3 className="font-bold text-gray-800 text-lg">Pilih Format Laporan</h3>
              <button onClick={() => setSelectedReport(null)} className="text-gray-400 hover:text-gray-600 transition bg-white rounded-full p-1 shadow-sm"><X size={20}/></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-600 text-center mb-6">Anda ingin mengunduh laporan <span className="font-bold text-blue-700">{selectedReport.title}</span> dalam format apa?</p>
              
              <button onClick={() => handleDownloadExcel(selectedReport.id)} className="w-full flex items-center justify-center py-3.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition shadow-md hover:shadow-lg">
                <Download size={20} className="mr-2" /> Download File Excel (.csv)
              </button>
              
              <button onClick={() => handlePrintPDF(selectedReport.targetTab, selectedReport.title)} className="w-full flex items-center justify-center py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition shadow-md hover:shadow-lg">
                <Printer size={20} className="mr-2" /> Cetak ke Dokumen PDF
              </button>
            </div>
            <div className="p-4 bg-gray-50 border-t text-center">
              <button onClick={() => setSelectedReport(null)} className="text-gray-500 font-medium hover:text-gray-700 text-sm">Batal</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const FormModal = ({ isOpen, onClose, title, fields, initialData, onSubmit }) => {
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (isOpen) setFormData(initialData || {});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[200] p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl">
          <h2 className="text-xl font-bold text-gray-800">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition bg-white rounded-full p-1 shadow-sm"><X size={20}/></button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {fields.map(field => (
            <div key={field.key}>
              <label className="block text-sm font-bold text-gray-700 mb-1.5">{field.label}</label>
              {field.type === 'select' ? (
                <select
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50 transition-shadow"
                  value={formData[field.key] !== undefined ? formData[field.key] : ''}
                  onChange={e => setFormData({...formData, [field.key]: e.target.value})}
                  required={field.required}
                >
                  <option value="">-- Pilih {field.label} --</option>
                  {field.options.map(opt => (
                    <option key={opt.value || opt} value={opt.value || opt}>{opt.label || opt}</option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50 transition-shadow"
                  rows="3"
                  value={formData[field.key] !== undefined ? formData[field.key] : ''}
                  onChange={e => setFormData({...formData, [field.key]: e.target.value})}
                  required={field.required}
                />
              ) : (
                <input
                  type={field.type || 'text'}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50 transition-shadow"
                  value={formData[field.key] !== undefined ? formData[field.key] : ''}
                  placeholder={field.placeholder || ''}
                  onChange={e => setFormData({...formData, [field.key]: field.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value})}
                  required={field.required}
                />
              )}
            </div>
          ))}
          <div className="flex justify-end space-x-3 mt-8 pt-4 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-5 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 font-medium text-gray-700 transition">Batal</button>
            <button type="submit" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-md transition">Simpan Data</button>
          </div>
        </form>
      </div>
    </div>
  );
};