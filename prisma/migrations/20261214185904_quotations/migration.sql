-- CreateTable
CREATE TABLE "QuoteRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "number" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "userId" INTEGER,
    "projectType" TEXT NOT NULL,
    "sourceLabel" TEXT NOT NULL DEFAULT '',
    "sourceUrl" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'new',
    "customerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "companyName" TEXT NOT NULL DEFAULT '',
    "gstin" TEXT NOT NULL DEFAULT '',
    "siteLine1" TEXT NOT NULL,
    "siteLine2" TEXT NOT NULL DEFAULT '',
    "siteLandmark" TEXT NOT NULL DEFAULT '',
    "siteCity" TEXT NOT NULL,
    "siteState" TEXT NOT NULL,
    "sitePincode" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '[]',
    "measurements" TEXT NOT NULL DEFAULT '[]',
    "siteVisit" BOOLEAN NOT NULL DEFAULT false,
    "preferredDate" TEXT NOT NULL DEFAULT '',
    "timeline" TEXT NOT NULL DEFAULT '',
    "budget" TEXT NOT NULL DEFAULT '',
    "customerNote" TEXT NOT NULL DEFAULT '',
    "adminNote" TEXT NOT NULL DEFAULT '',
    "closeReason" TEXT NOT NULL DEFAULT '',
    "assignedToId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QuoteRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "QuoteRequest_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteFile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "requestId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "uploadedBy" TEXT NOT NULL DEFAULT 'customer',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuoteFile_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "QuoteRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "requestId" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "title" TEXT NOT NULL DEFAULT '',
    "validUntil" TEXT NOT NULL,
    "taxType" TEXT NOT NULL,
    "sellerState" TEXT NOT NULL DEFAULT '',
    "subtotalPaise" INTEGER NOT NULL DEFAULT 0,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxablePaise" INTEGER NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "cgstPaise" INTEGER NOT NULL DEFAULT 0,
    "sgstPaise" INTEGER NOT NULL DEFAULT 0,
    "igstPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL DEFAULT 0,
    "advancePercent" INTEGER NOT NULL DEFAULT 0,
    "terms" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL DEFAULT '',
    "sentAt" DATETIME,
    "respondedAt" DATETIME,
    "response" TEXT NOT NULL DEFAULT '',
    "acceptedName" TEXT NOT NULL DEFAULT '',
    "acceptedIp" TEXT NOT NULL DEFAULT '',
    "approvedVia" TEXT NOT NULL DEFAULT '',
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "QuoteRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuotationItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'goods',
    "description" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "hsnSac" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "quantity" REAL NOT NULL,
    "ratePaise" INTEGER NOT NULL,
    "discountPercent" REAL NOT NULL DEFAULT 0,
    "gstRate" INTEGER NOT NULL DEFAULT 18,
    "basePaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL,
    "taxablePaise" INTEGER NOT NULL,
    "taxPaise" INTEGER NOT NULL,
    "totalPaise" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "requestId" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "byUserId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuoteEvent_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "QuoteRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Booking" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "number" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "userId" INTEGER,
    "serviceId" INTEGER,
    "serviceName" TEXT NOT NULL,
    "categoryName" TEXT NOT NULL,
    "division" TEXT NOT NULL,
    "visitType" TEXT NOT NULL DEFAULT 'service',
    "date" TEXT NOT NULL,
    "slotId" INTEGER,
    "slotLabel" TEXT NOT NULL,
    "slotStartMinutes" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'requested',
    "customerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "addrLine1" TEXT NOT NULL,
    "addrLine2" TEXT NOT NULL DEFAULT '',
    "addrLandmark" TEXT NOT NULL DEFAULT '',
    "addrCity" TEXT NOT NULL,
    "addrState" TEXT NOT NULL,
    "addrPincode" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '[]',
    "customerNote" TEXT NOT NULL DEFAULT '',
    "adminNote" TEXT NOT NULL DEFAULT '',
    "cancelReason" TEXT NOT NULL DEFAULT '',
    "assignedToId" INTEGER,
    "confirmedAt" DATETIME,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "cancelledAt" DATETIME,
    "quoteRequestId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Booking_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Booking_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "BookingSlot" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Booking_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Booking_quoteRequestId_fkey" FOREIGN KEY ("quoteRequestId") REFERENCES "QuoteRequest" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Booking" ("accessToken", "addrCity", "addrLandmark", "addrLine1", "addrLine2", "addrPincode", "addrState", "adminNote", "assignedToId", "cancelReason", "cancelledAt", "categoryName", "completedAt", "confirmedAt", "createdAt", "customerName", "customerNote", "date", "details", "division", "email", "id", "number", "phone", "serviceId", "serviceName", "slotId", "slotLabel", "slotStartMinutes", "startedAt", "status", "updatedAt", "userId", "visitType") SELECT "accessToken", "addrCity", "addrLandmark", "addrLine1", "addrLine2", "addrPincode", "addrState", "adminNote", "assignedToId", "cancelReason", "cancelledAt", "categoryName", "completedAt", "confirmedAt", "createdAt", "customerName", "customerNote", "date", "details", "division", "email", "id", "number", "phone", "serviceId", "serviceName", "slotId", "slotLabel", "slotStartMinutes", "startedAt", "status", "updatedAt", "userId", "visitType" FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
CREATE UNIQUE INDEX "Booking_number_key" ON "Booking"("number");
CREATE INDEX "Booking_date_slotId_idx" ON "Booking"("date", "slotId");
CREATE INDEX "Booking_userId_idx" ON "Booking"("userId");
CREATE INDEX "Booking_status_idx" ON "Booking"("status");
CREATE INDEX "Booking_assignedToId_idx" ON "Booking"("assignedToId");
CREATE TABLE "new_Order" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "number" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "userId" INTEGER,
    "cartId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending_payment',
    "paymentStatus" TEXT NOT NULL DEFAULT 'unpaid',
    "customerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "shipName" TEXT NOT NULL,
    "shipPhone" TEXT NOT NULL,
    "shipLine1" TEXT NOT NULL,
    "shipLine2" TEXT NOT NULL DEFAULT '',
    "shipLandmark" TEXT NOT NULL DEFAULT '',
    "shipCity" TEXT NOT NULL,
    "shipState" TEXT NOT NULL,
    "shipPincode" TEXT NOT NULL,
    "buyerGstin" TEXT NOT NULL DEFAULT '',
    "buyerCompany" TEXT NOT NULL DEFAULT '',
    "subtotalPaise" INTEGER NOT NULL,
    "taxablePaise" INTEGER NOT NULL,
    "taxPaise" INTEGER NOT NULL,
    "cgstPaise" INTEGER NOT NULL DEFAULT 0,
    "sgstPaise" INTEGER NOT NULL DEFAULT 0,
    "igstPaise" INTEGER NOT NULL DEFAULT 0,
    "deliveryPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL,
    "taxType" TEXT NOT NULL,
    "sellerState" TEXT NOT NULL DEFAULT '',
    "customerNote" TEXT NOT NULL DEFAULT '',
    "adminNote" TEXT NOT NULL DEFAULT '',
    "trackingInfo" TEXT NOT NULL DEFAULT '',
    "reservedUntil" DATETIME,
    "stockReleased" BOOLEAN NOT NULL DEFAULT false,
    "isTest" BOOLEAN NOT NULL DEFAULT false,
    "placedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    "shippedAt" DATETIME,
    "deliveredAt" DATETIME,
    "cancelledAt" DATETIME,
    "quoteRequestId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_quoteRequestId_fkey" FOREIGN KEY ("quoteRequestId") REFERENCES "QuoteRequest" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("accessToken", "adminNote", "buyerCompany", "buyerGstin", "cancelledAt", "cartId", "cgstPaise", "createdAt", "customerName", "customerNote", "deliveredAt", "deliveryPaise", "email", "id", "igstPaise", "isTest", "number", "paidAt", "paymentStatus", "phone", "placedAt", "reservedUntil", "sellerState", "sgstPaise", "shipCity", "shipLandmark", "shipLine1", "shipLine2", "shipName", "shipPhone", "shipPincode", "shipState", "shippedAt", "status", "stockReleased", "subtotalPaise", "taxPaise", "taxType", "taxablePaise", "totalPaise", "trackingInfo", "updatedAt", "userId") SELECT "accessToken", "adminNote", "buyerCompany", "buyerGstin", "cancelledAt", "cartId", "cgstPaise", "createdAt", "customerName", "customerNote", "deliveredAt", "deliveryPaise", "email", "id", "igstPaise", "isTest", "number", "paidAt", "paymentStatus", "phone", "placedAt", "reservedUntil", "sellerState", "sgstPaise", "shipCity", "shipLandmark", "shipLine1", "shipLine2", "shipName", "shipPhone", "shipPincode", "shipState", "shippedAt", "status", "stockReleased", "subtotalPaise", "taxPaise", "taxType", "taxablePaise", "totalPaise", "trackingInfo", "updatedAt", "userId" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE UNIQUE INDEX "Order_number_key" ON "Order"("number");
CREATE UNIQUE INDEX "Order_accessToken_key" ON "Order"("accessToken");
CREATE INDEX "Order_userId_idx" ON "Order"("userId");
CREATE INDEX "Order_status_placedAt_idx" ON "Order"("status", "placedAt");
CREATE INDEX "Order_cartId_idx" ON "Order"("cartId");
CREATE TABLE "new_SiteSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "brandName" TEXT NOT NULL,
    "tagline" TEXT NOT NULL DEFAULT '',
    "logoUrl" TEXT,
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "whatsappNumber" TEXT NOT NULL DEFAULT '',
    "addressLine" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "pincode" TEXT NOT NULL DEFAULT '',
    "gstin" TEXT NOT NULL DEFAULT '',
    "businessHours" TEXT NOT NULL DEFAULT '',
    "deliveryFeePaise" INTEGER NOT NULL DEFAULT 0,
    "freeDeliveryAbovePaise" INTEGER,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV',
    "bookingDays" TEXT NOT NULL DEFAULT '1,2,3,4,5,6',
    "bookingNoticeHours" INTEGER NOT NULL DEFAULT 24,
    "bookingMaxDays" INTEGER NOT NULL DEFAULT 30,
    "quoteValidityDays" INTEGER NOT NULL DEFAULT 15,
    "quoteTerms" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_SiteSetting" ("addressLine", "bookingDays", "bookingMaxDays", "bookingNoticeHours", "brandName", "businessHours", "city", "createdAt", "deliveryFeePaise", "email", "freeDeliveryAbovePaise", "gstin", "id", "invoicePrefix", "logoUrl", "phone", "pincode", "state", "tagline", "updatedAt", "whatsappNumber") SELECT "addressLine", "bookingDays", "bookingMaxDays", "bookingNoticeHours", "brandName", "businessHours", "city", "createdAt", "deliveryFeePaise", "email", "freeDeliveryAbovePaise", "gstin", "id", "invoicePrefix", "logoUrl", "phone", "pincode", "state", "tagline", "updatedAt", "whatsappNumber" FROM "SiteSetting";
DROP TABLE "SiteSetting";
ALTER TABLE "new_SiteSetting" RENAME TO "SiteSetting";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "QuoteRequest_number_key" ON "QuoteRequest"("number");

-- CreateIndex
CREATE INDEX "QuoteRequest_status_createdAt_idx" ON "QuoteRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "QuoteRequest_userId_idx" ON "QuoteRequest"("userId");

-- CreateIndex
CREATE INDEX "QuoteFile_requestId_idx" ON "QuoteFile"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_requestId_version_key" ON "Quotation"("requestId", "version");

-- CreateIndex
CREATE INDEX "QuotationItem_quotationId_idx" ON "QuotationItem"("quotationId");

-- CreateIndex
CREATE INDEX "QuoteEvent_requestId_idx" ON "QuoteEvent"("requestId");
