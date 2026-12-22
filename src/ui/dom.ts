type Child = Node | string | false | null | undefined;
type Setting = string | number | boolean | null | undefined | ((event: Event) => void);

/** Creates an element. Functions become event listeners, false and null leave an attribute out. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  settings: Record<string, Setting> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) {
    if (typeof value === 'function') element.addEventListener(name, value);
    else if (value !== false && value !== null && value !== undefined) element.setAttribute(name, value === true ? '' : String(value));
  }
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

/** Turns markup written in this project into an element. Never call it with text from the page or from staff. */
export function drawn(markup: string): Element {
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  const [element] = holder.children;
  if (!element) throw new Error('Empty drawing');
  return element;
}

/** CMS wording as nodes, with the filled-in values in bold: Choose "Half kiln firing". */
export function filled(template: string, values: Record<string, string | number>): Node[] {
  return template.split(/(\{\w+\})/).filter(Boolean).map((part) => {
    const value = values[part.slice(1, -1)];
    return value === undefined ? new Text(part) : h('strong', {}, String(value));
  });
}
