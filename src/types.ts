export type PublicSection =
  | 'home'
  | 'about'
  | 'services'
  | 'sermons'
  | 'prayer'
  | 'testimonies'
  | 'events'
  | 'library'
  | 'transparency'
  | 'contact'
  | 'member'
  | 'admin'
  | 'admin-login';

export interface SiteContent {
  sloganPt: string;
  sloganEn: string;
  heroTitlePt: string;
  heroTitleEn: string;
  heroSubtitlePt: string;
  heroSubtitleEn: string;
  welcomeTitlePt: string;
  welcomeTitleEn: string;
  welcomeMessagePt: string;
  welcomeMessageEn: string;
  leadershipTitlePt: string;
  leadershipTitleEn: string;
  leadershipMessagePt: string;
  leadershipMessageEn: string;
  aboutHistoryPt: string;
  aboutHistoryEn: string;
  aboutMissionPt: string;
  aboutMissionEn: string;
  aboutVisionPt: string;
  aboutVisionEn: string;
  aboutValuesPt: string;
  aboutValuesEn: string;
  aboutObjectivesPt: string;
  aboutObjectivesEn: string;
  leadershipTeamPt: string;
  leadershipTeamEn: string;
  contactPhone: string;
  contactWhatsApp: string;
  contactEmail: string;
  contactAddressPt: string;
  contactAddressEn: string;
  mapLat?: number;
  mapLng?: number;
  socialFacebook: string;
  socialInstagram: string;
  socialYoutube: string;
  heroImageUrl: string;
  leadershipImageUrl: string;
  logoImageUrl: string;
  updatedAt?: string;
}

export type ScheduleCategory = 'weekly' | 'prayer' | 'special';

export interface ChurchSchedule {
  id: string;
  category: ScheduleCategory;
  titlePt: string;
  titleEn: string;
  dayPt: string;
  dayEn: string;
  timeLabel: string;
  locationPt: string;
  locationEn: string;
  descriptionPt: string;
  descriptionEn: string;
  isFeatured: boolean;
  isPublished: boolean;
  order: number;
  updatedAt?: string;
}

export type AnnouncementPriority = 'normal' | 'important';

export interface Announcement {
  id: string;
  titlePt: string;
  titleEn: string;
  contentPt: string;
  contentEn: string;
  priority: AnnouncementPriority;
  publishedDate: string;
  isActive: boolean;
  updatedAt?: string;
}

export type SermonCategory =
  | 'revival'
  | 'healing'
  | 'deliverance'
  | 'bible_teaching'
  | 'faith';

export type SermonMediaType = 'video' | 'audio' | 'article';

export interface Sermon {
  id: string;
  titlePt: string;
  titleEn: string;
  speaker: string;
  category: SermonCategory;
  mediaType: SermonMediaType;
  mediaUrl: string;
  scriptureRef: string;
  summaryPt: string;
  summaryEn: string;
  date: string;
  featured: boolean;
  isPublished: boolean;
  updatedAt?: string;
}

export interface ChurchEvent {
  id: string;
  titlePt: string;
  titleEn: string;
  descriptionPt: string;
  descriptionEn: string;
  dateLabel: string;
  timeLabel: string;
  locationPt: string;
  locationEn: string;
  imageUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  updatedAt?: string;
}

export type PrayerRequestStatus = 'pending' | 'prayed' | 'archived';

export interface PrayerRequest {
  id: string;
  fullName: string;
  phone?: string;
  requestText: string;
  consentAccepted: boolean;
  status: PrayerRequestStatus;
  submittedByUid?: string;
  submittedByEmail?: string;
  adminNotes?: string;
  adminResponse?: string;
  respondedAt?: string;
  respondedByEmail?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type TestimonyStatus = 'pending' | 'approved' | 'rejected';

export interface Testimony {
  id: string;
  authorName: string;
  location?: string;
  titlePt: string;
  titleEn?: string;
  storyPt: string;
  storyEn?: string;
  status: TestimonyStatus;
  submittedByUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AdminRole = 'super_admin' | 'admin' | 'editor' | 'treasurer';

export type AdminStatus = 'active' | 'inactive';

export type AdminAuthState =
  | 'INITIALIZING'
  | 'AUTHENTICATED'
  | 'UNAUTHENTICATED'
  | 'SESSION_EXPIRED'
  | 'AUTHENTICATION_ERROR';

export type SyncConnectionState =
  | 'connected'
  | 'reconnecting'
  | 'offline'
  | 'synchronizing';

export type AdminSyncEventType =
  | 'PRAYER_RECEIVED'
  | 'PRAYER_UPDATED'
  | 'PRAYER_REPLIED'
  | 'TESTIMONY_RECEIVED'
  | 'TESTIMONY_APPROVED'
  | 'TESTIMONY_REJECTED'
  | 'TESTIMONY_UPDATED'
  | 'USER_REGISTERED'
  | 'USER_UPDATED'
  | 'RECORD_DELETED'
  | 'SETTINGS_UPDATED'
  | 'CONTENT_UPDATED'
  | 'FINANCE_UPDATED'
  | 'ADMIN_UPDATED';

export interface AdminSyncEvent {
  id: string;
  type: AdminSyncEventType;
  entity: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  actorName?: string;
  createdAt?: string;
}

export type AdminSectionPermission =
  | 'content'
  | 'media'
  | 'schedules'
  | 'sermons'
  | 'library'
  | 'events'
  | 'prayers'
  | 'testimonies'
  | 'members'
  | 'finance';

export const ALL_ADMIN_SECTION_PERMISSIONS: readonly AdminSectionPermission[] = [
  'content',
  'media',
  'schedules',
  'sermons',
  'library',
  'events',
  'prayers',
  'testimonies',
  'members',
  'finance',
] as const;

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName?: string;
  role: AdminRole;
  status?: AdminStatus;
  permissions?: AdminSectionPermission[];
  financeAccess?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MemberProfile {
  uid: string;
  email?: string;
  fullName: string;
  phone?: string;
  city?: string;
  status: 'active' | 'inactive';
  pastoralNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BookCategory =
  | 'revival'
  | 'healing'
  | 'deliverance'
  | 'bible_study'
  | 'devotional'
  | 'leadership'
  | 'family';

export interface DigitalBook {
  id: string;
  titlePt: string;
  titleEn?: string;
  author: string;
  category: BookCategory;
  descriptionPt: string;
  descriptionEn?: string;
  coverImageUrl?: string;
  coverStoragePath?: string;
  pdfUrl: string;
  pdfStoragePath?: string;
  fileName?: string;
  fileSizeBytes?: number;
  publishedYear?: string;
  isFeatured?: boolean;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type MediaAssetSection =
  | 'institutional'
  | 'ministry'
  | 'event'
  | 'library'
  | 'gallery';

export type MediaAssetStatus = 'draft' | 'published' | 'archived';

export interface MediaAsset {
  id: string;
  titlePt: string;
  titleEn?: string;
  descriptionPt?: string;
  descriptionEn?: string;
  section: MediaAssetSection;
  fileName: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileSizeBytes: number;
  width: number;
  height: number;
  chunkCount: number;
  url: string;
  storagePath?: string;
  uploadedByUid: string;
  uploadedByEmail: string;
  status: MediaAssetStatus;
  isPublished: boolean;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FinanceTransactionType = 'income' | 'expense';

export type IncomeCategory =
  | 'tithe'
  | 'offering'
  | 'donation'
  | 'campaign'
  | 'missions'
  | 'other_income';

export type ExpenseCategory =
  | 'utilities'
  | 'rent_maintenance'
  | 'equipment'
  | 'sound_instruments'
  | 'transportation'
  | 'evangelism_missions'
  | 'pastoral_ministry'
  | 'events_conferences'
  | 'social_assistance'
  | 'construction_renovation'
  | 'other_expense';

export type FinanceCategory = IncomeCategory | ExpenseCategory;

export type PaymentMethod = 'cash' | 'mpesa' | 'emola' | 'bank_transfer' | 'other';

export type FinanceTransactionStatus = 'confirmed' | 'reversed';

export interface FinanceTransaction {
  id: string;
  referenceCode: string;
  type: FinanceTransactionType;
  transactionDate: string; // YYYY-MM-DD
  category: FinanceCategory;
  amountMzn: number;
  paymentMethod: PaymentMethod;
  description: string;
  reason?: string;
  contributorName?: string;
  recipientSupplier?: string;
  receiptNumber?: string;
  attachmentUrl?: string;
  attachmentStoragePath?: string;
  attachmentFileName?: string;
  attachmentContentType?: string;
  status: FinanceTransactionStatus;
  createdByUid: string;
  createdByEmail: string;
  createdByName?: string;
  updatedByUid?: string;
  updatedByEmail?: string;
  reversedByUid?: string;
  reversedByEmail?: string;
  reversalReason?: string;
  reversedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FinanceAuditAction = 'created' | 'updated' | 'reversed';

export interface FinanceAuditLog {
  id: string;
  transactionId: string;
  referenceCode: string;
  action: FinanceAuditAction;
  actorUid: string;
  actorEmail: string;
  summary: string;
  snapshotAmountMzn: number;
  snapshotStatus: FinanceTransactionStatus;
  createdAt?: string;
}

export interface FinanceMonthlyAggregate {
  monthKey: string; // YYYY-MM
  incomeMzn: number;
  expensesMzn: number;
  tithesMzn: number;
  offeringsMzn: number;
  netBalanceMzn: number;
}

export interface FinanceYearlyAggregate {
  year: string; // YYYY
  incomeMzn: number;
  expensesMzn: number;
  netBalanceMzn: number;
}

export interface FinanceTransparencySettings {
  isPublished: boolean;
  showIncome: boolean;
  showExpenses: boolean;
  showBalance: boolean;
  showTithesOfferings: boolean;
  showMonthlyCharts: boolean;
  transparencyNotePt?: string;
  transparencyNoteEn?: string;
}

export interface PublicFinanceSummary extends FinanceTransparencySettings {
  totalIncomeMzn: number;
  totalExpensesMzn: number;
  currentBalanceMzn: number;
  totalTithesMzn: number;
  totalOfferingsMzn: number;
  totalDonationsAndOtherMzn: number;
  monthlySeries: FinanceMonthlyAggregate[];
  yearlySeries: FinanceYearlyAggregate[];
  updatedByEmail?: string;
  updatedAt?: string;
}
