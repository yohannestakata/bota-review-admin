import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { useState } from "react"

import { ApiErrorAlert } from "@/components/api-error-alert"
import { DragHandle, SortableList } from "@/components/sortable-list"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

import { SearchInput } from "@/components/search-input"
import { useUrlFilters } from "@/hooks/use-url-filters"
import {
  LOOKUP_KINDS,
  useLookup,
  useTaxonomy,
  type TaxonomyKind,
} from "@/features/places/queries"
import type { TaxonRow } from "@/features/places/types"

import { otherNamesProblem, parseOtherNames } from "./area-names"
import {
  useReorderLookup,
  useTaxonomyAction,
  type TagCategory,
} from "./queries"

const KINDS: { value: TaxonomyKind; label: string; singular: string }[] = [
  { value: "neighborhoods", label: "Neighborhoods", singular: "neighborhood" },
  { value: "cuisines", label: "Cuisines", singular: "cuisine" },
  {
    value: "food-categories",
    label: "Food categories",
    singular: "food category",
  },
  { value: "tags", label: "Tags", singular: "tag" },
  { value: "amenities", label: "Amenities", singular: "amenity" },
  { value: "tag-groups", label: "Tag groups", singular: "tag group" },
  {
    value: "photo-categories",
    label: "Photo categories",
    singular: "photo category",
  },
  { value: "place-types", label: "Place types", singular: "place type" },
  {
    value: "rejection-reasons",
    label: "Rejection reasons",
    singular: "rejection reason",
  },
  {
    value: "claim-platforms",
    label: "Claim platforms",
    singular: "platform",
  },
]

export function TaxonomyEditor() {
  const { get, set } = useUrlFilters()
  const kind = get("list", "neighborhoods") as TaxonomyKind
  const setKind = (next: TaxonomyKind) => {
    set("list", next === "neighborhoods" ? "" : next)
    set("q", "")
  }
  const meta = KINDS.find((k) => k.value === kind) ?? KINDS[0]
  const list = useTaxonomy(kind)
  const q = get("q").toLowerCase()
  const rows = (list.data ?? []).filter((row) =>
    [row.name, ...(row.aliases ?? [])].some((n) => n.toLowerCase().includes(q))
  )
  const act = useTaxonomyAction(kind)
  // Tag groups and photo categories have an order; the rest are A to Z.
  // Moving is off while a search narrows the list.
  const reorder = useReorderLookup(kind)
  const canReorder = LOOKUP_KINDS.includes(kind) && !q
  const saveOrder = (next: TaxonRow[]) =>
    reorder.mutate(next, {
      onError: (error) =>
        toast.add({
          title: "Couldn't save the order",
          description: error.message,
          type: "error",
        }),
    })
  const [name, setName] = useState("")
  // Tag groups are their own list now; new tags default to the first one.
  const groups = useLookup("tag-groups")
  const groupItems = groups.active.map((g) => ({ value: g.id, label: g.name }))
  const [pickedGroup, setPickedGroup] = useState<TagCategory | null>(null)
  const category = pickedGroup ?? groupItems[0]?.value ?? ""
  const isTags = kind === "tags"

  const onError = (error: Error) =>
    toast.add({
      title: "That didn't go through",
      description: error.message,
      type: "error",
    })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lists</CardTitle>
        <CardDescription>
          The options editors pick from and people filter by in the app.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ToggleGroup
          value={[kind]}
          onValueChange={(v) => v[0] && setKind(v[0] as TaxonomyKind)}
          variant="outline"
          size="sm"
          spacing={1}
          className="flex-wrap"
        >
          {KINDS.map((k) => (
            <ToggleGroupItem key={k.value} value={k.value}>
              {k.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <SearchInput
          value={get("q")}
          onChange={(value) => set("q", value)}
          placeholder={`Find a ${meta.singular}…`}
          className="w-64"
        />
        <form
          onSubmit={(e) => {
            e.preventDefault()
            act.mutate(
              {
                action: "create",
                name: name.trim(),
                ...(isTags ? { category } : {}),
              },
              {
                onSuccess: () => {
                  toast.add({
                    title: "Added",
                    description: name.trim(),
                    type: "success",
                  })
                  setName("")
                },
                onError,
              }
            )
          }}
        >
          <Field orientation="horizontal">
            <Input
              aria-label={`New ${meta.singular}`}
              required
              autoComplete="off"
              placeholder={`New ${meta.singular}…`}
              className="w-64"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {isTags ? (
              <Select
                items={groupItems}
                value={category}
                onValueChange={(v) => v && setPickedGroup(String(v))}
              >
                <SelectTrigger aria-label="Tag group" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {groupItems.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
            <Button type="submit" variant="outline" disabled={act.isPending}>
              Add
            </Button>
          </Field>
        </form>

        <ApiErrorAlert error={list.error} title="Couldn't load the list" />

        <SortableList
          items={rows}
          nameOf={(row) => row.name}
          onReorder={saveOrder}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                {isTags ? <TableHead>Group</TableHead> : null}
                <TableHead className="w-40 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.isPending
                ? Array.from({ length: 6 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={3}>
                        <Skeleton className="h-5" />
                      </TableCell>
                    </TableRow>
                  ))
                : rows.map((row) => (
                    <TaxonRowView
                      key={row.id}
                      row={row}
                      all={list.data ?? []}
                      isTags={isTags}
                      kind={kind}
                      groupItems={groupItems}
                      groupName={groups.nameOf}
                      sortable={canReorder}
                    />
                  ))}
            </TableBody>
          </Table>
        </SortableList>
      </CardContent>
    </Card>
  )
}

function TaxonRowView({
  row,
  all,
  isTags,
  kind,
  groupItems,
  groupName,
  sortable,
}: {
  row: TaxonRow
  /** The whole list, to catch a name another neighborhood already has. */
  all: TaxonRow[]
  isTags: boolean
  kind: TaxonomyKind
  /** The tag groups a tag can be moved to. */
  groupItems: { value: string; label: string }[]
  groupName: (key: string | null | undefined) => string
  /** Ordered lists get a drag handle. */
  sortable: boolean
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id, disabled: !sortable })
  const act = useTaxonomyAction(kind)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(row.name)
  const isArea = kind === "neighborhoods"
  const aliases = row.aliases ?? []
  const [otherNames, setOtherNames] = useState("")
  const archived = row.status === "archived"

  const onError = (error: Error) =>
    toast.add({
      title: "That didn't go through",
      description: error.message,
      type: "error",
    })

  return (
    <TableRow
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition,
      }}
      className={isDragging ? "relative z-10 bg-background" : undefined}
    >
      <TableCell className="whitespace-normal">
        {editing ? (
          <form
            className={isArea ? "flex flex-col gap-4 py-2" : "flex gap-2"}
            onSubmit={(e) => {
              e.preventDefault()
              const next = parseOtherNames(otherNames)
              const problem = isArea ? otherNamesProblem(next, row, all) : null
              if (problem) return onError(new Error(problem))
              act.mutate(
                {
                  action: "update",
                  id: row.id,
                  name: name.trim(),
                  ...(isArea ? { aliases: next } : {}),
                },
                { onSuccess: () => setEditing(false), onError }
              )
            }}
          >
            {isArea ? (
              <>
                <Field>
                  <FieldLabel htmlFor={`${row.id}-name`}>Name</FieldLabel>
                  <Input
                    id={`${row.id}-name`}
                    required
                    autoComplete="off"
                    className="max-w-md"
                    value={name}
                    maxLength={120}
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${row.id}-other-names`}>
                    Also called
                  </FieldLabel>
                  <Input
                    id={`${row.id}-other-names`}
                    autoComplete="off"
                    className="max-w-md"
                    placeholder="e.g. 4 Kilo, አራት ኪሎ"
                    value={otherNames}
                    onChange={(e) => setOtherNames(e.target.value)}
                  />
                  <FieldDescription>
                    Other names and spellings, separated by commas. A new place
                    with any of these goes here.
                  </FieldDescription>
                </Field>
              </>
            ) : (
              <Input
                aria-label="Name"
                required
                autoComplete="off"
                className="w-56"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            )}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={act.isPending}>
                Save
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setName(row.name)
                  setEditing(false)
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <span className="flex flex-wrap items-center gap-x-2">
            {sortable ? (
              <DragHandle
                label={`Drag to reorder ${row.name}`}
                handleRef={setActivatorNodeRef}
                attributes={attributes}
                listeners={listeners}
              />
            ) : null}
            {row.name}
            {aliases.length ? (
              <span className="text-muted-foreground">
                {aliases.join(", ")}
              </span>
            ) : null}
            {archived ? <Badge variant="outline">Archived</Badge> : null}
          </span>
        )}
      </TableCell>
      {isTags ? (
        <TableCell>
          {/* Moving a tag moves it in the app's filters too. */}
          <Select
            items={
              groupItems.some((g) => g.value === row.category)
                ? groupItems
                : [
                    {
                      value: row.category ?? "",
                      label: groupName(row.category),
                    },
                    ...groupItems,
                  ]
            }
            value={row.category ?? ""}
            onValueChange={(v) => {
              if (!v || v === row.category) return
              act.mutate(
                {
                  action: "update",
                  id: row.id,
                  category: String(v) as TagCategory,
                },
                {
                  onError,
                  onSuccess: () =>
                    toast.add({
                      title: `${row.name} moved to ${groupName(String(v))}`,
                      type: "success",
                    }),
                }
              )
            }}
          >
            <SelectTrigger
              aria-label={`${row.name}'s group`}
              className="w-36"
              size="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {groupItems.map((g) => (
                  <SelectItem key={g.value} value={g.value}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </TableCell>
      ) : null}
      <TableCell className="text-right">
        {editing ? null : (
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setName(row.name)
                setOtherNames(aliases.join(", "))
                setEditing(true)
              }}
            >
              {isArea ? "Edit" : "Rename"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={act.isPending}
              onClick={() =>
                act.mutate(
                  {
                    action: "update",
                    id: row.id,
                    status: archived ? "active" : "archived",
                  },
                  {
                    onError,
                    // Archiving hides it from every picker and filter; offer a way back.
                    onSuccess: () =>
                      archived
                        ? undefined
                        : toast.add({
                            title: "Archived",
                            description: row.name,
                            actionProps: {
                              children: "Undo",
                              onClick: () =>
                                act.mutate(
                                  {
                                    action: "update",
                                    id: row.id,
                                    status: "active",
                                  },
                                  { onError }
                                ),
                            },
                          }),
                  }
                )
              }
            >
              {archived ? "Restore" : "Archive"}
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  )
}
