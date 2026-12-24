import { useState } from "react"
import { Link } from "react-router"

import { ApiErrorAlert } from "@/components/api-error-alert"
import { useMe } from "@/app/auth-gate"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

import {
  useCandidates,
  useFridayNotes,
  useNoteAction,
  usePreview,
  useSaveNote,
  useSendTest,
  type Candidate,
  type FridayNote,
  type Missing,
  type NoteReview,
} from "./queries"

const STATUS: Record<
  FridayNote["status"],
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  draft: { label: "Draft", variant: "outline" },
  approved: { label: "Goes out Friday", variant: "default" },
  declined: { label: "Writer said no", variant: "secondary" },
  sent: { label: "Sent", variant: "secondary" },
}

const MISSING: Record<Missing, string> = {
  photo: "Needs a photo",
  hours: "Needs hours",
  menu: "Needs a recent menu",
}

const DAY = 86_400_000

/** "2027-01-01" as "Fri, Jan 1", whatever the time zone here. */
const showDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  })

/** The next Friday nobody has taken, from tomorrow. */
function nextFreeFriday(taken: Set<string>) {
  const day = new Date(Date.now() + DAY)
  while (day.getUTCDay() !== 5 || taken.has(day.toISOString().slice(0, 10)))
    day.setTime(day.getTime() + DAY)
  return day.toISOString().slice(0, 10)
}

const share = (part: number, whole: number) =>
  whole ? `${Math.round((100 * part) / whole)}%` : "—"

const where = (review: NoteReview) =>
  review.area ? `${review.placeName} · ${review.area}` : review.placeName

type Editing = { note?: FridayNote; review: NoteReview }

/**
 * The Friday review: one place in a visitor's own words, to half the phones
 * each week. Pick a review, approve the words, and it goes out Friday at 11.
 * With nothing approved, nothing goes out.
 */
export function FridayNotePage() {
  const overview = useFridayNotes()
  const isAdmin = useMe()?.role === "admin"
  const [editing, setEditing] = useState<Editing | null>(null)
  const [approving, setApproving] = useState<FridayNote | null>(null)

  if (!isAdmin) {
    return (
      <p className="p-6 text-muted-foreground">
        Only admins can pick the Friday review.
      </p>
    )
  }

  const notes = overview.data?.notes ?? []
  const planned = notes
    .filter((note) => note.status !== "sent")
    .sort((a, b) => a.sendOn.localeCompare(b.sendOn))
  const sent = notes.filter((note) => note.status === "sent")
  const taken = new Set(
    notes.filter((n) => n.status !== "declined").map((n) => n.sendOn)
  )

  return (
    <div className="flex flex-col gap-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle>Friday review</CardTitle>
          <CardDescription>
            One place in a visitor’s own words, to half the phones every Friday
            at 11:00. The writer hears on Thursday and can say no. Nothing goes
            out until you approve it.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ApiErrorAlert
            error={overview.error}
            title="Couldn't load the Friday reviews"
          />
          {overview.isPending ? <Skeleton className="h-32" /> : null}
          {overview.data && planned.length === 0 ? (
            <p className="text-muted-foreground">
              Nothing planned. Pick a review below.
            </p>
          ) : null}
          {planned.map((note) => (
            <PlannedNote
              key={note.id}
              note={note}
              onEdit={() => setEditing({ note, review: note.review })}
              onApprove={() => setApproving(note)}
            />
          ))}
        </CardContent>
      </Card>

      {sent.length ? <SentNotes notes={sent} /> : null}
      {overview.data ? (
        <ReviewsPerWeek weeks={overview.data.reviewsPerWeek} />
      ) : null}
      <Candidates onPick={(review) => setEditing({ review })} />

      {editing ? (
        <NoteDialog
          {...editing}
          firstFriday={nextFreeFriday(taken)}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {approving ? (
        <ApproveDialog note={approving} onClose={() => setApproving(null)} />
      ) : null}
    </div>
  )
}

/** As it looks on a phone: the title, then their words. */
function PhonePreview({ title, body }: { title: string; body: string }) {
  return (
    <div className="max-w-md rounded-2xl bg-muted p-4">
      <p className="font-semibold">{title || "Title"}</p>
      <p className="text-sm">{body}</p>
    </div>
  )
}

function PlannedNote({
  note,
  onEdit,
  onApprove,
}: {
  note: FridayNote
  onEdit: () => void
  onApprove: () => void
}) {
  const action = useNoteAction()
  const test = useSendTest()

  const run = (kind: "unapprove" | "remove", done: string) =>
    action.mutate(
      { id: note.id, action: kind },
      {
        onSuccess: () => toast.add({ title: done, type: "success" }),
        onError: (error) => toast.add({ title: error.message, type: "error" }),
      }
    )

  const sendTest = () =>
    test.mutate(note.id, {
      onSuccess: ({ phones }) =>
        toast.add(
          phones
            ? { title: "Sent to your phone", type: "success" }
            : {
                title:
                  "No phone of yours can get it yet. Open the latest Bota app, signed in, with notifications on.",
                type: "error",
              }
        ),
      onError: (error) => toast.add({ title: error.message, type: "error" }),
    })

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{showDay(note.sendOn)}</span>
        <Badge variant={STATUS[note.status].variant}>
          {STATUS[note.status].label}
        </Badge>
        {note.status === "approved" ? (
          <span className="text-sm text-muted-foreground">
            {note.writerToldAt
              ? `${note.review.writerName} knows`
              : `${note.review.writerName} hears on Thursday`}
          </span>
        ) : null}
      </div>
      <PhonePreview title={note.title} body={note.body} />
      {!note.review.writerReachable &&
      !note.writerToldAt &&
      (note.status === "draft" || note.status === "approved") ? (
        <p className="text-sm text-muted-foreground">
          {note.review.writerName}’s phone can’t get Thursday’s message yet, so
          they’d only see it inside the app. Ask them yourself, or pick another.
        </p>
      ) : null}
      {note.status !== "declined" && note.problems.length ? (
        <ul className="text-sm text-destructive">
          {note.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {note.status === "draft" ? (
          <>
            <Button
              size="sm"
              disabled={note.problems.length > 0}
              onClick={onApprove}
            >
              Approve…
            </Button>
            <Button size="sm" variant="outline" onClick={onEdit}>
              Edit
            </Button>
          </>
        ) : null}
        {note.status === "approved" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={action.isPending}
            onClick={() => run("unapprove", "It won’t go out")}
          >
            Take it back
          </Button>
        ) : null}
        {note.status !== "declined" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={test.isPending}
            onClick={sendTest}
          >
            Send to my phone
          </Button>
        ) : null}
        {note.status === "draft" ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={action.isPending}
            onClick={() => run("remove", "Deleted")}
          >
            Delete
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          render={
            <Link
              to={`/places/${note.review.placeId}?branch=${note.review.branchId}`}
            />
          }
        >
          Open the place
        </Button>
      </div>
    </div>
  )
}

/** The last look: the exact words, and how many phones. */
function ApproveDialog({
  note,
  onClose,
}: {
  note: FridayNote
  onClose: () => void
}) {
  const preview = usePreview(note.id)
  const action = useNoteAction()

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Send this on {showDay(note.sendOn)}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {preview.data
              ? `About ${preview.data.getting} phones get it, and ${preview.data.waiting} don’t, so we can compare. ${note.review.writerName} hears first, on Thursday.`
              : "Counting phones…"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <PhonePreview title={note.title} body={note.body} />
        <ApiErrorAlert
          error={action.error ?? preview.error}
          title="Couldn't approve it"
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Not yet</AlertDialogCancel>
          <AlertDialogAction
            disabled={!preview.data || action.isPending}
            onClick={() =>
              action.mutate(
                { id: note.id, action: "approve" },
                {
                  onSuccess: () => {
                    toast.add({ title: "Approved", type: "success" })
                    onClose()
                  },
                }
              )
            }
          >
            Approve
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function SentNotes({ notes }: { notes: FridayNote[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sent</CardTitle>
        <CardDescription>
          “Came back” counts phones that opened the app from Friday 11:00 to the
          end of Sunday, with the review and without it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Friday</TableHead>
              <TableHead>Review</TableHead>
              <TableHead className="text-right">Got it</TableHead>
              <TableHead className="text-right">Opened it</TableHead>
              <TableHead className="text-right">Came back with it</TableHead>
              <TableHead className="text-right">Without it</TableHead>
              <TableHead className="text-right">Switched off</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {notes.map(({ id, sendOn, title, review, result }) => (
              <TableRow key={id}>
                <TableCell>{showDay(sendOn)}</TableCell>
                <TableCell className="whitespace-normal">
                  <span className="font-medium">{title}</span>
                  <p className="text-sm text-muted-foreground">
                    {where(review)}
                  </p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {result?.got ?? 0}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {share(result?.opened ?? 0, result?.got ?? 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {share(result?.cameBack ?? 0, result?.got ?? 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {share(result?.cameBackWithout ?? 0, result?.without ?? 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {result?.switchedOff ?? 0}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

/** What it's all for: more reviews from people who aren't us. */
function ReviewsPerWeek({
  weeks,
}: {
  weeks: { week: string; reviews: number }[]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reviews a week, without the team</CardTitle>
        <CardDescription>The aim is 15 or more by 25 January.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-6">
          {weeks.map(({ week, reviews }) => (
            <div key={week}>
              <p className="text-2xl font-semibold tabular-nums">{reviews}</p>
              <p className="text-sm text-muted-foreground">
                {showDay(week).replace(/^\S+ /, "")}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function Candidates({ onPick }: { onPick: (review: Candidate) => void }) {
  const candidates = useCandidates()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pick a review</CardTitle>
        <CardDescription>
          Real visitors, four stars or more. Whoever was picked in the last
          eight weeks rests, and so does the place.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        <ApiErrorAlert
          error={candidates.error}
          title="Couldn't load the reviews"
        />
        {candidates.isPending ? <Skeleton className="h-48" /> : null}
        {candidates.data?.length === 0 ? (
          <p className="text-muted-foreground">No review fits right now.</p>
        ) : null}
        {candidates.data?.map((review) => (
          <div
            key={review.reviewId}
            className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
          >
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  className="font-medium"
                  to={`/places/${review.placeId}?branch=${review.branchId}`}
                >
                  {where(review)}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {review.rating}★ by {review.writerName}
                </span>
                {review.writerReachable ? null : (
                  <Badge variant="outline">Can’t ask the writer yet</Badge>
                )}
                {review.missing.map((key) => (
                  <Badge key={key} variant="outline">
                    {MISSING[key]}
                  </Badge>
                ))}
              </div>
              <p className="max-w-prose text-sm whitespace-pre-line">
                {review.text}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => onPick(review)}>
              Pick
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function NoteDialog({
  note,
  review,
  firstFriday,
  onClose,
}: Editing & { firstFriday: string; onClose: () => void }) {
  const save = useSaveNote()
  const [sendOn, setSendOn] = useState(note?.sendOn ?? firstFriday)
  const [title, setTitle] = useState(note?.title ?? "")
  const [quote, setQuote] = useState(
    note?.quote ?? (review.text.length <= 140 ? review.text.trim() : "")
  )
  const isFriday = new Date(`${sendOn}T00:00:00Z`).getUTCDay() === 5
  const valid =
    isFriday && title.trim().length >= 3 && quote.trim().length >= 12

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{where(review)}</DialogTitle>
          <DialogDescription className="whitespace-pre-line">
            {review.text}
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="note-quote">Their words</FieldLabel>
            <Textarea
              id="note-quote"
              rows={3}
              maxLength={140}
              value={quote}
              placeholder="Paste the best part of the review"
              onChange={(e) => setQuote(e.target.value)}
            />
            <FieldDescription>
              Cut it shorter, never change a word. A cut in the middle of a
              sentence gets “…”.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="note-title">Title</FieldLabel>
            <Input
              id="note-title"
              maxLength={50}
              value={title}
              placeholder="Craving pizza?"
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="note-day">Friday</FieldLabel>
            <Input
              id="note-day"
              type="date"
              step={7}
              min={
                note && note.sendOn < firstFriday ? note.sendOn : firstFriday
              }
              value={sendOn}
              onChange={(e) => setSendOn(e.target.value)}
            />
            {isFriday ? null : (
              <FieldDescription>Pick a Friday.</FieldDescription>
            )}
          </Field>
        </FieldGroup>
        <ApiErrorAlert error={save.error} title="Couldn't save it" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  ...(note ? { id: note.id } : { reviewId: review.reviewId }),
                  sendOn,
                  title: title.trim(),
                  quote: quote.trim(),
                },
                {
                  onSuccess: () => {
                    toast.add({ title: "Draft saved", type: "success" })
                    onClose()
                  },
                }
              )
            }
          >
            Save draft
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
