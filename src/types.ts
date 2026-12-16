export type PublicSection =
  | 'home'
  | 'about'
  | 'ministries'
  | 'services'
  | 'sermons'
  | 'prayer'
  | 'testimonies'
  | 'events'
  | 'library'
  | 'contact'
  | 'admin';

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

export interface Ministry {
  id: string;
  slug: string;
  order: number;
  namePt: string;
  nameEn: string;
  descriptionPt: string;
  descriptionEn: string;
  activitiesPt: string;
  activitiesEn: string;
  leaderPlaceholderPt: string;
  leaderPlaceholderEn: string;
  schedulePlaceholderPt: string;
  schedulePlaceholderEn: string;
  imageUrl?: string;
  isPublished: boolean;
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
}

export type PrayerRequestStatus = 'pending' | 'prayed' | 'archived';

export interface PrayerRequest {
  id: string;
  fullName: string;
  phone?: string;
  requestText: string;
  consentAccepted: boolean;
  status: PrayerRequestStatus;
  adminNotes?: string;
  createdAt?: string;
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
  createdAt?: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName?: string;
  role: 'admin' | 'super_admin';
  createdAt?: string;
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
