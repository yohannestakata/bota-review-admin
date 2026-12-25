import { TimeAgo } from "@/components/time-ago"
import { Alert02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useState } from "react"

import { ApiErrorAlert } from "@/components/api-error-alert"
import { StatusBadge } from "@/components/status-badge"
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
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"

import { useUrlFilters } from "@/hooks/use-url-filters"

import { BranchForm } from "./branch-form"
import { BranchMenus } from "./branch-menus"
import { BranchOffers } from "./branch-offers"
import { BranchPhotos } from "./branch-photos"
import { BranchSimilar } from "./branch-similar"
import { BranchStats } from "./branch-stats"
import { MergeBranchDialog } from "./merge-branch-dialog"
import {
  useBranch,
  useBranchIssues,
  useBranchPhotos,
  useBranchStatus,
  usePlace,
} from "./queries"
import type { Branch } from "./types"

// Where each problem is fixed: a field to scroll to, or a tab to open.
const FIX_TARGET: Record<
  string,
  { field?: string; tab?: string; merge?: boolean; edit?: boolean }
> = {
  "placeholder-location": { field: "branch-location" },
  "outside-addis": { field: "branch-location" },
  "no-location": { field: "branch-location" },
  "no-cuisine": { field: "branch-cuisines" },
  "no-photo": { tab: "photos" },
  // The name belongs to the place, not the branch.
  "odd-name": { edit: true },
  // Only chain duplicates ("Looks like …") can be fixed here, by merging.
  "possible-duplicate": { merge: true },
  "similar-nearby": { merge: true },
}

/** Mirrors the server's publish rules, so the gaps are visible before trying. */
function checklist(branch: Branch) {
  return [
    {
      label: "Name and address",
      done: Boolean(branch.label && branch.addressText),
    },
    {
      key: "no-location",
      label: "Map pin",
      done: Boolean(branch.latitude && branch.longitude),
    },
    {
      key: "no-cuisine",
      label: "Cuisine or food category",
      done: branch.cuisines.length + branch.foodCategories.length > 0,
    },
  ]
}

export function BranchPanel({ branchId }: { branchId: string }) {
  const branch = useBranch(branchId)
  const { get, set } = useUrlFilters()
  const tab = get("tab", "details")

  // Take the editor straight to where a problem is fixed.
  const fix = (key: string, note?: string | null) => {
    const target = FIX_TARGET[key]
    if (!target) return
    if (target.edit) {
      set("edit", "name")
      return
    }
    if (target.merge) {
      // The note reads "Looks like <chain>": search for that chain.
      set(
        "merge",
        note?.replace(/^Looks like /, "").replace(/, \d+ m away$/, "") ?? " "
      )
      return
    }
    set("tab", target.tab ?? "")
    if (target.field) {
      const field = target.field
      requestAnimationFrame(() => {
        const el = document.getElementById(field)
        el?.scrollIntoView({
          block: "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        })
        el?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true })
      })
    }
  }
  const photos = useBranchPhotos(branchId)

  if (branch.isPending) return <Skeleton className="h-96" />
  if (branch.error)
    return (
      <ApiErrorAlert error={branch.error} title="Couldn't load this branch" />
    )

  return (
    <div className="flex flex-col gap-6">
      <StatusCard branch={branch.data} onFix={fix} />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          set("tab", value === "details" ? "" : String(value))
        }
      >
        <TabsList variant="line">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="photos">
            Photos{photos.data ? ` (${photos.data.length})` : ""}
          </TabsTrigger>
          <TabsTrigger value="menu">Menu</TabsTrigger>
          <TabsTrigger value="deals">Deals</TabsTrigger>
          <TabsTrigger value="stats">Stats</TabsTrigger>
          <TabsTrigger value="similar">Similar</TabsTrigger>
        </TabsList>
        <TabsContent value="details" keepMounted className="pt-4">
          <BranchForm key={branch.data.id} branch={branch.data} />
        </TabsContent>
        <TabsContent value="photos" className="pt-4">
          <BranchPhotos branchId={branchId} />
        </TabsContent>
        <TabsContent value="menu" className="pt-4">
          <BranchMenus branchId={branchId} />
        </TabsContent>
        <TabsContent value="deals" className="pt-4">
          <BranchOffers branchId={branchId} />
        </TabsContent>
        <TabsContent value="stats" className="pt-4">
          <BranchStats branchId={branchId} />
        </TabsContent>
        <TabsContent value="similar" className="pt-4">
          <BranchSimilar branchId={branchId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function StatusCard({
  branch,
  onFix,
}: {
  branch: Branch
  onFix: (key: string, note?: string | null) => void
}) {
  const status = useBranchStatus(branch.id)
  const place = usePlace(branch.placeId)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [merging, setMerging] = useState(false)
  // A place's status follows its locations, so archiving its last one
  // archives the place too.
  const lastLocation =
    place.data !== undefined &&
    !place.data.branches.some(
      (b) => b.id !== branch.id && b.status !== "archived"
    )
  const items = checklist(branch)
  const ready = items.every((i) => i.done)

  const run = (action: "publish" | "unpublish" | "archive", done: string) =>
    status.mutate(action, {
      onSuccess: () => toast.add({ title: done, type: "success" }),
    })

  const gaps = items.filter((i) => !i.done)
  const missing = gaps.map((i) => i.label.toLowerCase())
  const firstFix = gaps.find((i) => "key" in i && i.key)

  const live = branch.status === "published"
  // Fix-list checks beyond the publish rules (those are listed above).
  const issues = useBranchIssues(branch.id)
  const problems = (issues.data ?? []).filter(
    // The checklist above covers these (and a draft from a submission).
    (i) => !["no-cuisine", "no-location", "from-submission"].includes(i.key)
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <StatusBadge status={branch.status} />
        </CardTitle>
        <CardDescription>
          {branch.reviewCount} {branch.reviewCount === 1 ? "review" : "reviews"}{" "}
          · updated <TimeAgo iso={branch.updatedAt} />
        </CardDescription>
        <CardAction>
          <ButtonGroup>
            {branch.status !== "archived" ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => setMerging(true)}
                  disabled={status.isPending}
                >
                  Merge…
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setConfirmArchive(true)}
                  disabled={status.isPending}
                >
                  Archive
                </Button>
              </>
            ) : null}
            {live ? (
              <Button
                variant="outline"
                onClick={() => run("unpublish", "Back to draft")}
                disabled={status.isPending}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                onClick={() => run("publish", "Live in the app")}
                disabled={!ready || status.isPending}
              >
                {status.isPending ? <Spinner data-icon="inline-start" /> : null}
                Publish
              </Button>
            )}
          </ButtonGroup>
        </CardAction>
      </CardHeader>
      {missing.length > 0 || problems.length > 0 || status.error ? (
        <CardContent className="flex flex-col gap-4">
          {missing.length > 0 ? (
            <Alert>
              <HugeiconsIcon
                aria-hidden="true"
                icon={Alert02Icon}
                strokeWidth={2}
              />
              <AlertTitle>
                {live ? "Live, but missing" : "Needed to publish"}
              </AlertTitle>
              <AlertDescription>
                {missing.join(", ").replace(/^./, (c) => c.toUpperCase())}.
              </AlertDescription>
              {firstFix && "key" in firstFix && firstFix.key ? (
                <AlertAction>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onFix(firstFix.key)}
                  >
                    Fix
                  </Button>
                </AlertAction>
              ) : null}
            </Alert>
          ) : null}
          {problems.map((problem) => (
            <Alert key={problem.key} variant="destructive">
              <HugeiconsIcon
                icon={Alert02Icon}
                strokeWidth={2}
                aria-hidden="true"
              />
              <AlertTitle>{problem.title}</AlertTitle>
              {problem.note ? (
                <AlertDescription>{problem.note}</AlertDescription>
              ) : null}
              {FIX_TARGET[problem.key] &&
              (problem.key !== "possible-duplicate" ||
                problem.note?.startsWith("Looks like ")) ? (
                <AlertAction>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onFix(problem.key, problem.note)}
                  >
                    Fix
                  </Button>
                </AlertAction>
              ) : null}
            </Alert>
          ))}
          <ApiErrorAlert
            error={status.error}
            title="Couldn't change the status"
          />
        </CardContent>
      ) : null}

      {merging ? (
        <MergeBranchDialog branch={branch} open onOpenChange={setMerging} />
      ) : null}

      <AlertDialog open={confirmArchive} onOpenChange={setConfirmArchive}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {branch.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              {lastLocation
                ? `It's ${branch.place.name}'s only location, so the place is archived too. `
                : ""}
              It disappears from the app and search. Reviews and photos are
              kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => run("archive", "Archived")}
            >
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
