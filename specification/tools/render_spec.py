#!/usr/bin/env python3
"""Render the controlled Markdown/register baseline to a searchable specification PDF."""
from __future__ import annotations
from pathlib import Path
import argparse,json,re,html,math
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import BaseDocTemplate,PageTemplate,Frame,Paragraph,Spacer,PageBreak,Table,TableStyle,Preformatted,KeepTogether,NextPageTemplate,CondPageBreak
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.graphics.shapes import Drawing,Rect,Line,String,Polygon
from reportlab.lib.utils import simpleSplit

ROOT=Path(__file__).resolve().parents[1]
PAGE_W,PAGE_H=A4; M=48; WIDTH=PAGE_W-2*M
NAVY=colors.HexColor('#243746');BLUE=colors.HexColor('#326AC5');TEAL=colors.HexColor('#267875')
TEXT=colors.HexColor('#263642');MUTED=colors.HexColor('#667680');LINE=colors.HexColor('#D7E0E5')
PALE=colors.HexColor('#F1F5F8');PALE_BLUE=colors.HexColor('#EDF3FD');WHITE=colors.white

def font_setup():
 candidates=[('/usr/share/fonts/truetype/lato','Lato-Regular.ttf','Lato-Bold.ttf','Lato-Italic.ttf'),('/usr/share/fonts/truetype/dejavu','DejaVuSans.ttf','DejaVuSans-Bold.ttf','DejaVuSans-Oblique.ttf')]
 for folder,a,b,c in candidates:
  if (Path(folder)/a).exists():
   for name,file in [('Body',a),('BodyBold',b),('BodyItalic',c)]:pdfmetrics.registerFont(TTFont(name,str(Path(folder)/file)))
   pdfmetrics.registerFontFamily('Body',normal='Body',bold='BodyBold',italic='BodyItalic',boldItalic='BodyBold');return
 raise RuntimeError('Install a system Lato or DejaVu Sans font family. No font files are bundled.')
font_setup()
styles={
 'p':ParagraphStyle('p',fontName='Body',fontSize=10,leading=14.1,textColor=TEXT,spaceAfter=7.2,allowWidows=0,allowOrphans=0),
 'h1':ParagraphStyle('h1',fontName='BodyBold',fontSize=20,leading=25,textColor=NAVY,spaceBefore=0,spaceAfter=14,keepWithNext=True),
 'h2':ParagraphStyle('h2',fontName='BodyBold',fontSize=12.2,leading=16,textColor=NAVY,spaceBefore=13,spaceAfter=7,keepWithNext=True),
 'h3':ParagraphStyle('h3',fontName='BodyBold',fontSize=10.3,leading=14,textColor=NAVY,spaceBefore=10,spaceAfter=6,keepWithNext=True),
 'cell':ParagraphStyle('cell',fontName='Body',fontSize=8.8,leading=11.6,textColor=TEXT,spaceAfter=0,splitLongWords=True),
 'cellsmall':ParagraphStyle('cellsmall',fontName='Body',fontSize=8.4,leading=11,textColor=TEXT,spaceAfter=0,splitLongWords=True),
 'th':ParagraphStyle('th',fontName='BodyBold',fontSize=8.8,leading=11.4,textColor=WHITE,spaceAfter=0),
 'note':ParagraphStyle('note',fontName='Body',fontSize=8.7,leading=11.8,textColor=MUTED,spaceAfter=8),
 'caption':ParagraphStyle('caption',fontName='BodyItalic',fontSize=8.6,leading=11.5,textColor=MUTED,spaceBefore=5,spaceAfter=12),
 'code':ParagraphStyle('code',fontName='Courier',fontSize=8.1,leading=10.5,textColor=NAVY,backColor=PALE,borderPadding=9,spaceBefore=5,spaceAfter=12),
 'title':ParagraphStyle('title',fontName='BodyBold',fontSize=36,leading=41,textColor=NAVY,spaceAfter=12),
 'subtitle':ParagraphStyle('subtitle',fontName='Body',fontSize=20,leading=27,textColor=NAVY,spaceAfter=16),
 'label':ParagraphStyle('label',fontName='BodyBold',fontSize=9.2,leading=12,textColor=TEAL,spaceAfter=12),
 'bullet':ParagraphStyle('bullet',fontName='Body',fontSize=10,leading=14.1,textColor=TEXT,leftIndent=12,firstLineIndent=-10,spaceAfter=4),
}

def source_ids(raw):
 result=[]
 for part in re.split(r',\s*',raw):
  m=re.fullmatch(r'([SI])(\d{2})[–-](?:[SI])?(\d{2})',part)
  if m:result.extend(f'{m[1]}{i:02}' for i in range(int(m[2]),int(m[3])+1))
  elif re.fullmatch(r'[SI]\d{2}',part):result.append(part)
 return result

def fmt(s):
 s=html.escape(str(s),quote=False)
 s=re.sub(r'\*\*(.*?)\*\*',r'<b>\1</b>',s)
 s=re.sub(r'`([^`]+)`',r'<font name="Courier" size="8.7">\1</font>',s)
 def cite(m):
  text=m.group(1)
  return '['+re.sub(r'\b([SI]\d{2})\b',lambda x:f'<link href="#src_{x[1]}" color="#326AC5">{x[1]}</link>',text)+']'
 s=re.sub(r'\[([SI]\d{2}[^\]\n]{0,100})\]',cite,s)
 return s

def para(s,style='p'):return Paragraph(fmt(s),styles[style])
def linkids(ids,prefix=''):
 return ', '.join(f'<link href="#{prefix}{i}" color="#326AC5">{i}</link>' for i in ids)

def table(rows,ratios=None,small=False):
 n=len(rows[0]); ratios=ratios or ({2:[.25,.75],3:[.22,.4,.38],4:[.2,.27,.28,.25],5:[.15,.22,.21,.21,.21]}.get(n,[1/n]*n))
 cellstyle=styles['cellsmall' if small else 'cell']
 cells=[]
 for i,row in enumerate(rows):
  cells.append([c if isinstance(c,Paragraph) else Paragraph(fmt(c),styles['th'] if i==0 else cellstyle) for c in row])
 t=Table(cells,colWidths=[WIDTH*r/sum(ratios) for r in ratios],repeatRows=1,hAlign='LEFT')
 t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),('LINEBELOW',(0,0),(-1,0),.5,NAVY),('LINEBELOW',(0,1),(-1,-1),.35,LINE),('ROWBACKGROUNDS',(0,1),(-1,-1),[WHITE,PALE])]))
 return t

# Vector drawing helpers; all labels remain PDF text rather than raster artwork.
def txt(d,x,y,text,size=8.6,font='Body',color=TEXT):d.add(String(x,y,text,fontName=font,fontSize=size,fillColor=color))
def box(d,x,y,w,h,title,body='',fill=PALE,accent=False):
 d.add(Rect(x,y,w,h,rx=5,ry=5,fillColor=fill,strokeColor=BLUE if accent else LINE,strokeWidth=.9))
 yy=y+h-16
 for l in simpleSplit(title,'BodyBold',9.5,w-16):txt(d,x+8,yy,l,9.5,'BodyBold',NAVY);yy-=12
 if body:
  yy-=3
  for line in body.split('\n'):
   for l in simpleSplit(line,'Body',8.3,w-16):txt(d,x+8,yy,l,8.3);yy-=10.5
  if yy+10.5 < y+4:raise ValueError(f'Diagram box overflow: {title} at {yy} < {y}')
def arrow(d,x1,y1,x2,y2,color=BLUE):
 d.add(Line(x1,y1,x2,y2,strokeColor=color,strokeWidth=1.1))
 ang=math.atan2(y2-y1,x2-x1);sz=5
 pts=[x2,y2,x2-sz*math.cos(ang-.45),y2-sz*math.sin(ang-.45),x2-sz*math.cos(ang+.45),y2-sz*math.sin(ang+.45)]
 d.add(Polygon(pts,fillColor=color,strokeColor=color,strokeWidth=.5))
def patharrow(d,pts):
 for (x1,y1),(x2,y2) in zip(pts[:-2],pts[1:-1]):d.add(Line(x1,y1,x2,y2,strokeColor=BLUE,strokeWidth=1.1))
 arrow(d,*pts[-2],*pts[-1])
def scaled(d):
 if d.width!=WIDTH:
  f=WIDTH/d.width;d.scale(f,f);d.width=WIDTH;d.height*=f
 return d

def diagram(name):
 w=500
 if name=='release_layers':
  d=Drawing(w,247)
  box(d,0,165,500,73,'FULL VENTURE / SYSTEM TARGET','Category-extensible commerce information + private shopping workspace\nAffiliate operations + personal value + qualified later execution',PALE_BLUE,True)
  box(d,0,63,155,84,'V1','Wishlist + Brand Watch\nManual Wallet + reminders\nRetailer-local history')
  box(d,173,63,155,84,'V2','Cross-retailer identity\nCommon route / quote engine\nBest Price + Genie')
  box(d,346,63,154,84,'V3 / extensions','V3: connected card value\nExecution, forecasts, sharing:\nseparately qualified scope')
  txt(d,0,34,'QUALIFICATION IS INDEPENDENT OF RELEASE',8.8,'BodyBold',TEAL)
  txt(d,0,16,'Q0 offline · F7 founders · FS2 seeds · Q5 + Q10 generalization · Q-IDENTITY · Q-AI',8.5)
  cap='Figure 1A. Full scope, product release and qualification are independent dimensions. No pilot result automatically enables a release capability.'
 elif name=='v1_ui':
  d=Drawing(w,264)
  d.add(Rect(0,0,500,264,rx=6,ry=6,fillColor=WHITE,strokeColor=LINE))
  d.add(Rect(0,238,500,26,fillColor=PALE,strokeColor=LINE))
  txt(d,12,247,'BASKET     WISHLIST     BRAND WATCH     WALLET',9,'BodyBold')
  box(d,12,89,284,133,'Saved item · sample style','Retailer A · selected size S · black\n$119.00 · verified 6 hours ago\nAny verified drop · in stock\nView history / edit / shop with disclosure',PALE_BLUE)
  box(d,309,150,179,72,'Wallet · manual record','$40 promotional credit\nExpiry supplied by shopper\nTerms not yet verified')
  box(d,309,64,179,72,'Brand Watch','Retailer B · named sale\nVerified source and exclusions\nIncluded in daily digest')
  txt(d,12,44,'Capture remains available when tracking fails; the card shows the actual support state.',8.4)
  txt(d,12,24,'No V1 global search, Best Price, Genie, account connection or automatic checkout.',8.4,'BodyBold',TEAL)
  cap='Figure 2A. V1 information hierarchy using synthetic examples. These are wireframes, not functioning or live-priced screens.'
 elif name=='identity_bridge':
  d=Drawing(w,269)
  box(d,0,168,230,88,'V1 · retailer A','Local product / exact variant\nOwn URL and observations\nStable saved-watch references')
  box(d,270,168,230,88,'V1 · retailer B','Separate local product / variant\nOwn URL and observations\nSame GTIN does not merge V1 rows')
  box(d,72,54,356,89,'V2 sidecar · separately activated','Candidate assertions -> contradiction checks -> accepted assignment\nCanonical model / variant links are versioned and reversible\nLocal observations and user intent remain unchanged',PALE_BLUE,True)
  arrow(d,115,168,166,143);arrow(d,385,168,334,143)
  txt(d,0,20,'A V2 bridge is additive. It is not a hidden V1 matching requirement or a history rewrite.',8.7,'BodyBold',TEAL)
  cap='Figure 3A. Retailer-local V1 identity is preserved. Cross-retailer assignments exist only in separately qualified V2 storage and services.'
 elif name=='business':
  d=Drawing(w,265)
  box(d,0,133,140,105,'Shopper','Intent and preferences\nPrivate workspace\nExplicit authority')
  box(d,168,133,164,105,'Basket','Commerce information\nPersonal workspace\nReferral operations\nQualified execution',PALE_BLUE,True)
  box(d,360,133,140,105,'Merchant / seller','Offer and terms\nCheckout / fulfillment\nOrder and return evidence')
  arrow(d,140,183,168,183);arrow(d,332,183,360,183)
  box(d,0,22,150,70,'External assistant','Scoped commerce tools\nUser-side inference')
  box(d,350,22,150,70,'Affiliate network','Program rules\nConversion and settlement')
  arrow(d,150,57,205,133);arrow(d,397,133,397,92);arrow(d,350,57,295,133)
  cap='Figure 1. Business interfaces. Purchase execution is an independently qualified service, not an automatic consequence of referral monetization.'
 elif name=='product_ui':
  d=Drawing(w,325);d.add(Rect(0,0,500,325,rx=6,ry=6,fillColor=WHITE,strokeColor=LINE))
  d.add(Rect(0,299,500,26,fillColor=PALE,strokeColor=LINE));txt(d,12,309,'HOME    SEARCH    SAVED    PROJECTS    CHANGES    PURCHASES',8.3,'BodyBold')
  txt(d,14,274,'Aster Audio A1',16,'BodyBold',NAVY);txt(d,14,254,'Blue · US configuration · single unit · new',9.8)
  txt(d,14,235,'Exact variant selected   |   Change variant   |   Save to project',8.8,'Body',TEAL)
  d.add(Line(12,221,488,221,strokeColor=LINE))
  cols=[14,175,277,385];titles=['Seller / condition','Cash due','Later benefit','Evidence']
  for x,t in zip(cols,titles):txt(d,x,202,t,9,'BodyBold')
  rows=[('Seller B · new','$121.80','$5 conditional','Quoted / current'),('Seller A · new','$125.45','None verified','Quoted / current'),('Seller C · new','Unknown','Unknown','Shipping/tax missing')]
  for i,row in enumerate(rows):
   y=179-i*29
   for x,t in zip(cols,row):
    if x==385:
     for j,l in enumerate(simpleSplit(t,'Body',8.2,100)):txt(d,x,y-j*9.4,l,8.2)
    else:txt(d,x,y,t,9 if x<385 else 8.2)
   d.add(Line(12,y-11,488,y-11,strokeColor=LINE,strokeWidth=.5))
  box(d,12,47,230,48,'Watch this exact variant','Cash due at or below $120 · valid sellers',PALE_BLUE)
  box(d,258,47,230,48,'Offer detail / merchant handoff','Review cost components and disclosure',PALE)
  txt(d,14,22,'Incomplete totals are not ranked as verified delivered prices.',8.8,'BodyItalic',MUTED)
  cap='Figure 2. V2/target product-page structure with synthetic prices and sellers. This is a wireframe, not a live product screen or measured market data.'
 elif name=='identity':
  d=Drawing(w,325)
  box(d,174,272,152,43,'Product line','Optional family navigation')
  box(d,174,205,152,43,'Product model','Generation / model identity')
  arrow(d,250,272,250,248)
  for x,t,b in [(0,'Variant A','Blue / US / single'),(174,'Variant B','Black / US / single'),(348,'Variant C','Blue / EU / single')]:
   box(d,x,126,152,54,t,b,PALE_BLUE)
  patharrow(d,[(250,205),(250,193),(76,193),(76,180)])
  arrow(d,250,205,250,180);patharrow(d,[(250,205),(250,193),(424,193),(424,180)])
  box(d,0,28,152,59,'Seller offer 1','Listing + price context\nObservation history')
  box(d,174,28,152,59,'Seller offer 2','Same exact Variant A\nIndependent refresh')
  arrow(d,76,126,76,87);patharrow(d,[(76,126),(76,106),(250,106),(250,87)])
  box(d,348,28,152,59,'Bundle / related item','Typed contains / substitute\nNot an automatic merge')
  txt(d,0,4,'A tree is a view. Typed relations and versioned assignments preserve meaning.',8.5,'BodyItalic',MUTED)
  cap='Figure 3. Canonical identity separates navigation, exact sellable configuration, seller offers and related products. The example has no implied real-world identifiers.'
 elif name=='acquisition':
  d=Drawing(w,247);xs=[0,130,260,390]
  top=[('1  Receive','Preserve user intent'),('2  Validate','URL + destination'),('3  Authorize','Policy + capability'),('4  Plan','Budget + work key')]
  bot=[('8  Publish','Rights-cleared views'),('7  Resolve','Identity + conflicts'),('6  Extract','Fields + provenance'),('5  Acquire','Bounded source call')]
  for x,(t,b) in zip(xs,top):box(d,x,167,110,61,t,b)
  for x,(t,b) in zip(xs,bot):box(d,x,79,110,61,t,b,PALE_BLUE)
  for x in xs[:-1]:arrow(d,x+110,197,x+130,197)
  arrow(d,445,167,445,140)
  for x in xs[1:]:arrow(d,x,109,x-20,109)
  box(d,0,0,500,49,'Explicit side states','NEEDS_INPUT · POLICY_BLOCKED · SOURCE_BLOCKED · FAILED · PARTIAL · CANCELED')
  cap='Figure 4. Acquisition stages have separate entry checks and receipts. Acceptance of an intake is not completion of catalog indexing.'
 elif name=='deployment':
  d=Drawing(w,342)
  box(d,0,291,500,43,'Clients','Web/PWA · extension · mobile · authorized external assistants',PALE_BLUE)
  box(d,0,226,500,43,'API / authentication / command handlers','Typed requests · resource ownership · policy · state version · idempotency')
  arrow(d,250,291,250,269)
  mods=[('Catalog / search','Identity + retrieval'),('Pricing / workspace','Quotes + private intent'),('Monitoring / commerce','Episodes + referrals')]
  for x,(t,b) in zip([0,170,340],mods):box(d,x,139,160,62,t,b)
  for x in [80,250,420]:arrow(d,x,226,x,201)
  box(d,0,62,242,52,'PostgreSQL','Authoritative state + jobs + outbox',PALE_BLUE)
  box(d,258,62,242,52,'Evidence / secrets','Policy-scoped objects; separate vaults',PALE_BLUE)
  for x in [80,250,420]:d.add(Line(x,139,x,126,strokeColor=BLUE))
  d.add(Line(80,126,420,126,strokeColor=BLUE));arrow(d,120,126,120,114);arrow(d,380,126,380,114)
  box(d,0,0,500,40,'Isolated workers and adapters','Feed / HTTP / browser · notification · model evaluation · later merchant execution')
  arrow(d,120,62,120,40);arrow(d,380,62,380,40)
  cap='Figure 5. Reference deployment: a modular application, transactional state and isolated workers. Source and payment access is mediated by capability-specific adapters.'
 elif name=='purchase':
  d=Drawing(w,296);xs=[0,175,350]
  for x,t,b in [(0,'Prepare','Exact cart / context'),(175,'Quote','Evidence + expiry'),(350,'Approve','Scope + amount cap')]:box(d,x,226,150,59,t,b)
  arrow(d,150,255,175,255);arrow(d,325,255,350,255)
  for x,t,b in [(350,'Reserve','Atomic spend limit'),(175,'Submit','Unique operation'),(0,'Confirm','Merchant order evidence')]:box(d,x,137,150,59,t,b,PALE_BLUE)
  arrow(d,425,226,425,196);arrow(d,350,166,325,166);arrow(d,175,166,150,166)
  box(d,175,40,150,63,'Outcome unknown','Freeze intent and spend\nDo not blindly retry')
  box(d,350,40,150,63,'Reconcile','Merchant + payment\nThen resolve state')
  arrow(d,250,137,250,103);arrow(d,325,71,350,71)
  txt(d,0,71,'Confirmed order changes',8.7,'BodyBold');txt(d,0,57,'use separate cancellation',8.3);txt(d,0,44,'or return operations.',8.3)
  txt(d,0,11,'Reconciliation is a required transition, not an agent assertion that nothing happened.',8.5,'BodyItalic',MUTED)
  cap='Figure 6. Purchase control path. Planning, approval, budget reservation, submission and confirmation are different events. Unknown outcomes cannot return directly to submission.'
 elif name=='work':
  d=Drawing(w,234)
  box(d,0,129,155,93,'V1 foundation','B01-B06\nScope / auth / local identity\nCapture / adapters / scheduler')
  box(d,173,129,155,93,'V1 usable loops','B07-B12\nAlerts / Wallet / Brand Watch\nExtension / ledger / operations')
  box(d,346,129,154,93,'V1 qualification','B13-B14\nIndependent hardening\nTen-shopper beta')
  arrow(d,155,175,173,175);arrow(d,328,175,346,175)
  box(d,0,23,238,77,'Separate Q track · B15','Five curated + ten unseen stores\nFirst-pass outcomes and repair cost\nNo automatic V1 feature activation')
  box(d,262,23,238,77,'Target inventory · W01-W36','B16 prepares the V2 bridge\nFuture capabilities retain separate gates\nW and B estimates overlap: do not add')
  cap='Figure 7. V1 implementation slices run alongside qualification and target design. The recorded dependency graph controls actual readiness.'


 elif name=='decision_compression':
  d=Drawing(w,250)
  box(d,0,159,105,62,'Shopping mission','Need / exact item\nconstraints / deadline',PALE_BLUE,True)
  box(d,131,159,105,62,'Broad search','Products + sellers\npublic + personal value')
  box(d,262,159,105,62,'Normalize','Canonical product\nqualified routes')
  box(d,393,159,107,62,'Evaluate','Cost + delivery\nreturns + confidence')
  arrow(d,105,190,131,190);arrow(d,236,190,262,190);arrow(d,367,190,393,190)
  box(d,55,42,122,72,'Recommended','Best overall route\nunder hard constraints',PALE_BLUE,True)
  box(d,189,42,122,72,'Alternative','Only if materially\ndifferent / useful')
  box(d,323,42,122,72,'Show all','Full qualifying set\n+ incomplete group')
  arrow(d,446,159,116,114);arrow(d,446,159,250,114);arrow(d,446,159,384,114)
  txt(d,0,15,'Maximize breadth internally. Minimize decision work externally.',9,'BodyBold',TEAL)
  cap='Figure 1B. Decision compression turns broad market search into a small inspectable decision set while preserving Show all.'
 elif name=='route_parity':
  d=Drawing(w,286)
  box(d,0,176,145,82,'Merchant A','$100 · slow delivery\nlimited returns\nmerchant remains seller')
  box(d,178,176,145,82,'Merchant B','$112 · next day\nfree returns\nstronger warranty')
  box(d,355,176,145,82,'Basket/partner','Optional rebate\nreturn/protection benefit\nexplicit obligor + cost',PALE_BLUE,True)
  box(d,41,55,195,82,'Route A+','$100 merchant cash due\n+ qualified protection\nnormalized service profile')
  box(d,264,55,195,82,'Route B+','$112 merchant cash due\n- disclosed rebate\nnormalized service profile')
  arrow(d,72,176,120,137);arrow(d,250,176,360,137);arrow(d,427,176,360,137);arrow(d,427,176,138,137)
  txt(d,0,20,'Parity can be created before proxying the sale; proxy remains a later contractual role.',8.8,'BodyBold',TEAL)
  cap='Figure 6B. Normalized routes compare merchant amenities and optional platform/partner augmentation without silently changing organic ranking.'

 else:raise ValueError(name)
 return scaled(d),cap

class SpecDoc(BaseDocTemplate):
 def __init__(self,*a,**kw):
  super().__init__(*a,**kw);self.chapter_count=0
  frame=Frame(M,43,WIDTH,PAGE_H-91,id='body',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)
  self.addPageTemplates([PageTemplate(id='cover',frames=frame,onPage=self.cover_footer),PageTemplate(id='body',frames=frame,onPage=self.running)])
 def cover_footer(self,c,doc):
  c.saveState();c.setFillColor(MUTED);c.setFont('Body',8.5)
  c.drawString(M,29,'SH-SPEC-001  /  Revision 1.3.0  /  5 October 2026')
  c.drawRightString(PAGE_W-M,29,str(doc.page));c.restoreState()
 def running(self,c,doc):
  c.saveState();c.setStrokeColor(LINE);c.setLineWidth(.5);c.line(M,PAGE_H-28,PAGE_W-M,PAGE_H-28)
  c.setFillColor(MUTED);c.setFont('BodyBold',7.8);c.drawString(M,PAGE_H-20,'SHOPPING HOME  /  BASKET WORKING BRAND  /  VENTURE, PRODUCT AND SYSTEM SPECIFICATION')
  c.setFont('Body',8);c.drawString(M,25,'SH-SPEC-001  ·  Rev 1.3.0  ·  Working design baseline');c.drawRightString(PAGE_W-M,25,str(doc.page));c.restoreState()
 def afterFlowable(self,f):
  if isinstance(f,Paragraph) and hasattr(f,'bookmark_key'):
   key=f.bookmark_key;title=f.getPlainText();self.canv.bookmarkPage(key)
   level=getattr(f,'outline_level',0)
   self.canv.addOutlineEntry(title,key,level=level,closed=False)
   if getattr(f,'include_toc',False):self.notify('TOCEntry',(0,title,self.page,key))

def heading(text,key,level=1):
 p=para(text,'h1' if level==1 else 'h2');p.bookmark_key=key;p.outline_level=0 if level==1 else 1;p.include_toc=level==1;return p

def registers(kind):
 out=[]
 read=lambda n:json.loads((ROOT/n).read_text())
 if kind=='requirements':
  rows=[['ID / source','Required behavior','Release','Verify']]
  for r in read('data/requirements.json'):
   sr=r['source'];loc=sr.get('page',sr.get('locator',''))
   source=f'{sr["id"]} p {loc}' if isinstance(loc,int) else sr['id']
   a=Paragraph(f'<a name="{r["id"]}"/><b>{r["id"]}</b><br/>'+fmt(source)+f'<br/>§ {r["section"]}',styles['cellsmall'])
   config=r['configuration'].replace('V1 invariant where capability exists; full behavior separately qualified','V1 where enabled; full scope separately').replace('V1 foundation only; V2 full behavior','V1 foundation / V2 behavior')
   rows.append([a,r['requirement'],config,Paragraph(linkids(r['verification']),styles['cellsmall'])])
  out+=[table(rows,[.18,.50,.20,.12],True),Spacer(1,10)]
 elif kind=='verification':
  for v in read('data/verification.json'):
   out.append(Paragraph(f'<a name="{v["id"]}"/>{v["id"]} — {html.escape(v["title"])}',styles['h3']))
   out.append(para(f'**Setup:** {v["setup"]}'))
   out.append(para(f'**Pass condition:** {v["acceptance"]} **Negative cases:** {v["negative_cases"]}'))
   out.append(para(f'**Evidence:** {v["evidence"]}','note'))
 elif kind=='wbs':
  summ=read('data/summary.json')
  out.append(table([['Planning view (not additive)','Human effort range'],['V1 release slices B01-B14',f'{summ["v1_B01_B14_hours_low"]:,}-{summ["v1_B01_B14_hours_high"]:,} h'],['B15: separate 5 + 10 qualification program','40-80 h'],['B16: V2 bridge and contract slice','32-64 h'],['Full target W01-W36 (overlaps the B slices)',f'{summ["effort_hours_low"]:,}-{summ["effort_hours_high"]:,} h']],[.75,.25]))
  out.append(para('These are alternative, overlapping planning views, not additive independent projects. No elapsed-time or agent-productivity claim is made. Source approvals, existing-code migration and unlimited maintenance are excluded.','note'))
  ws=read('data/wbs.json');ws=sorted(ws,key=lambda x:(0 if x['id'].startswith('B') else 1,x['id']))
  for w in ws:
   out.append(Paragraph(f'<a name="{w["id"]}"/>{w["id"]} — {html.escape(w["name"])}',styles['h3']))
   deps=linkids(w['dependencies']) if w['dependencies'] else 'None'
   overlap=(', overlaps '+linkids(w['overlaps'])) if w.get('overlaps') else ''
   out.append(Paragraph(f'<b>Owner:</b> {html.escape(w["owner_role"])}. <b>Effort:</b> {w["effort_hours_low"]}-{w["effort_hours_high"]} h. <b>Dependencies:</b> {deps}{overlap}.<br/><b>Verification:</b> {linkids(w["verification"])}.',styles['note']))
   out.append(para(f'**Deliverable:** {w["deliverables"]}. **Acceptance:** {w["acceptance"]}'))
   out.append(para('**Work:** '+' '.join(f'{i+1}. {x}' for i,x in enumerate(w['tasks']))))
 elif kind=='reconciliation':
  rows=[['ID / topic','Source','Working disposition']]
  for r in read('data/reconciliation.json'):
   rows.append([Paragraph(f'<a name="{r["id"]}"/><b>{r["id"]}</b><br/>'+fmt(r['topic']),styles['cellsmall']),r['source_locator'],r['disposition']])
  out.append(table(rows,[.23,.23,.54],True))
 elif kind=='source_coverage':
  rows=[['PRD pages','Source subject','Where reconciled']]
  for r in read('data/source_section_coverage.json'):rows.append([r['pages'],r['source_subject'],r['target_sections']+'; '+r['reconciliation']])
  out.append(table(rows,[.12,.39,.49],True))
 elif kind=='sources':
  for src in read('data/sources.json'):
   title=html.escape(src['title']);url=html.escape(src['url'],quote=True)
   if url:title=f'<link href="{url}" color="#326AC5">{title}</link>'
   out.append(Paragraph(f'<a name="src_{src["id"]}"/><b>[{src["id"]}] {html.escape(src["organization"])}</b> — {title}',styles['h3']))
   out.append(para(f'{src["publication_or_version"]}. {src["design_use"]}'))
   out.append(para(src.get('review_status','Source status as recorded.'),'note'))
 elif kind=='delivery_status':
  x=read('evidence/verification.json');a=read('data/api_summary.json');v=read('data/v1_api_summary.json');r=read('data/summary.json')
  out.append(table([['Artifact / check','Actual status'],['Integrated specification','Full venture/system retained; source V1/V2/V3 contract and independent qualification tracks reconciled.'],['Controlled records',f'{r["requirements"]} requirements; {r["verification_plans"]} plans; {r["work_packages"]} work records (36 target packages + 16 overlapping release slices + 8 refinement slices); 39 original numbered PRD requirements retained.'],['Reference interfaces',f'{v["operations"]} V1 API operations / {v["schemas"]} schemas; {a["operations"]} separate full-target operations / {a["schemas"]} schemas. No service deployed.'],['Offline checks',f'{x.get("passed",x["tests"]-x["failures"]-x["errors"]-x.get("skipped",0))} tests passed; {x["failures"]} failures; {x["errors"]} errors. Selected rules, schemas, source traces and package consistency only.'],['TypeScript','Both adapter interfaces pass strict noEmit type checking. Preview TypeScript and separate capture resources are reference-tested; actual device/live-service qualification remains separate.'],['Project edition','Three complete generated Markdown knowledge files; native engineering files retained in the separate archive.'],['Database / external work','Reference SQL is not executed. No live retailer qualification, source approval, production security audit, user study, domain purchase, account connection, alert delivery or payment execution was performed.'],['Project/control separation','Project traceability remains outside shopper navigation; three knowledge files are a packaging choice, not evidence of a platform file-limit constraint.']],[.27,.73]))
 else:raise ValueError(kind)
 return out

def parse_markdown(text):
 lines=text.splitlines();out=[];i=0;h1no=0;h2no=0
 while i<len(lines):
  line=lines[i].strip()
  if not line:i+=1;continue
  if line.startswith(':::diagram '):
   d,cap=diagram(line.split()[1]);out.append(KeepTogether([d,para(cap,'caption')]));i+=1;continue
  if line.startswith(':::'):
   out.extend(registers(line[3:]));i+=1;continue
  if line.startswith('# '):
   if h1no:
    if line.startswith('# Appendix '):out.append(PageBreak())
    else:
     nxt=[x.strip() for x in lines[i+1:] if x.strip()][:2]
     immediate_diagram=next((x.split()[1] for x in nxt if x.startswith(':::diagram ')),None)
     needed=diagram(immediate_diagram)[0].height+145 if immediate_diagram else 175
     out.extend([CondPageBreak(needed),Spacer(1,20)])
   h1no+=1;h2no=0;out.append(heading(line[2:],f'ch{h1no}',1));i+=1;continue
  if line.startswith('## '):
   h2no+=1;p=heading(line[3:],f'ch{h1no}s{h2no}',2)
   following=next((x.strip() for x in lines[i+1:] if x.strip()),'')
   if following.startswith('|'):
    out.append(CondPageBreak(135));p.keepWithNext=False
   out.append(p);i+=1;continue
  if line.startswith('```'):
   block=[];i+=1
   while i<len(lines) and not lines[i].strip().startswith('```'):block.append(lines[i]);i+=1
   out.append(Preformatted('\n'.join(block),styles['code'],maxLineLength=94,splitChars=' ,',newLineChars='  '));i+=1;continue
  if line.startswith('|'):
   rows=[]
   while i<len(lines) and lines[i].strip().startswith('|'):
    row=[x.strip() for x in lines[i].strip().strip('|').split('|')]
    if not all(re.fullmatch(r':?-+:?',x.replace(' ','')) for x in row):rows.append(row)
    i+=1
   out.append(table(rows));out.append(Spacer(1,10));continue
  if line.startswith('- '):out.append(para('• '+line[2:],'bullet'));i+=1;continue
  parts=[line];i+=1
  while i<len(lines) and lines[i].strip() and not lines[i].strip().startswith(('#','|','```',':::','- ')):
   parts.append(lines[i].strip());i+=1
  out.append(para(' '.join(parts)))
 return out

def build(output):
 story=[Spacer(1,25),para('BASKET WORKING BRAND / SH-SPEC-001 / RECONCILED WORKING BASELINE','label'),para('Shopping Home','title'),Paragraph('Venture, product and<br/>system specification',styles['subtitle'])]
 story.append(para('V1 release contracts, complete target design, operating responsibilities, verification and ordered project work.'))
 story.extend([Spacer(1,12),table([['Document','SH-SPEC-001 · Revision 1.3.0'],['Source product brief','Basket PRD V1.2 · 4 October 2026'],['Prepared for','Koosha Paridehpour and the Basket venture team'],['Scope','Shopping Home venture; V1 Home / Wishlist / Brand Watch / manual Wallet; V2 broad comparison + decision compression + Genie; V3 connected card value; separately qualified route augmentation, execution and 5 + 10 seller program.'],['Status','Integrated design with a separate executable owner preview and unsigned capture packages. No production service, live exact-variant qualification, signed extension or purchasing operation is claimed.']],[.24,.76]),Spacer(1,14)])
 story.append(para('Common baseline: '+json.loads((ROOT/'data/knowledge_manifest.json').read_text())['baseline_id'],'note'))
 story.append(para('Project knowledge edition','h2'))
 story.append(para('Three stable Markdown documents carry the full baseline, consolidated interfaces, and work/evidence registers. The complete kit also contains the executable Drop, unsigned Safari/Chromium/Firefox capture packages, controlled behavior oracle, benchmark evidence and owner runbooks. The PDF is the integrated reading edition; native schemas and tests remain editable in the kit.'))
 story.append(para('Original source documents remain unchanged. Private source coupon material is not reproduced in this edition. Requirements, work and qualification are separate from implementation status.','note'))
 story += [NextPageTemplate('body'),PageBreak(),para('Contents','h1')]
 toc=TableOfContents();toc.levelStyles=[ParagraphStyle('toc0',fontName='Body',fontSize=9.3,leading=13,leftIndent=0,firstLineIndent=0,rightIndent=24,textColor=NAVY,spaceBefore=1)];toc.dotsMinLevel=0
 story.extend([toc,PageBreak()])
 story.extend(parse_markdown((ROOT/'docs/specification.md').read_text()))
 doc=SpecDoc(str(output),pagesize=A4,leftMargin=M,rightMargin=M,topMargin=48,bottomMargin=43,title='Basket — Shopping Home Venture, Product and System Specification',author='Prepared for Koosha Paridehpour and the Basket venture team',subject='SH-SPEC-001 Rev 1.3.0: Shopping Home thesis, Basket V1.2, decision compression, route parity, operating contracts and work',pageCompression=1)
 doc.multiBuild(story)
 print(output)

if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--output',type=Path,default=ROOT.parent/'Basket_Shopping_Home_Venture_Product_System_Specification_SPEC_1_3_0.pdf');args=ap.parse_args();build(args.output)
