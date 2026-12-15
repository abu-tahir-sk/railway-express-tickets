"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowLeft, Bot, Send, User } from "lucide-react"

import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/cn"
import { Button, Input, Spinner } from "@/components/ui"

type Message = {
  id: string
  role: "user" | "assistant"
  content: string
}

export default function DashboardChatPage() {
  const router = useRouter()
  const { user, ready } = useAuth()

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hi! Ask me about train schedules, fares, seat availability, or your bookings.",
    },
  ])
  const [input, setInput] = useState("")

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?next=%2Fdashboard%2Fchat")
    }
  }, [ready, user, router])

  function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = input.trim()
    if (!text) return

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
    }

    // TODO: Connect to POST /api/v1/ai/chat and display the backend response.
    const placeholderReply: Message = {
      id: `assistant-${Date.now() + 1}`,
      role: "assistant",
      content: "Thanks for your message. Backend AI response will appear here once connected.",
    }

    setMessages((prev) => [...prev, userMessage, placeholderReply])
    setInput("")
  }

  if (!ready || !user) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-slate-500">
          <Spinner />
          <p className="text-sm">Checking your session…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-800"
            >
              <ArrowLeft className="size-4" /> Back to dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">AI Travel Assistant</h1>
          </div>
        </div>

        <div className="mt-5 flex h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((message) => {
              const isUser = message.role === "user"
              return (
                <div key={message.id} className={cn("flex items-start gap-3", isUser && "flex-row-reverse")}>
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full",
                      isUser ? "bg-brand-700 text-white" : "bg-slate-100 text-brand-700",
                    )}
                  >
                    {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
                  </span>
                  <div
                    className={cn(
                      "max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                      isUser ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-800",
                    )}
                  >
                    {message.content}
                  </div>
                </div>
              )
            })}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-3">
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about trains, fares, or bookings..."
              aria-label="Chat message"
            />
            <Button type="submit" disabled={!input.trim()}>
              <Send className="size-4" /> Send
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
