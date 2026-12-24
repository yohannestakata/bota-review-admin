import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useApi } from "@/lib/api"

export type Missing = "photo" | "hours" | "menu"

/** A review with what we know about its writer and its place. */
export type NoteReview = {
  reviewId: string
  text: string
  rating: number
  reviewedAt: string
  writerName: string
  /** Their phone can get the Thursday message, and answer it. */
  writerReachable: boolean
  branchId: string
  placeId: string
  placeName: string
  area: string | null
}

export type Candidate = NoteReview & { missing: Missing[] }

export type NoteResult = {
  got: number
  opened: number
  cameBack: number
  without: number
  cameBackWithout: number
  switchedOff: number
}

export type FridayNote = {
  id: string
  /** The Friday it's for, yyyy-mm-dd. */
  sendOn: string
  title: string
  quote: string
  /** The whole second line, as phones show it. */
  body: string
  status: "draft" | "approved" | "declined" | "sent"
  writerToldAt: string | null
  sentAt: string | null
  review: NoteReview
  /** Why it can't go out as it stands. */
  problems: string[]
  result: NoteResult | null
}

export type Overview = {
  notes: FridayNote[]
  reviewsPerWeek: { week: string; reviews: number }[]
}

export type Preview = {
  title: string
  body: string
  getting: number
  waiting: number
  problems: string[]
}

export type NoteInput = { sendOn: string; title: string; quote: string }

const notesKey = ["friday-notes"] as const

export function useFridayNotes() {
  const api = useApi()
  return useQuery({
    queryKey: notesKey,
    queryFn: async () => (await api<Overview>("/admin/friday-notes")).data,
  })
}

export function useCandidates() {
  const api = useApi()
  return useQuery({
    queryKey: [...notesKey, "candidates"],
    queryFn: async () =>
      (await api<Candidate[]>("/admin/friday-notes/candidates")).data,
  })
}

/** Who would get it if it went out now; sends nothing. */
export function usePreview(id: string) {
  const api = useApi()
  return useQuery({
    queryKey: [...notesKey, id, "preview"],
    queryFn: async () =>
      (await api<Preview>(`/admin/friday-notes/${id}/preview`)).data,
    // Phones come and go: count again each time it's opened.
    staleTime: 0,
  })
}

/** Picks a review (reviewId) or changes a draft (id). */
export function useSaveNote() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      reviewId,
      ...input
    }: NoteInput & { id?: string; reviewId?: string }) =>
      id
        ? api(`/admin/friday-notes/${id}`, { method: "PATCH", body: input })
        : api("/admin/friday-notes", {
            method: "POST",
            body: { reviewId, ...input },
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notesKey }),
  })
}

export function useNoteAction() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string
      action: "approve" | "unapprove" | "remove"
    }) =>
      action === "remove"
        ? api(`/admin/friday-notes/${id}`, { method: "DELETE" })
        : api(`/admin/friday-notes/${id}/${action}`, { method: "POST" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notesKey }),
  })
}

export function useSendTest() {
  const api = useApi()
  return useMutation({
    mutationFn: async (id: string) =>
      (
        await api<{ phones: number }>(`/admin/friday-notes/${id}/test`, {
          method: "POST",
        })
      ).data,
  })
}
