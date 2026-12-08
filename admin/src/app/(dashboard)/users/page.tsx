"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { formatDate } from "@/lib/format"
import type { AdminUser, PaginationMeta, Role } from "@/lib/types"
import { Alert, Button, Card, EmptyState, Input, PageHeader, Select, Spinner } from "@/components/ui"
import { RoleBadge } from "@/components/badges"

export default function UsersPage() {
  const router = useRouter()
  const { token, logout } = useAuth()

  const [users, setUsers] = useState<AdminUser[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [role, setRole] = useState<"" | Role>("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return
      setLoading(true)
      setError("")

      try {
        const response = await api<AdminUser[]>(
          `/admin/users${buildQuery({ role: role || undefined, page, limit: 20 })}`,
          { token, signal },
        )
        setUsers(response.data)
        setMeta(response.meta ?? null)
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          logout()
          router.replace("/login")
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load users")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [token, role, page, logout, router],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const visibleUsers = search.trim()
    ? users.filter((user) => {
        const term = search.trim().toLowerCase()
        return (
          user.name.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term) ||
          (user.phone ?? "").includes(term)
        )
      })
    : users

  return (
    <div>
      <PageHeader
        eyebrow="Audience"
        title="Users"
        description="Passengers and administrators registered on the platform."
      />

      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Could not load users">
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
              <option value="passenger">Passengers</option>
              <option value="admin">Admins</option>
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
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((user) => (
                  <tr key={user._id} className="table-row">
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                          {user.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="font-semibold text-slate-900">{user.name}</span>
                      </div>
                    </td>
                    <td className="text-slate-600">{user.email}</td>
                    <td className="text-slate-600">{user.phone || "—"}</td>
                    <td>
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(user.createdAt)}</td>
                  </tr>
                ))}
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
    </div>
  )
}
