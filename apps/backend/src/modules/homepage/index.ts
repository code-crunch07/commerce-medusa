import { Module } from "@medusajs/framework/utils";
import HomepageService from "./service";

export const HOMEPAGE = "homepage";
export default Module(HOMEPAGE, { service: HomepageService });
