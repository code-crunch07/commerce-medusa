import { MedusaService } from "@medusajs/framework/utils";
import QuoteRequest from "./models/quote-request";

export default class QuoteService extends MedusaService({ QuoteRequest }) {}
