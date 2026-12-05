import sys
from PIL import Image
def sheet(names,out,cols=2,w=800):
  ims=[Image.open(n) for n in names]; ims=[i.resize((w,int(i.height*w/i.width))) for i in ims]
  h=max(i.height for i in ims); rows=(len(ims)+cols-1)//cols
  S=Image.new('RGB',(w*cols,h*rows),'white')
  for k,i in enumerate(ims): S.paste(i,((k%cols)*w,(k//cols)*h))
  S.save(out)
sheet(sys.argv[3:],sys.argv[1],cols=int(sys.argv[2]))
