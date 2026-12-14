import heroWorshipImg from '../assets/images/hero_worship_sanctuary_1797233311349.jpg';
import prayerHealingImg from '../assets/images/ministry_prayer_healing_1797233311683.jpg';
import bibleTeachingImg from '../assets/images/ministry_bible_teaching_1797233311213.jpg';
import eventConferenceImg from '../assets/images/event_revival_conference_1797233311971.jpg';
import pastoralLeadershipImg from '../assets/images/pastoral_leadership_1797233311781.jpg';
import { OFFICIAL_LOGO_PATH } from '../lib/imageUtils';
import {
  Announcement,
  ChurchEvent,
  ChurchSchedule,
  Ministry,
  Sermon,
  SiteContent,
} from '../types';

export const BUNDLED_IMAGES = {
  hero: heroWorshipImg,
  prayerHealing: prayerHealingImg,
  bibleTeaching: bibleTeachingImg,
  eventConference: eventConferenceImg,
  pastoralLeadership: pastoralLeadershipImg,
  logo: OFFICIAL_LOGO_PATH,
};

export function getDefaultMinistryImage(slug: string): string {
  switch (slug) {
    case 'evangelism':
    case 'youth-ministry':
      return BUNDLED_IMAGES.eventConference;
    case 'worship-praise':
      return BUNDLED_IMAGES.hero;
    case 'womens-ministry':
      return BUNDLED_IMAGES.pastoralLeadership;
    case 'childrens-ministry':
      return BUNDLED_IMAGES.bibleTeaching;
    default:
      return BUNDLED_IMAGES.prayerHealing;
  }
}

// Strict policy: NEVER invent real addresses, phone numbers, pastors' names, or service times.
// Image URLs stay empty in Firestore unless customized by admin (resolved safely via BUNDLED_IMAGES).
export const DEFAULT_SITE_CONTENT: SiteContent = {
  sloganPt: 'REAVIVAMENTO • CURA • LIBERTAÇÃO',
  sloganEn: 'REVIVAL • HEALING • DELIVERANCE',
  heroTitlePt: 'Ministério Reavivamento – Cura e Libertação',
  heroTitleEn: 'Ministério Reavivamento – Healing & Deliverance',
  heroSubtitlePt:
    'Uma congregação cristã comprometida com a Palavra de Deus, a oração fervorosa, a cura interior e a libertação pelo poder do Espírito Santo.',
  heroSubtitleEn:
    'A Christian congregation devoted to the Word of God, fervent prayer, inner healing, and deliverance through the power of the Holy Spirit.',
  welcomeTitlePt: 'Casa de Oração, Cura e Restauração',
  welcomeTitleEn: 'House of Prayer, Healing & Restoration',
  welcomeMessagePt:
    'Acolhemos cada pessoa e família com o amor de Cristo. Aqui anunciamos o Evangelho pleno, intercedemos pelos necessitados e buscamos juntos um genuíno reavivamento espiritual.',
  welcomeMessageEn:
    'We welcome every individual and family with the love of Christ. Here we proclaim the full Gospel, intercede for those in need, and seek genuine spiritual revival together.',
  leadershipTitlePt: 'Mensagem da Liderança Pastoral',
  leadershipTitleEn: 'Welcome Message from Leadership',
  leadershipMessagePt:
    '[Mensagem editável pela liderança da igreja] É uma alegria recebê-lo no site oficial do Ministério Reavivamento – Cura e Libertação. A nossa oração é que a graça, a paz e o poder restaurador de Deus alcancem a sua casa.',
  leadershipMessageEn:
    '[Editable leadership welcome message] It is our joy to welcome you to the official website of Ministério Reavivamento – Cura e Libertação. Our prayer is that the grace, peace, and restoring power of God reach your household.',
  aboutHistoryPt:
    '[Espaço reservado para a história oficial da congregação — editável pelo administrador no Painel Administrativo. Descreva aqui a fundação do ministério, os marcos de fé e o crescimento da igreja.]',
  aboutHistoryEn:
    '[Placeholder for the congregation’s official history — editable by administrators in the Admin Dashboard. Share the founding vision, milestones of faith, and growth of the ministry.]',
  aboutMissionPt:
    'Anunciar a Palavra de Deus com fidelidade, ministrar cura e libertação espiritual através da oração e discipular crentes para uma vida transformada em Cristo Jesus.',
  aboutMissionEn:
    'Proclaim the Word of God faithfully, minister healing and spiritual deliverance through prayer, and disciple believers into transformed lives in Christ Jesus.',
  aboutVisionPt:
    'Ser uma igreja bíblica, acolhedora e avivada, onde famílias são restauradas, vidas são libertas e o Espírito Santo edifica discípulos comprometidos com o Reino de Deus.',
  aboutVisionEn:
    'To be a biblical, welcoming, Spirit-filled church where families are restored, lives are set free, and disciples are built up for the Kingdom of God.',
  aboutValuesPt:
    'Fidelidade às Escrituras • Vida de Oração e Santidade • Amor ao Próximo e Acolhimento • Compaixão pela Cura e Restauração • Unidade no Corpo de Cristo',
  aboutValuesEn:
    'Faithfulness to Scripture • Life of Prayer & Holiness • Love & Hospitality • Compassion for Healing & Restoration • Unity in the Body of Christ',
  aboutObjectivesPt:
    '• Pregar o Evangelho e alcançar comunidades através do evangelismo\n• Sustentar uma torre contínua de oração e intercessão\n• Ministrar cuidado espiritual, cura interior e libertação\n• Formar crianças, jovens e famílias na sã doutrina bíblica',
  aboutObjectivesEn:
    '• Preach the Gospel and reach communities through evangelism\n• Sustain continual prayer and intercession\n• Minister spiritual care, inner healing, and deliverance\n• Equip children, youth, and families in sound biblical teaching',
  leadershipTeamPt:
    '[Equipa Pastoral e Liderança — Nomes e funções a preencher pela administração no Painel Administrativo]',
  leadershipTeamEn:
    '[Leadership & Pastoral Team — Names and roles to be configured by administration in the Admin Dashboard]',
  contactPhone: '',
  contactWhatsApp: '',
  contactEmail: '',
  contactAddressPt: '',
  contactAddressEn: '',
  mapLat: -25.9692,
  mapLng: 32.5732,
  socialFacebook: '',
  socialInstagram: '',
  socialYoutube: '',
  heroImageUrl: '',
  leadershipImageUrl: '',
  logoImageUrl: OFFICIAL_LOGO_PATH,
};

export const DEFAULT_MINISTRIES: Ministry[] = [
  {
    id: 'ministry_evangelism',
    slug: 'evangelism',
    order: 1,
    namePt: 'Evangelismo',
    nameEn: 'Evangelism',
    descriptionPt:
      'Levamos as Boas Novas de salvação a bairros, hospitais, praças e famílias, partilhando o Evangelho com amor e compaixão.',
    descriptionEn:
      'Bringing the Good News of salvation to neighborhoods, hospitals, public squares, and families with love and compassion.',
    activitiesPt: 'Saídas evangelísticas, evangelismo pessoal e acompanhamento de novos convertidos.',
    activitiesEn: 'Community outreach, personal evangelism, and new believer follow-up.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
  {
    id: 'ministry_prayer',
    slug: 'prayer-intercession',
    order: 2,
    namePt: 'Oração e Intercessão',
    nameEn: 'Prayer and Intercession',
    descriptionPt:
      'Sustentamos a igreja e as famílias através da oração contínua, vigílias e intercessão pelas necessidades apresentadas à congregação.',
    descriptionEn:
      'Upholding the congregation and families through continual prayer, vigils, and faithful intercession.',
    activitiesPt: 'Correntes de oração, intercessão pelos pedidos recebidos e vigílias congregacionais.',
    activitiesEn: 'Prayer chains, interceding for submitted prayer requests, and church vigils.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
  {
    id: 'ministry_healing',
    slug: 'healing-deliverance',
    order: 3,
    namePt: 'Cura e Libertação',
    nameEn: 'Healing and Deliverance',
    descriptionPt:
      'Ministério dedicado ao aconselhamento bíblico, oração pelos enfermos e restauração espiritual em Cristo Jesus.',
    descriptionEn:
      'Dedicated to biblical counseling, prayer for the sick, and spiritual restoration in Christ Jesus.',
    activitiesPt: 'Atendimento pastoral, oração de fé, libertação e consolidação espiritual.',
    activitiesEn: 'Pastoral care, prayer of faith, deliverance, and spiritual consolidation.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
  {
    id: 'ministry_worship',
    slug: 'worship-praise',
    order: 4,
    namePt: 'Louvor e Adoração',
    nameEn: 'Worship and Praise',
    descriptionPt:
      'Conduzimos a congregação à presença de Deus por meio de cânticos espirituais, hinos e adoração centrada nas Escrituras.',
    descriptionEn:
      'Leading the congregation into God’s presence through spiritual songs, hymns, and Scripture-centered worship.',
    activitiesPt: 'Ministração musical nos cultos, ensaios semanais e formação de levitas.',
    activitiesEn: 'Congregational worship leading, weekly rehearsals, and worship team training.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
  {
    id: 'ministry_youth',
    slug: 'youth-ministry',
    order: 5,
    namePt: 'Ministério de Jovens',
    nameEn: 'Youth Ministry',
    descriptionPt:
      'Preparamos uma geração firme na Palavra de Deus, apaixonada por oração, santidade e serviço no Reino.',
    descriptionEn:
      'Equipping a generation grounded in God’s Word, passionate about prayer, holiness, and Kingdom service.',
    activitiesPt: 'Encontros de juventude, estudos bíblicos temáticos e acampamentos.',
    activitiesEn: 'Youth gatherings, topical Bible studies, and discipleship retreats.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
  {
    id: 'ministry_women',
    slug: 'womens-ministry',
    order: 6,
    namePt: 'Ministério de Mulheres',
    nameEn: "Women's Ministry",
    descriptionPt:
      'Edificamos mulheres de fé através da comunhão, oração pelo lar, ensino bíblico e apoio mútuo.',
    descriptionEn:
      'Building up women of faith through fellowship, prayer for families, biblical teaching, and mutual care.',
    activitiesPt: 'Círculos de oração, encontros de edificação feminina e acção social.',
    activitiesEn: 'Prayer circles, women’s edification meetings, and compassionate outreach.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
  {
    id: 'ministry_children',
    slug: 'childrens-ministry',
    order: 7,
    namePt: 'Ministério Infantil',
    nameEn: "Children's Ministry",
    descriptionPt:
      'Ensinamos às crianças as histórias bíblicas e os princípios cristãos num ambiente seguro, alegre e acolhedor.',
    descriptionEn:
      'Teaching children Bible stories and Christian principles in a safe, joyful, and welcoming environment.',
    activitiesPt: 'Escola Bíblica Infantil, louvor infantil e actividades pedagógicas cristãs.',
    activitiesEn: 'Children’s Bible classes, kids worship, and Christian creative learning.',
    leaderPlaceholderPt: '[Coordenação a definir pela administração]',
    leaderPlaceholderEn: '[Coordinator to be assigned by admin]',
    schedulePlaceholderPt: '[Horário a definir pela administração]',
    schedulePlaceholderEn: '[Schedule to be configured by admin]',
    imageUrl: '',
    isPublished: true,
  },
];

export const DEFAULT_SCHEDULES: ChurchSchedule[] = [
  {
    id: 'sched_weekly_placeholder',
    category: 'weekly',
    titlePt: 'Culto Principal da Congregação',
    titleEn: 'Main Congregation Worship Service',
    dayPt: '[Dia a definir pelo administrador]',
    dayEn: '[Day to be set by admin]',
    timeLabel: '[Horário a definir]',
    locationPt: '[Templo / Endereço a definir]',
    locationEn: '[Sanctuary / Address to be set]',
    descriptionPt:
      'Reunião semanal de adoração, ministração da Palavra de Deus e oração pela igreja.',
    descriptionEn:
      'Weekly gathering for worship, preaching of God’s Word, and congregational prayer.',
    isFeatured: true,
    isPublished: true,
    order: 1,
  },
  {
    id: 'sched_prayer_placeholder',
    category: 'prayer',
    titlePt: 'Reunião de Oração e Intercessão',
    titleEn: 'Prayer and Intercession Meeting',
    dayPt: '[Dia a definir pelo administrador]',
    dayEn: '[Day to be set by admin]',
    timeLabel: '[Horário a definir]',
    locationPt: '[Templo / Endereço a definir]',
    locationEn: '[Sanctuary / Address to be set]',
    descriptionPt:
      'Tempo dedicado à busca pelo Espírito Santo, oração pelas famílias e pedidos recebidos.',
    descriptionEn:
      'Time dedicated to seeking the Holy Spirit, praying for families and submitted needs.',
    isFeatured: true,
    isPublished: true,
    order: 2,
  },
  {
    id: 'sched_special_placeholder',
    category: 'special',
    titlePt: 'Culto de Cura e Libertação',
    titleEn: 'Healing and Deliverance Service',
    dayPt: '[Dia a definir pelo administrador]',
    dayEn: '[Day to be set by admin]',
    timeLabel: '[Horário a definir]',
    locationPt: '[Templo / Endereço a definir]',
    locationEn: '[Sanctuary / Address to be set]',
    descriptionPt:
      'Culto especial focado na fé, cura física e espiritual e libertação pelo nome de Jesus.',
    descriptionEn:
      'Special service focused on faith, physical and spiritual healing, and deliverance in Jesus’ name.',
    isFeatured: true,
    isPublished: true,
    order: 3,
  },
];

export const DEFAULT_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_welcome_template',
    titlePt: 'Comunicado Oficial — Calendário em Actualização',
    titleEn: 'Official Notice — Schedule & Notices Editable',
    contentPt:
      'Os horários oficiais dos cultos, vigílias e programas especiais podem ser actualizados directamente pela administração no Painel Administrativo.',
    contentEn:
      'Official service times, prayer vigils, and special church programs can be updated directly by church administrators in the Admin Dashboard.',
    priority: 'normal',
    publishedDate: '[Data editável]',
    isActive: true,
  },
];

export const DEFAULT_SERMONS: Sermon[] = [
  {
    id: 'sermon_revival_template',
    titlePt: 'O Fogo do Reavivamento e a Vida de Oração',
    titleEn: 'The Fire of Revival and a Life of Prayer',
    speaker: '[Ministrante a definir pela administração]',
    category: 'revival',
    mediaType: 'article',
    mediaUrl: '',
    scriptureRef: '2 Crónicas 7:14 / 2 Chronicles 7:14',
    summaryPt:
      'Estudo bíblico modelo sobre humildade, arrependimento e a promessa de Deus para restaurar e avivar o Seu povo. Administradores podem adicionar sermões completos com links de vídeo ou áudio.',
    summaryEn:
      'Sample Bible study on humility, repentance, and God’s promise to heal and revive His people. Administrators can add full sermons with video or audio links.',
    date: '[Data a definir]',
    featured: true,
    isPublished: true,
  },
  {
    id: 'sermon_healing_template',
    titlePt: 'Cura e Libertação pelo Poder da Palavra',
    titleEn: 'Healing and Deliverance Through the Power of the Word',
    speaker: '[Ministrante a definir pela administração]',
    category: 'healing',
    mediaType: 'article',
    mediaUrl: '',
    scriptureRef: 'Salmos 107:20 / Psalm 107:20',
    summaryPt:
      'Ensino bíblico sobre a autoridade de Cristo para sarar feridas da alma, restaurar a esperança e conceder verdadeira liberdade espiritual.',
    summaryEn:
      'Biblical teaching on Christ’s authority to heal brokenness, restore hope, and grant true spiritual freedom.',
    date: '[Data a definir]',
    featured: true,
    isPublished: true,
  },
];

export const DEFAULT_EVENTS: ChurchEvent[] = [
  {
    id: 'event_revival_template',
    titlePt: 'Encontro de Reavivamento, Cura e Libertação',
    titleEn: 'Revival, Healing & Deliverance Gathering',
    descriptionPt:
      'Modelo de evento editável pela administração. Publique aqui os próximos congressos, conferências, batismos e cruzadas da igreja com datas e local confirmados.',
    descriptionEn:
      'Editable event template for administrators. Publish upcoming church conferences, baptisms, and special gatherings here with confirmed dates and venues.',
    dateLabel: '[Data a confirmar pela administração]',
    timeLabel: '[Horário a confirmar]',
    locationPt: '[Local a definir pela administração]',
    locationEn: '[Venue to be configured by admin]',
    imageUrl: '',
    isFeatured: true,
    isPublished: true,
  },
];
