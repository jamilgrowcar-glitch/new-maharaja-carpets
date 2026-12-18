/**
 * Permission keys and the default roles from the brief.
 * Roles are stored in the database (table Role) and can be changed later;
 * this file only defines the starting set.
 */
export const PERMISSIONS = {
  "dashboard.view": "See the admin dashboard",
  "products.view": "View products",
  "products.edit": "Create and edit products",
  "products.delete": "Delete products",
  "inventory.edit": "Change stock levels",
  "categories.edit": "Manage product categories",
  "brands.edit": "Manage brands",
  "orders.view": "View orders and invoices",
  "orders.edit": "Update order status, cancel orders",
  "customers.view": "View customer accounts",
  "customers.edit": "Disable or re-enable customer accounts and sign them out",
  "payments.view": "View payments and refunds",
  "payments.edit": "Record refunds on paid orders",
  "bookings.view": "View all service bookings",
  "bookings.edit": "Confirm, reschedule, assign and cancel bookings; change booking slots",
  "bookings.assigned": "See and update only the bookings assigned to them (technicians)",
  "quotes.view": "View quotation requests from the website and the answers to them",
  "quotes.edit": "Answer quotation requests from the website",
  "quotations.view": "Quotation Management: see the dashboard, history, customers and reports",
  "quotations.edit": "Quotation Management: create, send, revise and record quotations",
  "quotations.approve": "Quotation Management: approve quotations or send them back",
  "quotations.master": "Quotation Management: manage products, services and templates",
  "quotations.cost": "Quotation Management: see and change purchase costs",
  "quotations.settings": "Quotation Management: change company, bank, signature and number settings",
  "coupons.edit": "Create and change discount coupons",
  "campaigns.edit": "Create and change campaigns on the website",
  "services.edit": "Manage services and service categories",
  "content.edit": "Choose the website design and edit website content: home page, about, policies, FAQs, announcements, projects",
  "seo.edit": "Edit SEO titles, descriptions and search engine settings",
  "reports.view": "View reports and download exports",
  "settings.edit": "Change store settings (business details, delivery charge)",
  "activity.view": "View the activity log",
  "users.manage": "Manage staff accounts and roles",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const DEFAULT_ROLES: { name: string; description: string; permissions: (Permission | "*")[] }[] = [
  { name: "Super Admin", description: "Full access to everything", permissions: ["*"] },
  {
    name: "Administrator",
    description: "Runs the store day to day",
    permissions: [
      "dashboard.view", "products.view", "products.edit", "products.delete", "inventory.edit", "categories.edit", "brands.edit",
      "orders.view", "orders.edit", "customers.view", "settings.edit", "activity.view", "bookings.view", "bookings.edit",
      "quotes.view", "quotes.edit", "customers.edit", "payments.view", "payments.edit", "services.edit", "content.edit", "seo.edit", "reports.view",
      "coupons.edit", "campaigns.edit",
      "quotations.view", "quotations.edit", "quotations.approve", "quotations.master", "quotations.cost", "quotations.settings",
    ],
  },
  { name: "Sales Manager", description: "Orders, quotations and customers", permissions: ["dashboard.view", "products.view", "orders.view", "orders.edit", "customers.view", "bookings.view", "quotes.view", "quotes.edit", "payments.view", "reports.view", "coupons.edit", "campaigns.edit", "quotations.view", "quotations.edit", "quotations.approve", "quotations.master"] },
  { name: "Sales Staff", description: "Prepares quotations", permissions: ["dashboard.view", "quotations.view", "quotations.edit"] },
  { name: "Store Manager", description: "Products and catalogue", permissions: ["dashboard.view", "products.view", "products.edit", "inventory.edit", "categories.edit", "brands.edit", "orders.view"] },
  { name: "Inventory Manager", description: "Stock levels", permissions: ["dashboard.view", "products.view", "inventory.edit", "orders.view"] },
  { name: "Service Manager", description: "Bookings and technicians", permissions: ["dashboard.view", "bookings.view", "bookings.edit", "customers.view", "quotes.view", "services.edit"] },
  { name: "Technician", description: "Assigned jobs only", permissions: ["bookings.assigned"] },
  { name: "Accounts Manager", description: "Payments, invoices and refunds", permissions: ["dashboard.view", "products.view", "orders.view", "customers.view", "quotes.view", "payments.view", "payments.edit", "reports.view", "quotations.view"] },
  { name: "Content Manager", description: "Website content and SEO", permissions: ["dashboard.view", "products.view", "products.edit", "categories.edit", "content.edit", "seo.edit", "campaigns.edit"] },
];

/** Permissions introduced in Phase 3, added once to roles created before then. */
export const PHASE3_PERMISSIONS: Permission[] = ["orders.view", "orders.edit", "customers.view", "settings.edit"];
/** Permissions introduced in Phase 4 (bookings), added once to roles created before then. */
export const PHASE4_PERMISSIONS: Permission[] = ["bookings.view", "bookings.edit", "bookings.assigned", "customers.view", "dashboard.view"];

/** Permissions introduced in Phase 5 (quotations), added once to roles created before then. */
export const PHASE5_PERMISSIONS: Permission[] = ["quotes.view", "quotes.edit"];

/** Permissions introduced in Phase 6 (complete admin), added once to roles created before then. */
export const PHASE6_PERMISSIONS: Permission[] = ["customers.edit", "payments.view", "payments.edit", "services.edit", "content.edit", "seo.edit", "reports.view"];

// "coupons.edit" and "campaigns.edit" were given to existing roles by the database change 20261215130000_coupons_campaigns,
// the "quotations." permissions and the role "Sales Staff" by 20261216120000_quotation_management.

/** Groups for the role editor. */
export const PERMISSION_GROUPS: { label: string; keys: Permission[] }[] = [
  { label: "General", keys: ["dashboard.view", "reports.view", "activity.view"] },
  { label: "Catalogue", keys: ["products.view", "products.edit", "products.delete", "inventory.edit", "categories.edit", "brands.edit"] },
  { label: "Sales", keys: ["orders.view", "orders.edit", "payments.view", "payments.edit", "customers.view", "customers.edit", "quotes.view", "quotes.edit"] },
  { label: "Quotation Management", keys: ["quotations.view", "quotations.edit", "quotations.approve", "quotations.master", "quotations.cost", "quotations.settings"] },
  { label: "Services", keys: ["bookings.view", "bookings.edit", "bookings.assigned", "services.edit"] },
  { label: "Offers", keys: ["coupons.edit", "campaigns.edit"] },
  { label: "Website", keys: ["content.edit", "seo.edit"] },
  { label: "Administration", keys: ["settings.edit", "users.manage"] },
];

export function hasPermission(granted: Set<string>, needed: Permission) {
  return granted.has("*") || granted.has(needed);
}
