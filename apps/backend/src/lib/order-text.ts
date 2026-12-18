export const addressLines = (a: any): string[] => (a ? [[a.first_name, a.last_name].filter(Boolean).join(" "), a.address_1, a.address_2, a.metadata?.landmark, [a.city, a.postal_code].filter(Boolean).join(" "), a.province].filter(Boolean) : []);
export const option = (i: any): string => (i?.variant_title && i.variant_title !== "Default" ? i.variant_title : "");
