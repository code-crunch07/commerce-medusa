import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { slides } from "../lib/slides";

/** Adds the first five homepage slides. Does nothing if any slide already exists. */
export default async function setupSlides({ container }: ExecArgs) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER), service = slides(container);
  if ((await service.listHomeSlides({}, { take: 1, withDeleted: true })).length) return log.info("Slides already exist. Nothing changed.");
  const product = (handle: string, label: string, tone: "grey" | "cream", title: string, text: string, points: string[]) => ({ kind: "product" as const, handle, label, tone, title, text, points, button: "View product", link: null });
  const list = [
    product("hdmi-2-1-switcher-3-in-1-out", "HDMI switch", "grey", "Three HDMI devices. One TV. No cable swapping.", "Switch between your console, laptop and set-top box with one button.", ["4K at 120Hz, 8K at 60Hz", "3 inputs, 1 output"]),
    { kind: "deals" as const, handle: "", label: "Deals", tone: "cream" as const, title: "{count} products at 40% off or more", text: "On at least one option, compared with MRP.", points: [], button: "Shop deals", link: "/deals" },
    product("8-in-1-usb-c-hub", "USB-C hub", "grey", "One USB-C port becomes eight.", "Connect a screen, drives, network cable and charger to your laptop together.", ["4K at 60Hz HDMI", "100W charging input", "Gigabit Ethernet and SD card reader"]),
    product("dm9-7-lcd-digital-microscope", "Microscope", "cream", "See what your eyes miss.", 'DM9 7" LCD Digital Microscope', []),
    product("hdmi-capture-card-usb-3-0-b684b864", "Capture card", "grey", "Record and stream what is on your screen.", "Connect a console or camera to your computer over USB 3.0.", ["Connects by USB 3.0", "3 models to choose from"]),
  ];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: ["id", "handle"], filters: { handle: list.map((s) => s.handle).filter(Boolean) } });
  const ids = new Map(data.map((p) => [p.handle, p.id]));
  const rows = list.filter((s) => s.kind === "deals" || ids.has(s.handle)).map(({ handle, points, ...s }, position) => ({ ...s, position, visible: true, points: points as unknown as Record<string, unknown>, product_id: ids.get(handle) ?? null }));
  await service.createHomeSlides(rows);
  log.info(`Added ${rows.length} slides.`);
}
