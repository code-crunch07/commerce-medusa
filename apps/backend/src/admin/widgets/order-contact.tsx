import { shopName } from "../lib/brand"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Text } from "@medusajs/ui"
import { ContactButtons } from "../lib/customers"

/** On an order: message the customer in one click, and see their GST details when they asked for a GST invoice. */
const OrderContact = ({ data: o }: DetailWidgetProps<AdminOrder>) => {
  const phone = (o.shipping_address?.phone ?? "").replace(/\D/g, ""), full = phone.length === 10 ? `91${phone}` : phone, name = o.shipping_address?.first_name
  const gst = o.metadata?.gstin ? String(o.metadata.gstin) : "", business = o.metadata?.business_name ? String(o.metadata.business_name) : ""
  if (!full && !o.email && !gst) return null
  return (
    <Container className="etz-contact divide-y p-0">
      <div className="flex flex-col gap-3 px-6 py-4">
        <Heading level="h2">Contact {name || "the customer"}</Heading>
        <ContactButtons phone={full} email={o.email} name={name} about={` about your order ${o.display_id}`} subject={`Your ${shopName()} order ${o.display_id}`} />
      </div>
      {gst && <div className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle">GST details</Text><Text size="small" weight="plus">{[business, gst].filter(Boolean).join(", ")}</Text></div>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.before" })
export default OrderContact
