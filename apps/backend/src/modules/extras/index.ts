import { Module } from "@medusajs/framework/utils";
import ExtrasService from "./service";

export const EXTRAS = "extras";
export default Module(EXTRAS, { service: ExtrasService });
