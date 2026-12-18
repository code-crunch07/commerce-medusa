import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
} from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies";

/** Base Etzin store: India, INR with GST included in prices, one Mumbai location. */
export default async function initial_data_seed({ container }: { container: MedusaContainer }) {
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fulfillment = container.resolve(ModuleRegistrationName.FULFILLMENT);
  const pricing = container.resolve(Modules.PRICING);

  const { result: [channel] } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "Etzin website" }] },
  });
  const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
    input: { api_keys: [{ title: "Etzin storefront", type: "publishable", created_by: "" }] },
  });
  await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: apiKey.id, add: [channel.id] } });
  await createStoresWorkflow(container).run({
    input: {
      stores: [{
        name: "Etzin",
        supported_currencies: [{ currency_code: "inr", is_default: true }],
        default_sales_channel_id: channel.id,
      }],
    },
  });

  const { result: [region] } = await createRegionsWorkflow(container).run({
    input: {
      regions: [{
        name: "India",
        currency_code: "inr",
        countries: ["in"],
        payment_providers: ["pp_system_default"],
        metadata: DEFAULT_REGION_STORE_POLICIES,
      }],
    },
  });
  // Every INR price in the catalogue already includes GST.
  for (const [attribute, value] of [["currency_code", "inr"], ["region_id", region.id]]) {
    const [found] = await pricing.listPricePreferences({ attribute, value });
    await pricing.upsertPricePreferences([{ ...(found ? { id: found.id } : {}), attribute, value, is_tax_inclusive: true }]);
  }
  // PLACEHOLDER: 18% for everything until each product's real GST rate and HSN code are known.
  await createTaxRegionsWorkflow(container).run({
    input: [{ country_code: "in", provider_id: "tp_system", default_tax_rate: { name: "GST", code: "GST18", rate: 18 } }],
  });

  const { result: [location] } = await createStockLocationsWorkflow(container).run({
    input: {
      locations: [{
        name: "Mumbai",
        address: { address_1: "Sahar Cargo Estate 106/A, J B Nagar, Andheri East", city: "Mumbai", postal_code: "400099", country_code: "in" },
      }],
    },
  });
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  });
  const set = await fulfillment.createFulfillmentSets({
    name: "Delivery from Mumbai",
    type: "shipping",
    service_zones: [{ name: "India", geo_zones: [{ country_code: "in", type: "country" }] }],
  });
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: set.id },
  });

  const { data: [profile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] });
  await createShippingOptionsWorkflow(container).run({
    input: [{
      name: "Standard delivery",
      price_type: "flat",
      provider_id: "manual_manual",
      service_zone_id: set.service_zones[0].id,
      shipping_profile_id: profile.id,
      type: { label: "Standard", description: "Usually arrives in 1 to 5 business days", code: "standard" },
      prices: [
        // PLACEHOLDER: the real charge at ₹499 or less depends on the pincode (Shiprocket, later step).
        { currency_code: "inr", amount: DEFAULT_REGION_STORE_POLICIES.shipping_rate },
        { currency_code: "inr", amount: 0, rules: [{ attribute: "item_total", operator: "gt", value: 499 }] },
      ],
      rules: [
        { attribute: "enabled_in_store", value: "true", operator: "eq" },
        { attribute: "is_return", value: "false", operator: "eq" },
      ],
    }],
  });
  await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: location.id, add: [channel.id] } });
}
