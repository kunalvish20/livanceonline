# One-time content import. Runtime/build uses the committed JSON and does not need Python.
import re,json,pathlib,mistune
from bs4 import BeautifulSoup
root=pathlib.Path(__file__).resolve().parents[1]; settings=json.loads((root/'content/settings.json').read_text())
md=mistune.create_markdown(plugins=['table','strikethrough'])
pages=[]; pending=[]
services={'/virtual-office':'virtual-office','/virtual-office/company-registration':'virtual-office-company-registration','/virtual-office/gst-registration':'virtual-office-gst-registration','/locations/nh-8':'workspace','/locations/ghitorni':'workspace','/dedicated-seats':'dedicated-seat','/meeting-rooms':'meeting-room','/day-pass':'day-pass','/gallery':'workspace'}
from urllib.parse import urlencode
services.update({'/private-cabins':'private-cabin','/hot-desks':'hot-desk','/managed-office':'managed-office','/virtual-office/business-address':'business-address','/virtual-office/delhi':'virtual-office','/virtual-office/gurgaon':'virtual-office'})
pack=json.loads((root/'content/approved-pack.json').read_text())
packpages={p['url'].removeprefix('https://livance.co.in'):p for p in pack['pages']}
for f in sorted((root/'content/source').glob('*.md')):
 raw=f.read_text(); n=int(f.name[:2]); seo=raw.split('## 1. Page settings (SEO)')[1].split('## 2. Page copy')[0]; data={}
 for l in seo.splitlines():
  if l.startswith('|'):
   cols=re.split(r'(?<!\\)\|',l)[1:-1]
   if len(cols)==2: data[cols[0].strip()]=cols[1].strip().replace('\\|','|')
 def get(prefix):return next((v for k,v in data.items() if k.startswith(prefix)), '')
 path=re.search(r'`([^`]+)`',get('URL slug')).group(1); h1=get('H1'); centre='delhi' if path in ('/locations/ghitorni','/virtual-office/delhi') else 'gurgaon' if path in ('/locations/nh-8','/virtual-office/gurgaon') else ''; service=services.get(path,'');
 body=raw.split('## 2. Page copy')[1].split('## 3. Internal links')[0]; sections=[]
 for part in re.split(r'(?m)^### ',body)[1:]:
  title,_,copy=part.partition('\n'); title=title.strip(); copy=re.sub(r'(?m)^---\s*$','',copy).strip(); copy=re.sub(r'(?m)^\*\*H1: .*?\*\*\s*','',copy); m=re.search(r'(?m)^\*\*H2: (.*?)\*\*',copy)
  if m:title=m.group(1); copy=copy[:m.start()]+copy[m.end():]
  title=title.removeprefix('H2: '); photos=[]
  for mat in re.finditer(r'`?\[PHOTO: (.*?)\]`?',copy):
   alt=mat.group(1).split('| alt:')[-1].strip(); desc=mat.group(1).split('| alt:')[0].strip(); photos.append({'alt':alt,'description':desc});
  for match in re.findall(r'\[(?:CONFIRM|TESTIMONIAL|GOOGLE REVIEWS|PHOTO|FORM):?[^\]]*\]',copy):pending.append({'path':path,'detail':match})
  copy=re.sub(r'`?\[(?:CONFIRM|TESTIMONIAL|GOOGLE REVIEWS|PHOTO|FORM)(?::[^\]]*)?\]`?','',copy)
  copy=re.sub(r'\*\((?:links? (?:to |hidden|will |stay |are )|once live)[^)]*\)\*','',copy,flags=re.I)
  copy=re.sub(r'(?im)^\s*\(?(?:link|links) (?:to |hidden|will |stay |are ).*?(?:once live|until live|until that page is live)\)?\.?\s*$','',copy)
  copy=re.sub(r'(?m)^Small line under buttons: ','',copy)
  # Avoid leaking instructions or publishing an unconfirmed answer. Table cells left blank use neutral dash.
  lines=[]
  for l in copy.splitlines():
   if re.match(r'^\s*[-*]\s*$',l):continue
   if l.startswith('|') and not re.match(r'^\|\s*[-:]',l):
    cells=l.split('|'); cells=[(' — ' if not x.strip() and i>0 and i<len(cells)-1 and i>1 else x) for i,x in enumerate(cells)];l='|'.join(cells)
   if re.match(r'^Submissions go to the admin panel|^After sending, the visitor sees:|^Under the button:|^\[Send enquiry\]',l):continue
   lines.append(l)
  copy='\n'.join(lines)
  # Convert short CTA tokens to real links, including preset source/service/centre.
  def cta(label):
   if label=='Get started online':
    q={}
    if 'company-registration' in path:q['plan']='company'
    elif 'gst-registration' in path:q['plan']='gst'
    elif 'business-address' in path:q['plan']='address'
    if centre:q['centre']=centre
    return '/virtual-office/checkout'+('?' + urlencode(q) if q else '')
   q={'page':path};
   if service:q['service']=service
   if centre:q['centre']=centre
   if label=='Book a site visit':q['need']='Site visit'
   return '/contact?'+urlencode(q)
  for label in ['Get started online','Enquire','Book a site visit','Ask for price']:
   copy=re.sub(r'\['+re.escape(label)+r'\](?!\()',lambda m:f'[{label}]({cta(label)})',copy)
  # Centre-aware map links use full address search until exact listing confirmed.
  def mapreplace(m):
   pre=copy[:m.start()]; c=centre or ('gurgaon' if pre.lower().rfind('gurgaon')>pre.lower().rfind('delhi') else 'delhi');
   if path=='/locations':c='gurgaon' if 'Gurgaon' in title else 'delhi'
   return '[Get directions on Google Maps]({{map_'+c+'}})'
  copy=re.sub(r'\[Get directions on Google Maps\](?!\()',mapreplace,copy)
  if path=='/contact' and title=='Send an enquiry':copy='';photos=[]
  # Legal page is deliberately not represented as an approved policy.
  if n in (14,15,16):continue
  # Strip FAQ answers consisting solely of notes and hide all unresolved placeholders.
  soup=BeautifulSoup(md(copy),'html.parser')
  for p in soup.find_all(['p','li']):
   if not p.get_text(strip=True) or p.get_text(strip=True) in ('—','.', 'Terms:', 'Renewal:', 'Email:', 'Last updated:', 'Effective date:'):p.decompose()
  for a in soup.find_all('a'):
   href=a.get('href',''); label=a.get_text(strip=True)
   if href.startswith('%7B%7Bmap_') or href.startswith('{{map_'):
    a['href']=href.replace('%7B','{').replace('%7D','}');a['data-event']='directions_click'
   elif href.startswith('/contact?'):a['class']='btn btn-primary' if label in ('Enquire','Book a site visit') else 'btn btn-ghost'
   elif href.startswith('/virtual-office/checkout'):a['class']='btn btn-primary';a['data-event']='checkout_click'
   elif label.lower().startswith('see ') and href.startswith('/'):a['class']='link'
  # FAQ question/answer pairs rendered as accessible details (visible copy, no schema).
  if 'Questions' in title:
   for p in list(soup.find_all('p',recursive=False)):
    st=p.find('strong',recursive=False)
    if st and st.get_text().endswith('?'):
     question=st.get_text();st.extract(); answer=p.decode_contents().strip();
     if not BeautifulSoup(answer,'html.parser').get_text(strip=True):p.decompose();continue
     det=soup.new_tag('details');summ=soup.new_tag('summary');summ.string=question;det.append(summ);ans=soup.new_tag('div');ans.append(BeautifulSoup(answer,'html.parser'));det.append(ans);p.replace_with(det)
  # Identify business-address cells by column/row rather than price alone.
  for table in soup.find_all('table'):
   headers=[h.get_text(' ',strip=True).lower() for h in table.select('thead th')]
   for row in table.select('tbody tr'):
    cells=row.find_all('td',recursive=False)
    if not cells:continue
    rowname=cells[0].get_text(' ',strip=True).lower()
    for i,cell in enumerate(cells):
     if 'business and mailing address' in rowname or 'business and mailing address' in (headers[i] if i<len(headers) else ''):
      for node in list(cell.find_all(string=True)):
       if '₹12,000' in node:node.replace_with(str(node).replace('₹12,000','{{price_address}}'))
  html=str(soup)
  # Phone number is clickable, including inline CTA text.
  for key,c in settings['centres'].items():
   html=html.replace(c['phone'],f'<a href="tel:{{{{phone_{key}}}}}" data-event="call_click">{{{{display_phone_{key}}}}}</a>')
  # Use settings tokens for repeated approved prices and terms, including the meta text.
  sections.append({'title':title,'html':html,'photos':photos})
 pages.append({'id':n,'path':path,'title':get('Title tag'),'description':get('Meta description'),'h1':h1,'breadcrumb':get('Breadcrumb'),'structured':get('Structured data'),'social':get('Social title') or get('Social share title') or h1,'service':service,'centre':centre,'priority':'P0' if n<=16 else 'P2' if n==24 else 'P1','sections':sections,'internalLinks':packpages[path]['internal_links'],'openItems':packpages[path]['open_items']})
# Full source pack is now supplied. Keep the 135 actual open questions separately.
whole=["GST line under day pass, meeting room and virtual office prices: confirm whether 18% GST is added, and any other charges.","Public enquiry email, and whether the Delhi number takes WhatsApp (the Gurgaon number does).","Photo set for each centre.","Written testimonials and how each one is credited.","Analytics access before launch (Search Console access was added on 30 Nov)."]
checklist=[{'id':f'site-{i+1}', 'path':'site-wide','detail':v,'status':'pending'} for i,v in enumerate(whole)]
for p in pages:
 for i,v in enumerate(p['openItems']):checklist.append({'id':f"{p['id']:02}-{i+1:02}",'path':p['path'],'detail':v,'status':'pending'})
(root/'content/pages.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2));(root/'content/pending.json').write_text(json.dumps(checklist,ensure_ascii=False,indent=2));(root/'content/source-markers.json').write_text(json.dumps(pending,ensure_ascii=False,indent=2));print(len(pages),'pages',len(checklist),'open questions')
