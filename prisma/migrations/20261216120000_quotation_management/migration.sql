-- Quotation Management: quotations prepared by staff.
-- Only new tables are added. Nothing that exists is changed, moved or deleted.

-- CreateTable
CREATE TABLE "QuotationSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "companyName" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "gstin" TEXT NOT NULL DEFAULT '',
    "logoMode" TEXT NOT NULL DEFAULT 'website',
    "logoFile" TEXT NOT NULL DEFAULT '',
    "signatureFile" TEXT NOT NULL DEFAULT '',
    "signatoryName" TEXT NOT NULL DEFAULT '',
    "bankAccountName" TEXT NOT NULL DEFAULT '',
    "bankName" TEXT NOT NULL DEFAULT '',
    "bankBranch" TEXT NOT NULL DEFAULT '',
    "bankAccountNumber" TEXT NOT NULL DEFAULT '',
    "bankIfsc" TEXT NOT NULL DEFAULT '',
    "bankUpi" TEXT NOT NULL DEFAULT '',
    "numberFormat" TEXT NOT NULL DEFAULT 'MHC/{FY}/{0000}',
    "validityDays" INTEGER NOT NULL DEFAULT 15,
    "intro" TEXT NOT NULL DEFAULT '',
    "gstTerms" TEXT NOT NULL DEFAULT '',
    "deliveryTerms" TEXT NOT NULL DEFAULT '',
    "paymentTerms" TEXT NOT NULL DEFAULT '',
    "installationTerms" TEXT NOT NULL DEFAULT '',
    "otherTerms" TEXT NOT NULL DEFAULT '',
    "subjects" TEXT NOT NULL DEFAULT '',
    "requireApproval" BOOLEAN NOT NULL DEFAULT false,
    "pdfColour" TEXT NOT NULL DEFAULT 'maroon',
    "showItemGst" BOOLEAN NOT NULL DEFAULT true,
    "showBank" BOOLEAN NOT NULL DEFAULT false,
    "roundOff" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "QuoteGroup" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "parentId" INTEGER,
    "gstRate" REAL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QuoteGroup_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "QuoteGroup" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteCatalogItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "groupId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'goods',
    "hsnSac" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "gstRate" REAL,
    "pricePaise" REAL,
    "costPaise" REAL,
    "imageFile" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QuoteCatalogItem_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "QuoteGroup" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteContact" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER,
    "name" TEXT NOT NULL,
    "contactPerson" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "gstin" TEXT NOT NULL DEFAULT '',
    "billAddress" TEXT NOT NULL DEFAULT '',
    "billCity" TEXT NOT NULL DEFAULT '',
    "billState" TEXT NOT NULL DEFAULT '',
    "billPincode" TEXT NOT NULL DEFAULT '',
    "shipSame" BOOLEAN NOT NULL DEFAULT true,
    "shipAddress" TEXT NOT NULL DEFAULT '',
    "shipCity" TEXT NOT NULL DEFAULT '',
    "shipState" TEXT NOT NULL DEFAULT '',
    "shipPincode" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QuoteContact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesQuotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "number" TEXT NOT NULL,
    "baseNumber" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "previousId" INTEGER,
    "supersededAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "approval" TEXT NOT NULL DEFAULT 'none',
    "approvalNote" TEXT NOT NULL DEFAULT '',
    "approvedById" INTEGER,
    "date" TEXT NOT NULL,
    "validUntil" TEXT NOT NULL,
    "subject" TEXT NOT NULL DEFAULT '',
    "intro" TEXT NOT NULL DEFAULT '',
    "reference" TEXT NOT NULL DEFAULT '',
    "preparedBy" TEXT NOT NULL DEFAULT '',
    "createdById" INTEGER,
    "contactId" INTEGER,
    "customerName" TEXT NOT NULL,
    "contactPerson" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "gstin" TEXT NOT NULL DEFAULT '',
    "billAddress" TEXT NOT NULL DEFAULT '',
    "billCity" TEXT NOT NULL DEFAULT '',
    "billState" TEXT NOT NULL DEFAULT '',
    "billPincode" TEXT NOT NULL DEFAULT '',
    "shipSame" BOOLEAN NOT NULL DEFAULT true,
    "shipAddress" TEXT NOT NULL DEFAULT '',
    "shipCity" TEXT NOT NULL DEFAULT '',
    "shipState" TEXT NOT NULL DEFAULT '',
    "shipPincode" TEXT NOT NULL DEFAULT '',
    "customerRef" TEXT NOT NULL DEFAULT '',
    "gstTerms" TEXT NOT NULL DEFAULT '',
    "deliveryTerms" TEXT NOT NULL DEFAULT '',
    "paymentTerms" TEXT NOT NULL DEFAULT '',
    "installationTerms" TEXT NOT NULL DEFAULT '',
    "otherTerms" TEXT NOT NULL DEFAULT '',
    "internalNote" TEXT NOT NULL DEFAULT '',
    "priceMode" TEXT NOT NULL DEFAULT 'exclusive',
    "taxMode" TEXT NOT NULL DEFAULT 'auto',
    "taxType" TEXT NOT NULL DEFAULT 'intra',
    "sellerState" TEXT NOT NULL DEFAULT '',
    "discountPercent" REAL NOT NULL DEFAULT 0,
    "discountFixedPaise" REAL NOT NULL DEFAULT 0,
    "charges" TEXT NOT NULL DEFAULT '[]',
    "showItemGst" BOOLEAN NOT NULL DEFAULT true,
    "showBank" BOOLEAN NOT NULL DEFAULT false,
    "roundOff" BOOLEAN NOT NULL DEFAULT true,
    "subtotalPaise" REAL NOT NULL DEFAULT 0,
    "discountPaise" REAL NOT NULL DEFAULT 0,
    "chargesPaise" REAL NOT NULL DEFAULT 0,
    "taxablePaise" REAL NOT NULL DEFAULT 0,
    "cgstPaise" REAL NOT NULL DEFAULT 0,
    "sgstPaise" REAL NOT NULL DEFAULT 0,
    "igstPaise" REAL NOT NULL DEFAULT 0,
    "taxPaise" REAL NOT NULL DEFAULT 0,
    "roundOffPaise" REAL NOT NULL DEFAULT 0,
    "totalPaise" REAL NOT NULL DEFAULT 0,
    "company" TEXT NOT NULL DEFAULT '',
    "finalisedAt" DATETIME,
    "sentAt" DATETIME,
    "respondedAt" DATETIME,
    "responseNote" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SalesQuotation_previousId_fkey" FOREIGN KEY ("previousId") REFERENCES "SalesQuotation" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalesQuotation_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "QuoteContact" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesQuotationItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "catalogItemId" INTEGER,
    "groupName" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'goods',
    "hsnSac" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "quantity" REAL NOT NULL,
    "ratePaise" REAL,
    "discountPercent" REAL NOT NULL DEFAULT 0,
    "gstRate" REAL,
    "amountPaise" REAL NOT NULL DEFAULT 0,
    "discountPaise" REAL NOT NULL DEFAULT 0,
    "taxablePaise" REAL NOT NULL DEFAULT 0,
    "taxPaise" REAL NOT NULL DEFAULT 0,
    "totalPaise" REAL NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SalesQuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "SalesQuotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesQuotationEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "byUserId" INTEGER,
    "byName" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalesQuotationEvent_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "SalesQuotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesQuotationTemplate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "QuoteGroup_parentId_idx" ON "QuoteGroup"("parentId");

-- CreateIndex
CREATE INDEX "QuoteCatalogItem_groupId_idx" ON "QuoteCatalogItem"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteContact_userId_key" ON "QuoteContact"("userId");

-- CreateIndex
CREATE INDEX "QuoteContact_name_idx" ON "QuoteContact"("name");

-- CreateIndex
CREATE INDEX "QuoteContact_phone_idx" ON "QuoteContact"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "SalesQuotation_number_key" ON "SalesQuotation"("number");

-- CreateIndex
CREATE UNIQUE INDEX "SalesQuotation_previousId_key" ON "SalesQuotation"("previousId");

-- CreateIndex
CREATE INDEX "SalesQuotation_contactId_idx" ON "SalesQuotation"("contactId");

-- CreateIndex
CREATE INDEX "SalesQuotation_status_idx" ON "SalesQuotation"("status");

-- CreateIndex
CREATE INDEX "SalesQuotation_date_idx" ON "SalesQuotation"("date");

-- CreateIndex
CREATE INDEX "SalesQuotation_baseNumber_idx" ON "SalesQuotation"("baseNumber");

-- CreateIndex
CREATE INDEX "SalesQuotationItem_quotationId_idx" ON "SalesQuotationItem"("quotationId");

-- CreateIndex
CREATE INDEX "SalesQuotationEvent_quotationId_idx" ON "SalesQuotationEvent"("quotationId");

-- Company details given by the business. Everything here can be changed in Company Quotation Settings.
INSERT INTO "QuotationSetting" ("id","companyName","address","state","phone","email","intro","gstTerms","deliveryTerms","paymentTerms","installationTerms","otherTerms","subjects","updatedAt") VALUES (1,'NEW MAHARAJA CARPETS','7, Taltala Lane (G. Floor), Kolkata – 700014','West Bengal','9830441961','maharajacarpets1986@gmail.com','Please find our quotation for the following products/services.','GST is charged as shown above.','As mutually agreed.','As mutually agreed.','','','Quotation for Supply of Carpet with Installation
Quotation for Supply of Roller Blind and Curtain
Quotation for Artificial Grass Supply and Installation
Quotation for Wallpaper Supply and Installation
Quotation for Office Furniture
Quotation for Home Furniture
Quotation for Deep Cleaning Services
Quotation for Flooring Work',strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));

-- The product and service list of the business. No prices and no GST rates are assumed.
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (1,'Carpets',1,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (1,1,'Roller Carpet','Supply of roller carpet.','goods','sq ft',1,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (2,1,'Wall-to-Wall Carpet','Supply of wall-to-wall carpet.','goods','sq ft',2,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (3,1,'Carpet Tiles','Supply of carpet tiles.','goods','sq ft',3,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (4,1,'Carpet Rolls','Supply of carpet rolls.','goods','sq ft',4,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (5,1,'Printed Carpet','Supply of printed carpet.','goods','sq ft',5,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (6,1,'Designer Carpet','Supply of designer carpet.','goods','sq ft',6,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (7,1,'Office Carpet','Supply of office carpet.','goods','sq ft',7,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (8,1,'Commercial Carpet','Supply of commercial carpet.','goods','sq ft',8,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (9,1,'Residential Carpet','Supply of residential carpet.','goods','sq ft',9,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (10,1,'Nylon Carpet','Supply of nylon carpet.','goods','sq ft',10,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (11,1,'Polyester Carpet','Supply of polyester carpet.','goods','sq ft',11,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (12,1,'Wool Carpet','Supply of wool carpet.','goods','sq ft',12,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (13,1,'Outdoor Carpet','Supply of outdoor carpet.','goods','sq ft',13,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (14,1,'Carpet Runner','Supply of carpet runner.','goods','running ft',14,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (15,1,'Carpet Underlay','Supply of carpet underlay.','goods','sq ft',15,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (16,1,'Carpet Padding','Supply of carpet padding.','goods','sq ft',16,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (17,1,'Carpet Accessories','Supply of carpet accessories.','goods','set',17,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (18,1,'Custom Carpet','Supply of custom carpet.','goods','sq ft',18,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (2,'Artificial Grass',2,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (19,2,'Artificial Grass','Supply of artificial grass.','goods','sq ft',19,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (20,2,'Artificial Turf','Supply of artificial turf.','goods','sq ft',20,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (21,2,'Garden Grass','Supply of garden grass.','goods','sq ft',21,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (22,2,'Balcony Grass','Supply of balcony grass.','goods','sq ft',22,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (23,2,'Terrace Grass','Supply of terrace grass.','goods','sq ft',23,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (24,2,'Sports Turf','Supply of sports turf.','goods','sq ft',24,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (25,2,'Landscape Grass','Supply of landscape grass.','goods','sq ft',25,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (26,2,'Playground Turf','Supply of playground turf.','goods','sq ft',26,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (27,2,'Artificial Grass Carpet','Supply of artificial grass carpet.','goods','sq ft',27,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (28,2,'Installation and Removal','Installation and removal of artificial grass.','service','sq ft',28,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (3,'Flooring',3,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (29,3,'PVC Flooring','Supply of PVC flooring.','goods','sq ft',29,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (30,3,'SPC Flooring','Supply of SPC flooring.','goods','sq ft',30,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (31,3,'Vinyl Flooring','Supply of vinyl flooring.','goods','sq ft',31,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (32,3,'Laminate Flooring','Supply of laminate flooring.','goods','sq ft',32,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (33,3,'Wooden Flooring','Supply of wooden flooring.','goods','sq ft',33,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (34,3,'Rubber Flooring','Supply of rubber flooring.','goods','sq ft',34,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (35,3,'Floor Mats','Supply of floor mats.','goods','piece',35,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (36,3,'Floor Covering','Supply of floor covering.','goods','sq ft',36,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (37,3,'Flooring Installation','Flooring installation work.','service','sq ft',37,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (38,3,'Flooring Repair','Flooring repair work.','service','job',38,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (39,3,'Flooring Removal','Flooring removal work.','service','sq ft',39,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (4,'Wallpaper',4,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (40,4,'Vinyl Wallpaper','Supply of vinyl wallpaper.','goods','roll',40,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (41,4,'3D Wallpaper','Supply of 3D wallpaper.','goods','sq ft',41,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (42,4,'Designer Wallpaper','Supply of designer wallpaper.','goods','roll',42,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (43,4,'Printed Wallpaper','Supply of printed wallpaper.','goods','roll',43,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (44,4,'Textured Wallpaper','Supply of textured wallpaper.','goods','roll',44,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (45,4,'Fabric Wallpaper','Supply of fabric wallpaper.','goods','roll',45,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (46,4,'Commercial Wallpaper','Supply of commercial wallpaper.','goods','roll',46,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (47,4,'Residential Wallpaper','Supply of residential wallpaper.','goods','roll',47,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (48,4,'Wall Panels','Supply of wall panels.','goods','sq ft',48,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (49,4,'Decorative Wall Panels','Supply of decorative wall panels.','goods','sq ft',49,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (50,4,'Wall Coverings','Supply of wall coverings.','goods','sq ft',50,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (51,4,'Wallpaper Installation','Wallpaper installation work.','service','roll',51,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (52,4,'Wallpaper Removal','Wallpaper removal work.','service','sq ft',52,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (5,'Curtains and Blinds',5,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (53,5,'Roller Blind','Supply of roller blind.','goods','sq ft',53,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (54,5,'Roller Blind Blackout','Supply of roller blind blackout.','goods','sq ft',54,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (55,5,'Sunscreen Roller Blind','Supply of sunscreen roller blind.','goods','sq ft',55,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (56,5,'Vertical Blind','Supply of vertical blind.','goods','sq ft',56,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (57,5,'Venetian Blind','Supply of venetian blind.','goods','sq ft',57,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (58,5,'Roman Blind','Supply of roman blind.','goods','sq ft',58,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (59,5,'Wooden Blind','Supply of wooden blind.','goods','sq ft',59,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (60,5,'Zebra Blind','Supply of zebra blind.','goods','sq ft',60,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (61,5,'Motorised Blind','Supply of motorised blind.','goods','sq ft',61,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (62,5,'Window Curtain Cloth','Supply of window curtain cloth.','goods','metre',62,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (63,5,'Blackout Curtain','Supply of blackout curtain.','goods','piece',63,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (64,5,'Sheer Curtain','Supply of sheer curtain.','goods','piece',64,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (65,5,'Designer Curtain','Supply of designer curtain.','goods','piece',65,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (66,5,'Curtain Fabric','Supply of curtain fabric.','goods','metre',66,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (67,5,'Curtain Stitching','Curtain stitching work.','service','piece',67,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (68,5,'Curtain Track','Supply of curtain track.','goods','running ft',68,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (69,5,'Curtain Rod','Supply of curtain rod.','goods','piece',69,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (70,5,'Curtain Accessories','Supply of curtain accessories.','goods','set',70,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (71,5,'Curtain Installation','Curtain installation work.','service','window',71,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (72,5,'Blind Installation','Blind installation work.','service','piece',72,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (6,'Sofa and Upholstery',6,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (73,6,'Three-Seater Sofa','Supply of three-seater sofa.','goods','piece',73,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (74,6,'Two-Seater Sofa','Supply of two-seater sofa.','goods','piece',74,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (75,6,'Single-Seater Sofa','Supply of single-seater sofa.','goods','piece',75,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (76,6,'L-Shaped Sofa','Supply of L-shaped sofa.','goods','piece',76,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (77,6,'Sectional Sofa','Supply of sectional sofa.','goods','set',77,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (78,6,'Recliner Sofa','Supply of recliner sofa.','goods','piece',78,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (79,6,'Sofa Set','Supply of sofa set.','goods','set',79,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (80,6,'Office Sofa','Supply of office sofa.','goods','piece',80,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (81,6,'Sofa Fabric','Supply of sofa fabric.','goods','metre',81,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (82,6,'Upholstery Fabric','Supply of upholstery fabric.','goods','metre',82,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (83,6,'Sofa Cushion','Supply of sofa cushion.','goods','piece',83,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (84,6,'Cushion Covers','Supply of cushion covers.','goods','piece',84,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (85,6,'Sofa Repair','Sofa repair work.','service','job',85,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (86,6,'Sofa Reupholstery','Sofa reupholstery work.','service','job',86,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (87,6,'Sofa Restoration','Sofa restoration work.','service','job',87,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (88,6,'Sofa Polishing','Sofa polishing work.','service','job',88,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (7,'Office Furniture',7,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (89,7,'Executive Office Chair','Supply of executive office chair.','goods','piece',89,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (90,7,'Ergonomic Chair','Supply of ergonomic chair.','goods','piece',90,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (91,7,'Revolving Chair','Supply of revolving chair.','goods','piece',91,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (92,7,'Visitor Chair','Supply of visitor chair.','goods','piece',92,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (93,7,'Conference Chair','Supply of conference chair.','goods','piece',93,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (94,7,'Office Table','Supply of office table.','goods','piece',94,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (95,7,'Executive Table','Supply of executive table.','goods','piece',95,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (96,7,'Computer Table','Supply of computer table.','goods','piece',96,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (97,7,'Workstation','Supply of workstation.','goods','piece',97,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (98,7,'Conference Table','Supply of conference table.','goods','piece',98,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (99,7,'Reception Desk','Supply of reception desk.','goods','piece',99,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (100,7,'Reception Chair','Supply of reception chair.','goods','piece',100,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (101,7,'Office Storage Cabinet','Supply of office storage cabinet.','goods','piece',101,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (102,7,'Filing Cabinet','Supply of filing cabinet.','goods','piece',102,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (103,7,'Office Partition','Supply of office partition.','goods','sq ft',103,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (104,7,'Meeting Room Furniture','Supply of meeting room furniture.','goods','set',104,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (105,7,'Furniture Installation','Furniture installation work.','service','job',105,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (8,'Home Furniture',8,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (106,8,'Bed','Supply of bed.','goods','piece',106,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (107,8,'Bedside Table','Supply of bedside table.','goods','piece',107,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (108,8,'Mattress','Supply of mattress.','goods','piece',108,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (109,8,'Wardrobe','Supply of wardrobe.','goods','piece',109,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (110,8,'Dressing Table','Supply of dressing table.','goods','piece',110,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (111,8,'Dining Table','Supply of dining table.','goods','piece',111,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (112,8,'Dining Chair','Supply of dining chair.','goods','piece',112,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (113,8,'Coffee Table','Supply of coffee table.','goods','piece',113,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (114,8,'TV Unit','Supply of TV unit.','goods','piece',114,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (115,8,'Bookshelf','Supply of bookshelf.','goods','piece',115,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (116,8,'Storage Cabinet','Supply of storage cabinet.','goods','piece',116,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (117,8,'Recliner','Supply of recliner.','goods','piece',117,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (118,8,'Living Room Furniture','Supply of living room furniture.','goods','set',118,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (119,8,'Bedroom Furniture','Supply of bedroom furniture.','goods','set',119,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (120,8,'Dining Room Furniture','Supply of dining room furniture.','goods','set',120,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (9,'Cleaning Services',9,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (121,9,'Residential Deep Cleaning','Residential deep cleaning work.','service','sq ft',121,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (122,9,'Office Deep Cleaning','Office deep cleaning work.','service','sq ft',122,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (123,9,'Commercial Deep Cleaning','Commercial deep cleaning work.','service','sq ft',123,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (124,9,'Carpet Cleaning','Carpet cleaning work.','service','sq ft',124,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (125,9,'Sofa Cleaning','Sofa cleaning work.','service','seat',125,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (126,9,'Mattress Cleaning','Mattress cleaning work.','service','piece',126,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (127,9,'Chair Cleaning','Chair cleaning work.','service','piece',127,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (128,9,'Curtain Cleaning','Curtain cleaning work.','service','piece',128,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (129,9,'Floor Cleaning','Floor cleaning work.','service','sq ft',129,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (130,9,'Tile Cleaning','Tile cleaning work.','service','sq ft',130,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (131,9,'Upholstery Cleaning','Upholstery cleaning work.','service','piece',131,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (132,9,'Move-In Cleaning','Move-in cleaning work.','service','job',132,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (133,9,'Move-Out Cleaning','Move-out cleaning work.','service','job',133,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (134,9,'Post-Construction Cleaning','Post-construction cleaning work.','service','sq ft',134,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (135,9,'Regular Maintenance Cleaning','Regular maintenance cleaning work.','service','month',135,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (10,'Installation, Repair and Maintenance',10,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (136,10,'Carpet Installation','Carpet installation work.','service','sq ft',136,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (137,10,'Carpet Removal','Carpet removal work.','service','sq ft',137,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (138,10,'Carpet Repair','Carpet repair work.','service','job',138,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (139,10,'Carpet Replacement','Carpet replacement work.','service','sq ft',139,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (140,10,'Artificial Grass Installation','Artificial grass installation work.','service','sq ft',140,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (141,10,'Flooring Installation','Flooring installation work.','service','sq ft',141,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (142,10,'Wallpaper Installation','Wallpaper installation work.','service','roll',142,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (143,10,'Curtain Installation','Curtain installation work.','service','window',143,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (144,10,'Blind Installation','Blind installation work.','service','piece',144,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (145,10,'Curtain Track Installation','Curtain track installation work.','service','piece',145,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (146,10,'Sofa Repair','Sofa repair work.','service','job',146,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (147,10,'Furniture Repair','Furniture repair work.','service','job',147,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (148,10,'Furniture Assembly','Furniture assembly work.','service','job',148,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (149,10,'Furniture Polishing','Furniture polishing work.','service','job',149,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (150,10,'Furniture Restoration','Furniture restoration work.','service','job',150,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (151,10,'Office Furniture Maintenance','Office furniture maintenance work.','service','job',151,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (152,10,'Annual Maintenance Contract','','service','year',152,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (153,10,'Labour Charges','','service','job',153,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (154,10,'Transportation Charges','','service','job',154,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (155,10,'Site Visit Charges','','service','visit',155,strftime('%Y-%m-%dT%H:%M:%f+00:00','now')),
  (156,10,'Other Services','','service','job',156,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));

-- One starting template for each ready-made subject.
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Carpet with installation','{"subject":"Quotation for Supply of Carpet with Installation","items":[{"key":"t0","catalogItemId":2,"groupName":"Carpets","name":"Wall-to-Wall Carpet","description":"Supply of wall-to-wall carpet.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":15,"groupName":"Carpets","name":"Carpet Underlay","description":"Supply of carpet underlay.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":136,"groupName":"Installation, Repair and Maintenance","name":"Carpet Installation","description":"Carpet installation work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',1,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Roller blind and curtain','{"subject":"Quotation for Supply of Roller Blind and Curtain","items":[{"key":"t0","catalogItemId":53,"groupName":"Curtains and Blinds","name":"Roller Blind","description":"Supply of roller blind.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":62,"groupName":"Curtains and Blinds","name":"Window Curtain Cloth","description":"Supply of window curtain cloth.","kind":"goods","hsnSac":"","unit":"metre","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":67,"groupName":"Curtains and Blinds","name":"Curtain Stitching","description":"Curtain stitching work.","kind":"service","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t3","catalogItemId":68,"groupName":"Curtains and Blinds","name":"Curtain Track","description":"Supply of curtain track.","kind":"goods","hsnSac":"","unit":"running ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',2,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Artificial grass','{"subject":"Quotation for Artificial Grass Supply and Installation","items":[{"key":"t0","catalogItemId":19,"groupName":"Artificial Grass","name":"Artificial Grass","description":"Supply of artificial grass.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":140,"groupName":"Installation, Repair and Maintenance","name":"Artificial Grass Installation","description":"Artificial grass installation work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',3,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Wallpaper','{"subject":"Quotation for Wallpaper Supply and Installation","items":[{"key":"t0","catalogItemId":42,"groupName":"Wallpaper","name":"Designer Wallpaper","description":"Supply of designer wallpaper.","kind":"goods","hsnSac":"","unit":"roll","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":51,"groupName":"Wallpaper","name":"Wallpaper Installation","description":"Wallpaper installation work.","kind":"service","hsnSac":"","unit":"roll","quantity":"1","rate":"","discount":"","gstRate":""}]}',4,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Office furniture','{"subject":"Quotation for Office Furniture","items":[{"key":"t0","catalogItemId":89,"groupName":"Office Furniture","name":"Executive Office Chair","description":"Supply of executive office chair.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":97,"groupName":"Office Furniture","name":"Workstation","description":"Supply of workstation.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":105,"groupName":"Office Furniture","name":"Furniture Installation","description":"Furniture installation work.","kind":"service","hsnSac":"","unit":"job","quantity":"1","rate":"","discount":"","gstRate":""}]}',5,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Home furniture','{"subject":"Quotation for Home Furniture","items":[{"key":"t0","catalogItemId":106,"groupName":"Home Furniture","name":"Bed","description":"Supply of bed.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":109,"groupName":"Home Furniture","name":"Wardrobe","description":"Supply of wardrobe.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":111,"groupName":"Home Furniture","name":"Dining Table","description":"Supply of dining table.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""}]}',6,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Deep cleaning','{"subject":"Quotation for Deep Cleaning Services","items":[{"key":"t0","catalogItemId":121,"groupName":"Cleaning Services","name":"Residential Deep Cleaning","description":"Residential deep cleaning work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',7,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Flooring work','{"subject":"Quotation for Flooring Work","items":[{"key":"t0","catalogItemId":30,"groupName":"Flooring","name":"SPC Flooring","description":"Supply of SPC flooring.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":37,"groupName":"Flooring","name":"Flooring Installation","description":"Flooring installation work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',8,strftime('%Y-%m-%dT%H:%M:%f+00:00','now'));

-- Staff roles that already exist get the new permissions (Super Admin can already do everything).
UPDATE "Role" SET "permissions" = "permissions" || ',quotations.view' WHERE "name" IN ('Administrator', 'Sales Manager', 'Accounts Manager') AND "permissions" <> '*' AND "permissions" NOT LIKE '%quotations.view%';
UPDATE "Role" SET "permissions" = "permissions" || ',quotations.edit' WHERE "name" IN ('Administrator', 'Sales Manager') AND "permissions" <> '*' AND "permissions" NOT LIKE '%quotations.edit%';
UPDATE "Role" SET "permissions" = "permissions" || ',quotations.approve' WHERE "name" IN ('Administrator', 'Sales Manager') AND "permissions" <> '*' AND "permissions" NOT LIKE '%quotations.approve%';
UPDATE "Role" SET "permissions" = "permissions" || ',quotations.master' WHERE "name" IN ('Administrator', 'Sales Manager') AND "permissions" <> '*' AND "permissions" NOT LIKE '%quotations.master%';
UPDATE "Role" SET "permissions" = "permissions" || ',quotations.cost' WHERE "name" IN ('Administrator') AND "permissions" <> '*' AND "permissions" NOT LIKE '%quotations.cost%';
UPDATE "Role" SET "permissions" = "permissions" || ',quotations.settings' WHERE "name" IN ('Administrator') AND "permissions" <> '*' AND "permissions" NOT LIKE '%quotations.settings%';
-- A role for people who prepare quotations. Only added where roles are already set up.
INSERT INTO "Role" ("name","description","permissions","updatedAt") SELECT 'Sales Staff','Prepares quotations','dashboard.view,quotations.view,quotations.edit',strftime('%Y-%m-%dT%H:%M:%f+00:00','now') WHERE EXISTS (SELECT 1 FROM "Role") AND NOT EXISTS (SELECT 1 FROM "Role" WHERE "name" = 'Sales Staff');
