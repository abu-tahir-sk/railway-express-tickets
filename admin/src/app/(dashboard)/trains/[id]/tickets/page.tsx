import { Ticket } from "lucide-react"

import { EmptyState, PageHeader } from "@/components/ui"

export default function TrainTicketsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Trains"
        title="Train tickets"
        description="Tickets issued for this train will appear here."
      />
      <EmptyState
        icon={<Ticket className="size-6" />}
        title="No tickets yet"
        description="Tickets for this train will be listed here once available."
      />
    </div>
  )
}
