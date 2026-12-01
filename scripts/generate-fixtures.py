"""Generate synthetic benchmark inputs only; never model predictions."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, hashlib, textwrap

root = Path(__file__).resolve().parent.parent / 'evaluation'
images = root / 'posters'
images.mkdir(parents=True, exist_ok=True)
font_path = 'C:/Windows/Fonts/arial.ttf'
if not Path(font_path).exists():
    font_path = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font = lambda size: ImageFont.truetype(font_path, size)
items = [
 ('S01','INR 200 off UPI orders of INR 999 or more. Flat instant discount. No other conditions.',20000,99900,True,20000,99900,False,'mismatch'),
 ('S02','UPI par flat INR 100 instant off. INR 500 ya zyada ka order. Aur koi shart nahi.',10000,50000,True,10000,60000,True,'mismatch'),
 ('S03','Flat INR 150 instant discount on UPI orders above INR 1000. No other conditions.',15000,100000,False,15000,100000,True,'mismatch'),
 ('S04','INR 75 instant off on UPI purchases of INR 400 or more. Flat discount. No other conditions.',7500,40000,True,5000,40000,True,'mismatch'),
 ('S05','Flat INR 250 instant off UPI purchases of INR 1500 or more. No other conditions.',25000,150000,True,25000,149900,True,'mismatch'),
 ('S06','UPI par flat INR 50 instant chhoot. INR 300 se zyada ke order par. Aur koi shart nahi.',5000,30000,False,5000,30000,True,'mismatch'),
 ('S07','Flat INR 200 instant off on UPI purchases of INR 999 or more. No other conditions.',20000,99900,True,20000,99900,True,'match'),
 ('S08','UPI par flat INR 100 instant off. INR 500 ya zyada ka order. Aur koi shart nahi.',10000,50000,True,10000,50000,True,'match'),
 ('S09','Flat INR 25 instant discount on UPI purchases above INR 200. No other conditions.',2500,20000,False,2500,20000,False,'match'),
 ('S10','Flat INR 80 instant off on UPI purchases of INR 800 or more. No other conditions.',8000,80000,True,8000,80000,True,'match'),
 ('S11','UPI pe INR 200 tak off. Minimum order INR 999. Discount calculation not specified.',None,99900,True,20000,99900,True,'clarify'),
 ('S12','10% instant off UPI purchases of INR 1000 or more, capped at INR 200.',None,100000,True,20000,100000,True,'clarify'),
 ('S13','Flat INR 100 off UPI purchases of INR 500 or more, before GST. Instant discount.',10000,50000,True,10000,50000,True,'clarify'),
 ('S14','Flat INR 150 instant off UPI purchases of INR 1000 or more. Excludes sale items.',15000,100000,True,15000,100000,True,'clarify'),
]
cases=[]
for index,(ident,text,discount,minimum,inclusive,sd,sm,si,decision) in enumerate(items):
    im=Image.new('RGB',(760,900),'#d4e9b9'); draw=ImageDraw.Draw(im)
    draw.text((55,50),'SYNTHETIC OFFER / '+ident,font=font(22),fill='#476644')
    draw.text((55,130),'PAY WITH UPI',font=font(47),fill='#27472d')
    y=240
    main=text
    fine=''
    if ident in ['S13','S14']:
        main,fine=text.rsplit('.',2)[0],text.rsplit('.',2)[1]
    for line in textwrap.wrap(main,width=31):
        draw.text((55,y),line,font=font(32),fill='#27472d');y+=52
    if fine:
        layer=Image.new('RGBA',(680,110),(0,0,0,0));ld=ImageDraw.Draw(layer)
        for n,line in enumerate(textwrap.wrap(fine.strip(),width=48)):
            ld.text((5,n*32),line,font=font(23),fill='#38543b')
        layer=layer.rotate(4,expand=True);im.paste(layer,(40,650),layer)
    draw=ImageDraw.Draw(im);draw.line((55,800,705,800),fill='#a5c48a',width=2)
    draw.text((55,825),'TEST FIXTURE - NOT A MERCHANT CAMPAIGN',font=font(18),fill='#476644')
    if ident in ['S05','S10']:im=im.resize((304,360),Image.Resampling.BILINEAR)
    path=images/(ident+'.png');im.save(path)
    cases.append({'id':ident,'image':'posters/'+path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'source':'synthetic','sourceText':text,'settings':{'discount':sd,'minimum':sm,'inclusive':si,'method':'upi','currency':'INR'},'expected':{'decision':decision,'discount':discount,'minimum':minimum,'inclusive':inclusive,'paymentMethod':'upi','currency':'INR'}})
(root/'manifest.json').write_text(json.dumps({'version':'synthetic-v1','status':'synthetic_subset_only','merchantPostersPending':6,'cases':cases},indent=2),encoding='utf-8')
print('Wrote 14 synthetic PNG fixtures and SHA-256 manifest. No predictions or accuracy scores generated.')
