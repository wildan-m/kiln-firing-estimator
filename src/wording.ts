/** Puts values into CMS wording: "Choose {service}" with { service: 'Full kiln firing' }. Unknown names stay as typed. */
export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : whole));

/** "2 mugs", "1 large bowl": lower case so names read well inside a sentence. */
export const countOf = (quantity: number, { name, plural }: { name: string; plural: string }): string =>
  `${quantity} ${(quantity === 1 ? name : plural).toLowerCase()}`;
