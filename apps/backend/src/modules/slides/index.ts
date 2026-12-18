import { Module } from "@medusajs/framework/utils";
import SlidesService from "./service";

export const SLIDES = "slides";
export default Module(SLIDES, { service: SlidesService });
