import type {
  AnecdotalNote,
  AssessmentRecord,
  AuditLogItem,
  AuthUser,
  ChildRecord,
  ChildStimulationRecommendation,
  CommunicationItem,
  DevelopmentReport,
  NotificationItem,
  PhotoDoc,
  SchoolSettings,
  StimulationActivity,
} from '../types/sipena.ts';

export function formatIndonesianDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatIndonesianDateTime(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Mengonversi berkas gambar menjadi Data URL terkompresi agar aman disimpan di browser localStorage.
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Ukuran berkas foto maksimal 4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (!raw.startsWith('data:image/')) {
        reject(new Error('Format gambar harus JPG, PNG, atau WEBP.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export interface SipenaWorkspaceData {
  children: ChildRecord[];
  assessments: AssessmentRecord[];
  anecdotes: AnecdotalNote[];
  photos: PhotoDoc[];
  activities: StimulationActivity[];
  recommendations: ChildStimulationRecommendation[];
  reports: DevelopmentReport[];
  communications: CommunicationItem[];
  notifications: NotificationItem[];
  teachers: AuthUser[];
  auditLogs: AuditLogItem[];
  schoolSettings: SchoolSettings;
}
