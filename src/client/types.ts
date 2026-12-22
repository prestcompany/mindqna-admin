export type CreateCardTemplateParams = {
  name: string;
  locale: string;
  type: CardTemplateType;
  spaceTypes: SpaceType[];
  order?: number;
};

export type CreateBulkCardTemplatesParams = {
  locale: string;
  cardType: CardTemplateType;
  spaceType: SpaceType;
  file: File;
};

export type UpdateCardTemplateParams = CreateCardTemplateParams & {
  templateId: number;
};

export type SpaceType = 'couple' | 'family' | 'friends' | 'alone';

export type CardTemplateType = 'basic' | 'random' | 'bonus';

export type TotalPageInfo = {
  totalPage: number;
  /**
   * Entries on all pages. Optional because most list endpoints do not send it yet; where it
   * is present, prefer it over `totalPage × pageSize`, which overcounts a short last page
   * and is simply wrong wherever the client folds rows into fewer entries.
   */
  total?: number;
};

export type CardTemplate = {
  id: number;
  order: number;
  locale: string;
  name: string;
  spaceType: SpaceType;
  type: CardTemplateType;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Card = {
  id: number;
  templateId: number;
  spaceId: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  space: Space;
  template: CardTemplate;
  comments: CardComment[];
  metas: CardMeta[];
  stat?: CardStat;
  replies: Reply[];
};

export type CardStat = {
  cardId: number;
  views: number;
  replies: number;
  comments: number;
  card: Card;
};

export type CardComment = {
  id: number;
  cardId: number;
  profileId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  card: Card;
  profile: Profile;
};

export type CardMeta = {
  id: number;
  cardId: number;
  profileId: string;
  isBookmarked: boolean;
  createdAt: string;
  updatedAt: string;
  card: Card;
  profile: Profile;
};

export type Reply = {
  id: number;
  profileId: string;
  cardId: number;
  content: string;
  createdAt: string;
  updatedAt: string;
  card: Card;
  profile: Profile;
};

export type GetCardTemplatesParams = {
  page: number;
  type?: CardTemplateType[];
  spaceType?: SpaceType[];
  locale?: string[];
};

export type GetCardTemplatesResult = {
  pageInfo: TotalPageInfo;
  templates: CardTemplate[];
};

export type InteriorTemplateType = 'item' | 'wall' | 'floor' | 'todayFrame' | 'event';

/** 가구 동작 종류. */
export type InteriorFeature = 'none' | 'photo' | 'board' | 'message';

/** x·y = 돌리기 전 네모의 왼쪽 위(바닥 그림 대비 0–1). rotation = 칸 가운데 기준 도, radius = 칸 너비 대비. */
export type PhotoSlot = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  radius?: number;
};

export type PhotoFeatureConfig = {
  version: 1;
  /** 바닥 그림(칸 자리 비움) asset id. */
  baseImgId: number;
  /** 바닥 그림 원본 px. 칸 좌표의 기준. */
  imgWidth: number;
  imgHeight: number;
  /** 덮개 그림(바닥과 같은 크기) asset id. */
  overlayImgId?: number;
  slots: PhotoSlot[];
};

/** 칠판 칸의 글 속성. fontSize 는 바닥 그림 px 기준이다. */
export type BoardText = {
  /** #RRGGBB 또는 #RRGGBBAA */
  color: string;
  fontSize: number;
  /** 정수 1–100. 줄바꿈은 세지 않는다. */
  maxLength: number;
  /** 정수 1–10 */
  maxLines: number;
  /** 없으면 가운데 */
  align?: 'left' | 'center';
};

/** 칠판 칸. 자리 규칙은 사진 칸과 같고 모서리가 없다. */
export type BoardSlot = Omit<PhotoSlot, 'radius'> & BoardText;

export type BoardFeatureConfig = Omit<PhotoFeatureConfig, 'slots'> & { slots: BoardSlot[] };

/** 쪽지를 열 때 앱이 트는 장면. */
export type MessageOpenScene = 'letter' | 'airplane' | 'pot' | 'tulip' | 'basket' | 'cake';

/** 쪽지 가구. 방에는 대표 그림이 놓이고, 읽기 화면은 편지지 그림 위에 글을 그린다. */
export type MessageFeatureConfig = {
  version: 1;
  /** 편지지 그림 asset id. */
  paperImgId: number;
  /** 편지지 원본 px. 피그마 300×356. */
  paperWidth: number;
  paperHeight: number;
  /** 정수 1–200. 줄바꿈은 세지 않는다. */
  maxLength: number;
  /** 정수 1–20 */
  maxLines: number;
  /** 없으면 앱이 편지 봉투(letter) 장면을 쓴다. */
  openScene?: MessageOpenScene;
};

/** 칸이 있는 설정(사진·칠판). */
export type SlotFeatureConfig = PhotoFeatureConfig | BoardFeatureConfig;

export type FeatureConfig = SlotFeatureConfig | MessageFeatureConfig;

/** 사진 가구의 바닥·덮개 그림. 수정 화면에서는 서버가 주소를 못 찾으면 uri 가 null 이다. */
export type PhotoAssetRef = { id: number; uri: string | null };

export type CreateInteriorTemplateParams = {
  imgId: number;
  type: InteriorTemplateType;
  room: string;
  name: string;
  category: string;
  price: number;
  isPaid: boolean;
  isActive: boolean;
  width: number;
  height: number;
  disablePositions: string; // format (x,y) sperator " " | ex (0,0) (0,4)
  /** 만들 때만 보낸다. 서버는 만든 뒤 바꾸면 400 이다. */
  feature?: InteriorFeature;
  /** 수정에서 빼면 서버가 옛 값을 그대로 둔다. */
  featureConfig?: FeatureConfig | null;
};

export type InteriorTemplate = {
  id: number;
  type: InteriorTemplateType;
  name: string;
  room: string;
  category: string;
  price: number;
  isPaid: boolean;
  isActive: boolean;
  width: number;
  height: number;
  disablePositions: string;
  img: ImgItem;
  createdAt: string;
  updatedAt: string;
  // 아래는 기능 가구 서버가 배포되기 전에는 없다.
  feature?: InteriorFeature;
  featureConfig?: FeatureConfig | null;
  /** 소유 공간 수. 0 이 아니면 칸 키를 지울 수 없다. */
  purchasedCount?: number;
  baseUri?: string | null;
  overlayUri?: string | null;
  /** 쪽지 가구의 편지지 그림 주소. */
  paperUri?: string | null;
};

export type PetCustomTemplateType = 'effect' | 'closet' | 'buddy';

export type CreatePetCustomTemplateParams = {
  imgId: number;
  name: string;
  type: PetCustomTemplateType;
  order: number;
  petType: PetType | null;
  petLevel: number;
  fileKey: string;
  fileUrl: string;
  price: number;
  isPaid: boolean;
  isActive: boolean;
};

export type PetCustomTemplate = {
  id: number;
  name: string;
  type: PetCustomTemplateType;
  order: number;
  petType: PetType | null;
  petLevel: number;
  price: number;
  isPaid: boolean;
  isActive: boolean;
  img: ImgItem;
  fileKey: string;
  fileUrl: string;
  createdAt: string;
  updatedAt: string;
};

export type ImgType = 'asset' | 'interiorTemplate' | 'petCustomTemplate' | 'petSnack' | 'profileId';

export type ImgItem = {
  id: number;
  uri: string;
  type: ImgType;
  createdAt: string;
  diaryId?: number;
  interiorTemplateId?: number;
  petCustomTemplateId?: number;
  petSnackId?: number;
  profileId?: string;
};

export type PageInfo = {
  hasNext: boolean;
  endCursor: number | undefined;
};

export type GetAssetsResult = {
  pageInfo: PageInfo;
  imgs: ImgItem[];
};

export type GetInteriorTemplatesResult = {
  pageInfo: TotalPageInfo;
  templates: InteriorTemplate[];
};

export type GetPetCustomTemplatesResult = {
  pageInfo: TotalPageInfo;
  templates: PetCustomTemplate[];
};

export type CreateLocaleParams = {
  key: string;
  value: string;
  locale: Locale;
};

export type Locale = 'ko' | 'en' | 'zh' | 'ja' | 'zhTw' | 'es' | 'id';

export type GetLocalesResult = {
  pageInfo: TotalPageInfo;
  words: LocaleWord[];
};

export type LocaleWord = {
  id: number;
  locale: Locale;
  key: string;
  value: string;
  createdAt: string;
  updated: string;
};

export type CreateBubbleParams = {
  message: string;
  level: number;
  locale: Locale;
  type: BubbleType;
};

export type BubbleType = 'general' | 'day' | 'night' | 'custom';
export type GetBubblesResult = {
  pageInfo: TotalPageInfo;
  items: PetBubble[];
};

export type PetBubble = {
  id: number;

  type: BubbleType;
  message: string;
  level: number;
  locale: Locale;

  heart: number;
  // interiorTemplateId In

  // customName            String?
  // customTargetDate      DateTime?
  // customTargetCardOrder Int?
  // customHasAction       Boolean?  @default(false)
};

export type CreateSnackParams = {
  imgId: number;
  kind: SnackKind;
  desc?: string;
  exp: number;
  name: string;
  price: number;
  type: PetType | null;
  isPaid: boolean;
  order: number;
  isActive: boolean;
};

// Mirrors the server's PetType enum. `deer` and `pig` existed there but were missing
// here, so no admin screen could assign them.
export type PetType = 'dog' | 'cat' | 'rebbit' | 'squirrel' | 'bear' | 'hamster' | 'chick' | 'penguin' | 'deer' | 'pig';
export type PetTypeForCustom = PetType | 'null';

export type GetSnacksResult = {
  pageInfo: TotalPageInfo;
  items: Snack[];
};

export type Snack = {
  id: number;
  name: string;
  desc?: string;
  type: PetType | null;
  exp: number;
  price: number;
  isPaid: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  Img: ImgItem;
  isActive: boolean;
  kind: SnackKind;
};

export type SnackKind = 'normal' | 'special';

export type GiveTicketParams = {
  username: string;
  amount: number;
  message: string;
  dueDayNum?: number;
};

export type RevokeTicketParams = {
  username: string;
  amount: number;
  message: string;
};

export type GiveCoinParams = {
  spaceId: string;
  amount: number;
  isStar: boolean;
  message: string;
};

export type GiveCoinBulkParams = {
  spaceIds: string[];
  amount: number;
  isStar: boolean;
  message: string;
};

export type GiveCoinBulkFailureReason = 'not_found';

export type GiveCoinBulkFailure = {
  spaceId: string;
  success: false;
  reason: GiveCoinBulkFailureReason;
};

export type GiveCoinBulkResult = GiveCoinBulkFailure[] | { success: boolean };

export type PurchaseMeta = {
  id: number;
  userId: string;
  username: string;
  platform: 'EVENT' | 'IOS' | 'AOS';
  transactionId: string;
  productId: string;
  log?: string;
  receipt?: string | null;
  isSuccess: boolean;
  isExpired: boolean;
  isProduction: boolean;
  completedAt: string | null;
  createdAt: string;
  isSubscribe: boolean;
};

export type PurchaseRelatedTicket = {
  type: 'premium' | 'goldclub';
  id: number;
  productId: string;
  platform: string;
  dueAt: string | null;
  isActive: boolean;
  isProduction: boolean;
  createdAt: string;
};

export type PurchaseDetail = PurchaseMeta & {
  price: string | null;
  relatedTickets: PurchaseRelatedTicket[];
};

export type UserSummary = {
  id: string;
  username: string;
  code: number;
  locale: string;
  spaceMaxCount: number;
  reserveUnregisterAt: string | null;
  createdAt: string;
  updateAt: string;
  representativeNickname?: string | null;
  socialAccount: SocialAccountSummary;
  _count: {
    profiles: number;
  };

  // profiles: {
  //   _count: {
  //     PushMeta: number;
  //     cardCommentLikeMetas: number;
  //     cardComments: number;
  //     cardMetas: number;
  //     coinMetas: number;
  //     diaries: number;
  //     diaryCommentLikeMeta: number;
  //     diaryComments: number;
  //     diaryLikeMetas: number;
  //     diaryMemberMetas: number;
  //     goldClubMeta: number;
  //     premiumTickets: number;
  //     replies: number;
  //     spaceJoinMetas: number;
  //   };
  // }[];
};

export type UserDetail = Omit<UserSummary, 'socialAccount'> & {
  latestAccessAt?: string | null;
  ticketSummary?: UserTicketSummary;
  socialAccount: SocialAccount;
};

export type User = UserDetail;

export type UserTicketSummary = {
  owned: number;
  applied: number;
  unapplied: number;
  used: number;
  expired: number;
};

export type QueryResultWithPagination<T> = {
  items: T[];
  pageInfo: TotalPageInfo;
};

export type SocialAccount = {
  userId: string;
  email: string;
  provider: string;
  socialId: string;
  createdAt: string;
  updatedAt: string;
};

export type SocialAccountSummary = Pick<SocialAccount, 'email' | 'provider'>;

export type Space = {
  id: string;
  coin: number;
  coinPaid: number;
  pet: Pet;
  cardOrder: number;
  cardGenDate: string | null;
  dueRemovedAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  latestCardIssuedAt?: string | null;
  hasPremiumMember?: boolean;
  hasGoldClubMember?: boolean;
  spaceInfo: SpaceInfo;
  profiles: Profile[];
  rooms: Room[];
  InteriorItem: InteriorItem[];
};

export type SpaceCoinHistoryMeta = {
  id: number;
  spaceId: string;
  profileId?: string | null;
  isPaid: boolean;
  amount: number;
  isUse: boolean;
  description?: string | null;
  createdAt: string;
  profile?: Partial<Pick<Profile, 'id' | 'nickname'>> & {
    user?: Partial<Pick<User, 'id' | 'username'>>;
  };
};

export type UpdateSpaceParams = {
  name?: string;
  petName?: string;
  type?: SpaceType;
  startedAt?: string;
  locale?: Locale;
  noticeTime?: string;
  isActive?: boolean;
  dueRemovedAt?: string | null;
};

export type SpaceDetail = Space & {
  recentCoinMetas: SpaceCoinHistoryMeta[];
};

export type SearchPageResult<T> = {
  items: T[];
  totalCount: number;
  pageInfo: TotalPageInfo;
};

export type SpaceCardRow = {
  id: number;
  templateId: number;
  order: number;
  createdAt: string;
  replyCount: number;
  commentCount: number;
};

export type SpaceCardReply = {
  id: number;
  content: string;
  createdAt: string;
  profile?: { id: string; nickname: string } | null;
};

export type SpaceCardRepliesResult = {
  id: number;
  order: number;
  createdAt: string;
  templateName: string | null;
  replies: SpaceCardReply[];
};

export type SpaceCoinRow = {
  id: number;
  isPaid: boolean;
  amount: number;
  isUse: boolean;
  description?: string | null;
  createdAt: string;
  profile?: { id: string; nickname: string; user?: { id: string; username: string } } | null;
};

export type SpaceMemberRow = {
  id: string;
  nickname: string;
  userId: string;
  isPremium: boolean;
  isGoldClub: boolean;
  disabled: boolean;
  removed: boolean;
  removedAt: string | null;
  renew?: boolean;
  createdAt: string;
  user?: { id: string; username: string };
  img?: { uri: string } | null;
};

export type SpaceMembersResult = {
  ownerId: string | null;
  profiles: SpaceMemberRow[];
};

export type SpacePremiumTicket = {
  id: number;
  platform: string;
  productId: string;
  dueAt: string | null;
  isActive: boolean;
  createdAt: string;
};

export type SpaceMemberDetail = {
  profile: {
    id: string;
    nickname: string;
    createdAt: string;
    disabled: boolean;
    removed: boolean;
    removedAt: string | null;
    renew?: boolean;
    isPremium: boolean;
    isGoldClub: boolean;
    user?: { id: string; username: string };
  };
  counts: {
    replyCount: number;
    diaryCount: number;
    scheduleCount: number;
    cardCommentCount: number;
    diaryCommentCount: number;
  };
  coin: { given: number; used: number };
  premiumTickets: SpacePremiumTicket[];
};

export type SpaceDiaryRow = {
  id: number;
  date: string;
  emotion: string;
  createdAt: string;
  profile?: { id: string; nickname: string };
  commentCount: number;
  likeCount: number;
};

export type SpaceDiaryDetail = SpaceDiaryRow & {
  content: string;
};

export type SpaceDiaryStats = {
  total: number;
  byEmotion: { emotion: string; count: number }[];
};

export type SpaceScheduleRow = {
  id: number;
  title: string;
  startedAt: string;
  endedAt: string;
  color: string;
  intervalType: string;
  createdAt: string;
  profile?: { id: string; nickname: string };
};

export type SpaceScheduleDetail = {
  id: number;
  title: string;
  startedAt: string;
  endedAt: string;
  color: string;
  memo: string | null;
  intervalType: string;
  intervalEndedAt: string | null;
  createdAt: string;
  profile?: { id: string; nickname: string };
  items: { id: number; date: string }[];
  memberMetas: { id: number; profile?: { id: string; nickname: string } }[];
};

export type SpacePetInteriorResult = {
  pet: { type: string | null; level: number; exp: number; updatedAt: string } | null;
  customs: {
    id: number;
    petCustomTemplateId: number;
    customType: string;
    isEquipped: boolean;
    template?: { name: string | null; type: string; img?: { uri: string } | null } | null;
  }[];
  rooms: { id: number; category: string; type: string; name: string; order: number }[];
  interiorItems: {
    id: number;
    interiorTemplateId: number;
    createdAt: string;
    template?: { name: string; category: string; type: string; img?: { uri: string } | null } | null;
    /** 사진 가구의 칸별 사진. 기능 가구 서버 배포 전에는 없다. */
    contents?: {
      slotKey: string;
      updatedByProfileId: string;
      updatedAt: string;
      img: { uri: string } | null;
    }[];
  }[];
};

export type SpaceAccessRow = {
  id: number;
  userId: string;
  heart: number;
  createdAt: string;
  user?: { username: string } | null;
};

export type SpaceAdsRow = {
  id: number;
  userId: string;
  description: string | null;
  createdAt: string;
  user?: { username: string } | null;
};

export type SpaceActivityResult = SearchPageResult<SpaceAccessRow> & { recentAds: SpaceAdsRow[] };

export type SpaceActivitySummary = {
  access7d: number;
  diary30d: number;
  lastCard: { order: number; replyCount: number; activeMembers: number; rate: number } | null;
};

export type CoinDirectionSum = { given: number; used: number; net: number };

export type CoinStatWindow = {
  days: number;
  current: CoinDirectionSum;
  previous: CoinDirectionSum;
  changeRate: number | null;
};

export type SpaceCoinStatsResult = { week: CoinStatWindow; month: CoinStatWindow };

export type CardEligibilityCheck = { key: string; label: string; passed: boolean; detail?: string | null };

export type CardEligibilityStatus =
  | 'issuable'
  | 'waitingSchedule'
  | 'waitingParticipation'
  | 'inactive'
  | 'needsMembers'
  | 'noTemplate'
  | 'scheduledRemoval'
  | 'error';

export type CardEligibilityResult = {
  canIssue: boolean;
  status: CardEligibilityStatus;
  cardOrder: number;
  nextGenAt: string | null;
  activeMembers: number;
  lastCard: { order: number; replyCount: number } | null;
  checks: CardEligibilityCheck[];
};

export type InteriorItem = {
  id: number;
  interiorTemplateId: number;
  spaceId: string;
  createdAt: string;
  updatedAt: string;
};

export type SpaceInfo = {
  spaceId: string;
  ownerId: string;
  members: number;
  replies: number;
  type: string;
  name: string;
  petName: string;
  startedAt: string;
  locale: string;
  noticeTime: string;
  createdAt: string;
  updatedAt: string;
};

export type Profile = {
  id: string;
  spaceId: string;
  userId: string;
  nickname: string;
  img?: ImgItem;
  isAccepted: boolean;
  isPremium: boolean;
  isGoldClub: boolean;
  disabled?: boolean;
  removed?: boolean;
  removedAt?: string;
  renew?: boolean;
  createdAt: string;
  updatedAt: string;
  user: User;
};

export type Pet = {
  level: number;
  exp: number;
  type?: PetType;

  isSnackable: boolean;
  isPatable: boolean;
};

export type Room = {
  id: number;
  category: RoomCategory;
  type: string;
  order: number;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type RoomCategory = 'rooftop' | 'inner' | 'outer';

export type AppRule = {
  id: number;
  key: string;
  value: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateRuleParams = {
  key: string;
  value: number;
};

export type UpdateRuleParams = CreateRuleParams & {
  id: number;
  isActive: boolean;
};

export type AppPlatform = 'ios' | 'android';

export type AppVersionPolicy = {
  platform: AppPlatform;
  minVersionCode: number;
  minVersionName: string;
  forceEnabled: boolean;
  updatedAt: string;
};

export type AppVersionPolicies = { ios: AppVersionPolicy | null; android: AppVersionPolicy | null };

export type UpdateAppVersionParams = Omit<AppVersionPolicy, 'platform' | 'updatedAt'>;

export type UserTabPageResult<T> = {
  items: T[];
  totalCount: number;
  pageInfo: { totalPage: number };
};

export type UserProfileRow = {
  id: string;
  nickname: string;
  spaceId: string | null;
  spaceName: string | null;
  isPremium: boolean;
  isGoldClub: boolean;
  disabled: boolean;
  removed: boolean;
  createdAt: string;
};

export type UserPurchaseRow = {
  id: number;
  productId: string;
  platform: string;
  price: string;
  isSubscribe: boolean;
  createdAt: string;
};

// PremiumTicket.dueAt은 nullable, GoldClub.dueAt은 non-null이지만 공유 타입은 nullable로 둔다.
export type UserEntitlementTicket = {
  id: number;
  productId: string;
  platform: string;
  isActive: boolean;
  dueAt: string | null;
  profileId: string | null;
  createdAt: string;
};

export type UserSubscriptionRow = {
  id: number;
  productId: string;
  platform: string;
  transactionId: string;
  createdAt: string;
};

export type UserEntitlements = {
  premiumTickets: UserEntitlementTicket[];
  goldClubs: UserEntitlementTicket[];
  subscriptions: UserSubscriptionRow[];
};

export type UserAccessRow = {
  id: number;
  spaceId: string;
  spaceName: string | null;
  heart: number;
  createdAt: string;
};

export type UserPushRow = {
  id: number;
  title: string;
  desc: string | null;
  isChecked: boolean;
  spaceId: string | null;
  createdAt: string;
};

export type LiveSubscriptionStatus = 'active' | 'grace' | 'billingRetry' | 'expired' | 'revoked' | 'canceled' | 'error';

export type LiveSubscriptionRow = {
  id: number;
  platform: 'IOS' | 'AOS';
  productId: string;
  status: LiveSubscriptionStatus;
  expiresAt: string | null;
  autoRenew: boolean | null;
};

export type UpdateUserParams = {
  locale?: Locale;
  spaceMaxCount?: number;
  reserveUnregisterAt?: string | null;
};

export type PdfExportCurrency = 'STAR' | 'HEART';

export type PdfExportPolicy = {
  id: number;
  currency: PdfExportCurrency;
  /** 스타 단가. 구버전 앱은 currency 와 관계없이 이 단가로 스타를 낸다. */
  coinPerQuestion: number;
  heartPerQuestion: number;
  maxDownloadCount: number;
  expiryDays: number;
  updatedAt: string | null;
};

export type UpdatePdfExportPolicyParams = {
  currency?: PdfExportCurrency;
  coinPerQuestion?: number;
  heartPerQuestion?: number;
  maxDownloadCount?: number;
  expiryDays?: number;
};

export type PdfExportStatus = 'available' | 'expired_period' | 'expired_count';

export type PdfExportRecord = {
  id: number;
  spaceId: string;
  spaceName: string;
  profileId: string;
  nickname: string;
  username: string;
  fileName: string;
  startOrder: number;
  endOrder: number;
  count: number;
  cost: number;
  coinPerQuestion: number;
  currency: PdfExportCurrency;
  downloadCount: number;
  maxDownloadCount: number;
  status: PdfExportStatus;
  createdAt: string;
  expiresAt: string;
};

export type PdfExportHistoryParams = {
  page: number;
  space?: string;
  user?: string;
};

export type PdfExportHistoryResult = QueryResultWithPagination<PdfExportRecord> & {
  totalCount: number;
};

export type PdfExportDownloadResult = {
  url: string;
  urlExpiresAt: string;
};

export type UpdatePdfExportRecordParams = {
  downloadCount?: number;
  expiresAt?: string;
};

export type BookOrderIssueCode =
  | 'SPACE_ID_MISSING'
  | 'SPACE_NOT_FOUND'
  | 'RANGE_INVALID'
  | 'QUANTITY_INVALID'
  | 'RANGE_SIZE'
  | 'COVER_COLOR_MISSING'
  | 'INCONSISTENT_ROWS'
  | 'NO_ANSWERED_CARDS'
  | 'PAID_COUNT_MISMATCH'
  | 'PAID_COUNT_MULTIPLE'
  | 'UNANSWERED_DROPPED'
  | 'RANGE_CLAMPED'
  | 'DUPLICATE_SPACE'
  | 'SPACE_PENDING_DELETION'
  | 'UNKNOWN_OPTION';

export type BookOrderLevel = 'ok' | 'warning' | 'error';

export type BookOrderIssue = {
  code: BookOrderIssueCode;
  message: string;
};

export type BookOrderValidation = {
  orderNo: string;
  quantity?: number;
  orderedAt: string;
  spaceId: string;
  rangeRaw: string;
  // Canonical segments ("1-97,100,108-140"); null when unreadable, missing from an older server.
  ranges?: string | null;
  startOrder: number | null;
  endOrder: number | null;
  exportEnd: number | null;
  paidQuestionCount: number | null;
  paidQuestionCandidates: number[];
  answeredCount: number;
  coverColor: string;
  paidInner: string;
  recordPackage: string;
  spaceName: string;
  locale: string;
  level: BookOrderLevel;
  issues: BookOrderIssue[];
};

export type BookOrderValidationResult = {
  orders: BookOrderValidation[];
};

export type BookExportRequestOrder = {
  orderNo: string;
  quantity?: number;
  spaceId: string;
  startOrder: number;
  endOrder: number;
  ranges?: string;
  coverColor: string;
  paidInner: string;
  paidQuestionCount: number | null;
  recordPackage: string;
};

// Bindery book JSON v2 (spec 2026-10-01-book-json-v2-design §4).
export type BookExportBook = {
  orderNo: string;
  quantity?: number;
  options: {
    coverColor: string;
    purchaseQuestionCount: number | null;
    recordPackage: string;
    paidInner: string;
  };
  cover: {
    spaceName: string;
    startOrder: number;
    endOrder: number;
    ranges?: { startOrder: number; endOrder: number }[];
    count: number;
    generatedAt: string;
    locale: string;
    firstQuestionDate: string;
    lastQuestionDate: string;
    members: string[];
  };
  cards: { order: number; question: string; date: string; answers: { nickname: string; content: string }[] }[];
};

export type BookExportRejectedOrder = {
  orderNo: string;
  issues: BookOrderIssue[];
};

export type BookExportBooksResult = {
  books: BookExportBook[];
  rejected: BookExportRejectedOrder[];
};

export type BookBatchRequestOrder = {
  orderNo: string;
  quantity?: number;
  orderedAt: string;
  spaceId: string;
  startOrder: number;
  endOrder: number;
  ranges?: string;
  coverColor: string;
  paidInner: string;
  recordPackage: string;
  paidQuestionCount: number | null;
};

export type BookOrderBatchConfirmBody = {
  managerName: string;
  memo: string | null;
  sourceFileName: string;
  orders: BookBatchRequestOrder[];
};

export type BookOrderBatchSummary = {
  id: number;
  managerName: string;
  memo: string | null;
  sourceFileName: string;
  itemCount: number;
  createdAt: string;
};

export type BookOrderBatchItem = {
  orderNo: string;
  quantity?: number;
  orderedAt: string;
  spaceId: string;
  spaceName: string;
  startOrder: number;
  endOrder: number;
  ranges?: string;
  exportEnd: number;
  answeredCount: number;
  paidQuestionCount: number | null;
  coverColor: string;
  paidInner: string;
  recordPackage: string;
  level: 'ok' | 'warning';
  issues: { code: string; message: string }[];
};

export type BookOrderBatchDetail = BookOrderBatchSummary & {
  items: BookOrderBatchItem[];
};

export type BookOrderBatchConfirmResult = {
  batch: BookOrderBatchDetail;
  rejected: BookExportRejectedOrder[];
};

export type BookOrderBatchListResult = QueryResultWithPagination<BookOrderBatchSummary> & {
  totalCount: number;
};

export type FeatureFlagPlatform = 'ios' | 'android';
export type FeatureFlagFlavor = 'global' | 'huawei';
export type FeatureFlagAppDefault = 'on' | 'off' | 'env';

export type FeatureFlagRow = {
  key: string;
  enabled: boolean;
  platforms: FeatureFlagPlatform[];
  flavors: FeatureFlagFlavor[];
  minVersionCode: number | null;
  maxVersionCode: number | null;
  description: string;
  updatedAt: string;
};

export type FeatureFlagItem = {
  key: string;
  label: string;
  appDefault: FeatureFlagAppDefault;
  row: FeatureFlagRow | null;
};

/** 최근 90일 안에 로그인한 요청에서 본 앱 버전(플랫폼·스토어·버전 코드별 한 행). */
export type FeatureFlagAppVersion = {
  platform: FeatureFlagPlatform;
  flavor: FeatureFlagFlavor;
  versionCode: number;
  versionName: string;
  firstSeenAt: string;
  lastSeenAt: string;
};

/** versions 는 서버가 버전 집계를 내려주기 전에는 없다. */
export type FeatureFlagsResult = { items: FeatureFlagItem[]; versions?: FeatureFlagAppVersion[] };

export type UpdateFeatureFlagParams = Omit<FeatureFlagRow, 'key' | 'updatedAt'>;

export type RebindPlatform = 'IOS' | 'AOS';

/** 탈퇴한 계정의 살아 있는 구독을 확인된 결제자 계정으로 옮긴다. iOS 는 originalTransactionId, Android 는 구매 토큰. */
export type SubscriptionRebindParams = { platform: RebindPlatform; transactionId: string; spaceId: string };

export type RebindOutcome = 'created' | 'reactivated' | 'extended' | 'noop';

export type SubscriptionRebindResult = {
  productId: string;
  spaceId: string | null;
  /** ISO */
  expiresAt: string;
  outcome: RebindOutcome;
};

/** 예전 이관이 남긴 temp_ 계정의 공간·구매·원장을 대상 계정으로 옮긴다. */
export type TransferLeftoverParams = { fromUserName: string; toUserName: string };

export type TransferLeftoverResult = {
  ledgerRows: number;
  skippedTicketLedgers: number;
  /** 한 구독에 골드클럽이 둘 이상 남아 비활성으로 돌린 id. 가장 최근 것만 남긴다. */
  deactivatedClubs: number[];
};
