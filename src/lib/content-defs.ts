/**
 * Every piece of website text that can be edited in Admin > Website content, with the text used until it is changed.
 * Only changed texts are stored in the database (table SiteContent), so clearing a box brings the standard text back.
 * No database access here, so it can be used in forms and tests.
 */

export type ContentField = { key: string; label: string; default: string; long?: boolean; rows?: number; max: number; hint?: string };
export type ContentGroup = { id: string; label: string; path: string; intro: string; sections: { title: string; fields: ContentField[] }[] };

const line = (key: string, label: string, def: string, max = 120, hint?: string): ContentField => ({ key, label, default: def, max, hint });
const para = (key: string, label: string, def: string, max = 400, rows = 3, hint?: string): ContentField => ({ key, label, default: def, max, rows, long: true, hint });
/** Title + text pairs, stored as "<prefix><n>.title" and "<prefix><n>.text". */
const pairs = (prefix: string, name: string, items: [string, string][]): ContentField[] =>
  items.flatMap(([t, x], i) => [line(`${prefix}${i + 1}.title`, `${name} ${i + 1}: title`, t, 80), para(`${prefix}${i + 1}.text`, `${name} ${i + 1}: text`, x, 300, 2)]);

export const POLICIES = {
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
  shipping: "Shipping Policy",
  returns: "Return and Refund Policy",
  cancellation: "Cancellation Policy",
} as const;
export type PolicySlug = keyof typeof POLICIES;

const LONG_TEXT_HINT = "Leave a blank line between paragraphs. Start a line with ## for a heading, or with - for a bullet point.";

export const CONTENT_GROUPS: ContentGroup[] = [
  {
    id: "home",
    label: "Home page",
    path: "/",
    intro: "Products, services and questions on the home page come from their own screens.",
    sections: [
      {
        title: "Top banner",
        fields: [
          para("home.heroTitle", "Headline", "Transforming Spaces.\nEnhancing Lives.", 80, 2, "Each line here is a line on the page. Keep it short."),
          para("home.heroText", "Text under the headline", "Premium flooring, blinds, carpets, interiors, furniture and cleaning for homes and businesses across India.", 220, 2),
        ],
      },
      {
        title: "Three ways to start",
        fields: pairs("home.path", "Box", [
          ["Shop products", "Flooring, blinds, carpets, wallpaper and furniture with clear prices and delivery details."],
          ["Book services", "Flooring, blind and carpet fitting, interior work, furniture repair and deep cleaning, on a date and time that suits you."],
          ["Request a quote", "Custom furniture, bulk orders and measured work. Share your requirements and we prepare a written quotation."],
        ]),
      },
      {
        title: "Our solutions",
        fields: [
          line("home.solutionsTitle", "Section title", "One team for flooring, interiors, furniture and cleaning"),
          ...pairs("home.solution", "Solution", [
            ["Flooring, blinds and carpets", "SPC, vinyl, laminate and wooden floors, blinds, curtains, carpets and artificial grass, supplied and fitted."],
            ["Installation and interiors", "Wallpaper, wall panels, glass film, workstations and refurbishment, measured on site."],
            ["Furniture sale and repair", "Office and home furniture, with repair, reupholstery and maintenance for what you already own."],
            ["Cleaning services", "Deep cleaning for homes, offices and commercial spaces, plus sofa, carpet and mattress care."],
          ]),
        ],
      },
      {
        title: "Shop and service introductions",
        fields: [
          para("home.categoriesText", "Shop by category: text", "Everything for furnishing and finishing a home, office, hotel or showroom.", 250, 2),
          line("home.cleaningTitle", "Deep cleaning: title", "Home and office deep cleaning"),
          para("home.cleaningText", "Deep cleaning: text", "Deep cleaning for apartments, villas, offices, hotels and showrooms, with dedicated services for sofas, carpets, mattresses and upholstery. Book a one-time clean or set up a regular contract."),
          line("home.servicesTitle", "Services: title", "Professional services"),
          para("home.servicesText", "Services: text", "Flooring, blinds and carpets supplied and fitted, interior work, repair for the furniture you already own, and cleaning for homes and workplaces."),
        ],
      },
      {
        title: "Why work with us",
        fields: [
          line("home.whyTitle", "Section title", "Why work with {brand}"),
          ...pairs("home.why", "Reason", [
            ["One point of contact", "Products, installation, repair and cleaning are handled by one team, so nothing falls between suppliers."],
            ["Itemised written quotations", "Every quotation lists materials, labour, transport and GST separately, with a clear validity date."],
            ["Measured before we quote", "For flooring, wallpaper, curtains and blinds we take site measurements, so the price reflects your space."],
            ["Clear prices online", "Product pages show the price, whether GST is included, stock and installation options before you buy."],
          ]),
        ],
      },
      {
        title: "How it works",
        fields: [
          line("home.howTitle", "Section title", "How measured work happens"),
          para("home.howText", "Introduction", "For flooring, wallpaper, curtains, blinds, custom furniture and commercial cleaning, every job follows the same four steps.", 300, 2),
          ...pairs("home.how", "Step", [
            ["Tell us what you need", "Share the space, quantities and photos through the quote form or WhatsApp."],
            ["Site visit and measurement", "We inspect the space and take exact measurements where the work needs it."],
            ["Written quotation", "You receive an itemised quotation with materials, labour, transport and GST."],
            ["Delivery and installation", "Once you approve, we schedule the work and keep you updated until it is done."],
          ]),
        ],
      },
      {
        title: "Questions and closing banner",
        fields: [
          line("home.faqTitle", "Questions: title", "Questions, answered"),
          para("home.faqText", "Questions: text", "Can’t find what you need? Contact us and we will help.", 200, 2),
          line("home.quoteTitle", "Closing banner: title", "Planning a home, office or commercial project?"),
          para("home.quoteText", "Closing banner: text", "Send {brand} your requirements once and get one quotation covering products, installation, repair and cleaning.", 300, 2),
        ],
      },
    ],
  },
  {
    id: "about",
    label: "About page",
    path: "/about",
    intro: "Add your own history, team and credentials here. Publish only facts you can show proof of.",
    sections: [
      {
        title: "About us",
        fields: [
          para(
            "about.body",
            "Text",
            "{brand} supplies and fits flooring, blinds and carpets for homes, offices, hotels, schools and other commercial spaces. We also take on wallpaper and interior work, sell and repair furniture, and provide cleaning services.\n\n## One team, from measurement to finish\n\nMeasured work starts with a site visit, so the quotation reflects your space. You receive it in writing, with materials, labour, transport and GST listed separately, before any work begins.\n\n## Three ways to work with us\n\n- Buy flooring, blinds, carpets, interior products and furniture online.\n- Book installation, repair or cleaning on a date that suits you.\n- Ask for one quotation that covers supply and installation together.",
            12000,
            14,
            `{brand} is replaced by your business name. ${LONG_TEXT_HINT}`,
          ),
        ],
      },
    ],
  },
  {
    id: "services",
    label: "Services page",
    path: "/services",
    intro: "Services you can book come from their own screen. This is the short list of everything you do.",
    sections: [
      {
        title: "What we do",
        fields: [
          line("services.rangeTitle", "Section title", "What we do"),
          ...pairs("services.range", "Range", [
            ["Carpets", "Wall-to-wall carpets, plain and with designs."],
            ["PVC vinyl flooring", "Vinyl flooring in rolls and in tiles."],
            ["Wooden and SPC flooring", "Wooden floors and SPC flooring."],
            ["Glass and sun control film", "Film for windows and glass partitions, including sun control film."],
            ["Blinds", "Vertical blinds and roller blinds."],
            ["Wallpaper", "Choose from our wallpaper booklets, or have it customised."],
            ["Doormats", "Coir mats and snake mats."],
            ["Curtains and sofa making", "Curtains, new sofas made, and old sofas redone."],
            ["Cleaning", "Carpets, sofas, curtains, blinds and chairs, at home and in the office."],
          ]),
        ],
      },
    ],
  },
  {
    id: "contact",
    label: "Contact page",
    path: "/contact",
    intro: "Your phone, email, address and opening hours come from Settings.",
    sections: [
      { title: "Introduction", fields: [para("contact.intro", "Text", "Questions about a product, a booking or a project? Call, email or message {brand} on WhatsApp, and we will be happy to help.", 300, 2)] },
    ],
  },
  {
    id: "policies",
    label: "Policies",
    path: "/policies/privacy",
    intro: "Until you write a policy, its page says it is being finalised. Ask a lawyer to check these texts before you publish them: customers can hold you to them.",
    sections: (Object.entries(POLICIES) as [PolicySlug, string][]).map(([slug, title]) => ({
      title,
      fields: [para(`policy.${slug}`, title, "", 40000, 12, LONG_TEXT_HINT)],
    })),
  },
];

export const CONTENT_FIELDS: Record<string, ContentField> = Object.fromEntries(CONTENT_GROUPS.flatMap((g) => g.sections.flatMap((s) => s.fields)).map((f) => [f.key, f]));

/** Fixed pages whose search title and description can be changed in Admin > SEO. */
export const SEO_PAGES = {
  home: { label: "Home page", path: "/", title: "", description: "{brand}{inCity}: premium flooring, blinds, carpets, interiors, furniture and cleaning for homes and businesses across India." },
  shop: { label: "Shop", path: "/shop", title: "Carpet, Blind and Flooring Shop{inCity}", description: "Shop flooring, blinds, curtains, carpets, artificial grass, wallpaper, and office and home furniture at {brand}{inCity}." },
  services: { label: "Services", path: "/services", title: "Flooring, Blind and Carpet Services{inCity}", description: "Carpets, vinyl, wooden and SPC flooring, blinds, wallpaper, glass film, doormats, curtains, sofas and cleaning by {brand}{inCity}." },
  book: { label: "Book a service", path: "/book-a-service", title: "Book a Service", description: "Book flooring, blind, curtain, carpet and wallpaper installation visits, furniture repair and cleaning online with {brand}." },
  quote: { label: "Request a quote", path: "/request-a-quote", title: "Request a Quote", description: "Request a quotation from {brand} for flooring, blinds, carpets, curtains, wallpaper, installation, custom furniture and bulk orders." },
  projects: { label: "Projects", path: "/projects", title: "Projects", description: "Residential and commercial flooring, interior, furniture and cleaning projects by {brand}." },
  about: { label: "About", path: "/about", title: "About Us", description: "About {brand}{inCity}: flooring, blinds and carpets supplied and fitted, with interior work, furniture and cleaning." },
  contact: { label: "Contact", path: "/contact", title: "Contact Us", description: "Contact {brand}{inCity}: phone, email, WhatsApp and address for products, services and quotations." },
} as const;
export type SeoPage = keyof typeof SEO_PAGES;

export type Block = { type: "h" | "p"; text: string } | { type: "ul"; items: string[] };

/** Turns the simple text format (blank lines, ## headings, - bullets) into blocks. Never produces HTML, so nothing typed can run as code. */
export function parseText(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (para.length) out.push({ type: "p", text: para.join("\n") });
    if (list.length) out.push({ type: "ul", items: list });
    para = [];
    list = [];
  };
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const l = raw.trim();
    if (!l) flush();
    else if (/^#{1,6}\s+/.test(l)) {
      flush();
      out.push({ type: "h", text: l.replace(/^#{1,6}\s+/, "") });
    } else if (/^[-*•]\s+/.test(l)) {
      if (para.length) flush();
      list.push(l.replace(/^[-*•]\s+/, ""));
    } else {
      if (list.length) flush();
      para.push(l);
    }
  }
  flush();
  return out;
}
