#!/usr/bin/env python3
"""Bounded read-only source preflight, separate from the public app.
Default operation inspects only robots.txt on one of two fixed seed domains.
It does NOT authorize data reuse, implement a retailer adapter, send alerts or
claim selected-size stock. No authentication, proxy, cookie, CAPTCHA or purchase.
"""
from __future__ import annotations
import argparse,hashlib,http.client,ipaddress,json,socket,ssl,time
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit,urljoin
from urllib.robotparser import RobotFileParser
SEEDS={
 'skims':'https://skims.com/products/cotton-jersey-long-sleeve-t-shirt-soot',
 'schutz':'https://schutz-shoes.com/products/scarlett-sling-mid-patent-leather-sandal-p24-heel-height-mid-s2211800020005'
}
AGENT='BasketResearchProbe/0.1'
class PublicPinnedHTTPS(http.client.HTTPSConnection):
 def connect(self):
  addresses=socket.getaddrinfo(self.host,443,type=socket.SOCK_STREAM)
  if not addresses:raise ValueError('No public addresses returned')
  ips=[r[4][0] for r in addresses]
  if any(not ipaddress.ip_address(ip).is_global for ip in ips):raise ValueError('Nonpublic destination rejected')
  # Use the validated IP for the socket and original hostname for TLS/SNI.
  sock=socket.create_connection((ips[0],443),timeout=self.timeout)
  self.sock=self._context.wrap_socket(sock,server_hostname=self.host)

def fetch_robots(host:str,target:str)->dict:
 url=f'https://{host}/robots.txt';start=time.monotonic();hops=[]
 for _ in range(3):
  p=urlsplit(url)
  if p.scheme!='https' or p.hostname!=host or p.username or p.password or p.port not in (None,443):raise ValueError('Redirect outside fixed HTTPS source rejected')
  conn=PublicPinnedHTTPS(host,timeout=6,context=ssl.create_default_context())
  try:
   conn.request('GET',p.path+('?' + p.query if p.query else ''),headers={'User-Agent':AGENT,'Accept':'text/plain','Accept-Encoding':'identity'})
   response=conn.getresponse();body=response.read(131073)
   hops.append({'url':url,'status':response.status,'bytes':len(body)})
   if len(body)>131072:raise ValueError('Robots response exceeds 128 KiB')
   if time.monotonic()-start>12:raise TimeoutError('Overall preflight budget exceeded')
   if response.status in (301,302,303,307,308):
    location=response.getheader('Location')
    if not location:raise ValueError('Redirect without location')
    url=urljoin(url,location);continue
   if response.status!=200:return {'state':'blocked_preflight','reason':f'robots_http_{response.status}','hops':hops}
   parser=RobotFileParser();parser.parse(body.decode('utf-8','replace').splitlines())
   return {'state':'robots_read','hops':hops,'sha256':hashlib.sha256(body).hexdigest(),'crawler_rule_allows_seed':parser.can_fetch(AGENT,target),'note':'A robots allow is not approval of access, display, history or data reuse. No product fetch performed.'}
  finally:conn.close()
 raise ValueError('Redirect budget exceeded')

if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--source',choices=SEEDS,required=True);ap.add_argument('--output',type=Path,required=True);args=ap.parse_args()
 receipt={'source':args.source,'target':SEEDS[args.source],'recorded_at':datetime.now(timezone.utc).isoformat(),'operation':'robots_only_preflight','product_acquisition_performed':False,'source_rights':'unreviewed','exact_variant_qualified':False,'alert_delivery':'not_configured','maximum_requests':3,'automatic_retries':0}
 try:receipt.update(fetch_robots(urlsplit(SEEDS[args.source]).hostname,SEEDS[args.source]))
 except Exception as exc:receipt.update(state='blocked_preflight',reason=type(exc).__name__,detail=str(exc))
 args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(receipt,indent=2));print(json.dumps(receipt,indent=2))
