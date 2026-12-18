import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import BrevoProvider from "./service";

export default ModuleProvider(Modules.NOTIFICATION, { services: [BrevoProvider] });
