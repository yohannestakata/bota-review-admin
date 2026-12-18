// Shapes of the admin moderation queues (backend admin endpoints).

export type TrustLevel = "new" | "trusted" | "flagged"
/** A rejection reason's key (an editable list in Settings). */
export type RejectionReason = string

export type Person = {
  id: string
  displayName: string
  avatarUrl: string | null
  trustLevel: TrustLevel
}

export type BranchRef = {
  id: string
  label: string
  slug: string
  placeName: string | null
}

export type ReviewRow = {
  id: string
  rating: number
  text: string
  visitDate: string | null
  moderationStatus: string
  requiresSpotCheck: boolean
  reportCount: number
  isFlagged: boolean
  /** Why the text was held for a check ("strong_language", "phone"…). */
  heldFor?: string[]
  createdAt: string
  branch: BranchRef
  user: Person
}

export type ReplyRow = {
  id: string
  authorRole: "owner" | "user"
  body: string
  reportCount: number
  isFlagged: boolean
  createdAt: string
  user: Person
  review: { id: string; text: string; rating: number }
  branch: BranchRef
}

export type PhotoRow = {
  id: string
  url: string
  width: number
  height: number
  category: string | null
  createdAt: string
  branch: BranchRef
  uploader: Person
  /** On a reported live photo: how many people reported it, and why. */
  reportCount?: number
  reportReasons?: string[]
  lastReportedAt?: string
}

export type SubmissionType =
  | "field_correction"
  | "place_missing"
  | "temporarily_closed"
  | "permanently_closed"

export type SubmissionRow = {
  id: string
  type: SubmissionType
  priority: "low" | "normal" | "high"
  fieldName: string | null
  currentValue: string | null
  suggestedValue: string | null
  details: Record<string, unknown> | null
  note: string | null
  createdAt: string
  branch: BranchRef | null
  user: Person
}

export type ClaimRow = {
  id: string
  contactName: string
  contactRole: "owner" | "manager" | "marketing"
  contactPhone: string
  contactEmail: string
  note: string | null
  /** The last four are how claims are checked now; the rest are older. */
  verificationMethod:
    | "business_email"
    | "social_media"
    | "phone_call"
    | "manual_review"
    | "phone_code"
    | "social_dm"
    | "trade_licence"
    | "video"
  /** A claim platform's key (an editable list). */
  verificationPlatform: string | null
  /** social_dm: the business's handle. trade_licence: the licence number. */
  verificationEvidence: string | null
  /** phone_code: the listed number when they claimed, the one to call. */
  verificationPhone: string | null
  /** When an admin typed their code in and it matched. */
  codeConfirmedAt: string | null
  codeAttempts: number
  /** Licence photos or the video, kept until the claim is decided. */
  documents: { kind: "licence" | "video"; contentType: string; bytes: number }[]
  documentsDeletedAt: string | null
  createdAt: string
  branch: BranchRef & { phone: string | null }
  claimant: {
    id: string
    displayName: string
    email: string | null
    trustLevel: TrustLevel
  }
}

/** An owner's deal or event, already on their page, for an editor's look. */
export type OfferRow = {
  id: string
  branchId: string
  placeName: string
  branchLabel: string | null
  branchSlug: string
  kind: "deal" | "event"
  title: string
  details: string | null
  startsOn: string
  endsOn: string | null
  startTime: string | null
  endTime: string | null
  /** 0 = Sunday. */
  weekdays: number[] | null
  /** An event's poster, if it has one (newer API). */
  posterUrl?: string | null
  /** New, changed since an editor kept it, or reported by guests. */
  reason: "new" | "edited" | "reported"
  reportCount: number
  /** What reporters said, oldest first. */
  reports: string[] | null
  postedBy: string | null
  createdAt: string
  updatedAt: string
}

/** Why something is in the inbox. */
export type InboxReason = "new" | "reported" | "spot-check" | "edited"

export type InboxItem =
  | {
      kind: "review"
      key: string
      reason: InboxReason
      createdAt: string
      data: ReviewRow
    }
  | {
      kind: "reply"
      key: string
      reason: InboxReason
      createdAt: string
      data: ReplyRow
    }
  | {
      kind: "photo"
      key: string
      reason: InboxReason
      createdAt: string
      data: PhotoRow
    }
  | {
      kind: "submission"
      key: string
      reason: InboxReason
      createdAt: string
      data: SubmissionRow
    }
  | {
      kind: "claim"
      key: string
      reason: InboxReason
      createdAt: string
      data: ClaimRow
    }
  | {
      kind: "offer"
      key: string
      reason: InboxReason
      createdAt: string
      data: OfferRow
    }

export type InboxKind = InboxItem["kind"]
