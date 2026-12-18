import { Module } from "@medusajs/framework/utils";
import MenusService from "./service";

export const MENUS = "menus";
export default Module(MENUS, { service: MenusService });
