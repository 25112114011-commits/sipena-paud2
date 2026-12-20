import {
  computeAssessmentSummary,
  INDICATORS,
  OBSERVATION_ITEMS,
  PERIOD_OPTIONS,
} from '../data/instrument.ts';
import type {
  AnecdotalNote,
  AssessmentItemEntry,
  AssessmentRecord,
  AssistanceLevel,
  AuditLogItem,
  AuthUser,
  CategoryCode,
  ChildRecord,
  ChildStimulationRecommendation,
  CommunicationItem,
  DevelopmentReport,
  FeedbackAnswers,
  NotificationItem,
  PhotoDoc,
  SchoolSettings,
  StimulationActivity,
  UserRole,
} from '../types/sipena.ts';
import type { SipenaWorkspaceData } from './api.ts';

const DB_STORAGE_KEY = 'sipena_local_db_v1';
const SESSION_STORAGE_KEY = 'sipena_session_user_id_v1';

interface StoredUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  password: string;
  title: string;
  avatarUrl: string;
  phone: string;
  isActive: boolean;
  resetCode?: string;
  resetCodeExpires?: number;
  createdAt: string;
  updatedAt: string;
}

interface ParentChildLink {
  id: string;
  parentUserId: string;
  childId: string;
  linkedAt: string;
}

interface StoredChild extends Omit<ChildRecord, 'assessmentStatus' | 'latestAssessmentDate' | 'latestPeriod'> {}

interface LocalDatabase {
  version: number;
  demoTeacherAuthVersion?: number;
  schoolSettings: SchoolSettings;
  users: StoredUser[];
  children: StoredChild[];
  parentChildLinks: ParentChildLink[];
  assessments: AssessmentRecord[];
  anecdotes: AnecdotalNote[];
  photos: PhotoDoc[];
  activities: StimulationActivity[];
  recommendations: ChildStimulationRecommendation[];
  reports: DevelopmentReport[];
  communications: CommunicationItem[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
}

function makeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}-${Date.now().toString(36)}`;
}

function buildItemsFromCategories(
  categories: CategoryCode[],
  assistances: AssistanceLevel[],
  situations: string[],
  activities: string[],
  notes: string[],
): AssessmentItemEntry[] {
  return OBSERVATION_ITEMS.map((def, idx) => ({
    itemNumber: def.itemNumber,
    indicatorId: def.indicatorId,
    isNegative: def.isNegative,
    category: categories[idx] ?? 'MB',
    score: 0,
    assistanceLevel: assistances[idx] ?? 'Petunjuk verbal',
    situation: situations[idx] ?? 'Kegiatan rutin kelas pagi',
    activity: activities[idx] ?? 'Aktivitas bermain dan belajar kelompok B',
    teacherNote: notes[idx] ?? '',
  }));
}

function createAssessmentRecord(params: {
  id: string;
  childId: string;
  teacherId: string;
  teacherName: string;
  observedDate: string;
  period: string;
  status: 'draft' | 'completed';
  cats: CategoryCode[];
  assist: AssistanceLevel[];
  situations: string[];
  activities: string[];
  notes: string[];
  generalNotes: string;
  isDemo: boolean;
  createdAt: string;
}): AssessmentRecord {
  const rawItems = buildItemsFromCategories(
    params.cats,
    params.assist,
    params.situations,
    params.activities,
    params.notes,
  );
  const summary = computeAssessmentSummary(rawItems);
  return {
    id: params.id,
    childId: params.childId,
    teacherId: params.teacherId,
    teacherName: params.teacherName,
    observedDate: params.observedDate,
    period: params.period,
    status: params.status,
    items: summary.normalizedItems,
    indicatorScores: summary.indicatorScores,
    totalScore: summary.totalScore,
    maxScore: summary.maxScore,
    categoryCounts: summary.categoryCounts,
    dominantAssistance: summary.dominantAssistance,
    generalNotes: params.generalNotes,
    isDemo: params.isDemo,
    createdAt: params.createdAt,
    updatedAt: params.createdAt,
  };
}

function generateAccessCodeValue(name: string, existingCodes: Set<string>): string {
  const clean =
    name
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 6) || 'ANAK';
  let candidate = `SIP-${clean}${Math.floor(100 + Math.random() * 899)}`;
  while (existingCodes.has(candidate)) {
    candidate = `SIP-${clean}${Math.floor(100 + Math.random() * 899)}`;
  }
  return candidate;
}

function createInitialDatabase(): LocalDatabase {
  const now = '2026-12-07T08:00:00.000Z';

  const schoolSettings: SchoolSettings = {
    schoolName: 'TK Negeri Pembina Harapan Bangsa',
    npsn: '20561842',
    address: 'Jl. Pendidikan No. 18, Surabaya, Jawa Timur',
    headmaster: 'Dra. Hj. Ratna Kusuma, M.Pd.',
    academicYear: '2026/2027',
    defaultPeriod: 'Semester 1 — Akhir (November–Desember)',
    classes: ['B1', 'B2', 'B3'],
    privacyNotice:
      'Data perkembangan anak, catatan anekdot, dan dokumentasi foto hanya dapat diakses oleh guru berwenang dan orang tua yang terhubung dengan kode akses unik anak.',
    notifyAssessment: true,
    notifyFeedback: true,
  };

  const users: StoredUser[] = [
    {
      id: 'teacher-3',
      role: 'teacher',
      name: 'Agni Pratistha',
      email: 'agni.pratistha@sipena.id',
      password: 'GuruSIPENA01!',
      title: 'Guru Kelompok A',
      avatarUrl: '',
      phone: '0812-3003-1103',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'teacher-2',
      role: 'teacher',
      name: 'Marsya Nabila',
      email: 'marsya.nabila@sipena.id',
      password: 'GuruSIPENA02!',
      title: 'Guru Kelompok B',
      avatarUrl: '',
      phone: '0812-3002-1102',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'teacher-1',
      role: 'teacher',
      name: 'Nuraini Chandra Dewi',
      email: 'nuraini.chandra@sipena.id',
      password: 'GuruSIPENA03!',
      title: 'Guru Kelompok B',
      avatarUrl: '',
      phone: '0812-3001-1101',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'parent-1',
      role: 'parent',
      name: 'Salsa Dwi Aprilia Arum',
      email: 'salsa.ortu@sipena.id',
      password: 'OrtuSIPENA01!',
      title: 'Orang Tua / Wali Murid',
      avatarUrl: '',
      phone: '0812-3456-7801',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'parent-2',
      role: 'parent',
      name: 'Aprilia Nur Alifah',
      email: 'aprilia.ortu@sipena.id',
      password: 'OrtuSIPENA02!',
      title: 'Orang Tua / Wali Murid',
      avatarUrl: '',
      phone: '0813-9876-5402',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'parent-3',
      role: 'parent',
      name: 'Resdia Bella Dwi Rahmawati',
      email: 'resdia.ortu@sipena.id',
      password: 'OrtuSIPENA03!',
      title: 'Orang Tua / Wali Murid',
      avatarUrl: '',
      phone: '0812-3100-0003',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const children: StoredChild[] = [
    {
      id: 'child-aisyah',
      name: 'Aisyah Putri',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-04-14',
      ageLabel: '5 tahun 8 bulan',
      groupName: 'B',
      className: 'B1',
      parentName: 'Salsa Dwi Aprilia Arum',
      parentEmail: 'salsa.ortu@sipena.id',
      parentPhone: '0812-3456-7801',
      accessCode: 'SIP-AISYAH01',
      accessCodeActive: true,
      photoUrl: '/src/assets/images/demo_avatar_aisyah_1796701055140.jpg',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-bima',
      name: 'Bima Pratama',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2020-12-02',
      ageLabel: '6 tahun',
      groupName: 'B',
      className: 'B1',
      parentName: 'Aprilia Nur Alifah',
      parentEmail: 'aprilia.ortu@sipena.id',
      parentPhone: '0813-9876-5402',
      accessCode: 'SIP-BIMA02',
      accessCodeActive: true,
      photoUrl: '/src/assets/images/demo_avatar_bima_1796701054637.jpg',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-citra',
      name: 'Citra Lestari',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-03-11',
      ageLabel: '5 tahun 9 bulan',
      groupName: 'B',
      className: 'B1',
      parentName: 'Resdia Bella Dwi Rahmawati',
      parentEmail: 'resdia.ortu@sipena.id',
      parentPhone: '0812-3100-0003',
      accessCode: 'SIP-CITRA03',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-dafa',
      name: 'Dafa Mahendra',
      gender: 'Laki-laki',
      birthPlace: 'Sidoarjo',
      birthDate: '2021-02-18',
      ageLabel: '5 tahun 10 bulan',
      groupName: 'B',
      className: 'B1',
      parentName: 'Bapak Hendra Wijaya',
      parentEmail: 'hendra.ortu@sipena.id',
      parentPhone: '0812-3100-0004',
      accessCode: 'SIP-DAFA04',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-elena',
      name: 'Elena Kusuma',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-06-05',
      ageLabel: '5 tahun 6 bulan',
      groupName: 'B',
      className: 'B1',
      parentName: 'Ibu Maya Kusuma',
      parentEmail: 'maya.ortu@sipena.id',
      parentPhone: '0812-3100-0005',
      accessCode: 'SIP-ELENA05',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-farhan',
      name: 'Farhan Pratama',
      gender: 'Laki-laki',
      birthPlace: 'Gresik',
      birthDate: '2021-05-14',
      ageLabel: '5 tahun 7 bulan',
      groupName: 'B',
      className: 'B2',
      parentName: 'Bapak Budi Santoso',
      parentEmail: 'budi.ortu@sipena.id',
      parentPhone: '0812-3100-0006',
      accessCode: 'SIP-FARHAN06',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-gita',
      name: 'Gita Permata',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-01-22',
      ageLabel: '5 tahun 11 bulan',
      groupName: 'B',
      className: 'B2',
      parentName: 'Ibu Ratna Dewi',
      parentEmail: 'ratna.ortu@sipena.id',
      parentPhone: '0812-3100-0007',
      accessCode: 'SIP-GITA07',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-hafiz',
      name: 'Hafiz Ramadhan',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2021-07-08',
      ageLabel: '5 tahun 5 bulan',
      groupName: 'B',
      className: 'B2',
      parentName: 'Bapak Rizal Hakim',
      parentEmail: 'rizal.ortu@sipena.id',
      parentPhone: '0812-3100-0008',
      accessCode: 'SIP-HAFIZ08',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-intan',
      name: 'Intan Maharani',
      gender: 'Perempuan',
      birthPlace: 'Malang',
      birthDate: '2021-04-27',
      ageLabel: '5 tahun 8 bulan',
      groupName: 'B',
      className: 'B2',
      parentName: 'Ibu Dian Kartika',
      parentEmail: 'dian.ortu@sipena.id',
      parentPhone: '0812-3100-0009',
      accessCode: 'SIP-INTAN09',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-kenzie',
      name: 'Kenzie Alfarezi',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2021-03-30',
      ageLabel: '5 tahun 9 bulan',
      groupName: 'B',
      className: 'B2',
      parentName: 'Bapak Yoga Pratama',
      parentEmail: 'yoga.ortu@sipena.id',
      parentPhone: '0812-3100-0010',
      accessCode: 'SIP-KENZIE10',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-laila',
      name: 'Laila Azzahra',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-08-12',
      ageLabel: '5 tahun 4 bulan',
      groupName: 'B',
      className: 'B3',
      parentName: 'Ibu Nadia Rahma',
      parentEmail: 'nadia.ortu@sipena.id',
      parentPhone: '0812-3100-0011',
      accessCode: 'SIP-LAILA11',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-naufal',
      name: 'Naufal Hakim',
      gender: 'Laki-laki',
      birthPlace: 'Sidoarjo',
      birthDate: '2020-12-19',
      ageLabel: '6 tahun',
      groupName: 'B',
      className: 'B3',
      parentName: 'Bapak Arif Nugroho',
      parentEmail: 'arif.ortu@sipena.id',
      parentPhone: '0812-3100-0012',
      accessCode: 'SIP-NAUFAL12',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-olivia',
      name: 'Olivia Santoso',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-05-03',
      ageLabel: '5 tahun 7 bulan',
      groupName: 'B',
      className: 'B3',
      parentName: 'Ibu Lina Santoso',
      parentEmail: 'lina.ortu@sipena.id',
      parentPhone: '0812-3100-0013',
      accessCode: 'SIP-OLIVIA13',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Nuraini Chandra Dewi',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-rafi',
      name: 'Rafi Kurniawan',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2021-06-21',
      ageLabel: '5 tahun 6 bulan',
      groupName: 'B',
      className: 'B3',
      parentName: 'Bapak Teguh Kurniawan',
      parentEmail: 'teguh.ortu@sipena.id',
      parentPhone: '0812-3100-0014',
      accessCode: 'SIP-RAFI14',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'child-zahra',
      name: 'Zahra Salsabila',
      gender: 'Perempuan',
      birthPlace: 'Gresik',
      birthDate: '2021-02-09',
      ageLabel: '5 tahun 10 bulan',
      groupName: 'B',
      className: 'B3',
      parentName: 'Ibu Putri Salsabila',
      parentEmail: 'putri.ortu@sipena.id',
      parentPhone: '0812-3100-0015',
      accessCode: 'SIP-ZAHRA15',
      accessCodeActive: true,
      photoUrl: '',
      photoConsent: true,
      photoRestricted: false,
      isDemo: true,
      createdBy: 'Marsya Nabila',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const parentChildLinks: ParentChildLink[] = [
    { id: 'link-1', parentUserId: 'parent-1', childId: 'child-aisyah', linkedAt: now },
    { id: 'link-2', parentUserId: 'parent-2', childId: 'child-bima', linkedAt: now },
    { id: 'link-3', parentUserId: 'parent-3', childId: 'child-citra', linkedAt: now },
  ];

  const assessments: AssessmentRecord[] = [
    // Aisyah prior period
    createAssessmentRecord({
      id: 'assess-aisyah-1',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-09-24',
      period: 'Semester 1 — Tengah (September–Oktober)',
      status: 'completed',
      cats: [
        'MB', 'MB', 'MB', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH',
        'MB', 'MB', 'MB', 'MB', 'BB', 'BSH', 'BB', 'MB', 'BB',
      ],
      assist: Array(18).fill('Contoh atau demonstrasi') as AssistanceLevel[],
      situations: Array(18).fill('Observasi awal kegiatan sentra'),
      activities: Array(18).fill('Latihan kemandirian rutin harian'),
      notes: Array(18).fill('Mulai menunjukkan respons positif saat didampingi.'),
      generalNotes:
        'Data demonstrasi periode awal: Aisyah mulai terbiasa mengikuti petunjuk guru namun masih perlu pendampingan langsung saat memulai kegiatan baru.',
      isDemo: true,
      createdAt: '2026-09-24T10:00:00.000Z',
    }),
    // Aisyah latest assessment
    createAssessmentRecord({
      id: 'assess-aisyah-2',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-12-03',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: [
        'BSH', 'MB', 'BSH', 'MB', 'BSB', 'MB', 'BSH', 'MB', 'BSB',
        'MB', 'BSH', 'MB', 'MB', 'MB', 'BSB', 'MB', 'BSH', 'MB',
      ],
      assist: [
        'Mandiri', 'Petunjuk verbal', 'Mandiri', 'Petunjuk verbal',
        'Mandiri', 'Petunjuk verbal', 'Mandiri', 'Contoh atau demonstrasi',
        'Mandiri', 'Petunjuk verbal', 'Mandiri', 'Petunjuk verbal',
        'Petunjuk verbal', 'Contoh atau demonstrasi', 'Mandiri', 'Petunjuk verbal',
        'Petunjuk verbal', 'Petunjuk verbal',
      ],
      situations: [
        'Kedatangan pagi di rak sepatu kelas B1',
        'Transisi sebelum kegiatan berbaris',
        'Kegiatan menyusun balok pola di meja sentra',
        'Penyelesaian lembar aktivitas menggunting',
        'Pembukaan sentra persiapan',
        'Transisi tugas kelompok kecil',
        'Waktu makan bekal bersama',
        'Kebiasaan merapikan serbet dan botol minum',
        'Akhir sesi bermain bebas di sudut balok',
        'Pemberesan area bermain peran',
        'Permainan lingkaran bersama teman sekelas',
        'Antrean mencuci tangan sebelum makan',
        'Waktu memilih aktivitas pagi',
        'Kegiatan mewarnai bebas',
        'Pengenalan alat musik angklung mini',
        'Percobaan sains sederhana mencampur warna',
        'Pemilihan sudut main favorit',
        'Pemilihan buku cerita sebelum pulang',
      ],
      activities: Array(18).fill('Observasi Kemandirian Kelompok B1'),
      notes: [
        'Memakai sepatu ber-perekat secara mandiri dengan rapi.',
        'Sesekali menoleh ke guru saat melepas jaket.',
        'Menyelesaikan rangkaian tugas kolase hingga tuntas.',
        'Perlu pengingat verbal agar menyelesaikan bagian akhir.',
        'Langsung mengambil alat kerja begitu petunjuk selesai.',
        'Tampak ragu pada tugas baru sebelum mendapat dorongan.',
        'Mengikuti 5 langkah cuci tangan berurutan.',
        'Masih menunggu arahan saat membuka tutup kotak bekal.',
        'Mengembalikan wadah balok ke rak sesuai label gambar.',
        'Kadang lupa membereskan potongan kertas di dekat kursi.',
        'Mengikuti giliran bermain dengan tertib.',
        'Sesekali diingatkan untuk menjaga jarak antrean.',
        'Membutuhkan pertanyaan pemantik untuk mulai beraktivitas.',
        'Menunggu isyarat guru sebelum mengambil krayon.',
        'Antusias mencoba alat baru bersama teman.',
        'Masih berhati-hati bila kegiatan tampak asing.',
        'Dapat memilih sudut main saat diberi dua opsi konkret.',
        'Sering berkata "terserah Bu Guru" bila pilihan terlalu banyak.',
      ],
      generalNotes:
        'Aisyah sudah menunjukkan kemampuan mandiri pada beberapa kegiatan. Ia mampu mengikuti petunjuk, menyelesaikan tugas, mengembalikan mainan, dan mencoba kegiatan baru. Namun, ia masih membutuhkan dorongan dalam memulai kegiatan secara mandiri, membangun kebiasaan, serta menentukan pilihan tanpa terlalu bergantung pada arahan guru.',
      isDemo: true,
      createdAt: '2026-12-03T11:30:00.000Z',
    }),
    // Bima prior period
    createAssessmentRecord({
      id: 'assess-bima-1',
      childId: 'child-bima',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-09-25',
      period: 'Semester 1 — Tengah (September–Oktober)',
      status: 'completed',
      cats: [
        'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB',
        'BB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB',
      ],
      assist: Array(18).fill('Petunjuk verbal') as AssistanceLevel[],
      situations: Array(18).fill('Observasi rutin sentra balok & bermain'),
      activities: Array(18).fill('Aktivitas harian kelompok B1'),
      notes: Array(18).fill('Menunjukkan keaktifan fisik yang baik, perlu pembiasaan merapikan alat.'),
      generalNotes:
        'Data demonstrasi periode awal: Bima aktif dalam kegiatan motorik dan tugas individu, masih perlu penguatan dalam merapikan mainan dan keberanian mencoba kegiatan baru.',
      isDemo: true,
      createdAt: '2026-09-25T10:15:00.000Z',
    }),
    // Bima latest assessment
    createAssessmentRecord({
      id: 'assess-bima-2',
      childId: 'child-bima',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-12-04',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: [
        'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'BSH', 'BSB', 'BSH', 'BSH',
        'MB', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH',
      ],
      assist: [
        'Mandiri', 'Mandiri', 'Mandiri', 'Mandiri',
        'Mandiri', 'Mandiri', 'Mandiri', 'Mandiri',
        'Petunjuk verbal', 'Petunjuk verbal', 'Mandiri', 'Mandiri',
        'Mandiri', 'Mandiri', 'Petunjuk verbal', 'Contoh atau demonstrasi',
        'Mandiri', 'Mandiri',
      ],
      situations: [
        'Kedatangan pagi di teras kelas B1',
        'Persiapan kegiatan olahraga pagi',
        'Menyelesaikan puzzle kayu 16 keping',
        'Menyelesaikan gambar bertema keluarga',
        'Instruksi awal sentra seni',
        'Transisi ke meja kegiatan berhitung',
        'Sebelum makan snack pagi',
        'Menata perlengkapan botol dan tas sendiri',
        'Akhir waktu bermain di area konstruksi',
        'Selesai bermain mobil-mobilan di karpet',
        'Permainan estafet kelompok kecil',
        'Diskusi aturan kelas pagi hari',
        'Membuka kegiatan pagi dengan kartu tugas',
        'Pengambilan alat tulis di loker masing-masing',
        'Eksperimen melipat origami bentuk perahu',
        'Tantangan kegiatan melukis dengan kuas besar',
        'Memilih sentra bermain utama',
        'Memilih peran dalam drama kelompok',
      ],
      activities: Array(18).fill('Observasi Kemandirian Kelompok B1'),
      notes: [
        'Memakai sepatu bertali dan merapikan ke rak secara konsisten.',
        'Langsung melakukan aktivitas rutin tanpa menunggu dibantu.',
        'Fokus menyelesaikan puzzle hingga keping terakhir.',
        'Menuntaskan pekerjaan sebelum berpindah tempat.',
        'Cepat memahami petunjuk satu hingga dua tahap.',
        'Segera memulai tugas setelah mendengarkan arahan.',
        'Mencuci tangan dengan sabun dan mengeringkannya dengan tertib.',
        'Mandiri menyiapkan perlengkapan makan sendiri.',
        'Merapikan sebagian besar balok saat diingatkan waktu beres-beres.',
        'Kadang meninggalkan beberapa balok di karpet saat terburu-buru berpindah.',
        'Konsisten mematuhi aturan giliran permainan.',
        'Mengingatkan teman untuk antre dengan sopan.',
        'Berinisiatif mengambil bahan kegiatan yang sudah dikenalnya.',
        'Tidak bergantung pada perintah berulang.',
        'Bersedia mencoba origami setelah melihat contoh teman.',
        'Tampak ragu dan memilih mengamati dulu saat ada kegiatan seni yang benar-benar baru.',
        'Menentukan pilihan sentra dengan tegas dan percaya diri.',
        'Mampu menyampaikan pilihan sendiri tanpa bergantung pada guru.',
      ],
      generalNotes:
        'Bima telah menunjukkan kemampuan mandiri yang baik dalam menggunakan perlengkapan pribadi, menyelesaikan tugas, mencuci tangan, mengikuti aturan, dan memulai kegiatan. Namun, Bima masih perlu mendapatkan stimulasi dalam merapikan mainan secara konsisten serta meningkatkan keberanian untuk mencoba kegiatan baru.',
      isDemo: true,
      createdAt: '2026-12-04T11:45:00.000Z',
    }),
    // 10 other assessed children (total 12 assessed, 3 unassessed: Olivia, Rafi, Zahra)
    createAssessmentRecord({
      id: 'assess-child-citra-1',
      childId: 'child-citra',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-12-02',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'BSB', 'BSH'],
      assist: Array(18).fill('Mandiri') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B1'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B1'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Citra menunjukkan kemandirian yang sangat baik dalam rutinitas pagi, mengikuti aturan permainan, serta menyelesaikan tugas secara tuntas.',
      isDemo: true,
      createdAt: '2026-12-02T10:00:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-dafa-1',
      childId: 'child-dafa',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-12-02',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB'],
      assist: Array(18).fill('Petunjuk verbal') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B1'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B1'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Dafa antusias mengikuti kegiatan sentra dan mulai terbiasa merapikan peralatan setelah mendapatkan pengingat verbal ringan.',
      isDemo: true,
      createdAt: '2026-12-02T10:30:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-elena-1',
      childId: 'child-elena',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-12-03',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSH', 'MB', 'MB', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'BB', 'MB', 'BB', 'MB', 'MB'],
      assist: Array(18).fill('Contoh atau demonstrasi') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B1'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B1'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Elena sudah mampu melakukan aktivitas dasar secara berurutan dan terus didampingi agar lebih percaya diri mencoba aktivitas baru.',
      isDemo: true,
      createdAt: '2026-12-03T10:00:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-farhan-1',
      childId: 'child-farhan',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-12-03',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'BSH'],
      assist: Array(18).fill('Mandiri') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B2'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B2'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Farhan cepat memahami instruksi dan berani mengeksplorasi permainan edukatif baru bersama teman kelompoknya.',
      isDemo: true,
      createdAt: '2026-12-03T10:20:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-gita-1',
      childId: 'child-gita',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-12-03',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSB', 'BSB', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSB', 'BSH'],
      assist: Array(18).fill('Mandiri') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B2'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B2'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Gita sangat konsisten menjalankan rutinitas kelas secara mandiri dan menjadi contoh positif bagi teman sebaya saat merapikan mainan.',
      isDemo: true,
      createdAt: '2026-12-03T11:00:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-hafiz-1',
      childId: 'child-hafiz',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-12-04',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['MB', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB', 'MB', 'BB', 'MB', 'MB', 'MB', 'BB'],
      assist: Array(18).fill('Contoh atau demonstrasi') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B2'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B2'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Hafiz mulai terbiasa mencuci tangan dan mengikuti aktivitas kelompok, masih membutuhkan dukungan bertahap untuk memulai kegiatan mandiri.',
      isDemo: true,
      createdAt: '2026-12-04T09:40:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-intan-1',
      childId: 'child-intan',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-12-04',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSH', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB'],
      assist: Array(18).fill('Petunjuk verbal') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B2'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B2'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Intan tertib mengikuti urutan kegiatan harian serta mampu menentukan pilihan sentra bermainnya sendiri.',
      isDemo: true,
      createdAt: '2026-12-04T10:15:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-kenzie-1',
      childId: 'child-kenzie',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      observedDate: '2026-12-05',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSH', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'MB', 'BSH', 'MB', 'BSH', 'BSH', 'BSB', 'BSH', 'BSH', 'MB'],
      assist: Array(18).fill('Mandiri') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B2'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B2'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Kenzie tekun menyelesaikan tugas konstruksi balok dan berani mencoba aktivitas seni yang baru diperkenalkan.',
      isDemo: true,
      createdAt: '2026-12-05T09:10:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-laila-1',
      childId: 'child-laila',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-12-05',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'MB', 'BSH', 'MB', 'BSH', 'MB'],
      assist: Array(18).fill('Petunjuk verbal') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B3'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B3'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Laila kooperatif dalam permainan kelompok dan menunjukkan kemajuan baik saat memilih kegiatan pagi.',
      isDemo: true,
      createdAt: '2026-12-05T10:00:00.000Z',
    }),
    createAssessmentRecord({
      id: 'assess-child-naufal-1',
      childId: 'child-naufal',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      observedDate: '2026-12-05',
      period: 'Semester 1 — Akhir (November–Desember)',
      status: 'completed',
      cats: ['BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH'],
      assist: Array(18).fill('Mandiri') as AssistanceLevel[],
      situations: Array(18).fill('Observasi aktivitas harian kelas B3'),
      activities: Array(18).fill('Kegiatan kemandirian kelompok B3'),
      notes: Array(18).fill('Observasi terstruktur periode akhir semester.'),
      generalNotes: 'Naufal sudah sangat siap dalam berbagai aspek kemandirian, disiplin menaati kesepakatan kelas, dan aktif membantu teman.',
      isDemo: true,
      createdAt: '2026-12-05T10:45:00.000Z',
    }),
  ];

  const activities: StimulationActivity[] = [
    {
      id: 'stim-1',
      indicatorId: 1,
      indicatorName: INDICATORS[0].name,
      title: 'Memakai Sepatu Sendiri dengan Teknik Tanda Kanan-Kiri',
      goal: 'Melatih anak memakai dan melepas sepatu secara mandiri serta mengenali posisi kanan dan kiri.',
      materials: 'Sepatu anak (bertali/perekat), stiker penanda setengah gambar di bagian dalam sol, bangku kecil.',
      steps: [
        'Siapkan bangku pendek di dekat rak sepatu yang mudah dijangkau anak.',
        'Ajak anak mencocokkan stiker kanan dan kiri sebelum memasukkan kaki.',
        'Dampingi anak mengencangkan perekat atau tali sepatu langkah demi langkah.',
        'Beri apresiasi konkret atas usaha anak meletakkan kembali sandal/sepatu di rak.',
      ],
      teacherTips: 'Gunakan panduan visual di dinding dekat rak sepatu dan berikan waktu tunggu 1–2 menit sebelum menawarkan petunjuk verbal.',
      parentTips: 'Berikan kesempatan anak memakai sepatu sendiri 5 menit lebih awal sebelum berangkat sekolah tanpa terburu-buru.',
      illustrationKey: 'shoes',
    },
    {
      id: 'stim-2',
      indicatorId: 1,
      indicatorName: INDICATORS[0].name,
      title: 'Merapikan Perlengkapan Pribadi di Loker dan Tas',
      goal: 'Membiasakan anak mengenali barang milik pribadi dan menatanya dengan rapi.',
      materials: 'Tas sekolah, kotak bekal, botol minum, label nama bergambar.',
      steps: [
        'Beri label nama dan ikon kecil yang dikenali anak pada tas dan kotak makan.',
        'Minta anak mengeluarkan kotak makan dan botol minum secara berurutan.',
        'Setelah digunakan, ajak anak memasukkan kembali barang ke kompartemen tas.',
        'Lakukan pengecekan singkat bersama anak sebelum pulang.',
      ],
      teacherTips: 'Gunakan lagu transisi singkat saat anak menata loker agar suasana tetap menyenangkan.',
      parentTips: 'Ajak anak menyiapkan isi tas sekolahnya sendiri pada malam hari dengan daftar gambar sederhana.',
      illustrationKey: 'bag',
    },
    {
      id: 'stim-3',
      indicatorId: 2,
      indicatorName: INDICATORS[1].name,
      title: 'Menyelesaikan Puzzle Bertahap 12–20 Keping',
      goal: 'Melatih ketekunan, konsentrasi, dan kebiasaan menuntaskan tugas dari awal hingga selesai.',
      materials: 'Puzzle kayu/karton 12–20 keping sesuai minat anak, nampan kerja.',
      steps: [
        'Minta anak memilih satu papan puzzle dan meletakkannya di atas nampan kerja.',
        'Arahkan anak mencari keping bagian tepi terlebih dahulu.',
        'Jika anak mulai jenuh, beri petunjuk verbal ringan pada satu keping pengait.',
        'Rayakan penyelesaian puzzle dengan mengembalikannya utuh ke rak.',
      ],
      teacherTips: 'Sesuaikan jumlah keping agar berada dalam Zone of Proximal Development anak—menantang namun tetap dapat dicapai.',
      parentTips: 'Sediakan waktu bermain puzzle 10 menit tanpa distraksi gawai di rumah dan puji usaha anak bertahan hingga selesai.',
      illustrationKey: 'puzzle',
    },
    {
      id: 'stim-4',
      indicatorId: 2,
      indicatorName: INDICATORS[1].name,
      title: 'Menyelesaikan Tugas Sederhana Berbasis Kartu Langkah',
      goal: 'Membantu anak menyelesaikan tugas prakarya sederhana secara terstruktur tanpa meninggalkan meja.',
      materials: 'Kartu 3 langkah (ambil alat, kerjakan, rapikan), kertas lipat, lem, gunting anak.',
      steps: [
        'Tunjukkan kartu 3 langkah bergambar di meja kegiatan.',
        'Minta anak menyebutkan langkah pertama dan mengerjakannya.',
        'Ingatkan anak melihat kartu langkah saat beralih ke tahap berikutnya.',
        'Pastikan anak menuntaskan hingga tahap merapikan sisa kertas.',
      ],
      teacherTips: 'Kurangi bantuan demonstrasi secara bertahap seiring anak mulai hafal alur tugas.',
      parentTips: 'Terapkan kartu langkah sederhana untuk tugas rumah seperti membereskan meja belajar.',
      illustrationKey: 'task',
    },
    {
      id: 'stim-5',
      indicatorId: 3,
      indicatorName: INDICATORS[2].name,
      title: 'Permainan Mengikuti Instruksi Berantai "Kata Ibu Guru"',
      goal: 'Meningkatkan kemampuan anak menyimak dan menjalankan 2–3 arahan berurutan.',
      materials: 'Kartu aksi bergambar, keranjang kecil, bola warna.',
      steps: [
        'Sampaikan dua instruksi sederhana dengan suara tenang dan kontak mata.',
        'Minta anak mengulang singkat instruksi sebelum bergerak.',
        'Anak melaksanakan arahan secara berurutan.',
        'Tingkatkan menjadi tiga arahan bila anak sudah konsisten pada dua arahan.',
      ],
      teacherTips: 'Gunakan kalimat pendek, positif, dan jelas tanpa menyertakan terlalu banyak perintah sekaligus.',
      parentTips: 'Latih di rumah dengan permintaan berantai ringan, misalnya "Ambil sendok lalu letakkan di meja makan".',
      illustrationKey: 'instruction',
    },
    {
      id: 'stim-6',
      indicatorId: 4,
      indicatorName: INDICATORS[3].name,
      title: 'Mencuci Tangan 5 Langkah Sebelum Makan',
      goal: 'Membangun kebiasaan bersih dan sehat secara mandiri dan berurutan.',
      materials: 'Wastafel anak, sabun cair, tisu/handuk pribadi, poster 5 langkah cuci tangan.',
      steps: [
        'Tempel poster visual 5 langkah cuci tangan setinggi pandangan mata anak.',
        'Ajak anak membasahi tangan dan mengambil sabun secukupnya.',
        'Nyanyikan lagu pendek 20 detik sambil menggosok telapak, punggung tangan, dan sela jari.',
        'Bilas bersih dan keringkan tangan dengan handuk pribadi.',
      ],
      teacherTips: 'Lakukan pengamatan tanpa langsung mengambil alih keran air kecuali anak mengalami kesulitan mekanis.',
      parentTips: 'Tempel poster serupa di kamar mandi rumah dan biarkan anak mencuci tangan sendiri sebelum makan.',
      illustrationKey: 'handwash',
    },
    {
      id: 'stim-7',
      indicatorId: 5,
      indicatorName: INDICATORS[4].name,
      title: 'Merapikan Mainan dengan Zona Label Bergambar',
      goal: 'Menumbuhkan tanggung jawab anak mengembalikan mainan ke tempat semula setelah bermain.',
      materials: 'Kotak penyimpanan berlabel foto/gambar mainan, pengatur waktu pasir 3 menit.',
      steps: [
        'Tunjukkan pengatur waktu 3 menit sebagai tanda waktu beres-beres dimulai.',
        'Ajak anak mencocokkan jenis mainan dengan gambar pada kotak rak.',
        'Berikan peran "kapten rak balok" secara bergilir untuk menumbuhkan rasa tanggung jawab.',
        'Periksa bersama area karpet hingga bersih sebelum pindah kegiatan.',
      ],
      teacherTips: 'Hindari membereskan mainan menggantikan anak; ajak beres-beres bersama dengan pembagian area yang jelas.',
      parentTips: 'Sediakan wadah khusus di rumah dengan label gambar agar anak tahu tempat mengembalikan mainannya.',
      illustrationKey: 'toys',
    },
    {
      id: 'stim-8',
      indicatorId: 6,
      indicatorName: INDICATORS[5].name,
      title: 'Mengikuti Aturan Permainan Ular Tangga Lantai',
      goal: 'Melatih kedisiplinan menunggu giliran, mematuhi aturan main, dan menerima hasil permainan.',
      materials: 'Matras ular tangga besar, dadu busa, bidak warna.',
      steps: [
        'Sepakati aturan main bersama sebelum permainan dimulai (antre, lempar dadu sekali, hitung langkah).',
        'Arahkan anak menunggu giliran dengan posisi duduk di garis batas.',
        'Berikan pengingat tenang bila ada anak yang melompati giliran.',
        'Tutup permainan dengan refleksi singkat tentang menaati aturan bersama.',
      ],
      teacherTips: 'Libatkan anak merumuskan aturan main agar mereka merasa memiliki kesepakatan tersebut.',
      parentTips: 'Mainkan permainan papan keluarga di akhir pekan untuk melatih kesabaran menunggu giliran.',
      illustrationKey: 'rules',
    },
    {
      id: 'stim-9',
      indicatorId: 7,
      indicatorName: INDICATORS[6].name,
      title: 'Memulai Kegiatan Pagi melalui Papan Pilihan Mandiri',
      goal: 'Mendorong anak berinisiatif memulai aktivitas kelas yang sudah dikenal tanpa menunggu perintah langsung.',
      materials: 'Papan magnet aktivitas pagi (menggambar, menyusun huruf, membaca buku, meronce), kartu nama anak.',
      steps: [
        'Sediakan 4 sudut kegiatan pagi yang sudah dikenal anak.',
        'Saat tiba di kelas, anak menempelkan kartu namanya pada kegiatan yang ingin dimulai.',
        'Anak mengambil sendiri nampan kegiatan sesuai pilihannya.',
        'Guru memberi penguatan positif kepada anak yang langsung memulai aktivitas.',
      ],
      teacherTips: 'Kurangi instruksi lisan berulang di pagi hari; biarkan papan visual menjadi pemicu inisiatif anak.',
      parentTips: 'Beri anak rutinitas pagi tetap di rumah (minum air, taruh piring, pakai kaus kaki) tanpa harus selalu diingatkan.',
      illustrationKey: 'initiative',
    },
    {
      id: 'stim-10',
      indicatorId: 8,
      indicatorName: INDICATORS[7].name,
      title: 'Mencoba Permainan dan Eksperimen Baru "Kotak Kejutan Sentra"',
      goal: 'Menumbuhkan rasa ingin tahu dan keberanian mencoba kegiatan baru dengan dukungan bertahap.',
      materials: 'Kotak tertutup berisi alat/bahan baru (misal: pipet warna, cetakan tanah liat, alat musik sederhana).',
      steps: [
        'Perkenalkan satu bahan baru dengan demonstrasi singkat berdurasi 1 menit.',
        'Berikan kesempatan anak menyentuh dan mengamati bahan terlebih dahulu tanpa paksaan.',
        'Tawarkan langkah awal yang paling mudah dilakukan anak.',
        'Apresiasi keberanian anak mencoba meskipun hasilnya belum sempurna.',
      ],
      teacherTips: 'Berikan scaffolding hangat: izinkan anak mengamati teman sebaya dulu bila masih ragu, lalu undang mencoba 1 bagian kecil.',
      parentTips: 'Perkenalkan aktivitas baru di rumah (misal membantu mencampur adonan kue atau menanam biji) dengan suasana santai tanpa kritik.',
      illustrationKey: 'explore',
    },
    {
      id: 'stim-11',
      indicatorId: 9,
      indicatorName: INDICATORS[8].name,
      title: 'Memilih Kegiatan Sendiri dari Menu Sentra Dua Opsi',
      goal: 'Melatih anak mengambil keputusan sederhana dan bertanggung jawab atas pilihannya.',
      materials: 'Kartu pilihan dua kegiatan bergambar, papan nama anak.',
      steps: [
        'Tawarkan dua pilihan kegiatan konkret secara visual dan verbal.',
        'Beri waktu jeda 10 detik bagi anak untuk menimbang pilihannya.',
        'Minta anak menunjuk atau mengambil kartu kegiatan pilihannya sendiri.',
        'Ajak anak menyelesaikan pilihan tersebut selama durasi sentra.',
      ],
      teacherTips: 'Mulai dengan 2 pilihan yang jelas agar anak tidak kewalahan, lalu tingkatkan menjadi 3–4 pilihan.',
      parentTips: 'Libatkan anak memilih hal sederhana di rumah, seperti memilih baju sendiri atau memilih dua menu buah.',
      illustrationKey: 'choice',
    },
  ];

  const recommendations: ChildStimulationRecommendation[] = [
    {
      id: 'rec-1',
      childId: 'child-aisyah',
      activityId: 'stim-9',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      note: 'Membantu Aisyah memulai aktivitas pagi dengan kartu pilihannya tanpa menunggu instruksi langsung.',
      assignedAt: '2026-12-03T12:00:00.000Z',
    },
    {
      id: 'rec-2',
      childId: 'child-aisyah',
      activityId: 'stim-11',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      note: 'Latih memilih antara 2 pilihan aktivitas sederhana di rumah maupun di sekolah.',
      assignedAt: '2026-12-03T12:05:00.000Z',
    },
    {
      id: 'rec-3',
      childId: 'child-bima',
      activityId: 'stim-7',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      note: 'Membiasakan Bima merapikan kembali seluruh mainan balok dan puzzle hingga tuntas setelah bermain.',
      assignedAt: '2026-12-04T12:00:00.000Z',
    },
    {
      id: 'rec-4',
      childId: 'child-bima',
      activityId: 'stim-10',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      note: 'Memberi kesempatan eksplorasi kegiatan seni dan sains baru secara bertahap.',
      assignedAt: '2026-12-04T12:05:00.000Z',
    },
  ];

  const anecdotes: AnecdotalNote[] = [
    {
      id: 'note-aisyah-1',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      dateTime: '2026-12-02 08:15',
      activity: 'Kedatangan pagi dan persiapan masuk kelas',
      situation: 'Area rak sepatu kelas B1 saat kedatangan pagi bersama 6 teman lain.',
      observedBehavior:
        'Aisyah melepas kedua sepatunya sendiri, menaruhnya sejajar di rak bertuliskan namanya, lalu menoleh ke arah guru sebelum mengambil kotak bekal dari tas.',
      assistanceLevel: 'Petunjuk verbal',
      interpretation:
        'Aisyah sudah terampil melakukan aktivitas mengenakan/melepas sepatu secara mandiri, namun masih mencari kepastian dari guru untuk memulai langkah berikutnya.',
      followUp:
        'Berikan kartu urutan aktivitas pagi di loker agar Aisyah dapat memulai langkah berikutnya secara mandiri.',
      isDemo: true,
      createdAt: '2026-12-02T09:00:00.000Z',
    },
    {
      id: 'note-bima-1',
      childId: 'child-bima',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      dateTime: '2026-12-04 10:10',
      activity: 'Transisi selesai bermain di sentra balok',
      situation: 'Karpet sentra balok menjelang waktu makan snack pagi.',
      observedBehavior:
        'Bima segera menuntaskan bangunan menara baloknya dan langsung antre cuci tangan, tetapi menyisakan empat balok kayu di karpet sampai guru mengingatkan area beres-beres.',
      assistanceLevel: 'Petunjuk verbal',
      interpretation:
        'Bima memiliki inisiatif tinggi dalam menyelesaikan tugas dan menjaga kebersihan diri, namun kesadaran menuntaskan perapian alat bermain masih perlu dibiasakan.',
      followUp:
        'Gunakan pengatur waktu pasir 3 menit dan ajak Bima memeriksa karpet bersama sebelum berpindah ke kegiatan makan.',
      isDemo: true,
      createdAt: '2026-12-04T10:40:00.000Z',
    },
    {
      id: 'note-citra-1',
      childId: 'child-citra',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      dateTime: '2026-12-05 09:05',
      activity: 'Menyelesaikan tugas meronce pola warna',
      situation: 'Meja sentra persiapan saat kegiatan kelompok kecil berlangsung.',
      observedBehavior:
        'Citra menyelesaikan dua untai manik sesuai pola tiga warna hingga tuntas, lalu mengembalikan wadah manik ke rak tengah tanpa diminta.',
      assistanceLevel: 'Mandiri',
      interpretation:
        'Citra menunjukkan ketekunan tinggi dan tanggung jawab terhadap peralatan belajar.',
      followUp:
        'Berikan tantangan pola empat warna dan libatkan Citra sebagai pendamping sebaya.',
      isDemo: true,
      createdAt: '2026-12-05T09:20:00.000Z',
    },
  ];

  const photos: PhotoDoc[] = [
    {
      id: 'photo-aisyah-1',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      activityName: 'Memakai Sepatu Secara Mandiri',
      date: '2026-12-02',
      indicatorId: 1,
      indicatorName: 'Kemampuan melakukan kegiatan sendiri',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi latihan memakai sepatu mandiri di bangku dekat loker kelas B1.',
      imageUrl: '/src/assets/images/demo_doc_sepatu_1796701054541.jpg',
      isDemo: true,
      createdAt: '2026-12-02T09:15:00.000Z',
    },
    {
      id: 'photo-aisyah-2',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      activityName: 'Mencuci Tangan Sebelum Makan',
      date: '2026-12-03',
      indicatorId: 4,
      indicatorName: 'Kebiasaan melakukan aktivitas mandiri',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi mengikuti urutan 5 langkah mencuci tangan di wastafel anak.',
      imageUrl: '/src/assets/images/demo_doc_cucitangan_1796701056108.jpg',
      isDemo: true,
      createdAt: '2026-12-03T10:30:00.000Z',
    },
    {
      id: 'photo-aisyah-3',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      activityName: 'Menyelesaikan Puzzle Hewan Secara Tuntas',
      date: '2026-12-04',
      indicatorId: 2,
      indicatorName: 'Kemampuan menyelesaikan tugas',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi ketekunan menyelesaikan papan puzzle bertahap hingga seluruh keping terpasang rapi.',
      imageUrl: '/src/assets/images/demo_doc_puzzle_1796702334246.jpg',
      isDemo: true,
      createdAt: '2026-12-04T09:30:00.000Z',
    },
    {
      id: 'photo-aisyah-4',
      childId: 'child-aisyah',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      activityName: 'Memilih Kegiatan Pagi di Papan Pilihan',
      date: '2026-12-05',
      indicatorId: 9,
      indicatorName: 'Kemampuan menentukan pilihan',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi latihan menentukan pilihan kegiatan dari dua opsi pada papan pilihan pagi kelas B1.',
      imageUrl: '/src/assets/images/demo_doc_pilihan_1796702335183.jpg',
      isDemo: true,
      createdAt: '2026-12-05T08:45:00.000Z',
    },
    {
      id: 'photo-bima-1',
      childId: 'child-bima',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      activityName: 'Merapikan Balok dan Puzzle ke Rak',
      date: '2026-12-04',
      indicatorId: 5,
      indicatorName: 'Tanggung jawab',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi kegiatan mengembalikan puzzle dan balok kayu ke rak berlabel gambar.',
      imageUrl: '/src/assets/images/demo_doc_mainan_1796701055793.jpg',
      isDemo: true,
      createdAt: '2026-12-04T11:00:00.000Z',
    },
    {
      id: 'photo-bima-2',
      childId: 'child-bima',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      activityName: 'Mengikuti Aturan Permainan Kelompok',
      date: '2026-12-05',
      indicatorId: 6,
      indicatorName: 'Kedisiplinan',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi permainan papan kelompok melatih antre giliran dan menaati kesepakatan aturan kelas.',
      imageUrl: '/src/assets/images/demo_doc_aturan_1796702334550.jpg',
      isDemo: true,
      createdAt: '2026-12-05T10:15:00.000Z',
    },
    {
      id: 'photo-bima-3',
      childId: 'child-bima',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      activityName: 'Mencoba Kegiatan Melukis Cat Air Baru',
      date: '2026-12-06',
      indicatorId: 8,
      indicatorName: 'Keberanian mencoba',
      caption:
        '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi pendampingan bertahap saat mencoba media lukis cat air baru di sentra seni.',
      imageUrl: '/src/assets/images/demo_doc_eksplorasi_1796702336088.jpg',
      isDemo: true,
      createdAt: '2026-12-06T10:30:00.000Z',
    },
  ];

  // Exactly 2 reports
  const reports: DevelopmentReport[] = [
    {
      id: 'report-aisyah-1',
      childId: 'child-aisyah',
      assessmentId: 'assess-aisyah-2',
      teacherId: 'teacher-1',
      teacherName: 'Nuraini Chandra Dewi',
      period: 'Semester 1 — Akhir (November–Desember)',
      schoolName: schoolSettings.schoolName,
      strengths:
        'Aisyah sudah menunjukkan kemampuan mandiri pada beberapa kegiatan. Ia mampu mengikuti petunjuk sederhana, menyelesaikan tugas dengan baik, mengembalikan mainan ke tempatnya, serta antusias mencoba kegiatan baru yang sesuai kemampuannya.',
      needsStimulation:
        'Aisyah masih membutuhkan dorongan lembut dalam memulai kegiatan secara mandiri tanpa menunggu perintah langsung, membangun konsistensi kebiasaan harian, serta menentukan pilihan aktivitas sendiri tanpa terlalu bergantung pada arahan guru.',
      homeRecommendation:
        'Di rumah, Ibu/Bapak dapat mengajak Aisyah memilih dua opsi kegiatan atau pakaian setiap pagi dan membiasakan urutan rutin sebelum makan dengan kartu gambar sederhana.',
      teacherNotes:
        'Perkembangan Aisyah sangat positif dibandingkan awal semester. Kolaborasi orang tua memberi penguatan pilihan sederhana di rumah akan semakin menumbuhkan rasa percaya dirinya.',
      status: 'sent',
      sentAt: '2026-12-04T13:00:00.000Z',
      isDemo: true,
      createdAt: '2026-12-04T12:30:00.000Z',
      updatedAt: '2026-12-04T13:00:00.000Z',
    },
    {
      id: 'report-bima-1',
      childId: 'child-bima',
      assessmentId: 'assess-bima-2',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila',
      period: 'Semester 1 — Akhir (November–Desember)',
      schoolName: schoolSettings.schoolName,
      strengths:
        'Bima telah menunjukkan kemampuan mandiri yang baik dalam menggunakan perlengkapan pribadi seperti memakai sepatu, menyelesaikan tugas dengan fokus, mencuci tangan sesuai urutan, mengikuti aturan kelas, serta berinisiatif memulai kegiatan.',
      needsStimulation:
        'Bima masih perlu mendapatkan stimulasi dalam merapikan mainan secara konsisten hingga tuntas serta meningkatkan keberanian untuk mencoba kegiatan baru yang belum dikenalnya.',
      homeRecommendation:
        'Di rumah, Bapak/Ibu dapat membiasakan waktu beres-beres 3 menit setelah bermain sebelum berpindah aktivitas dan mengajak Bima mencoba satu permainan atau keterampilan baru setiap akhir pekan tanpa tekanan hasil.',
      teacherNotes:
        'Bima menunjukkan kemajuan pesat pada kedisiplinan dan kemampuan menentukan pilihan. Pendampingan bertahap saat mengenal kegiatan baru akan mendukung kesiapan belajarnya.',
      status: 'saved',
      sentAt: null,
      isDemo: true,
      createdAt: '2026-12-04T14:00:00.000Z',
      updatedAt: '2026-12-04T14:00:00.000Z',
    },
  ];

  // Exactly 3 parent feedback/suggestion items
  const communications: CommunicationItem[] = [
    {
      id: 'comm-1',
      childId: 'child-aisyah',
      authorId: 'parent-1',
      authorRole: 'parent',
      authorName: 'Salsa Dwi Aprilia Arum',
      type: 'report_feedback',
      title: 'Feedback Perkembangan Kemandirian Aisyah Putri',
      content:
        'Terima kasih Bu Nuraini atas laporannya. Di rumah Aisyah sudah sangat lancar memakai sepatu sendiri dan mencuci tangan 5 langkah sebelum makan. Untuk kebiasaan inisiatif pagi dan memilih sendiri, kami mulai membiasakan Aisyah memilih dua opsi baju dan tas sebelum tidur agar tidak ragu saat pagi hari.',
      date: '2026-12-05',
      reportId: 'report-aisyah-1',
      feedbackAnswers: {
        matchesHomeObservation: 'Ya, sangat sesuai dengan pengamatan kami di rumah.',
        stimulationEasyToApply: 'Cukup mudah diterapkan, terutama memberi dua pilihan konkret.',
        independenceChangesSeen:
          'Aisyah mulai berani merapikan tas, kotak bekal, dan botol minumnya sendiri sepulang sekolah.',
        parentObstacles:
          'Saat pagi terburu-buru, kadang kami masih tergoda langsung memilihkan agar lebih cepat.',
      },
      replies: [
        {
          id: 'reply-1',
          communicationId: 'comm-1',
          authorId: 'teacher-1',
          authorRole: 'teacher',
          authorName: 'Nuraini Chandra Dewi',
          content:
            'Terima kasih kembali Ibu Salsa Dwi Aprilia Arum. Perkembangan Aisyah sangat menggembirakan. Di sekolah kami juga menggunakan papan dua pilihan aktivitas pagi agar Aisyah terbiasa mengambil keputusan mandiri dengan tenang.',
          createdAt: '2026-12-05T10:30:00.000Z',
        },
      ],
      createdAt: '2026-12-05T09:15:00.000Z',
    },
    {
      id: 'comm-2',
      childId: 'child-aisyah',
      authorId: 'parent-1',
      authorRole: 'parent',
      authorName: 'Salsa Dwi Aprilia Arum',
      type: 'suggestion',
      title: 'Perkembangan Inisiatif Aisyah di Rumah Pekan Ini',
      content:
        'Bu Nuraini, pekan ini Aisyah sudah mulai mengambil inisiatif menyiapkan botol minumnya sendiri tanpa diingatkan dan memilih buku cerita sebelum tidur. Mohon dukungan di sekolah agar Aisyah juga semakin percaya diri memilih kegiatan sentra tanpa menunggu arahan berulang.',
      date: '2026-12-06',
      reportId: null,
      feedbackAnswers: null,
      replies: [],
      createdAt: '2026-12-06T08:30:00.000Z',
    },
    {
      id: 'comm-3',
      childId: 'child-bima',
      authorId: 'parent-2',
      authorRole: 'parent',
      authorName: 'Aprilia Nur Alifah',
      type: 'report_feedback',
      title: 'Feedback Kemandirian Bima Pratama di Rumah',
      content:
        'Selamat pagi Bu Marsya. Hasil pengamatan di sekolah sangat sejalan dengan kebiasaan Bima di rumah. Bima sudah sangat mandiri memakai sepatu bertali, mengikuti aturan permainan, dan fokus menyelesaikan puzzle. Di rumah kami sedang membiasakan timer 3 menit agar Bima konsisten merapikan mainan baloknya hingga selesai dan mendampinginya mencoba kegiatan melukis baru.',
      date: '2026-12-06',
      reportId: 'report-bima-1',
      feedbackAnswers: {
        matchesHomeObservation: 'Ya, sangat sesuai dengan pengamatan kami di rumah.',
        stimulationEasyToApply:
          'Mudah diterapkan, Bima antusias menggunakan pengatur waktu 3 menit saat beres-beres.',
        independenceChangesSeen:
          'Bima lebih tertib mengembalikan puzzle ke kotak dan bersedia mencoba melipat origami baru bersama di rumah.',
        parentObstacles:
          'Sesekali Bima masih terburu-buru berpindah mainan sebelum seluruh balok kembali ke wadahnya.',
      },
      replies: [
        {
          id: 'reply-2',
          communicationId: 'comm-3',
          authorId: 'teacher-2',
          authorRole: 'teacher',
          authorName: 'Marsya Nabila',
          content:
            'Terima kasih Ibu Aprilia Nur Alifah atas dukungan konsisten di rumah. Penggunaan timer 3 menit sangat efektif untuk Bima; di kelas kami juga mengajak Bima menjadi kapten rak balok secara bergilir dan memberinya kesempatan mengamati sebelum mencoba kegiatan seni baru.',
          createdAt: '2026-12-06T13:10:00.000Z',
        },
      ],
      createdAt: '2026-12-06T11:20:00.000Z',
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-t-1',
      targetRole: 'teacher',
      targetUserId: null,
      childId: 'child-aisyah',
      type: 'feedback',
      title: 'Feedback Orang Tua tentang Aisyah Putri',
      message:
        'Salsa Dwi Aprilia Arum mengirim tanggapan laporan & perkembangan Aisyah di rumah: sudah mandiri memakai sepatu dan cuci tangan, sedang dilatih memilih dua opsi kegiatan.',
      isRead: false,
      linkMenu: 'notifikasi',
      createdAt: '2026-12-05T09:15:00.000Z',
    },
    {
      id: 'notif-t-2',
      targetRole: 'teacher',
      targetUserId: null,
      childId: 'child-bima',
      type: 'report_ready',
      title: 'Laporan Bima Pratama Siap Dikirim',
      message:
        'Laporan Semester 1 Bima Pratama sudah disimpan dan siap dikirim ke orang tua.',
      isRead: false,
      linkMenu: 'laporan',
      createdAt: '2026-12-04T14:00:00.000Z',
    },
    {
      id: 'notif-t-3',
      targetRole: 'teacher',
      targetUserId: null,
      childId: 'child-bima',
      type: 'feedback',
      title: 'Feedback Orang Tua tentang Bima Pratama',
      message:
        'Aprilia Nur Alifah mengirim feedback perkembangan Bima: sudah tertib mengikuti aturan & puzzle, sedang dibiasakan timer 3 menit merapikan mainan dan mencoba kegiatan baru.',
      isRead: false,
      linkMenu: 'notifikasi',
      createdAt: '2026-12-06T11:20:00.000Z',
    },
    {
      id: 'notif-p-1',
      targetRole: 'parent',
      targetUserId: null,
      childId: 'child-aisyah',
      type: 'report',
      title: 'Laporan Perkembangan Terbaru Aisyah Putri',
      message:
        'Laporan Semester 1 — Akhir Aisyah Putri telah dikirim oleh Guru Nuraini Chandra Dewi.',
      isRead: false,
      linkMenu: 'laporan',
      createdAt: '2026-12-04T13:00:00.000Z',
    },
    {
      id: 'notif-p-2',
      targetRole: 'parent',
      targetUserId: null,
      childId: 'child-aisyah',
      type: 'reply',
      title: 'Balasan Guru tentang Aisyah Putri',
      message:
        'Nuraini Chandra Dewi menanggapi feedback Anda mengenai pembiasaan memilih opsi dan inisiatif Aisyah di rumah.',
      isRead: false,
      linkMenu: 'notifikasi',
      createdAt: '2026-12-05T10:30:00.000Z',
    },
    {
      id: 'notif-p-3',
      targetRole: 'parent',
      targetUserId: null,
      childId: 'child-bima',
      type: 'reply',
      title: 'Balasan Guru tentang Bima Pratama',
      message:
        'Marsya Nabila menanggapi feedback Anda tentang pembiasaan merapikan mainan dan keberanian Bima mencoba kegiatan baru.',
      isRead: false,
      linkMenu: 'notifikasi',
      createdAt: '2026-12-06T13:10:00.000Z',
    },
  ];

  const auditLogs: AuditLogItem[] = [
    {
      id: 'audit-1',
      userId: 'teacher-1',
      userName: 'Nuraini Chandra Dewi',
      action: 'INIT_LOCAL',
      entityType: 'system',
      entityId: 'sipena',
      summary:
        'Inisialisasi data lokal SIPENA (localStorage) dengan 3 akun guru, 3 akun orang tua, dan 15 data anak Kelompok B (12 sudah dinilai, 3 belum dinilai).',
      createdAt: now,
    },
  ];

  return {
    version: 1,
    demoTeacherAuthVersion: 2,
    schoolSettings,
    users,
    children,
    parentChildLinks,
    assessments,
    anecdotes,
    photos,
    activities,
    recommendations,
    reports,
    communications,
    notifications,
    auditLogs,
  };
}

let memoryFallbackDb: LocalDatabase | null = null;

function readDb(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.children) && Array.isArray(parsed.users)) {
        if ((parsed.demoTeacherAuthVersion ?? 0) < 2) {
          const now = new Date().toISOString();
          const demoTeacherSpecs = [
            {
              id: 'teacher-3',
              name: 'Agni Pratistha',
              email: 'agni.pratistha@sipena.id',
              password: 'GuruSIPENA01!',
              title: 'Guru Kelompok A',
              phone: '0812-3003-1103',
            },
            {
              id: 'teacher-2',
              name: 'Marsya Nabila',
              email: 'marsya.nabila@sipena.id',
              password: 'GuruSIPENA02!',
              title: 'Guru Kelompok B',
              phone: '0812-3002-1102',
            },
            {
              id: 'teacher-1',
              name: 'Nuraini Chandra Dewi',
              email: 'nuraini.chandra@sipena.id',
              password: 'GuruSIPENA03!',
              title: 'Guru Kelompok B',
              phone: '0812-3001-1101',
            },
          ];

          const demoEmails = new Set(demoTeacherSpecs.map((t) => t.email.toLowerCase()));
          const demoIds = new Set(demoTeacherSpecs.map((t) => t.id));
          const updatedTeachers: StoredUser[] = demoTeacherSpecs.map((spec) => {
            const existing = parsed.users.find(
              (u) => u.email.toLowerCase() === spec.email.toLowerCase() || u.id === spec.id,
            );
            return {
              id: existing?.id ?? spec.id,
              role: 'teacher',
              name: spec.name,
              email: spec.email,
              password: spec.password,
              title: spec.title,
              avatarUrl: existing?.avatarUrl ?? '',
              phone: existing?.phone ?? spec.phone,
              isActive: true,
              createdAt: existing?.createdAt ?? now,
              updatedAt: now,
            };
          });
          const otherUsers = parsed.users.filter(
            (u) => !demoEmails.has(u.email.toLowerCase()) && !demoIds.has(u.id),
          );
          parsed.users = [...updatedTeachers, ...otherUsers];
          parsed.demoTeacherAuthVersion = 2;
          writeDb(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // ignore storage errors and fall back to memory/seed
  }
  if (!memoryFallbackDb) {
    memoryFallbackDb = createInitialDatabase();
    writeDb(memoryFallbackDb);
  }
  return memoryFallbackDb;
}

function writeDb(db: LocalDatabase): void {
  memoryFallbackDb = db;
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.warn('Gagal menyimpan ke localStorage:', err);
  }
}

function toAuthUser(u: StoredUser, db: LocalDatabase): AuthUser {
  const linkedChildIds =
    u.role === 'parent'
      ? db.parentChildLinks.filter((l) => l.parentUserId === u.id).map((l) => l.childId)
      : [];
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    email: u.email,
    title: u.title,
    avatarUrl: u.avatarUrl,
    phone: u.phone,
    isActive: u.isActive,
    linkedChildIds,
  };
}

function canAccessChild(user: AuthUser, childId: string): boolean {
  if (user.role === 'teacher') return true;
  return (user.linkedChildIds || []).includes(childId);
}

function pushAudit(
  db: LocalDatabase,
  user: AuthUser,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): void {
  db.auditLogs.unshift({
    id: makeId('audit'),
    userId: user.id,
    userName: user.name,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 80) {
    db.auditLogs = db.auditLogs.slice(0, 80);
  }
}

function pushNotification(
  db: LocalDatabase,
  targetRole: UserRole,
  childId: string | null,
  type: string,
  title: string,
  message: string,
  linkMenu: string,
  targetUserId: string | null = null,
): void {
  db.notifications.unshift({
    id: makeId('notif'),
    targetRole,
    targetUserId,
    childId,
    type,
    title,
    message,
    isRead: false,
    linkMenu,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 100) {
    db.notifications = db.notifications.slice(0, 100);
  }
}

function requireCurrentUser(db: LocalDatabase): AuthUser {
  const userId = getSessionUserId();
  if (!userId) {
    throw new Error('Sesi autentikasi diperlukan. Silakan masuk terlebih dahulu.');
  }
  const found = db.users.find((u) => u.id === userId);
  if (!found || !found.isActive) {
    throw new Error('Akun tidak aktif atau sesi tidak valid. Silakan masuk kembali.');
  }
  return toAuthUser(found, db);
}

function getSessionUserId(): string | null {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, userId);
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

// ================= AUTH =================

export function getCurrentSession(): { user: AuthUser; schoolSettings: SchoolSettings } | null {
  const db = readDb();
  const userId = getSessionUserId();
  if (!userId) return null;
  const found = db.users.find((u) => u.id === userId && u.isActive);
  if (!found) {
    setSessionUserId(null);
    return null;
  }
  return {
    user: toAuthUser(found, db),
    schoolSettings: db.schoolSettings,
  };
}

export function logoutUser(): void {
  setSessionUserId(null);
}

export function loginUser(
  email: string,
  password: string,
  role: UserRole,
): { user: AuthUser; schoolSettings: SchoolSettings } {
  const db = readDb();
  const normalized = email.trim().toLowerCase();
  const found = db.users.find((u) => u.email.toLowerCase() === normalized);

  if (!found || found.password !== password) {
    throw new Error('Email atau kata sandi tidak sesuai.');
  }
  if (found.role !== role) {
    throw new Error(
      found.role === 'teacher'
        ? 'Email ini terdaftar sebagai akun Guru. Silakan pilih tab Akses Guru.'
        : 'Email ini terdaftar sebagai akun Orang Tua. Silakan pilih tab Akses Orang Tua.',
    );
  }
  if (!found.isActive) {
    throw new Error('Akun Anda sedang dinonaktifkan. Hubungi guru pengelola.');
  }

  setSessionUserId(found.id);
  return {
    user: toAuthUser(found, db),
    schoolSettings: db.schoolSettings,
  };
}

export function activateParentAccount(params: {
  accessCode: string;
  name: string;
  email: string;
  password: string;
  phone?: string;
}): { user: AuthUser; schoolSettings: SchoolSettings; linkedChildName: string } {
  const db = readDb();
  const cleanCode = params.accessCode.trim().toUpperCase();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!cleanCode || !normalizedEmail || !params.name.trim() || params.password.length < 6) {
    throw new Error('Kode akses anak, nama lengkap, email, dan kata sandi (min. 6 karakter) wajib diisi.');
  }

  const child = db.children.find((c) => c.accessCode.toUpperCase() === cleanCode);
  if (!child) {
    throw new Error('Kode akses tidak ditemukan. Periksa kembali kode dari guru.');
  }
  if (!child.accessCodeActive) {
    throw new Error('Kode akses ini sedang dinonaktifkan oleh guru.');
  }

  const now = new Date().toISOString();
  let parentUser = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (parentUser) {
    if (parentUser.role !== 'parent') {
      throw new Error('Email tersebut sudah terdaftar sebagai akun Guru.');
    }
    if (parentUser.password !== params.password) {
      throw new Error('Email sudah terdaftar. Masukkan kata sandi yang sesuai untuk menautkan kode anak.');
    }
    if (!parentUser.isActive) {
      throw new Error('Akun orang tua sedang dinonaktifkan.');
    }
  } else {
    parentUser = {
      id: makeId('parent'),
      role: 'parent',
      name: params.name.trim(),
      email: normalizedEmail,
      password: params.password,
      title: 'Orang Tua / Wali Murid',
      avatarUrl: '',
      phone: (params.phone || '').trim(),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(parentUser);
  }

  const alreadyLinked = db.parentChildLinks.some(
    (l) => l.parentUserId === parentUser!.id && l.childId === child.id,
  );
  if (!alreadyLinked) {
    db.parentChildLinks.push({
      id: makeId('link'),
      parentUserId: parentUser.id,
      childId: child.id,
      linkedAt: now,
    });
  }

  const authUser = toAuthUser(parentUser, db);
  pushAudit(db, authUser, 'ACTIVATE_PARENT', 'child', child.id, `Aktivasi akun orang tua ke profil ${child.name}`);
  writeDb(db);
  setSessionUserId(parentUser.id);

  return {
    user: authUser,
    schoolSettings: db.schoolSettings,
    linkedChildName: child.name,
  };
}

export function requestPasswordReset(email: string): { message: string; demoResetCode?: string } {
  const db = readDb();
  const normalized = email.trim().toLowerCase();
  const found = db.users.find((u) => u.email.toLowerCase() === normalized && u.isActive);
  if (!found) {
    return {
      message: 'Jika email terdaftar dan aktif, kode pemulihan 6 digit telah dibuat.',
    };
  }
  const code = String(Math.floor(100000 + Math.random() * 899999));
  found.resetCode = code;
  found.resetCodeExpires = Date.now() + 15 * 60 * 1000;
  writeDb(db);
  return {
    message: 'Kode pemulihan 6 digit berlaku selama 15 menit telah diterbitkan.',
    demoResetCode: code,
  };
}

export function confirmPasswordReset(
  email: string,
  code: string,
  newPassword: string,
): { message: string } {
  const db = readDb();
  if (!email || !code || newPassword.length < 6) {
    throw new Error('Email, kode pemulihan, dan kata sandi baru (min. 6 karakter) wajib diisi.');
  }
  const normalized = email.trim().toLowerCase();
  const found = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (
    !found ||
    !found.resetCode ||
    !found.resetCodeExpires ||
    Date.now() > found.resetCodeExpires ||
    found.resetCode !== code.trim()
  ) {
    throw new Error('Kode pemulihan tidak valid atau telah kedaluwarsa.');
  }
  found.password = newPassword;
  delete found.resetCode;
  delete found.resetCodeExpires;
  found.updatedAt = new Date().toISOString();
  pushAudit(db, toAuthUser(found, db), 'RESET_PASSWORD', 'user', found.id, 'Reset kata sandi akun');
  writeDb(db);
  return { message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.' };
}

export function updateUserProfile(patch: {
  name: string;
  title?: string;
  phone?: string;
  avatarUrl?: string;
}): AuthUser {
  const db = readDb();
  const current = requireCurrentUser(db);
  const stored = db.users.find((u) => u.id === current.id);
  if (!stored) throw new Error('Akun tidak ditemukan.');
  if (!patch.name.trim()) throw new Error('Nama lengkap wajib diisi.');

  stored.name = patch.name.trim();
  if (patch.title !== undefined) stored.title = patch.title.trim();
  if (patch.phone !== undefined) stored.phone = patch.phone.trim();
  if (patch.avatarUrl !== undefined) stored.avatarUrl = patch.avatarUrl;
  stored.updatedAt = new Date().toISOString();

  const updated = toAuthUser(stored, db);
  pushAudit(db, updated, 'UPDATE_PROFILE', 'user', updated.id, 'Memperbarui profil pengguna');
  writeDb(db);
  return updated;
}

export function changeUserPassword(currentPassword: string, newPassword: string): { message: string } {
  const db = readDb();
  const current = requireCurrentUser(db);
  const stored = db.users.find((u) => u.id === current.id);
  if (!stored) throw new Error('Akun tidak ditemukan.');
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    throw new Error('Kata sandi saat ini dan kata sandi baru (min. 6 karakter) wajib diisi.');
  }
  if (stored.password !== currentPassword) {
    throw new Error('Kata sandi saat ini tidak sesuai.');
  }
  stored.password = newPassword;
  stored.updatedAt = new Date().toISOString();
  pushAudit(db, current, 'CHANGE_PASSWORD', 'user', current.id, 'Mengubah kata sandi pribadi');
  writeDb(db);
  return { message: 'Kata sandi berhasil diubah dan tersimpan di browser.' };
}

// ================= WORKSPACE LOADER =================

export function getWorkspaceData(activeUser: AuthUser): SipenaWorkspaceData {
  const db = readDb();
  const isTeacher = activeUser.role === 'teacher';
  const linkedIds =
    activeUser.role === 'parent'
      ? db.parentChildLinks
          .filter((l) => l.parentUserId === activeUser.id)
          .map((l) => l.childId)
      : [];

  const childMap = new Map(db.children.map((c) => [c.id, c]));
  const actMap = new Map(db.activities.map((a) => [a.id, a]));

  const sortedAssessmentsAll = [...db.assessments].sort((a, b) => {
    const byDate = b.observedDate.localeCompare(a.observedDate);
    return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
  });

  const children: ChildRecord[] = db.children
    .filter((c) => isTeacher || linkedIds.includes(c.id))
    .sort((a, b) => {
      if (a.isDemo !== b.isDemo) return a.isDemo ? -1 : 1;
      return a.name.localeCompare(b.name, 'id');
    })
    .map((c) => {
      const latest = sortedAssessmentsAll.find((a) => a.childId === c.id);
      let assessmentStatus: 'Sudah Dinilai' | 'Draft' | 'Belum Dinilai' = 'Belum Dinilai';
      if (latest) {
        assessmentStatus = latest.status === 'completed' ? 'Sudah Dinilai' : 'Draft';
      }
      return {
        ...c,
        assessmentStatus,
        latestAssessmentDate: latest?.observedDate ?? '',
        latestPeriod: latest?.period ?? '',
      };
    });

  const assessments: AssessmentRecord[] = sortedAssessmentsAll
    .filter((a) => (isTeacher ? true : linkedIds.includes(a.childId) && a.status === 'completed'))
    .map((a) => {
      const child = childMap.get(a.childId);
      return {
        ...a,
        childName: child?.name ?? 'Anak',
        childClass: child?.className ?? 'B',
      };
    });

  const anecdotes: AnecdotalNote[] = [...db.anecdotes]
    .sort((a, b) => {
      const byDt = b.dateTime.localeCompare(a.dateTime);
      return byDt !== 0 ? byDt : b.createdAt.localeCompare(a.createdAt);
    })
    .filter((n) => isTeacher || linkedIds.includes(n.childId))
    .map((n) => ({
      ...n,
      childName: childMap.get(n.childId)?.name ?? 'Anak',
    }));

  const photos: PhotoDoc[] = [...db.photos]
    .sort((a, b) => {
      const byD = b.date.localeCompare(a.date);
      return byD !== 0 ? byD : b.createdAt.localeCompare(a.createdAt);
    })
    .filter((p) => {
      if (isTeacher) return true;
      if (!linkedIds.includes(p.childId)) return false;
      const child = childMap.get(p.childId);
      if (!child || child.photoRestricted || !child.photoConsent) return false;
      return true;
    })
    .map((p) => ({
      ...p,
      childName: childMap.get(p.childId)?.name ?? 'Anak',
    }));

  const recommendations: ChildStimulationRecommendation[] = [...db.recommendations]
    .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
    .filter((r) => isTeacher || linkedIds.includes(r.childId))
    .map((r) => {
      const act = actMap.get(r.activityId);
      return {
        ...r,
        childName: childMap.get(r.childId)?.name ?? 'Anak',
        activityTitle: act?.title ?? 'Kegiatan Stimulasi',
        indicatorName: act?.indicatorName ?? '',
      };
    });

  const reports: DevelopmentReport[] = [...db.reports]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((r) => (isTeacher ? true : linkedIds.includes(r.childId) && r.status === 'sent'))
    .map((r) => ({
      ...r,
      childName: childMap.get(r.childId)?.name ?? 'Anak',
    }));

  const communications: CommunicationItem[] = [...db.communications]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((cm) => isTeacher || linkedIds.includes(cm.childId))
    .map((cm) => ({
      ...cm,
      childName: childMap.get(cm.childId)?.name ?? 'Anak',
      replies: [...cm.replies].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }));

  const notifications: NotificationItem[] = [...db.notifications]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((n) => {
      if (n.targetRole !== activeUser.role) return false;
      if (n.targetUserId && n.targetUserId !== activeUser.id) return false;
      if (activeUser.role === 'parent') {
        return n.childId !== null && linkedIds.includes(n.childId);
      }
      return true;
    })
    .slice(0, 80);

  const teachers: AuthUser[] = isTeacher
    ? db.users.filter((u) => u.role === 'teacher').map((u) => toAuthUser(u, db))
    : [];

  const auditLogs: AuditLogItem[] = isTeacher ? db.auditLogs.slice(0, 60) : [];

  return {
    children,
    assessments,
    anecdotes,
    photos,
    activities: db.activities,
    recommendations,
    reports,
    communications,
    notifications,
    teachers,
    auditLogs,
    schoolSettings: db.schoolSettings,
  };
}

// ================= SETTINGS & TEACHERS =================

export function updateSchoolSettings(patch: Partial<SchoolSettings>): SchoolSettings {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Hanya akun Guru yang dapat mengubah pengaturan sekolah.');
  db.schoolSettings = {
    ...db.schoolSettings,
    ...patch,
    classes: Array.isArray(patch.classes) && patch.classes.length > 0 ? patch.classes : db.schoolSettings.classes,
  };
  pushAudit(db, user, 'UPDATE_SETTINGS', 'settings', 'school_settings', 'Memperbarui pengaturan sekolah & sistem');
  writeDb(db);
  return db.schoolSettings;
}

export function createTeacher(payload: {
  name: string;
  email: string;
  title: string;
  password: string;
  phone?: string;
}): AuthUser {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const normalizedEmail = payload.email.trim().toLowerCase();
  if (!payload.name.trim() || !normalizedEmail || !payload.title.trim() || payload.password.length < 6) {
    throw new Error('Nama lengkap, email, jabatan, dan password awal (min. 6 karakter) wajib diisi.');
  }
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('Email sudah terdaftar. Email guru harus unik.');
  }
  const now = new Date().toISOString();
  const created: StoredUser = {
    id: makeId('teacher'),
    role: 'teacher',
    name: payload.name.trim(),
    email: normalizedEmail,
    password: payload.password,
    title: payload.title.trim(),
    avatarUrl: '',
    phone: (payload.phone || '').trim(),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(created);
  pushAudit(db, user, 'CREATE_TEACHER', 'user', created.id, `Menambahkan akun guru baru: ${created.name}`);
  writeDb(db);
  return toAuthUser(created, db);
}

export function updateTeacher(
  teacherId: string,
  patch: {
    name?: string;
    email?: string;
    title?: string;
    phone?: string;
    isActive?: boolean;
    newPassword?: string;
  },
): AuthUser {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const target = db.users.find((u) => u.id === teacherId && u.role === 'teacher');
  if (!target) throw new Error('Akun guru tidak ditemukan.');
  if (patch.isActive === false && target.id === user.id) {
    throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang digunakan.');
  }
  if (patch.email) {
    const normalized = patch.email.trim().toLowerCase();
    if (db.users.some((u) => u.id !== target.id && u.email.toLowerCase() === normalized)) {
      throw new Error('Email sudah digunakan oleh akun lain.');
    }
    target.email = normalized;
  }
  if (patch.name !== undefined) target.name = patch.name.trim();
  if (patch.title !== undefined) target.title = patch.title.trim();
  if (patch.phone !== undefined) target.phone = patch.phone.trim();
  if (patch.isActive !== undefined) target.isActive = patch.isActive;
  if (patch.newPassword && patch.newPassword.trim().length >= 6) {
    target.password = patch.newPassword.trim();
  }
  target.updatedAt = new Date().toISOString();
  pushAudit(db, user, 'UPDATE_TEACHER', 'user', target.id, `Memperbarui akun guru ${target.name}`);
  writeDb(db);
  return toAuthUser(target, db);
}

// ================= CHILDREN =================

export function createChild(payload: {
  name: string;
  gender: 'Laki-laki' | 'Perempuan';
  birthPlace?: string;
  birthDate?: string;
  ageLabel?: string;
  groupName?: string;
  className?: string;
  parentName: string;
  parentEmail?: string;
  parentPhone?: string;
  accessCode?: string;
  photoUrl?: string;
}): StoredChild {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  if (!payload.name.trim() || !payload.parentName.trim()) {
    throw new Error('Nama lengkap anak dan nama orang tua wajib diisi.');
  }
  const existingCodes = new Set(db.children.map((c) => c.accessCode.toUpperCase()));
  let code = (payload.accessCode || '').trim().toUpperCase();
  if (!code) {
    code = generateAccessCodeValue(payload.name, existingCodes);
  } else if (existingCodes.has(code)) {
    throw new Error('Kode akses sudah digunakan anak lain. Gunakan kode lain.');
  }

  const now = new Date().toISOString();
  const child: StoredChild = {
    id: makeId('child'),
    name: payload.name.trim(),
    gender: payload.gender === 'Laki-laki' ? 'Laki-laki' : 'Perempuan',
    birthPlace: (payload.birthPlace || '').trim(),
    birthDate: (payload.birthDate || '').trim(),
    ageLabel: (payload.ageLabel || '5 tahun 6 bulan').trim(),
    groupName: (payload.groupName || 'B').trim(),
    className: (payload.className || 'B1').trim(),
    parentName: payload.parentName.trim(),
    parentEmail: (payload.parentEmail || '').trim(),
    parentPhone: (payload.parentPhone || '').trim(),
    accessCode: code,
    accessCodeActive: true,
    photoUrl: payload.photoUrl || '',
    photoConsent: true,
    photoRestricted: false,
    isDemo: false,
    createdBy: user.name,
    createdAt: now,
    updatedAt: now,
  };
  db.children.push(child);
  pushAudit(db, user, 'CREATE_CHILD', 'child', child.id, `Menambahkan data anak: ${child.name}`);
  writeDb(db);
  return child;
}

export function updateChild(
  childId: string,
  patch: Partial<StoredChild>,
): StoredChild {
  const db = readDb();
  const user = requireCurrentUser(db);
  const child = db.children.find((c) => c.id === childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');
  if (!canAccessChild(user, childId)) throw new Error('Akses ditolak.');

  const now = new Date().toISOString();
  if (user.role === 'parent') {
    if (typeof patch.photoConsent === 'boolean') child.photoConsent = patch.photoConsent;
    if (typeof patch.photoRestricted === 'boolean') child.photoRestricted = patch.photoRestricted;
    child.updatedAt = now;
    pushAudit(db, user, 'UPDATE_PHOTO_CONSENT', 'child', childId, `Memperbarui izin foto anak ${child.name}`);
    writeDb(db);
    return child;
  }

  if (patch.accessCode !== undefined) {
    const nextCode = patch.accessCode.trim().toUpperCase();
    if (
      nextCode &&
      nextCode !== child.accessCode.toUpperCase() &&
      db.children.some((c) => c.id !== childId && c.accessCode.toUpperCase() === nextCode)
    ) {
      throw new Error('Kode akses sudah digunakan oleh anak lain.');
    }
    if (nextCode) child.accessCode = nextCode;
  }

  if (patch.name !== undefined) child.name = patch.name.trim();
  if (patch.gender === 'Laki-laki' || patch.gender === 'Perempuan') child.gender = patch.gender;
  if (patch.birthPlace !== undefined) child.birthPlace = patch.birthPlace.trim();
  if (patch.birthDate !== undefined) child.birthDate = patch.birthDate.trim();
  if (patch.ageLabel !== undefined) child.ageLabel = patch.ageLabel.trim();
  if (patch.groupName !== undefined) child.groupName = patch.groupName.trim();
  if (patch.className !== undefined) child.className = patch.className.trim();
  if (patch.parentName !== undefined) child.parentName = patch.parentName.trim();
  if (patch.parentEmail !== undefined) child.parentEmail = patch.parentEmail.trim();
  if (patch.parentPhone !== undefined) child.parentPhone = patch.parentPhone.trim();
  if (typeof patch.accessCodeActive === 'boolean') child.accessCodeActive = patch.accessCodeActive;
  if (patch.photoUrl !== undefined) child.photoUrl = patch.photoUrl;
  if (typeof patch.photoConsent === 'boolean') child.photoConsent = patch.photoConsent;
  if (typeof patch.photoRestricted === 'boolean') child.photoRestricted = patch.photoRestricted;
  child.updatedAt = now;

  pushAudit(db, user, 'UPDATE_CHILD', 'child', childId, `Memperbarui data anak: ${child.name}`);
  writeDb(db);
  return child;
}

export function regenerateChildCode(childId: string): StoredChild {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');
  const existingCodes = new Set(db.children.map((c) => c.accessCode.toUpperCase()));
  child.accessCode = generateAccessCodeValue(child.name, existingCodes);
  child.accessCodeActive = true;
  child.updatedAt = new Date().toISOString();
  pushAudit(db, user, 'REGENERATE_CODE', 'child', childId, `Memperbarui kode akses untuk ${child.name}`);
  writeDb(db);
  return child;
}

export function deleteChild(childId: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');
  db.children = db.children.filter((c) => c.id !== childId);
  db.parentChildLinks = db.parentChildLinks.filter((l) => l.childId !== childId);
  db.assessments = db.assessments.filter((a) => a.childId !== childId);
  db.anecdotes = db.anecdotes.filter((n) => n.childId !== childId);
  db.photos = db.photos.filter((p) => p.childId !== childId);
  db.recommendations = db.recommendations.filter((r) => r.childId !== childId);
  db.reports = db.reports.filter((r) => r.childId !== childId);
  db.communications = db.communications.filter((cm) => cm.childId !== childId);
  pushAudit(db, user, 'DELETE_CHILD', 'child', childId, `Menghapus data anak: ${child.name}`);
  writeDb(db);
}

export function linkChildToParent(accessCode: string): { user: AuthUser; linkedChildName: string } {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'parent') throw new Error('Hanya untuk akun orang tua.');
  const cleanCode = accessCode.trim().toUpperCase();
  const child = db.children.find((c) => c.accessCode.toUpperCase() === cleanCode && c.accessCodeActive);
  if (!child) {
    throw new Error('Kode akses tidak ditemukan atau sedang nonaktif.');
  }
  const already = db.parentChildLinks.some(
    (l) => l.parentUserId === user.id && l.childId === child.id,
  );
  if (!already) {
    db.parentChildLinks.push({
      id: makeId('link'),
      parentUserId: user.id,
      childId: child.id,
      linkedAt: new Date().toISOString(),
    });
    writeDb(db);
  }
  const stored = db.users.find((u) => u.id === user.id)!;
  return { user: toAuthUser(stored, db), linkedChildName: child.name };
}

// ================= ASSESSMENTS =================

export function createAssessment(payload: {
  childId: string;
  observedDate: string;
  period: string;
  status: 'draft' | 'completed';
  items: AssessmentItemEntry[];
  generalNotes: string;
}): AssessmentRecord {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === payload.childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');

  const summary = computeAssessmentSummary(payload.items);
  const now = new Date().toISOString();
  const safeStatus = payload.status === 'completed' ? 'completed' : 'draft';
  const record: AssessmentRecord = {
    id: makeId('assess'),
    childId: child.id,
    teacherId: user.id,
    teacherName: user.name,
    observedDate: payload.observedDate,
    period: payload.period,
    status: safeStatus,
    items: summary.normalizedItems,
    indicatorScores: summary.indicatorScores,
    totalScore: summary.totalScore,
    maxScore: summary.maxScore,
    categoryCounts: summary.categoryCounts,
    dominantAssistance: summary.dominantAssistance,
    generalNotes: (payload.generalNotes || '').trim(),
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };
  db.assessments.unshift(record);

  if (safeStatus === 'completed') {
    pushNotification(
      db,
      'teacher',
      child.id,
      'assessment_new',
      'Penilaian Baru Disimpan',
      `${user.name} menyelesaikan penilaian ${child.name} (${payload.period}).`,
      'hasil-penilaian',
    );
    pushNotification(
      db,
      'parent',
      child.id,
      'assessment_new',
      'Hasil Penilaian Terbaru',
      `Penilaian kemandirian ${child.name} untuk periode ${payload.period} telah tersedia.`,
      'hasil-penilaian',
    );
  } else {
    pushNotification(
      db,
      'teacher',
      child.id,
      'assessment_draft',
      'Draft Penilaian Belum Selesai',
      `Draft penilaian ${child.name} disimpan oleh ${user.name} dan perlu diselesaikan.`,
      'penilaian',
    );
  }

  pushAudit(
    db,
    user,
    safeStatus === 'completed' ? 'COMPLETE_ASSESSMENT' : 'SAVE_DRAFT_ASSESSMENT',
    'assessment',
    record.id,
    `${safeStatus === 'completed' ? 'Menyelesaikan' : 'Menyimpan draft'} penilaian ${child.name} (${payload.period})`,
  );
  writeDb(db);
  return record;
}

export function updateAssessment(
  id: string,
  payload: {
    observedDate?: string;
    period?: string;
    status?: 'draft' | 'completed';
    items?: AssessmentItemEntry[];
    generalNotes?: string;
  },
): AssessmentRecord {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const existing = db.assessments.find((a) => a.id === id);
  if (!existing) throw new Error('Data penilaian tidak ditemukan.');

  const summary = computeAssessmentSummary(payload.items ?? existing.items);
  existing.observedDate = payload.observedDate ?? existing.observedDate;
  existing.period = payload.period ?? existing.period;
  existing.status = payload.status === 'completed' ? 'completed' : 'draft';
  existing.items = summary.normalizedItems;
  existing.indicatorScores = summary.indicatorScores;
  existing.totalScore = summary.totalScore;
  existing.maxScore = summary.maxScore;
  existing.categoryCounts = summary.categoryCounts;
  existing.dominantAssistance = summary.dominantAssistance;
  if (payload.generalNotes !== undefined) existing.generalNotes = payload.generalNotes.trim();
  existing.updatedAt = new Date().toISOString();

  pushAudit(db, user, 'UPDATE_ASSESSMENT', 'assessment', id, `Memperbarui penilaian periode ${existing.period}`);
  writeDb(db);
  return existing;
}

export function deleteAssessment(id: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  db.assessments = db.assessments.filter((a) => a.id !== id);
  pushAudit(db, user, 'DELETE_ASSESSMENT', 'assessment', id, 'Menghapus data penilaian');
  writeDb(db);
}

// ================= ANECDOTAL NOTES =================

export function createAnecdotalNote(payload: {
  childId: string;
  dateTime: string;
  activity: string;
  situation: string;
  observedBehavior: string;
  assistanceLevel: AssistanceLevel;
  interpretation: string;
  followUp: string;
}): AnecdotalNote {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === payload.childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');
  if (!payload.dateTime || !payload.activity.trim() || !payload.observedBehavior.trim()) {
    throw new Error('Nama anak, tanggal/waktu, kegiatan, dan perilaku terlihat wajib diisi.');
  }

  const note: AnecdotalNote = {
    id: makeId('note'),
    childId: child.id,
    teacherId: user.id,
    teacherName: user.name,
    dateTime: payload.dateTime,
    activity: payload.activity.trim(),
    situation: (payload.situation || '').trim(),
    observedBehavior: payload.observedBehavior.trim(),
    assistanceLevel: payload.assistanceLevel || 'Petunjuk verbal',
    interpretation: (payload.interpretation || '').trim(),
    followUp: (payload.followUp || '').trim(),
    isDemo: false,
    createdAt: new Date().toISOString(),
  };
  db.anecdotes.unshift(note);
  pushNotification(
    db,
    'parent',
    child.id,
    'anecdotal_new',
    'Catatan Anekdot Baru',
    `${user.name} menambahkan catatan anekdot baru untuk ${child.name}.`,
    'anekdot',
  );
  pushAudit(db, user, 'CREATE_ANECDOTE', 'anecdotal_note', note.id, `Menambahkan catatan anekdot untuk ${child.name}`);
  writeDb(db);
  return note;
}

export function deleteAnecdotalNote(id: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  db.anecdotes = db.anecdotes.filter((n) => n.id !== id);
  pushAudit(db, user, 'DELETE_ANECDOTE', 'anecdotal_note', id, 'Menghapus catatan anekdot');
  writeDb(db);
}

// ================= PHOTO DOCS =================

export function createPhotoDoc(payload: {
  childId: string;
  activityName: string;
  date: string;
  indicatorId: number;
  caption: string;
  imageUrl: string;
}): PhotoDoc {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === payload.childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');
  if (!payload.activityName.trim() || !payload.imageUrl) {
    throw new Error('Nama kegiatan dan foto wajib diisi.');
  }
  const ind = INDICATORS.find((i) => i.id === Number(payload.indicatorId));
  const doc: PhotoDoc = {
    id: makeId('photo'),
    childId: child.id,
    teacherId: user.id,
    teacherName: user.name,
    activityName: payload.activityName.trim(),
    date: payload.date,
    indicatorId: Number(payload.indicatorId),
    indicatorName: ind?.name ?? 'Kemampuan melakukan kegiatan sendiri',
    caption: (payload.caption || '').trim(),
    imageUrl: payload.imageUrl,
    isDemo: false,
    createdAt: new Date().toISOString(),
  };
  db.photos.unshift(doc);
  pushNotification(
    db,
    'teacher',
    child.id,
    'photo_new',
    'Dokumentasi Foto Baru',
    `${user.name} mengunggah foto kegiatan "${doc.activityName}" untuk ${child.name}.`,
    'dokumentasi',
  );
  pushNotification(
    db,
    'parent',
    child.id,
    'photo_new',
    'Dokumentasi Foto Baru',
    `Dokumentasi foto kegiatan "${doc.activityName}" untuk ${child.name} telah diunggah.`,
    'dokumentasi',
  );
  pushAudit(db, user, 'UPLOAD_PHOTO', 'photo_doc', doc.id, `Mengunggah dokumentasi foto untuk ${child.name}`);
  writeDb(db);
  return doc;
}

export function deletePhotoDoc(id: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  db.photos = db.photos.filter((p) => p.id !== id);
  pushAudit(db, user, 'DELETE_PHOTO', 'photo_doc', id, 'Menghapus dokumentasi foto');
  writeDb(db);
}

// ================= STIMULATIONS =================

export function recommendStimulation(payload: {
  childId: string;
  activityId: string;
  note?: string;
}): ChildStimulationRecommendation {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === payload.childId);
  const act = db.activities.find((a) => a.id === payload.activityId);
  if (!child || !act) throw new Error('Data anak atau kegiatan stimulasi tidak ditemukan.');

  const rec: ChildStimulationRecommendation = {
    id: makeId('rec'),
    childId: child.id,
    activityId: act.id,
    teacherId: user.id,
    teacherName: user.name,
    note: (payload.note || '').trim(),
    assignedAt: new Date().toISOString(),
  };
  db.recommendations.unshift(rec);
  pushNotification(
    db,
    'parent',
    child.id,
    'stimulation_new',
    'Rekomendasi Stimulasi Baru',
    `${user.name} merekomendasikan kegiatan "${act.title}" untuk ${child.name}.`,
    'stimulasi',
  );
  pushAudit(db, user, 'RECOMMEND_STIMULATION', 'child_stimulation', rec.id, `Memberikan rekomendasi "${act.title}" untuk ${child.name}`);
  writeDb(db);
  return rec;
}

export function deleteStimulationRecommendation(id: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  db.recommendations = db.recommendations.filter((r) => r.id !== id);
  writeDb(db);
}

// ================= REPORTS =================

export function generateReportDraft(
  childId: string,
  period?: string,
): {
  childId: string;
  assessmentId: string;
  period: string;
  schoolName: string;
  strengths: string;
  needsStimulation: string;
  homeRecommendation: string;
  teacherNotes: string;
} {
  const db = readDb();
  const child = db.children.find((c) => c.id === childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');

  const sortedAssess = [...db.assessments]
    .filter((a) => a.childId === childId && a.status === 'completed')
    .sort((a, b) => b.observedDate.localeCompare(a.observedDate));
  const assess = (period ? sortedAssess.find((a) => a.period === period) : undefined) || sortedAssess[0];

  const childName = child.name;
  let strengths = `${childName} mulai menunjukkan kesiapan dalam mengikuti rutinitas kelas dan aktivitas sehari-hari bersama teman sebaya.`;
  let needsStimulation = `${childName} masih perlu pendampingan bertahap dalam membangun konsistensi kemandirian serta keberanian mencoba kegiatan baru.`;
  const homeRecommendation = `Libatkan ${childName} dalam pilihan sederhana di rumah dan beri waktu bagi anak menyelesaikan tugas harian ringan secara mandiri sebelum dibantu.`;
  let teacherNotes = `Pengamatan dilakukan secara berkelanjutan melalui kegiatan sentra dengan pendekatan bantuan bertahap (scaffolding).`;

  if (assess) {
    const sorted = [...assess.indicatorScores].sort((a, b) => b.score - a.score);
    const top = sorted.slice(0, 4).map((i) => i.indicatorName.toLowerCase());
    const low = sorted.slice(-3).map((i) => i.indicatorName.toLowerCase());
    strengths = `${childName} telah menunjukkan perkembangan kemandirian yang positif terutama pada aspek ${top.join(', ')}.`;
    needsStimulation = `Stimulasi lanjutan difokuskan untuk memperkuat aspek ${low.join(', ')} agar semakin konsisten di berbagai kesempatan.`;
    if (assess.generalNotes.trim()) {
      teacherNotes = assess.generalNotes;
    }
  }

  return {
    childId,
    assessmentId: assess?.id ?? '',
    period: period || assess?.period || db.schoolSettings.defaultPeriod || PERIOD_OPTIONS[2],
    schoolName: db.schoolSettings.schoolName,
    strengths,
    needsStimulation,
    homeRecommendation,
    teacherNotes,
  };
}

export function createReport(payload: {
  childId: string;
  assessmentId?: string;
  period: string;
  schoolName?: string;
  strengths: string;
  needsStimulation?: string;
  homeRecommendation?: string;
  teacherNotes?: string;
  status: 'draft' | 'saved' | 'sent';
}): DevelopmentReport {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === payload.childId);
  if (!child) throw new Error('Anak tidak ditemukan.');
  if (!payload.period || !payload.strengths.trim()) {
    throw new Error('Anak, periode, dan deskripsi kemampuan wajib diisi.');
  }

  const now = new Date().toISOString();
  const safeStatus = payload.status === 'sent' ? 'sent' : payload.status === 'saved' ? 'saved' : 'draft';
  const report: DevelopmentReport = {
    id: makeId('report'),
    childId: child.id,
    assessmentId: payload.assessmentId || '',
    teacherId: user.id,
    teacherName: user.name,
    period: payload.period,
    schoolName: payload.schoolName || db.schoolSettings.schoolName,
    strengths: payload.strengths.trim(),
    needsStimulation: (payload.needsStimulation || '').trim(),
    homeRecommendation: (payload.homeRecommendation || '').trim(),
    teacherNotes: (payload.teacherNotes || '').trim(),
    status: safeStatus,
    sentAt: safeStatus === 'sent' ? now : null,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };
  db.reports.unshift(report);

  if (safeStatus === 'sent') {
    pushNotification(
      db,
      'teacher',
      child.id,
      'report_sent',
      'Laporan Berhasil Dikirim',
      `Laporan perkembangan ${child.name} (${payload.period}) berhasil dikirim ke orang tua.`,
      'laporan',
    );
    pushNotification(
      db,
      'parent',
      child.id,
      'report',
      'Laporan Perkembangan Terbaru',
      `Laporan perkembangan ${child.name} (${payload.period}) telah dikirim oleh ${user.name}.`,
      'laporan',
    );
  }
  pushAudit(db, user, 'CREATE_REPORT', 'report', report.id, `Membuat laporan perkembangan ${child.name} (${safeStatus})`);
  writeDb(db);
  return report;
}

export function updateReport(
  id: string,
  patch: Partial<{
    period: string;
    schoolName: string;
    strengths: string;
    needsStimulation: string;
    homeRecommendation: string;
    teacherNotes: string;
    status: 'draft' | 'saved' | 'sent';
  }>,
): DevelopmentReport {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  const existing = db.reports.find((r) => r.id === id);
  if (!existing) throw new Error('Laporan tidak ditemukan.');

  const prevStatus = existing.status;
  if (patch.period !== undefined) existing.period = patch.period;
  if (patch.schoolName !== undefined) existing.schoolName = patch.schoolName;
  if (patch.strengths !== undefined) existing.strengths = patch.strengths;
  if (patch.needsStimulation !== undefined) existing.needsStimulation = patch.needsStimulation;
  if (patch.homeRecommendation !== undefined) existing.homeRecommendation = patch.homeRecommendation;
  if (patch.teacherNotes !== undefined) existing.teacherNotes = patch.teacherNotes;
  if (patch.status) existing.status = patch.status;
  const now = new Date().toISOString();
  if (existing.status === 'sent' && !existing.sentAt) existing.sentAt = now;
  existing.updatedAt = now;

  if (existing.status === 'sent' && prevStatus !== 'sent') {
    const child = db.children.find((c) => c.id === existing.childId);
    pushNotification(
      db,
      'teacher',
      existing.childId,
      'report_sent',
      'Laporan Berhasil Dikirim',
      `Laporan perkembangan ${child?.name || 'Anak'} berhasil dikirim ke orang tua.`,
      'laporan',
    );
    pushNotification(
      db,
      'parent',
      existing.childId,
      'report',
      'Laporan Perkembangan Terbaru',
      `Laporan perkembangan ${child?.name || 'Anak'} (${existing.period}) telah dikirim oleh ${user.name}.`,
      'laporan',
    );
  }
  pushAudit(db, user, 'UPDATE_REPORT', 'report', id, `Memperbarui laporan (${existing.status})`);
  writeDb(db);
  return existing;
}

export function deleteReport(id: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role !== 'teacher') throw new Error('Akses ditolak.');
  db.reports = db.reports.filter((r) => r.id !== id);
  pushAudit(db, user, 'DELETE_REPORT', 'report', id, 'Menghapus laporan perkembangan');
  writeDb(db);
}

// ================= COMMUNICATIONS =================

export function createCommunication(payload: {
  childId: string;
  type: 'suggestion' | 'report_feedback';
  title: string;
  content: string;
  date?: string;
  reportId?: string;
  feedbackAnswers?: FeedbackAnswers;
}): CommunicationItem {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (!canAccessChild(user, payload.childId)) throw new Error('Akses ditolak.');
  const child = db.children.find((c) => c.id === payload.childId);
  if (!child) throw new Error('Data anak tidak ditemukan.');
  if (!payload.title.trim() || !payload.content.trim()) {
    throw new Error('Judul dan isi pesan wajib diisi.');
  }

  const now = new Date().toISOString();
  const safeType = payload.type === 'report_feedback' ? 'report_feedback' : 'suggestion';
  const item: CommunicationItem = {
    id: makeId('comm'),
    childId: child.id,
    authorId: user.id,
    authorRole: user.role,
    authorName: user.name,
    type: safeType,
    title: payload.title.trim(),
    content: payload.content.trim(),
    date: payload.date || now.slice(0, 10),
    reportId: payload.reportId || null,
    feedbackAnswers: payload.feedbackAnswers ?? null,
    replies: [],
    createdAt: now,
  };
  db.communications.unshift(item);

  if (user.role === 'parent') {
    pushNotification(
      db,
      'teacher',
      child.id,
      safeType === 'report_feedback' ? 'feedback' : 'suggestion',
      safeType === 'report_feedback' ? 'Feedback Laporan Orang Tua' : 'Saran Orang Tua Baru',
      `${user.name} (${child.name}) mengirim: "${item.title}"`,
      'laporan',
    );
  }
  writeDb(db);
  return item;
}

export function replyToCommunication(commId: string, content: string): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  const comm = db.communications.find((c) => c.id === commId);
  if (!comm) throw new Error('Pesan tidak ditemukan.');
  if (!canAccessChild(user, comm.childId)) throw new Error('Akses ditolak.');
  const trimmed = content.trim();
  if (!trimmed) throw new Error('Isi balasan tidak boleh kosong.');

  comm.replies.push({
    id: makeId('reply'),
    communicationId: commId,
    authorId: user.id,
    authorRole: user.role,
    authorName: user.name,
    content: trimmed,
    createdAt: new Date().toISOString(),
  });

  if (user.role === 'teacher') {
    pushNotification(
      db,
      'parent',
      comm.childId,
      'reply',
      'Balasan Guru',
      `${user.name} menanggapi pesan "${comm.title}".`,
      'feedback',
    );
  } else {
    pushNotification(
      db,
      'teacher',
      comm.childId,
      'feedback',
      'Balasan Orang Tua',
      `${user.name} membalas diskusi "${comm.title}".`,
      'laporan',
    );
  }
  writeDb(db);
}

// ================= NOTIFICATIONS =================

export function markNotificationRead(id: string): void {
  const db = readDb();
  const target = db.notifications.find((n) => n.id === id);
  if (target) {
    target.isRead = true;
    writeDb(db);
  }
}

export function markAllNotificationsRead(): void {
  const db = readDb();
  const user = requireCurrentUser(db);
  if (user.role === 'teacher') {
    db.notifications.forEach((n) => {
      if (n.targetRole === 'teacher') n.isRead = true;
    });
  } else {
    const linkedIds = db.parentChildLinks
      .filter((l) => l.parentUserId === user.id)
      .map((l) => l.childId);
    db.notifications.forEach((n) => {
      if (n.targetRole === 'parent' && n.childId && linkedIds.includes(n.childId)) {
        n.isRead = true;
      }
    });
  }
  writeDb(db);
}

export function resetDemoDatabase(): void {
  const fresh = createInitialDatabase();
  writeDb(fresh);
}
