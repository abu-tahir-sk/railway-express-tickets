"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Search, ShieldCheck, Users } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { formatDate, ROLE_LABELS } from "@/lib/format"
import { isStaffRole, ROLES, type AdminUser, type PaginationMeta, type Role } from "@/lib/types"
import { Alert, Button, Card, EmptyState, Input, PageHeader, Select, Spinner } from "@/components/ui"
import { RoleBadge } from "@/components/badges"

export default function UsersPage() {
  const router = useRouter()
  const { user, logout, refreshUser } = useAuth()

  const [users, setUsers] = useState<AdminUser[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [role, setRole] = useState<"" | Role>("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [drafts, setDrafts] = useState<Record<string, Role>>({})
  const [savingId, setSavingId] = useState<string | null>(null)

  const handleAuthError = useCallback(() => {
    void logout()
    router.replace("/login")
  }, [logout, router])

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return
      setLoading(true)
      setError("")

      try {
        const response = await api<AdminUser[]>(
          `/admin/users${buildQuery({ role: role || undefined, page, limit: 20 })}`,
          { signal },
        )
        setUsers(response.data)
        setMeta(response.meta ?? null)
        setDrafts({})
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          handleAuthError()
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load users")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, role, page, handleAuthError],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  async function saveRole(target: AdminUser) {
    const nextRole = drafts[target._id]

    if (!nextRole || nextRole === target.role) return

    setSavingId(target._id)
    setError("")
    setNotice("")

    try {
      const response = await api<AdminUser>(`/admin/users/${target._id}/role`, {
        method: "PATCH",
        body: { role: nextRole },
      })

      setUsers((current) => current.map((item) => (item._id === target._id ? response.data : item)))
      setDrafts((current) => {
        const next = { ...current }
        delete next[target._id]
        return next
      })
      setNotice(`${target.name} is now ${ROLE_LABELS[nextRole]}.`)

      if (target._id === user?.id) {
        await refreshUser()
        if (!isStaffRole(nextRole)) router.replace("/login")
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        handleAuthError()
        return
      }
      setError(err instanceof ApiError ? err.message : "Could not update the role")
    } finally {
      setSavingId(null)
    }
  }

  const visibleUsers = search.trim()
    ? users.filter((item) => {
        const term = search.trim().toLowerCase()
        return (
          item.name.toLowerCase().includes(term) ||
          item.email.toLowerCase().includes(term) ||
          (item.phone ?? "").includes(term)
        )
      })
    : users

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Users & roles"
        description="Assign Passenger, Operator or Admin access. Changes are saved server-side and apply immediately."
      />

      <div className="mb-4">
        <Alert tone="info" title="Admin only">
          Only administrators can create users or change roles (PERM-009). Operators do not see this page or its
          navigation link.
        </Alert>
      </div>

      {notice ? (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Could not update users">
            {error}
          </Alert>
        </div>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Filter this page by name, email or phone"
                className="pl-9"
              />
            </div>
            <Select
              value={role}
              onChange={(event) => {
                setRole(event.target.value as "" | Role)
                setPage(1)
              }}
              className="w-full sm:w-44"
            >
              <option value="">All roles</option>
              {ROLES.map((item) => (
                <option key={item} value={item}>
                  {ROLE_LABELS[item]}s
                </option>
              ))}
            </Select>
          </div>
          <p className="text-xs text-slate-500">
            {loading ? "Loading…" : `${meta?.total ?? users.length} user${(meta?.total ?? users.length) === 1 ? "" : "s"}`}
          </p>
        </div>

        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : visibleUsers.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Users className="size-6" />}
              title="No users found"
              description="Try a different filter or role."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead className="table-head">
                <tr>
                  <th>User</th>
                  <th>Contact</th>
                  <th>Current role</th>
                  <th>Assign role</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((item) => {
                  const draft = drafts[item._id] ?? item.role
                  const dirty = draft !== item.role
                  const isSelf = item._id === user?.id

                  return (
                    <tr key={item._id} className="table-row align-middle">
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-8 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                            {item.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {item.name}
                              {isSelf ? (
                                <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                  You
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500">{item.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-slate-600">{item.phone || "—"}</td>
                      <td>
                        <RoleBadge role={item.role} />
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Select
                            value={draft}
                            aria-label={`Role for ${item.name}`}
                            disabled={savingId === item._id}
                            onChange={(event) =>
                              setDrafts((current) => ({ ...current, [item._id]: event.target.value as Role }))
                            }
                            className="h-9 w-36 text-xs"
                          >
                            {ROLES.map((option) => (
                              <option key={option} value={option}>
                                {ROLE_LABELS[option]}
                              </option>
                            ))}
                          </Select>
                          <Button
                            size="sm"
                            variant={dirty ? "primary" : "outline"}
                            disabled={!dirty}
                            loading={savingId === item._id}
                            onClick={() => void saveRole(item)}
                          >
                            Save
                          </Button>
                        </div>
                        {isSelf && draft !== "admin" && draft !== "operator" ? (
                          <p className="mt-1 text-[11px] font-medium text-amber-600">
                            Saving this signs you out of the staff console.
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(item.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
            <p className="text-xs text-slate-500">
              Page {meta.page} of {meta.totalPages} · {meta.total} users
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>
                <ChevronLeft className="size-4" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage(meta.page + 1)}
              >
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <p className="mt-3 flex items-start gap-2 text-xs text-slate-500">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" />
        Role values are validated on the server against the three approved roles; the browser cannot invent new ones.
      </p>
    </div>
  )
}
