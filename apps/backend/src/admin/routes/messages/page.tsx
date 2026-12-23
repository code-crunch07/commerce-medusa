import { shopName } from "../../lib/brand"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { Button, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Empty } from "../../lib/empty"
import { List } from "../../lib/list"
import { COUNTS, useCounts } from "../../lib/overview"
import { request, when } from "../../lib/request"

type Message = { id: string; status: "open" | "done"; name: string; email: string; topic: string; order_number: string | null; message: string; created_at: string }

const Row = ({ m }: { m: Message }) => {
  const client = useQueryClient()
  const mark = useMutation({
    mutationFn: (x: Message) => request(`/admin/messages/${x.id}`, { status: x.status === "open" ? "done" : "open" }),
    onSuccess: () => { client.invalidateQueries({ queryKey: ["messages"] }); client.invalidateQueries({ queryKey: COUNTS }); toast.success("Saved") }, onError: (e) => toast.error(e.message),
  })
  return (
        <article className="flex flex-col gap-3 px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Text weight="plus">{m.topic}</Text>
              <StatusBadge color={m.status === "open" ? "blue" : "grey"}>{m.status === "open" ? "Open" : "Done"}</StatusBadge>
            </div>
            <Text size="small" className="text-ui-fg-subtle">{when(m.created_at)}</Text>
          </div>
          <Text size="small" className="text-ui-fg-subtle break-words">{m.name}, {m.email}{m.order_number && `, order ${m.order_number}`}</Text>
          <Text className="whitespace-pre-wrap break-words">{m.message}</Text>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" asChild><a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Your message to ${shopName()}`)}`}>Reply by email</a></Button>
            <Button size="small" variant="secondary" disabled={mark.isPending} onClick={() => mark.mutate(m)}>{m.status === "open" ? "Mark as done" : "Open again"}</Button>
          </div>
        </article>
  )
}
const MessagesPage = () => {
  const { data } = useCounts()
  return <List<Message> waiting={data?.messages} title="Messages" about="Sent from the contact page" path="/admin/messages" name="messages" search="Name, email, order or text" states={[["open", "Open"], ["done", "Done"]]}
    empty={(f) => <Empty icon={ChatBubbleLeftRight} title={f ? "No messages match" : "No messages here"} text={f ? "Try a name, email or order number, or open All." : "Messages sent from your Contact page appear here."} />}>{(m) => <Row key={m.id} m={m} />}</List>
}

export const config = defineRouteConfig({ label: "Messages", icon: ChatBubbleLeftRight, rank: 3 })
export default MessagesPage
