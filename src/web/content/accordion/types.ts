export interface AccordionItem {
  title: string;
  body: string; // markdown
}

export interface AccordionConfig {
  heading: string; // optional section heading above the accordion
  items: AccordionItem[];
  /** Whether multiple panels can be open at once */
  allowMultiple: boolean;
}
