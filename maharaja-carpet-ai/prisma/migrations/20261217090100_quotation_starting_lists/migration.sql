-- Company details given by the business. Everything here can be changed in Company Quotation Settings.
INSERT INTO "QuotationSetting" ("id","companyName","address","state","phone","email","intro","gstTerms","deliveryTerms","paymentTerms","installationTerms","otherTerms","subjects","updatedAt") VALUES (1,'NEW MAHARAJA CARPETS','7, Taltala Lane (G. Floor), Kolkata – 700014','West Bengal','9830441961','maharajacarpets1986@gmail.com','Please find our quotation for the following products/services.','GST is charged as shown above.','As mutually agreed.','As mutually agreed.','','','Quotation for Supply of Carpet with Installation
Quotation for Supply of Roller Blind and Curtain
Quotation for Artificial Grass Supply and Installation
Quotation for Wallpaper Supply and Installation
Quotation for Office Furniture
Quotation for Home Furniture
Quotation for Deep Cleaning Services
Quotation for Flooring Work',CURRENT_TIMESTAMP);

-- The product and service list of the business. No prices and no GST rates are assumed.
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (1,'Carpets',1,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (1,1,'Roller Carpet','Supply of roller carpet.','goods','sq ft',1,CURRENT_TIMESTAMP),
  (2,1,'Wall-to-Wall Carpet','Supply of wall-to-wall carpet.','goods','sq ft',2,CURRENT_TIMESTAMP),
  (3,1,'Carpet Tiles','Supply of carpet tiles.','goods','sq ft',3,CURRENT_TIMESTAMP),
  (4,1,'Carpet Rolls','Supply of carpet rolls.','goods','sq ft',4,CURRENT_TIMESTAMP),
  (5,1,'Printed Carpet','Supply of printed carpet.','goods','sq ft',5,CURRENT_TIMESTAMP),
  (6,1,'Designer Carpet','Supply of designer carpet.','goods','sq ft',6,CURRENT_TIMESTAMP),
  (7,1,'Office Carpet','Supply of office carpet.','goods','sq ft',7,CURRENT_TIMESTAMP),
  (8,1,'Commercial Carpet','Supply of commercial carpet.','goods','sq ft',8,CURRENT_TIMESTAMP),
  (9,1,'Residential Carpet','Supply of residential carpet.','goods','sq ft',9,CURRENT_TIMESTAMP),
  (10,1,'Nylon Carpet','Supply of nylon carpet.','goods','sq ft',10,CURRENT_TIMESTAMP),
  (11,1,'Polyester Carpet','Supply of polyester carpet.','goods','sq ft',11,CURRENT_TIMESTAMP),
  (12,1,'Wool Carpet','Supply of wool carpet.','goods','sq ft',12,CURRENT_TIMESTAMP),
  (13,1,'Outdoor Carpet','Supply of outdoor carpet.','goods','sq ft',13,CURRENT_TIMESTAMP),
  (14,1,'Carpet Runner','Supply of carpet runner.','goods','running ft',14,CURRENT_TIMESTAMP),
  (15,1,'Carpet Underlay','Supply of carpet underlay.','goods','sq ft',15,CURRENT_TIMESTAMP),
  (16,1,'Carpet Padding','Supply of carpet padding.','goods','sq ft',16,CURRENT_TIMESTAMP),
  (17,1,'Carpet Accessories','Supply of carpet accessories.','goods','set',17,CURRENT_TIMESTAMP),
  (18,1,'Custom Carpet','Supply of custom carpet.','goods','sq ft',18,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (2,'Artificial Grass',2,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (19,2,'Artificial Grass','Supply of artificial grass.','goods','sq ft',19,CURRENT_TIMESTAMP),
  (20,2,'Artificial Turf','Supply of artificial turf.','goods','sq ft',20,CURRENT_TIMESTAMP),
  (21,2,'Garden Grass','Supply of garden grass.','goods','sq ft',21,CURRENT_TIMESTAMP),
  (22,2,'Balcony Grass','Supply of balcony grass.','goods','sq ft',22,CURRENT_TIMESTAMP),
  (23,2,'Terrace Grass','Supply of terrace grass.','goods','sq ft',23,CURRENT_TIMESTAMP),
  (24,2,'Sports Turf','Supply of sports turf.','goods','sq ft',24,CURRENT_TIMESTAMP),
  (25,2,'Landscape Grass','Supply of landscape grass.','goods','sq ft',25,CURRENT_TIMESTAMP),
  (26,2,'Playground Turf','Supply of playground turf.','goods','sq ft',26,CURRENT_TIMESTAMP),
  (27,2,'Artificial Grass Carpet','Supply of artificial grass carpet.','goods','sq ft',27,CURRENT_TIMESTAMP),
  (28,2,'Installation and Removal','Installation and removal of artificial grass.','service','sq ft',28,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (3,'Flooring',3,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (29,3,'PVC Flooring','Supply of PVC flooring.','goods','sq ft',29,CURRENT_TIMESTAMP),
  (30,3,'SPC Flooring','Supply of SPC flooring.','goods','sq ft',30,CURRENT_TIMESTAMP),
  (31,3,'Vinyl Flooring','Supply of vinyl flooring.','goods','sq ft',31,CURRENT_TIMESTAMP),
  (32,3,'Laminate Flooring','Supply of laminate flooring.','goods','sq ft',32,CURRENT_TIMESTAMP),
  (33,3,'Wooden Flooring','Supply of wooden flooring.','goods','sq ft',33,CURRENT_TIMESTAMP),
  (34,3,'Rubber Flooring','Supply of rubber flooring.','goods','sq ft',34,CURRENT_TIMESTAMP),
  (35,3,'Floor Mats','Supply of floor mats.','goods','piece',35,CURRENT_TIMESTAMP),
  (36,3,'Floor Covering','Supply of floor covering.','goods','sq ft',36,CURRENT_TIMESTAMP),
  (37,3,'Flooring Installation','Flooring installation work.','service','sq ft',37,CURRENT_TIMESTAMP),
  (38,3,'Flooring Repair','Flooring repair work.','service','job',38,CURRENT_TIMESTAMP),
  (39,3,'Flooring Removal','Flooring removal work.','service','sq ft',39,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (4,'Wallpaper',4,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (40,4,'Vinyl Wallpaper','Supply of vinyl wallpaper.','goods','roll',40,CURRENT_TIMESTAMP),
  (41,4,'3D Wallpaper','Supply of 3D wallpaper.','goods','sq ft',41,CURRENT_TIMESTAMP),
  (42,4,'Designer Wallpaper','Supply of designer wallpaper.','goods','roll',42,CURRENT_TIMESTAMP),
  (43,4,'Printed Wallpaper','Supply of printed wallpaper.','goods','roll',43,CURRENT_TIMESTAMP),
  (44,4,'Textured Wallpaper','Supply of textured wallpaper.','goods','roll',44,CURRENT_TIMESTAMP),
  (45,4,'Fabric Wallpaper','Supply of fabric wallpaper.','goods','roll',45,CURRENT_TIMESTAMP),
  (46,4,'Commercial Wallpaper','Supply of commercial wallpaper.','goods','roll',46,CURRENT_TIMESTAMP),
  (47,4,'Residential Wallpaper','Supply of residential wallpaper.','goods','roll',47,CURRENT_TIMESTAMP),
  (48,4,'Wall Panels','Supply of wall panels.','goods','sq ft',48,CURRENT_TIMESTAMP),
  (49,4,'Decorative Wall Panels','Supply of decorative wall panels.','goods','sq ft',49,CURRENT_TIMESTAMP),
  (50,4,'Wall Coverings','Supply of wall coverings.','goods','sq ft',50,CURRENT_TIMESTAMP),
  (51,4,'Wallpaper Installation','Wallpaper installation work.','service','roll',51,CURRENT_TIMESTAMP),
  (52,4,'Wallpaper Removal','Wallpaper removal work.','service','sq ft',52,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (5,'Curtains and Blinds',5,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (53,5,'Roller Blind','Supply of roller blind.','goods','sq ft',53,CURRENT_TIMESTAMP),
  (54,5,'Roller Blind Blackout','Supply of roller blind blackout.','goods','sq ft',54,CURRENT_TIMESTAMP),
  (55,5,'Sunscreen Roller Blind','Supply of sunscreen roller blind.','goods','sq ft',55,CURRENT_TIMESTAMP),
  (56,5,'Vertical Blind','Supply of vertical blind.','goods','sq ft',56,CURRENT_TIMESTAMP),
  (57,5,'Venetian Blind','Supply of venetian blind.','goods','sq ft',57,CURRENT_TIMESTAMP),
  (58,5,'Roman Blind','Supply of roman blind.','goods','sq ft',58,CURRENT_TIMESTAMP),
  (59,5,'Wooden Blind','Supply of wooden blind.','goods','sq ft',59,CURRENT_TIMESTAMP),
  (60,5,'Zebra Blind','Supply of zebra blind.','goods','sq ft',60,CURRENT_TIMESTAMP),
  (61,5,'Motorised Blind','Supply of motorised blind.','goods','sq ft',61,CURRENT_TIMESTAMP),
  (62,5,'Window Curtain Cloth','Supply of window curtain cloth.','goods','metre',62,CURRENT_TIMESTAMP),
  (63,5,'Blackout Curtain','Supply of blackout curtain.','goods','piece',63,CURRENT_TIMESTAMP),
  (64,5,'Sheer Curtain','Supply of sheer curtain.','goods','piece',64,CURRENT_TIMESTAMP),
  (65,5,'Designer Curtain','Supply of designer curtain.','goods','piece',65,CURRENT_TIMESTAMP),
  (66,5,'Curtain Fabric','Supply of curtain fabric.','goods','metre',66,CURRENT_TIMESTAMP),
  (67,5,'Curtain Stitching','Curtain stitching work.','service','piece',67,CURRENT_TIMESTAMP),
  (68,5,'Curtain Track','Supply of curtain track.','goods','running ft',68,CURRENT_TIMESTAMP),
  (69,5,'Curtain Rod','Supply of curtain rod.','goods','piece',69,CURRENT_TIMESTAMP),
  (70,5,'Curtain Accessories','Supply of curtain accessories.','goods','set',70,CURRENT_TIMESTAMP),
  (71,5,'Curtain Installation','Curtain installation work.','service','window',71,CURRENT_TIMESTAMP),
  (72,5,'Blind Installation','Blind installation work.','service','piece',72,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (6,'Sofa and Upholstery',6,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (73,6,'Three-Seater Sofa','Supply of three-seater sofa.','goods','piece',73,CURRENT_TIMESTAMP),
  (74,6,'Two-Seater Sofa','Supply of two-seater sofa.','goods','piece',74,CURRENT_TIMESTAMP),
  (75,6,'Single-Seater Sofa','Supply of single-seater sofa.','goods','piece',75,CURRENT_TIMESTAMP),
  (76,6,'L-Shaped Sofa','Supply of L-shaped sofa.','goods','piece',76,CURRENT_TIMESTAMP),
  (77,6,'Sectional Sofa','Supply of sectional sofa.','goods','set',77,CURRENT_TIMESTAMP),
  (78,6,'Recliner Sofa','Supply of recliner sofa.','goods','piece',78,CURRENT_TIMESTAMP),
  (79,6,'Sofa Set','Supply of sofa set.','goods','set',79,CURRENT_TIMESTAMP),
  (80,6,'Office Sofa','Supply of office sofa.','goods','piece',80,CURRENT_TIMESTAMP),
  (81,6,'Sofa Fabric','Supply of sofa fabric.','goods','metre',81,CURRENT_TIMESTAMP),
  (82,6,'Upholstery Fabric','Supply of upholstery fabric.','goods','metre',82,CURRENT_TIMESTAMP),
  (83,6,'Sofa Cushion','Supply of sofa cushion.','goods','piece',83,CURRENT_TIMESTAMP),
  (84,6,'Cushion Covers','Supply of cushion covers.','goods','piece',84,CURRENT_TIMESTAMP),
  (85,6,'Sofa Repair','Sofa repair work.','service','job',85,CURRENT_TIMESTAMP),
  (86,6,'Sofa Reupholstery','Sofa reupholstery work.','service','job',86,CURRENT_TIMESTAMP),
  (87,6,'Sofa Restoration','Sofa restoration work.','service','job',87,CURRENT_TIMESTAMP),
  (88,6,'Sofa Polishing','Sofa polishing work.','service','job',88,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (7,'Office Furniture',7,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (89,7,'Executive Office Chair','Supply of executive office chair.','goods','piece',89,CURRENT_TIMESTAMP),
  (90,7,'Ergonomic Chair','Supply of ergonomic chair.','goods','piece',90,CURRENT_TIMESTAMP),
  (91,7,'Revolving Chair','Supply of revolving chair.','goods','piece',91,CURRENT_TIMESTAMP),
  (92,7,'Visitor Chair','Supply of visitor chair.','goods','piece',92,CURRENT_TIMESTAMP),
  (93,7,'Conference Chair','Supply of conference chair.','goods','piece',93,CURRENT_TIMESTAMP),
  (94,7,'Office Table','Supply of office table.','goods','piece',94,CURRENT_TIMESTAMP),
  (95,7,'Executive Table','Supply of executive table.','goods','piece',95,CURRENT_TIMESTAMP),
  (96,7,'Computer Table','Supply of computer table.','goods','piece',96,CURRENT_TIMESTAMP),
  (97,7,'Workstation','Supply of workstation.','goods','piece',97,CURRENT_TIMESTAMP),
  (98,7,'Conference Table','Supply of conference table.','goods','piece',98,CURRENT_TIMESTAMP),
  (99,7,'Reception Desk','Supply of reception desk.','goods','piece',99,CURRENT_TIMESTAMP),
  (100,7,'Reception Chair','Supply of reception chair.','goods','piece',100,CURRENT_TIMESTAMP),
  (101,7,'Office Storage Cabinet','Supply of office storage cabinet.','goods','piece',101,CURRENT_TIMESTAMP),
  (102,7,'Filing Cabinet','Supply of filing cabinet.','goods','piece',102,CURRENT_TIMESTAMP),
  (103,7,'Office Partition','Supply of office partition.','goods','sq ft',103,CURRENT_TIMESTAMP),
  (104,7,'Meeting Room Furniture','Supply of meeting room furniture.','goods','set',104,CURRENT_TIMESTAMP),
  (105,7,'Furniture Installation','Furniture installation work.','service','job',105,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (8,'Home Furniture',8,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (106,8,'Bed','Supply of bed.','goods','piece',106,CURRENT_TIMESTAMP),
  (107,8,'Bedside Table','Supply of bedside table.','goods','piece',107,CURRENT_TIMESTAMP),
  (108,8,'Mattress','Supply of mattress.','goods','piece',108,CURRENT_TIMESTAMP),
  (109,8,'Wardrobe','Supply of wardrobe.','goods','piece',109,CURRENT_TIMESTAMP),
  (110,8,'Dressing Table','Supply of dressing table.','goods','piece',110,CURRENT_TIMESTAMP),
  (111,8,'Dining Table','Supply of dining table.','goods','piece',111,CURRENT_TIMESTAMP),
  (112,8,'Dining Chair','Supply of dining chair.','goods','piece',112,CURRENT_TIMESTAMP),
  (113,8,'Coffee Table','Supply of coffee table.','goods','piece',113,CURRENT_TIMESTAMP),
  (114,8,'TV Unit','Supply of TV unit.','goods','piece',114,CURRENT_TIMESTAMP),
  (115,8,'Bookshelf','Supply of bookshelf.','goods','piece',115,CURRENT_TIMESTAMP),
  (116,8,'Storage Cabinet','Supply of storage cabinet.','goods','piece',116,CURRENT_TIMESTAMP),
  (117,8,'Recliner','Supply of recliner.','goods','piece',117,CURRENT_TIMESTAMP),
  (118,8,'Living Room Furniture','Supply of living room furniture.','goods','set',118,CURRENT_TIMESTAMP),
  (119,8,'Bedroom Furniture','Supply of bedroom furniture.','goods','set',119,CURRENT_TIMESTAMP),
  (120,8,'Dining Room Furniture','Supply of dining room furniture.','goods','set',120,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (9,'Cleaning Services',9,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (121,9,'Residential Deep Cleaning','Residential deep cleaning work.','service','sq ft',121,CURRENT_TIMESTAMP),
  (122,9,'Office Deep Cleaning','Office deep cleaning work.','service','sq ft',122,CURRENT_TIMESTAMP),
  (123,9,'Commercial Deep Cleaning','Commercial deep cleaning work.','service','sq ft',123,CURRENT_TIMESTAMP),
  (124,9,'Carpet Cleaning','Carpet cleaning work.','service','sq ft',124,CURRENT_TIMESTAMP),
  (125,9,'Sofa Cleaning','Sofa cleaning work.','service','seat',125,CURRENT_TIMESTAMP),
  (126,9,'Mattress Cleaning','Mattress cleaning work.','service','piece',126,CURRENT_TIMESTAMP),
  (127,9,'Chair Cleaning','Chair cleaning work.','service','piece',127,CURRENT_TIMESTAMP),
  (128,9,'Curtain Cleaning','Curtain cleaning work.','service','piece',128,CURRENT_TIMESTAMP),
  (129,9,'Floor Cleaning','Floor cleaning work.','service','sq ft',129,CURRENT_TIMESTAMP),
  (130,9,'Tile Cleaning','Tile cleaning work.','service','sq ft',130,CURRENT_TIMESTAMP),
  (131,9,'Upholstery Cleaning','Upholstery cleaning work.','service','piece',131,CURRENT_TIMESTAMP),
  (132,9,'Move-In Cleaning','Move-in cleaning work.','service','job',132,CURRENT_TIMESTAMP),
  (133,9,'Move-Out Cleaning','Move-out cleaning work.','service','job',133,CURRENT_TIMESTAMP),
  (134,9,'Post-Construction Cleaning','Post-construction cleaning work.','service','sq ft',134,CURRENT_TIMESTAMP),
  (135,9,'Regular Maintenance Cleaning','Regular maintenance cleaning work.','service','month',135,CURRENT_TIMESTAMP);
INSERT INTO "QuoteGroup" ("id","name","sortOrder","updatedAt") VALUES (10,'Installation, Repair and Maintenance',10,CURRENT_TIMESTAMP);
INSERT INTO "QuoteCatalogItem" ("id","groupId","name","description","kind","unit","sortOrder","updatedAt") VALUES
  (136,10,'Carpet Installation','Carpet installation work.','service','sq ft',136,CURRENT_TIMESTAMP),
  (137,10,'Carpet Removal','Carpet removal work.','service','sq ft',137,CURRENT_TIMESTAMP),
  (138,10,'Carpet Repair','Carpet repair work.','service','job',138,CURRENT_TIMESTAMP),
  (139,10,'Carpet Replacement','Carpet replacement work.','service','sq ft',139,CURRENT_TIMESTAMP),
  (140,10,'Artificial Grass Installation','Artificial grass installation work.','service','sq ft',140,CURRENT_TIMESTAMP),
  (141,10,'Flooring Installation','Flooring installation work.','service','sq ft',141,CURRENT_TIMESTAMP),
  (142,10,'Wallpaper Installation','Wallpaper installation work.','service','roll',142,CURRENT_TIMESTAMP),
  (143,10,'Curtain Installation','Curtain installation work.','service','window',143,CURRENT_TIMESTAMP),
  (144,10,'Blind Installation','Blind installation work.','service','piece',144,CURRENT_TIMESTAMP),
  (145,10,'Curtain Track Installation','Curtain track installation work.','service','piece',145,CURRENT_TIMESTAMP),
  (146,10,'Sofa Repair','Sofa repair work.','service','job',146,CURRENT_TIMESTAMP),
  (147,10,'Furniture Repair','Furniture repair work.','service','job',147,CURRENT_TIMESTAMP),
  (148,10,'Furniture Assembly','Furniture assembly work.','service','job',148,CURRENT_TIMESTAMP),
  (149,10,'Furniture Polishing','Furniture polishing work.','service','job',149,CURRENT_TIMESTAMP),
  (150,10,'Furniture Restoration','Furniture restoration work.','service','job',150,CURRENT_TIMESTAMP),
  (151,10,'Office Furniture Maintenance','Office furniture maintenance work.','service','job',151,CURRENT_TIMESTAMP),
  (152,10,'Annual Maintenance Contract','','service','year',152,CURRENT_TIMESTAMP),
  (153,10,'Labour Charges','','service','job',153,CURRENT_TIMESTAMP),
  (154,10,'Transportation Charges','','service','job',154,CURRENT_TIMESTAMP),
  (155,10,'Site Visit Charges','','service','visit',155,CURRENT_TIMESTAMP),
  (156,10,'Other Services','','service','job',156,CURRENT_TIMESTAMP);

-- One starting template for each ready-made subject.
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Carpet with installation','{"subject":"Quotation for Supply of Carpet with Installation","items":[{"key":"t0","catalogItemId":2,"groupName":"Carpets","name":"Wall-to-Wall Carpet","description":"Supply of wall-to-wall carpet.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":15,"groupName":"Carpets","name":"Carpet Underlay","description":"Supply of carpet underlay.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":136,"groupName":"Installation, Repair and Maintenance","name":"Carpet Installation","description":"Carpet installation work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',1,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Roller blind and curtain','{"subject":"Quotation for Supply of Roller Blind and Curtain","items":[{"key":"t0","catalogItemId":53,"groupName":"Curtains and Blinds","name":"Roller Blind","description":"Supply of roller blind.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":62,"groupName":"Curtains and Blinds","name":"Window Curtain Cloth","description":"Supply of window curtain cloth.","kind":"goods","hsnSac":"","unit":"metre","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":67,"groupName":"Curtains and Blinds","name":"Curtain Stitching","description":"Curtain stitching work.","kind":"service","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t3","catalogItemId":68,"groupName":"Curtains and Blinds","name":"Curtain Track","description":"Supply of curtain track.","kind":"goods","hsnSac":"","unit":"running ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',2,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Artificial grass','{"subject":"Quotation for Artificial Grass Supply and Installation","items":[{"key":"t0","catalogItemId":19,"groupName":"Artificial Grass","name":"Artificial Grass","description":"Supply of artificial grass.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":140,"groupName":"Installation, Repair and Maintenance","name":"Artificial Grass Installation","description":"Artificial grass installation work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',3,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Wallpaper','{"subject":"Quotation for Wallpaper Supply and Installation","items":[{"key":"t0","catalogItemId":42,"groupName":"Wallpaper","name":"Designer Wallpaper","description":"Supply of designer wallpaper.","kind":"goods","hsnSac":"","unit":"roll","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":51,"groupName":"Wallpaper","name":"Wallpaper Installation","description":"Wallpaper installation work.","kind":"service","hsnSac":"","unit":"roll","quantity":"1","rate":"","discount":"","gstRate":""}]}',4,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Office furniture','{"subject":"Quotation for Office Furniture","items":[{"key":"t0","catalogItemId":89,"groupName":"Office Furniture","name":"Executive Office Chair","description":"Supply of executive office chair.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":97,"groupName":"Office Furniture","name":"Workstation","description":"Supply of workstation.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":105,"groupName":"Office Furniture","name":"Furniture Installation","description":"Furniture installation work.","kind":"service","hsnSac":"","unit":"job","quantity":"1","rate":"","discount":"","gstRate":""}]}',5,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Home furniture','{"subject":"Quotation for Home Furniture","items":[{"key":"t0","catalogItemId":106,"groupName":"Home Furniture","name":"Bed","description":"Supply of bed.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":109,"groupName":"Home Furniture","name":"Wardrobe","description":"Supply of wardrobe.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t2","catalogItemId":111,"groupName":"Home Furniture","name":"Dining Table","description":"Supply of dining table.","kind":"goods","hsnSac":"","unit":"piece","quantity":"1","rate":"","discount":"","gstRate":""}]}',6,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Deep cleaning','{"subject":"Quotation for Deep Cleaning Services","items":[{"key":"t0","catalogItemId":121,"groupName":"Cleaning Services","name":"Residential Deep Cleaning","description":"Residential deep cleaning work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',7,CURRENT_TIMESTAMP);
INSERT INTO "SalesQuotationTemplate" ("name","data","sortOrder","updatedAt") VALUES ('Flooring work','{"subject":"Quotation for Flooring Work","items":[{"key":"t0","catalogItemId":30,"groupName":"Flooring","name":"SPC Flooring","description":"Supply of SPC flooring.","kind":"goods","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""},{"key":"t1","catalogItemId":37,"groupName":"Flooring","name":"Flooring Installation","description":"Flooring installation work.","kind":"service","hsnSac":"","unit":"sq ft","quantity":"1","rate":"","discount":"","gstRate":""}]}',8,CURRENT_TIMESTAMP);

-- The lists above were added with fixed numbers; new rows continue after them.
SELECT setval(pg_get_serial_sequence('"QuoteGroup"','id'), (SELECT MAX("id") FROM "QuoteGroup"));
SELECT setval(pg_get_serial_sequence('"QuoteCatalogItem"','id'), (SELECT MAX("id") FROM "QuoteCatalogItem"));
