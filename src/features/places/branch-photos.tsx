import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Add01Icon, Image01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useRef, useState } from "react"

import { Badge } from "@/components/ui/badge"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { useHidden } from "@/hooks/use-hidden"
import { undoable } from "@/lib/undoable"
import { photoSize } from "@/lib/images"

import { ApiErrorAlert } from "@/components/api-error-alert"
import { DragHandle, SortableList } from "@/components/sortable-list"

import {
  useBranchPhotos,
  useBranchShownMenus,
  usePhotoAction,
  useLookup,
  useReorderPhotos,
  useSetPhotoDish,
  useUploadPhotos,
  type PhotoCategory,
} from "./queries"
import type { BranchPhoto, MenuItem } from "./types"

const STATUS_LABEL = {
  pending: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
} as const

export function BranchPhotos({ branchId }: { branchId: string }) {
  const photos = useBranchPhotos(branchId)
  const menus = useBranchShownMenus(branchId)
  const dishes = (menus.data ?? []).flatMap((menu) => menu.items)
  const act = usePhotoAction(branchId)
  const reorder = useReorderPhotos(branchId)
  const { hidden, hide, unhide } = useHidden()

  if (photos.isPending) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/3]" />
        ))}
      </div>
    )
  }
  if (photos.error)
    return <ApiErrorAlert error={photos.error} title="Couldn't load photos" />
  if (photos.data.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>No photos yet</EmptyTitle>
          <EmptyDescription>
            Add some yourself, or wait for people to post them from the app.
            Yours go live at once, and the first becomes the cover.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <PhotoUploader branchId={branchId} />
        </EmptyContent>
      </Empty>
    )
  }

  // Removing waits 5s with Undo; the card hides meanwhile.
  const remove = (photoId: string) => {
    hide(photoId)
    undoable({
      title: "Photo removed",
      onUndo: () => unhide(photoId),
      action: () =>
        act.mutate(
          { photoId, action: "reject" },
          {
            onError: (error) => {
              unhide(photoId)
              toast.add({
                title: "That didn't go through",
                description: error.message,
                type: "error",
              })
            },
          }
        ),
    })
  }

  const run = (
    photoId: string,
    action: "cover" | "approve" | "reject",
    done: string
  ) =>
    act.mutate(
      { photoId, action },
      {
        onSuccess: () => toast.add({ title: done, type: "success" }),
        onError: (error) =>
          toast.add({
            title: "That didn't go through",
            description: error.message,
            type: "error",
          }),
      }
    )

  const shown = photos.data.filter((photo) => !hidden.has(photo.id))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PhotoUploader branchId={branchId} />
        {shown.length > 1 ? (
          <p className="text-sm text-muted-foreground">
            Drag photos to arrange them. Whatever's first is the cover.
          </p>
        ) : null}
      </div>
      <SortableList
        items={shown}
        layout="grid"
        nameOf={(photo) => `the photo by ${photo.uploader.displayName}`}
        onReorder={(next) =>
          reorder.mutate(
            next.map((photo) => photo.id),
            {
              onSuccess: (result) => {
                if (result.coverChanged)
                  toast.add({ title: "New cover", type: "success" })
              },
              onError: (error) =>
                toast.add({
                  title: "That order didn't stick",
                  description: error.message,
                  type: "error",
                }),
            }
          )
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((photo, index) => (
            <SortablePhoto
              key={photo.id}
              branchId={branchId}
              photo={photo}
              position={index + 1}
              dishes={dishes}
              busy={act.isPending && act.variables.photoId === photo.id}
              onRun={(action, done) => run(photo.id, action, done)}
              onRemove={() => remove(photo.id)}
            />
          ))}
        </div>
      </SortableList>
    </div>
  )
}

/** One photo card: drag it by the photo or the grip to move it. */
function SortablePhoto({
  branchId,
  photo,
  position,
  dishes,
  busy,
  onRun,
  onRemove,
}: {
  branchId: string
  photo: BranchPhoto
  position: number
  dishes: MenuItem[]
  busy: boolean
  onRun: (action: "cover" | "approve", done: string) => void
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
  } = useSortable({ id: photo.id })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "relative z-10 opacity-90 shadow-lg" : undefined}
    >
      <Card size="sm" className="h-full">
        <CardHeader>
          <CardDescription className="flex min-w-0 items-center gap-1">
            <DragHandle
              label={`Drag to move photo ${position}, by ${photo.uploader.displayName}`}
              handleRef={setActivatorNodeRef}
              attributes={attributes}
              listeners={listeners}
            />
            <span className="truncate">{photo.uploader.displayName}</span>
          </CardDescription>
          <CardAction className="flex gap-1">
            {photo.isCover ? <Badge>Cover</Badge> : null}
            {photo.moderationStatus !== "approved" ? (
              <Badge
                variant={
                  photo.moderationStatus === "rejected"
                    ? "destructive"
                    : "secondary"
                }
              >
                {STATUS_LABEL[photo.moderationStatus]}
              </Badge>
            ) : null}
          </CardAction>
        </CardHeader>
        <CardContent>
          {/* The photo itself can be grabbed too; the grip is for the keyboard. */}
          <div
            className="cursor-grab touch-none active:cursor-grabbing"
            {...listeners}
          >
            <AspectRatio ratio={1}>
              {/* Shown while the photo loads, or if it never does. */}
              <Empty className="absolute inset-0 border">
                <EmptyMedia>
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={Image01Icon}
                    strokeWidth={2}
                  />
                </EmptyMedia>
              </Empty>
              <img
                src={photoSize(photo.url, 600)}
                width={600}
                height={600}
                alt={`Photo by ${photo.uploader.displayName}`}
                loading="lazy"
                draggable={false}
                className="absolute inset-0 size-full rounded-lg object-cover"
              />
            </AspectRatio>
          </div>
          {dishes.length > 0 ? (
            <DishPicker branchId={branchId} photo={photo} dishes={dishes} />
          ) : null}
        </CardContent>
        <CardFooter className="gap-2">
          {photo.moderationStatus === "approved" && !photo.isCover ? (
            <Button
              variant="secondary"
              className="flex-1"
              disabled={busy}
              onClick={() => onRun("cover", "Cover set")}
            >
              Make cover
            </Button>
          ) : null}
          {photo.moderationStatus !== "approved" ? (
            <Button
              variant="secondary"
              className="flex-1"
              disabled={busy}
              onClick={() => onRun("approve", "Approved")}
            >
              Approve
            </Button>
          ) : null}
          {photo.moderationStatus !== "rejected" ? (
            <Button variant="destructive" disabled={busy} onClick={onRemove}>
              Remove
            </Button>
          ) : null}
        </CardFooter>
      </Card>
    </div>
  )
}

/**
 * Which dish the photo shows. Tagging an approved photo makes it the dish's
 * picture on the menu when the dish has none; clearing untags it.
 */
function DishPicker({
  branchId,
  photo,
  dishes,
}: {
  branchId: string
  photo: BranchPhoto
  dishes: MenuItem[]
}) {
  const setDish = useSetPhotoDish(branchId)
  const current = dishes.find((dish) => dish.id === photo.menuItemId) ?? null

  const choose = (dish: MenuItem | null) => {
    if ((dish?.id ?? null) === photo.menuItemId) return
    setDish.mutate(
      { photoId: photo.id, menuItemId: dish?.id ?? null },
      {
        onSuccess: (result) =>
          toast.add({
            title: dish
              ? result.dishPicture
                ? `Now the picture for ${dish.name}`
                : `Tagged as ${dish.name}`
              : "Dish removed",
            description:
              dish && !result.dishPicture
                ? photo.moderationStatus === "approved"
                  ? "The dish already has a picture, so this one is tagged only."
                  : "It becomes the dish's picture once approved, if the dish has none."
                : undefined,
            type: "success",
          }),
        onError: (error) =>
          toast.add({
            title: "That didn't go through",
            description: error.message,
            type: "error",
          }),
      }
    )
  }

  return (
    <Combobox
      items={dishes}
      value={current}
      onValueChange={(dish: MenuItem | null) => choose(dish)}
      itemToStringLabel={(dish: MenuItem) => dish.name}
      disabled={setDish.isPending}
    >
      <ComboboxInput
        placeholder="Which dish is this?"
        aria-label="Dish in this photo"
        className="mt-2 w-full"
        showClear={Boolean(current)}
      />
      <ComboboxContent>
        <ComboboxEmpty>No dish matches.</ComboboxEmpty>
        <ComboboxList>
          {(dish: MenuItem) => (
            <ComboboxItem key={dish.id} value={dish}>
              <span className="min-w-0 flex-1 truncate">{dish.name}</span>
              {dish.imageUrl ? (
                <span className="text-xs text-muted-foreground">
                  has a picture
                </span>
              ) : null}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

/** Pick photos from the computer; they upload and go live straight away. */
function PhotoUploader({ branchId }: { branchId: string }) {
  const input = useRef<HTMLInputElement>(null)
  // Categories are edited in Settings; Food is the usual default.
  const { active } = useLookup("photo-categories")
  const items = active.map((c) => ({ value: c.id, label: c.name }))
  const [picked, setPicked] = useState<PhotoCategory | null>(null)
  const category =
    picked ??
    items.find((c) => c.value === "food")?.value ??
    items[0]?.value ??
    "food"
  const upload = useUploadPhotos(branchId)

  return (
    <Field orientation="horizontal" className="w-auto">
      <Select
        items={items}
        value={category}
        onValueChange={(v) => v && setPicked(String(v))}
      >
        <SelectTrigger aria-label="What the photos show" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Button
        disabled={upload.isPending}
        onClick={() => input.current?.click()}
      >
        {upload.isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <HugeiconsIcon
            icon={Add01Icon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
        )}
        {upload.isPending ? "Uploading…" : "Add Photos"}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ""
          if (files.length === 0) return
          upload.mutate(
            { files, category },
            {
              onSuccess: (added) =>
                toast.add({
                  title: added === 1 ? "Photo added" : `${added} photos added`,
                  type: "success",
                }),
              onError: (error) =>
                toast.add({
                  title: "Some photos didn't upload",
                  description: error.message,
                  type: "error",
                }),
            }
          )
        }}
      />
    </Field>
  )
}
