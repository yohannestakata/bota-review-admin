import { useState } from "react"
import { useNavigate } from "react-router"

import { ApiErrorAlert } from "@/components/api-error-alert"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

import { useMergeBranch, usePlace, usePlaceSearch } from "./queries"
import type { Branch } from "./types"

type PlaceChoice = { id: string; name: string }

/**
 * Merges one branch into another when a location was added twice: usually a
 * branch of the same place, or one of a place spelled differently. Merging
 * whole places is MergePlaceDialog's job.
 */
export function MergeBranchDialog({
  branch,
  open,
  onOpenChange,
}: {
  branch: Branch
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const own: PlaceChoice = { id: branch.place.id, name: branch.place.name }
  const [picked, setPicked] = useState<PlaceChoice | null>(own)
  const [q, setQ] = useState(own.name)
  const [choice, setChoice] = useState<string | null>(null)
  const search = usePlaceSearch(q)
  const place = usePlace(picked?.id)
  const merge = useMergeBranch()
  const navigate = useNavigate()

  // This place stays on offer even while it has nothing live to search for.
  const found: PlaceChoice[] = (search.data ?? []).map(({ id, name }) => ({
    id,
    name,
  }))
  const options =
    q === own.name && !found.some((p) => p.id === own.id)
      ? [own, ...found]
      : found

  const branches = (picked ? (place.data?.branches ?? []) : []).filter(
    (b) => b.id !== branch.id && b.status !== "archived"
  )
  // Always picked by hand: a merge can't be undone.
  const keep = branches.find((b) => b.id === choice)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault()
            if (!keep || !picked) return
            merge.mutate(
              { branchId: branch.id, intoBranchId: keep.id },
              {
                onSuccess: () => {
                  onOpenChange(false)
                  toast.add({
                    title: `Merged into ${picked.name}, ${keep.label}`,
                    type: "success",
                  })
                  void navigate(`/places/${picked.id}?branch=${keep.id}`)
                },
              }
            )
          }}
        >
          <DialogHeader>
            <DialogTitle>Merge {branch.label} into another branch</DialogTitle>
            <DialogDescription>
              For one location added twice. Reviews, photos, menus and saves
              move to the branch you keep, and it takes any details it's
              missing. {branch.label} is then archived. This can't be undone.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="merge-branch-place">Place</FieldLabel>
              <Combobox
                items={options}
                value={picked}
                inputValue={q}
                onInputValueChange={(text, { reason }) => {
                  setQ(text)
                  // Typing a new name lets go of the place picked before, so
                  // Merge never points somewhere the field doesn't say.
                  if (reason === "input-change") {
                    setPicked(null)
                    setChoice(null)
                  }
                }}
                onValueChange={(p: PlaceChoice | null) => {
                  setPicked(p)
                  setChoice(null)
                }}
                itemToStringLabel={(p: PlaceChoice) => p.name}
                isItemEqualToValue={(a: PlaceChoice, b: PlaceChoice) =>
                  a.id === b.id
                }
                filter={null}
              >
                <ComboboxInput
                  id="merge-branch-place"
                  placeholder="Search places…"
                  showTrigger={false}
                />
                <ComboboxContent>
                  <ComboboxEmpty>
                    {q.trim().length < 2
                      ? "Type at least 2 letters."
                      : search.isFetching
                        ? "Searching…"
                        : "No places match."}
                  </ComboboxEmpty>
                  <ComboboxList>
                    {(p: PlaceChoice) => (
                      <ComboboxItem key={p.id} value={p}>
                        {p.name}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </Field>
            <Field>
              <FieldLabel htmlFor="merge-branch-keep">Keep</FieldLabel>
              <Select
                items={branches.map((b) => ({ value: b.id, label: b.label }))}
                value={keep?.id ?? null}
                onValueChange={(value) =>
                  setChoice(value ? String(value) : null)
                }
                disabled={branches.length === 0}
              >
                <SelectTrigger id="merge-branch-keep">
                  <SelectValue placeholder="Pick the branch to keep" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {keep ? (
                <FieldDescription>{keep.addressText}</FieldDescription>
              ) : picked && place.data && branches.length === 0 ? (
                <FieldDescription>
                  {place.data.name} has no other branch. Search for another
                  place above.
                </FieldDescription>
              ) : null}
            </Field>
          </FieldGroup>

          <ApiErrorAlert error={merge.error} title="Couldn't merge" />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!keep || merge.isPending}>
              {merge.isPending ? <Spinner data-icon="inline-start" /> : null}
              Merge
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
