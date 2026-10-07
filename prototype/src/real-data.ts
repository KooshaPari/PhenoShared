/**
 * Source-backed prototype seed data.
 *
 * Nothing in this file is invented merchant inventory. Values are either:
 *  - founder-supplied Basket V1.2 baseline facts dated 2026-10-04, or
 *  - official retailer-page facts reviewed on 2026-10-05.
 *
 * Runtime /api/source and /api/resolve endpoints re-fetch supported official pages
 * only after explicit enabled/reviewed-host configuration; deployment alone does not enable them. A failed refresh must never mutate a
 * last-known source observation into a fresh one.
 */
export const SOURCE_REVIEW_DATE='2026-10-05';

export interface RetailSource {
  id:string; name:string; initials:string; domains:string[]; family:'F7'|'FS2';
  followed:boolean; member:boolean; card?:string; homepage:string;
}

export const RETAIL_SOURCES:RetailSource[]=[
  {id:'meshki',name:'MESHKI',initials:'M',domains:['meshki.us'],family:'F7',followed:false,member:false,homepage:'https://www.meshki.us/'},
  {id:'alo',name:'Alo Yoga',initials:'A',domains:['aloyoga.com'],family:'F7',followed:false,member:false,homepage:'https://www.aloyoga.com/'},
  {id:'vuori',name:'Vuori',initials:'V',domains:['vuoriclothing.com'],family:'F7',followed:false,member:false,homepage:'https://vuoriclothing.com/'},
  {id:'sephora',name:'Sephora',initials:'S',domains:['sephora.com'],family:'F7',followed:false,member:false,homepage:'https://www.sephora.com/'},
  {id:'banana',name:'Banana Republic',initials:'BR',domains:['bananarepublic.gap.com'],family:'F7',followed:false,member:false,homepage:'https://bananarepublic.gap.com/'},
  {id:'bloom',name:'Bloomingdale\'s',initials:'B',domains:['bloomingdales.com'],family:'F7',followed:false,member:false,homepage:'https://www.bloomingdales.com/'},
  {id:'nordstrom',name:'Nordstrom',initials:'N',domains:['nordstrom.com'],family:'F7',followed:false,member:false,homepage:'https://www.nordstrom.com/'},
  {id:'skims',name:'SKIMS',initials:'SK',domains:['skims.com'],family:'FS2',followed:false,member:false,homepage:'https://skims.com/'},
  {id:'schutz',name:'Schutz',initials:'SC',domains:['schutz-shoes.com'],family:'FS2',followed:false,member:false,homepage:'https://schutz-shoes.com/'}
];

export interface ProductSeed {
 id:string; retailerId:string; retailer:string; title:string; variant:string; price:number; currency:'USD';
 stock:'in_stock'|'out_of_stock'|'unknown'; observedAt:string; url:string; sourceClass:'founder_prd'|'official_page';
 sourceNote:string; imageUrl:string; imageSource:string; liveSourceId:string; currentEvidence:string;
}

export const PRODUCT_SEEDS:ProductSeed[]=[
 {
  id:'skims-cotton-jersey-ls-soot-s',retailerId:'skims',retailer:'SKIMS',
  title:'Cotton Jersey Long Sleeve T-Shirt',variant:'Soot · S',price:5800,currency:'USD',stock:'in_stock',
  observedAt:'2026-10-04T19:00:00.000Z',
  url:'https://skims.com/products/cotton-jersey-long-sleeve-t-shirt-soot',sourceClass:'founder_prd',
  sourceNote:'Basket V1.2 founder baseline: $58, Soot, size S, in stock on Oct 4, 2026. The official US product result also lists $58 and the S size option; a generic source response does not certify selected-size inventory.',
  imageUrl:'https://skims.imgix.net/s/files/1/0259/5448/4284/files/AP-TSH-0647-SOT-LB-SKIMS-LOUNGEWEAR_0125-FR.webp?auto=format%2Ccompress&h=1200&q=75&v=1783027687&w=900',
  imageSource:'SKIMS product CDN',liveSourceId:'skims-shirt',currentEvidence:'Founder baseline; official product page URL retained.'
 },
 {
  id:'schutz-scarlett-black-8',retailerId:'schutz',retailer:'Schutz',
  title:'Scarlett Sling Mid Sandal',variant:'Black · US 8',price:15800,currency:'USD',stock:'out_of_stock',
  observedAt:'2026-10-05T16:00:00.000Z',
  url:'https://schutz-shoes.com/products/scarlett-sling-mid-patent-leather-sandal-p24-heel-height-mid-s2211800020005',sourceClass:'official_page',
  sourceNote:'Official Schutz page reviewed Oct 5, 2026: $158, Black, product page reports Sold out and lists US size 8 among size options. Basket still treats exact-size availability as source context, not an inference from the option list.',
  imageUrl:'https://schutz-shoes.com/cdn/shop/files/S2211800020005_01_4c9b3722-fb7a-4371-95dc-6037dc4c4112.jpg?v=1729790449',
  imageSource:'Schutz product CDN',liveSourceId:'schutz-scarlett',currentEvidence:'Official product page reviewed 2026-10-05.'
 },
 {
  id:'nordstrom-schutz-scarlett-black-8',retailerId:'nordstrom',retailer:'Nordstrom',
  title:'Schutz Scarlett Mid Slingback Sandal',variant:'Black · US 8',price:15800,currency:'USD',stock:'in_stock',
  observedAt:'2026-10-04T19:00:00.000Z',
  url:'https://www.nordstrom.com/s/scarlett-mid-slingback-sandal-women/8349484?color=001&fashioncolor=Black',sourceClass:'founder_prd',
  sourceNote:'Basket V1.2 founder baseline: Nordstrom had the Black size 8 at $158 on Oct 4, 2026. The official Nordstrom listing reviewed in current search still shows $158 and Black as a color option; exact size-8 availability requires live revalidation.',
  imageUrl:'https://schutz-shoes.com/cdn/shop/files/S2211800020005_01_4c9b3722-fb7a-4371-95dc-6037dc4c4112.jpg?v=1729790449',
  imageSource:'Manufacturer product image (Schutz)',liveSourceId:'nordstrom-scarlett',currentEvidence:'Founder variant baseline + current official listing evidence.'
 }
];

export interface SaleSeed {
 id:string; retailerId:string; title:string; subtitle:string; terms:string; starts:string; ends:string|null; region:string;
 sourceUrl:string; sourceLabel:string; checkedAt:string;
}

export const SALE_SEEDS:SaleSeed[]=[
 {
  id:'bloom-friends-family-2026-10',retailerId:'bloom',title:'Friends & Family',subtitle:'25% off a large selection + free shipping',
  terms:'Official Bloomingdale\'s promotion page: 25% off qualifying Friends & Family items; 20% off select Designer Fine Jewelry, Cookware and Gadgets. Free standard shipping with no minimum during the event. Exclusions apply.',
  starts:'2026-09-22',ends:'2026-10-05',region:'US',sourceUrl:'https://www.bloomingdales.com/shop/coupons-sales-promotions?tagid=2665447_08_03',sourceLabel:'Bloomingdale\'s official Sales & Promotions',checkedAt:'2026-10-05'
 },
 {
  id:'sephora-point-multiplier-2026-10',retailerId:'sephora',title:'Point Multiplier Event',subtitle:'Beauty Insider multipliers through Oct 7',
  terms:'Official Sephora event page: use public code SAYPOINTS. Insider earns 2x, VIB 3x, Rouge 4x points; Sephora Collection earns 5x for Beauty Insiders during the event. Eligibility and terms apply.',
  starts:'2026-10-01',ends:'2026-10-07',region:'US',sourceUrl:'https://www.sephora.com/beauty/point-multiplier-event',sourceLabel:'Sephora official Point Multiplier Event',checkedAt:'2026-10-05'
 },
 {
  id:'nordstrom-clearance-2026-10',retailerId:'nordstrom',title:'Extra 20% Off Clearance',subtitle:'Select women\'s clearance clothing and shoes',
  terms:'Official Nordstrom terms: extra 20% off qualifying select women\'s clearance clothing and shoes, excluding full-price and designer clearance. Offer runs Oct 1, 9pm PT through Oct 5, 11:59pm PT; terms and exclusions apply.',
  starts:'2026-10-01',ends:'2026-10-05',region:'US',sourceUrl:'https://www.nordstrom.com/browse/customer-service/policy/promo-terms-conditions',sourceLabel:'Nordstrom official Promotion Terms & Conditions',checkedAt:'2026-10-05'
 }
];

// Private founder wallet values and redeemable codes are not included in deployed seeds.
