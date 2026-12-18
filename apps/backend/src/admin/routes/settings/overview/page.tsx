import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront, Buildings, MapPin, Puzzle, ReceiptPercent, TruckFast, User, Users } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import type { ComponentType } from "react"
import { Link } from "react-router-dom"
import { Wait } from "../../../lib/empty"
import { rupees } from "../../../lib/quotes"
import { request } from "../../../lib/request"

type Overview = { shop: string; people: number; invites: number; gst: number | null; places: string[]; delivery: { charge: number; free_over: number | null; simple: boolean }[]; connected: string[]; services: number }
type Row = [ComponentType, string, string, string]
const n = (x: number, one: string) => `${x} ${one}${x === 1 ? "" : "s"}`
const OverviewPage = () => {
  const { data: d, error } = useQuery({ queryKey: ["settings-overview"], queryFn: () => request<Overview>("/admin/settings-overview") })
  if (error) return <Container><Text>{error.message}</Text></Container>
  if (!d) return <Container className="p-0"><Wait /></Container>
  const way = d.delivery[0], delivery = !way ? "Not set up. Customers cannot check out." : d.delivery.length > 1 ? n(d.delivery.length, "way") + " to deliver" : !way.simple ? "Has its own price rules" : !way.charge ? "Free on every order" : `${rupees(way.charge)}${way.free_over != null ? `, free above ${rupees(way.free_over)}` : ""}`
  const groups: [string, Row[]][] = [
    ["Your shop", [[BuildingStorefront, "Shop name", d.shop, "/settings/store"], [Buildings, "Contact and offer", "Phone, address, opening hours and the offer on the website", "/store-details"], [Users, "Team", `${n(d.people, "person").replace("persons", "people")}${d.invites ? `, ${n(d.invites, "open invitation")}` : ""}`, "/settings/users"], [User, "Your profile", "Your name and language", "/settings/profile"]]],
    ["Selling", [[TruckFast, "Delivery", delivery, "/settings/delivery"], [ReceiptPercent, "GST", d.gst == null ? "Not set up" : `${d.gst}%, included in your prices`, "/settings/tax-regions"], [MapPin, "Stock and delivery areas", d.places.join(", ") || "No address yet", "/settings/locations"], [Puzzle, "Integrations", d.connected.length ? `${d.connected.length} of ${d.services} connected` : "Payments, emails, couriers and more. None connected yet.", "/integrations"]]],
  ]
  return (
    <div className="flex flex-col gap-4">
      <div className="px-1 pt-3"><Heading className="!text-[26px] !leading-8">Settings</Heading><Text className="text-ui-fg-subtle">Everything most shops need. The rest is in the menu on the left.</Text></div>
      {groups.map(([title, rows]) => <Container key={title} className="p-0"><Heading level="h2" className="border-b px-6 py-4">{title}</Heading><div className="etz-set">{rows.map(([Icon, name, now, to]) => <Link key={to} to={to}><span className="etz-empty"><Icon /></span><span><b>{name}</b><small>{now}</small></span></Link>)}</div></Container>)}
    </div>
  )
}

export const config = defineRouteConfig({ label: "All settings", rank: 1 })
export const handle = { breadcrumb: () => "All settings" }
export default OverviewPage
