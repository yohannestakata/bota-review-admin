import { useState } from "react"
import { Key01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { ApiErrorAlert } from "@/components/api-error-alert"
import { TimeAgo } from "@/components/time-ago"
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
  CardAction,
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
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
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

import {
  type ApiKey,
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
} from "./queries"

/** Where the helper looks for the key: the Mac's Keychain, under this name. */
const KEYCHAIN_COMMAND =
  'security add-generic-password -U -s bota-admin-api -a "$USER" -w'

const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })

function status(key: ApiKey) {
  if (key.revokedAt) return <Badge variant="secondary">Revoked</Badge>
  if (new Date(key.expiresAt) <= new Date())
    return <Badge variant="secondary">Expired</Badge>
  return <Badge>Active</Badge>
}

export function ApiKeys() {
  const keys = useApiKeys()
  const [creating, setCreating] = useState(false)
  const [revoking, setRevoking] = useState<ApiKey | null>(null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>API keys</CardTitle>
        <CardDescription>
          Let Claude fix listings and menus for you, as an editor: approving
          menu imports, editing dishes, places and areas. It can't delete
          anything for good, decide claims, or touch people's accounts. Every
          change is signed "Claude (assistant)".
        </CardDescription>
        <CardAction>
          <Button onClick={() => setCreating(true)}>New key</Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ApiErrorAlert error={keys.error} title="Couldn't load keys" />
        {keys.isPending ? (
          <Skeleton className="h-32" />
        ) : keys.data?.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon
                  aria-hidden="true"
                  icon={Key01Icon}
                  strokeWidth={2}
                />
              </EmptyMedia>
              <EmptyTitle>No keys yet</EmptyTitle>
              <EmptyDescription>
                Make one when you want Claude to fix data without a deploy.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead>Requests</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys.data?.map((key) => (
                <TableRow key={key.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{key.name}</span>
                      {key.createdBy && (
                        <span className="text-xs text-muted-foreground">
                          Made by {key.createdBy}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {key.prefix}…
                  </TableCell>
                  <TableCell>{status(key)}</TableCell>
                  <TableCell>
                    {dateOnly.format(new Date(key.expiresAt))}
                  </TableCell>
                  <TableCell>
                    {key.lastUsedAt ? (
                      <TimeAgo iso={key.lastUsedAt} />
                    ) : (
                      "Never"
                    )}
                  </TableCell>
                  <TableCell>{key.requests}</TableCell>
                  <TableCell className="text-right">
                    {!key.revokedAt && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRevoking(key)}
                      >
                        Revoke
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <NewKeyDialog open={creating} onOpenChange={setCreating} />
      <RevokeDialog apiKey={revoking} onClose={() => setRevoking(null)} />
    </Card>
  )
}

function NewKeyDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const create = useCreateApiKey()
  const [name, setName] = useState("Claude (assistant)")
  const [days, setDays] = useState("90")
  const [key, setKey] = useState<string | null>(null)

  const close = (next: boolean) => {
    if (!next) {
      setKey(null)
      create.reset()
    }
    onOpenChange(next)
  }
  const copy = (text: string, what: string) =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast.add({ title: `${what} copied`, type: "success" }))

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        {key ? (
          <div className="flex flex-col gap-6">
            <DialogHeader>
              <DialogTitle>Here's your key</DialogTitle>
              <DialogDescription>
                It's shown this once. Save it in your Mac's Keychain, where
                Claude's helper reads it, and don't paste it into the chat.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel>1. Copy the key</FieldLabel>
                <div className="flex gap-2">
                  <Input readOnly value={key} className="font-mono text-xs" />
                  <Button variant="outline" onClick={() => copy(key, "Key")}>
                    Copy
                  </Button>
                </div>
              </Field>
              <Field>
                <FieldLabel>
                  2. Run this in Terminal and paste it when asked
                </FieldLabel>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={KEYCHAIN_COMMAND}
                    className="font-mono text-xs"
                  />
                  <Button
                    variant="outline"
                    onClick={() => copy(KEYCHAIN_COMMAND, "Command")}
                  >
                    Copy
                  </Button>
                </div>
                <FieldDescription>
                  The key stays out of your shell history. Running it again
                  replaces the saved key.
                </FieldDescription>
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="flex flex-col gap-6"
            onSubmit={(e) => {
              e.preventDefault()
              create.mutate(
                { name: name.trim(), days: Number(days) },
                { onSuccess: (made) => setKey(made.key) }
              )
            }}
          >
            <DialogHeader>
              <DialogTitle>New API key</DialogTitle>
              <DialogDescription>
                Editor access to listings and menus. You can revoke it any time.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="api-key-name">Name</FieldLabel>
                <Input
                  id="api-key-name"
                  required
                  autoComplete="off"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Works for</FieldLabel>
                <ToggleGroup
                  value={[days]}
                  onValueChange={(v) => v[0] && setDays(v[0])}
                  variant="outline"
                  spacing={1}
                >
                  <ToggleGroupItem value="7">7 days</ToggleGroupItem>
                  <ToggleGroupItem value="30">30 days</ToggleGroupItem>
                  <ToggleGroupItem value="90">90 days</ToggleGroupItem>
                </ToggleGroup>
              </Field>
            </FieldGroup>
            <ApiErrorAlert error={create.error} title="Couldn't make the key" />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => close(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending}>
                Make key
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

function RevokeDialog({
  apiKey,
  onClose,
}: {
  apiKey: ApiKey | null
  onClose: () => void
}) {
  const revoke = useRevokeApiKey()
  return (
    <AlertDialog open={apiKey !== null} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke {apiKey?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            It stops working straight away. Changes already made stay, signed
            "Claude (assistant)".
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              apiKey &&
              revoke.mutate(apiKey.id, {
                onSuccess: () => {
                  toast.add({ title: "Key revoked", type: "success" })
                  onClose()
                },
                onError: (error) =>
                  toast.add({
                    title: "That didn't go through",
                    description: error.message,
                    type: "error",
                  }),
              })
            }
          >
            Revoke
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
