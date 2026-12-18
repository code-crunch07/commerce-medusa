import { MedusaService } from "@medusajs/framework/utils";
import { setSource } from "../../lib/integrations";
import Integration from "./models/integration";

export default class IntegrationsService extends MedusaService({ Integration }) {
  constructor(...args: any[]) {
    super(...(args as [any]));
    setSource(() => this.listIntegrations({}, { take: 100 }) as never);
  }
}
