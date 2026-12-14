import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { photoSize } from "@/lib/images"
import {
  Image01Icon,
  Cancel01Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router"

import { useDocumentTitle } from "@/hooks/use-document-title"
import { ApiErrorAlert } from "@/components/api-error-alert"
import { DragHandle, SortableList } from "@/components/sortable-list"
import { UnsavedChanges } from "@/components/unsaved-changes"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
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
import { AspectRatio } from "@/components/ui/aspect-ratio"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Empty, EmptyMedia } from "@/components/ui/empty"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { useHidden } from "@/hooks/use-hidden"
import { undoable } from "@/lib/undoable"
import { ago } from "@/features/inbox/format"

import { BranchAdder } from "./branch-adder"
import {
  MIN_PUBLISHED,
  useCollection,
  useCollectionAction,
  type CollectionBranch,
  type CollectionDetail,
} from "./queries"

export function CollectionPage() {
  const { id = "" } = useParams()
  const collection = useCollection(id)
  useDocumentTitle(collection.data?.name)

  if (collection.isPending) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96" />
      </div>
    )
  }
  if (collection.error) {
    return (
      <div className="p-6">
        <ApiErrorAlert
          error={collection.error}
          title="Couldn't load this collection"
        />
      </div>
    )
  }
  return (
    <CollectionEditor key={collection.data.id} collection={collection.data} />
  )
}

function CollectionEditor({ collection }: { collection: CollectionDetail }) {
  const act = useCollectionAction(collection.id)
  const navigate = useNavigate()
  const [archiving, setArchiving] = useState(false)
  const [name, setName] = useState(collection.name)
  const [description, setDescription] = useState(collection.description ?? "")
  const [cover, setCover] = useState(collection.coverImageUrl ?? "")

  const dirty =
    name.trim() !== collection.name ||
    description.trim() !== (collection.description ?? "") ||
    cover.trim() !== (collection.coverImageUrl ?? "")
  const coverOk = !cover.trim() || /^https:\/\/\S+$/.test(cover.trim())
  const auto = collection.rule !== null
  const short = MIN_PUBLISHED - collection.publishedBranchCount
  const { hidden, hide, unhide } = useHidden()
  const shown = collection.branches.filter(
    (b) => !hidden.has(b.id) && b.source !== "hidden"
  )
  // In an automatic collection: the editor's pins (in their order), then the
  // nightly picks, then the places taken out.
  const pinned = auto ? shown.filter((b) => b.source === "manual") : shown
  const picked = auto ? shown.filter((b) => b.source === "auto") : []
  const takenOut = collection.branches.filter((b) => b.source === "hidden")
  const ids = collection.branches.map((b) => b.id)
  const previewCover =
    cover.trim() || (auto ? (collection.autoCoverImageUrl ?? "") : "")

  const onError = (error: Error) =>
    toast.add({
      title: "That didn't go through",
      description: error.message,
      type: "error",
    })

  const remove = (b: CollectionBranch) => {
    hide(b.id)
    undoable({
      title: auto
        ? "Kept out of the collection"
        : "Removed from the collection",
      description: b.placeName,
      onUndo: () => unhide(b.id),
      action: () =>
        act.mutate(
          { action: "remove", branchId: b.id },
          {
            onError: (error) => {
              unhide(b.id)
              onError(error)
            },
          }
        ),
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/collections" />}>
              Collections
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{collection.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <Item>
        <ItemContent>
          <ItemTitle>
            {collection.name}
            {auto ? <Badge variant="secondary">Automatic</Badge> : null}
            <StatusBadge status={collection.status} />
          </ItemTitle>
          {auto ? (
            <ItemDescription>
              Fills itself every night
              {collection.refreshedAt
                ? `, last ${ago(collection.refreshedAt)}`
                : ""}
              .{" "}
              {short > 0
                ? `Shows in the app once it has ${MIN_PUBLISHED} live places. It has ${collection.publishedBranchCount}.`
                : `${collection.publishedBranchCount} live places.`}
            </ItemDescription>
          ) : collection.status !== "published" && short > 0 ? (
            <ItemDescription>
              Add {short} more live {short === 1 ? "place" : "places"} to
              publish.
            </ItemDescription>
          ) : null}
        </ItemContent>
        <ItemActions>
          {auto ? (
            <Button
              variant="outline"
              disabled={act.isPending}
              onClick={() =>
                act.mutate(
                  { action: "refresh" },
                  {
                    onSuccess: () =>
                      toast.add({ title: "Refreshed", type: "success" }),
                    onError,
                  }
                )
              }
            >
              {act.isPending && act.variables.action === "refresh" ? (
                <Spinner data-icon="inline-start" />
              ) : null}
              Refresh now
            </Button>
          ) : null}
          {collection.status === "published" ? (
            <Button
              variant="outline"
              disabled={act.isPending}
              onClick={() =>
                act.mutate(
                  { action: "update", body: { status: "draft" } },
                  { onError }
                )
              }
            >
              Unpublish
            </Button>
          ) : (
            <Button
              disabled={(!auto && short > 0) || act.isPending}
              onClick={() =>
                act.mutate(
                  { action: "publish" },
                  {
                    onSuccess: () =>
                      toast.add({
                        title:
                          auto && short > 0
                            ? `Switched on. It shows once it has ${MIN_PUBLISHED} places.`
                            : "Live in the app",
                        type: "success",
                      }),
                    onError,
                  }
                )
              }
            >
              Publish
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="icon" aria-label="More" />
              }
            >
              <HugeiconsIcon
                aria-hidden="true"
                icon={MoreHorizontalIcon}
                strokeWidth={2}
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setArchiving(true)}
              >
                Archive collection
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </ItemActions>
      </Item>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          act.mutate(
            {
              action: "update",
              body: {
                name: name.trim(),
                description: description.trim() || null,
                coverImageUrl: cover.trim() || null,
              },
            },
            { onSuccess: () => toast.add({ title: "Saved", type: "success" }) }
          )
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
            <CardDescription>
              Shown at the top of the collection in the app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="collection-name">Name</FieldLabel>
                <Input
                  id="collection-name"
                  required
                  autoComplete="off"
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="collection-description">
                  Description
                </FieldLabel>
                <Textarea
                  id="collection-description"
                  rows={2}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
              <Field data-invalid={!coverOk || undefined}>
                <FieldLabel htmlFor="collection-cover">
                  Cover image link
                </FieldLabel>
                <Input
                  id="collection-cover"
                  type="url"
                  placeholder="https://"
                  value={cover}
                  aria-invalid={!coverOk || undefined}
                  pattern="https://.+"
                  title="A link starting with https://"
                  onChange={(e) => setCover(e.target.value)}
                />
                <FieldDescription>
                  {auto
                    ? "Optional. Without one, it uses the top place's photo."
                    : "Optional. A wide photo works best."}
                </FieldDescription>
                {!coverOk ? (
                  <FieldError>Use a link that starts with https://</FieldError>
                ) : null}
              </Field>
              <AspectRatio ratio={16 / 9}>
                {/* Shown when there's no cover, or while it loads. */}
                <Empty className="absolute inset-0">
                  <EmptyMedia>
                    <HugeiconsIcon
                      aria-hidden="true"
                      icon={Image01Icon}
                      strokeWidth={2}
                    />
                  </EmptyMedia>
                </Empty>
                {previewCover && coverOk ? (
                  <img
                    src={previewCover}
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                  />
                ) : null}
              </AspectRatio>
            </FieldGroup>
          </CardContent>
          <CardFooter className="flex-col items-stretch gap-4">
            {act.error && act.variables?.action === "update" ? (
              <ApiErrorAlert error={act.error} title="Couldn't save" />
            ) : null}
            <Field orientation="horizontal" className="justify-end">
              <Button type="submit" disabled={!dirty || act.isPending}>
                {act.isPending && act.variables.action === "update" ? (
                  <Spinner data-icon="inline-start" />
                ) : null}
                Save
              </Button>
            </Field>
          </CardFooter>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Places</CardTitle>
          <CardDescription>
            {auto
              ? "Places you add are pinned: they stay, first, in your order. The rest are picked every night. Removing a place keeps it out for good, until you show it again."
              : `${collection.branches.length} ${
                  collection.branches.length === 1 ? "place" : "places"
                }, ${collection.publishedBranchCount} live. Shown in this order.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <BranchAdder
            exclude={new Set(ids)}
            onAdd={(b) =>
              act.mutate(
                {
                  action: "add",
                  branchId: b.id,
                  displayOrder: pinned.length,
                },
                {
                  onSuccess: () =>
                    toast.add({
                      title: auto ? "Pinned" : "Added",
                      description: b.place.name,
                      type: "success",
                    }),
                  onError,
                }
              )
            }
          />
          {auto && pinned.length > 0 ? (
            <ItemDescription>Pinned</ItemDescription>
          ) : null}
          <SortableList
            items={pinned}
            nameOf={(b) => b.placeName}
            onReorder={(next) =>
              act.mutate(
                { action: "order", branchIds: next.map((b) => b.id) },
                { onError }
              )
            }
          >
            <ItemGroup>
              {pinned.map((b) => (
                <SortablePlace
                  key={b.id}
                  branch={b}
                  removeDisabled={act.isPending}
                  onRemove={() => remove(b)}
                />
              ))}
            </ItemGroup>
          </SortableList>
          {auto ? (
            <>
              <ItemDescription>
                Picked automatically ({picked.length})
              </ItemDescription>
              {picked.length === 0 ? (
                <ItemDescription>
                  Nothing matches yet. As menus and places come in, the nightly
                  refresh fills it.
                </ItemDescription>
              ) : (
                <ItemGroup>
                  {picked.map((b) => (
                    <PlaceRow key={b.id} branch={b}>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={act.isPending}
                        onClick={() =>
                          act.mutate(
                            {
                              action: "add",
                              branchId: b.id,
                              displayOrder: pinned.length,
                            },
                            {
                              onSuccess: () =>
                                toast.add({
                                  title: "Pinned",
                                  description: b.placeName,
                                  type: "success",
                                }),
                              onError,
                            }
                          )
                        }
                      >
                        Pin
                      </Button>
                      <RemoveButton
                        name={b.placeName}
                        disabled={act.isPending}
                        onClick={() => remove(b)}
                      />
                    </PlaceRow>
                  ))}
                </ItemGroup>
              )}
              {takenOut.length > 0 ? (
                <>
                  <ItemDescription>
                    Kept out ({takenOut.length})
                  </ItemDescription>
                  <ItemGroup>
                    {takenOut.map((b) => (
                      <PlaceRow key={b.id} branch={b}>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={act.isPending}
                          onClick={() =>
                            act.mutate(
                              { action: "restore", branchId: b.id },
                              {
                                onSuccess: () =>
                                  toast.add({
                                    title: "It can come back tonight",
                                    description: b.placeName,
                                    type: "success",
                                  }),
                                onError,
                              }
                            )
                          }
                        >
                          Show again
                        </Button>
                      </PlaceRow>
                    ))}
                  </ItemGroup>
                </>
              ) : null}
            </>
          ) : null}
        </CardContent>
      </Card>

      <UnsavedChanges when={dirty} />
      <AlertDialog open={archiving} onOpenChange={setArchiving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {collection.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from the app. The places in it are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                act.mutate(
                  { action: "archive" },
                  {
                    onSuccess: () => {
                      toast.add({
                        title: "Archived",
                        description: collection.name,
                        type: "success",
                      })
                      void navigate("/collections")
                    },
                    onError,
                  }
                )
              }
            >
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** One place in the collection: drag it by the grip to reorder. */
function SortablePlace({
  branch: b,
  removeDisabled,
  onRemove,
}: {
  branch: CollectionBranch
  removeDisabled: boolean
  onRemove: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: b.id })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "relative z-10" : undefined}
    >
      <Item
        variant="outline"
        size="sm"
        className={isDragging ? "bg-background" : undefined}
      >
        <DragHandle
          label={`Drag to reorder ${b.placeName}`}
          handleRef={setActivatorNodeRef}
          attributes={attributes}
          listeners={listeners}
        />
        <PlaceThumb branch={b} />
        <PlaceText branch={b} />
        <ItemActions>
          <RemoveButton
            name={b.placeName}
            disabled={removeDisabled}
            onClick={onRemove}
          />
        </ItemActions>
      </Item>
    </div>
  )
}

function PlaceThumb({ branch: b }: { branch: CollectionBranch }) {
  return b.coverPhotoUrl ? (
    <ItemMedia variant="image">
      <img
        src={photoSize(b.coverPhotoUrl, 80)}
        alt=""
        width={40}
        height={40}
        loading="lazy"
      />
    </ItemMedia>
  ) : (
    <ItemMedia variant="icon">
      <HugeiconsIcon aria-hidden="true" icon={Image01Icon} strokeWidth={2} />
    </ItemMedia>
  )
}

function PlaceText({ branch: b }: { branch: CollectionBranch }) {
  return (
    <ItemContent>
      <ItemTitle>
        <Link to={`/places/${b.placeId}?branch=${b.id}`}>{b.placeName}</Link>
        {b.status !== "published" ? <StatusBadge status={b.status} /> : null}
      </ItemTitle>
      <ItemDescription>
        {b.label}
        {b.neighborhood && b.neighborhood.name !== b.label
          ? `, ${b.neighborhood.name}`
          : ""}
      </ItemDescription>
    </ItemContent>
  )
}

/** A place the nightly refresh picked, or one kept out: not draggable. */
function PlaceRow({
  branch,
  children,
}: {
  branch: CollectionBranch
  children: React.ReactNode
}) {
  return (
    <Item variant="outline" size="sm">
      <PlaceThumb branch={branch} />
      <PlaceText branch={branch} />
      <ItemActions>{children}</ItemActions>
    </Item>
  )
}

function RemoveButton({
  name,
  disabled,
  onClick,
}: {
  name: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Remove ${name}`}
      disabled={disabled}
      onClick={onClick}
    >
      <HugeiconsIcon aria-hidden="true" icon={Cancel01Icon} strokeWidth={2} />
    </Button>
  )
}
