"""Original darts-themed sports jerseys for DartLab. Blender 4.3+; use the existing avatar blend as input."""
import bpy, math, os, json, sys
from math import sin, cos, pi, sqrt, floor
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=os.path.join(ROOT,'assets')
sc=bpy.context.scene
STYLES=[
# Stable ID, name, fabric, panel, highlight, piping, collar, design, rarity, suggested price
('dart-bullseye','Bullseye Classic','#1d2631','#283c35','#d8444e','#53b77c','#22262c','bull','epic',4000),
('dart-180-club','180 Club','#23202b','#713141','#e54b57','#f5d276','#221e29','180','rare',2600),
('dart-501-club','501 Club','#e6e3d6','#233a50','#bd5146','#dbb77a','#1c3246','501','rare',2200),
('dart-triple-twenty','Triple Twenty','#152922','#285744','#d4434e','#e7e4c9','#10251f','t20','epic',3600),
('dart-big-fish','Big Fish 170','#152f43','#256479','#54d2e0','#c7efe9','#162c40','fish','legendary',5500),
('dart-nine-darter','Nine Darter','#211d2b','#49345d','#e3b95d','#fff1bb','#241e32','nine','legendary',7500),
('dart-double-out','Double Out','#263445','#3b6b83','#67d5f4','#d8e6e6','#1e3344','double','rare',2400),
('dart-game-shot','Game Shot','#341c2c','#6c305c','#f09dcb','#feefdf','#341b2b','game','epic',4200),
('dart-flight-school','Flight School','#192633','#344b65','#f5a444','#f4e3bf','#1e2837','flight','rare',2500),
('dart-oche-club','Oche Club','#354c46','#657e65','#e6d494','#e7e2cc','#243b34','oche','rare',2100),
('dart-robin-hood','Robin Hood','#1c2431','#394b65','#a2d999','#e8f4d8','#202937','robin','epic',3800),
('dart-shanghai','Shanghai','#252b3b','#414a69','#e9bb55','#d7ecdf','#1d283b','shanghai','epic',3900),
]
groups={c.name:c for c in sc.collection.children if c.name!='Collection'}
def collection(k):
    c=bpy.data.collections.new(k);sc.collection.children.link(c);groups[k]=c;return c
def linear(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def rgb(h):return tuple(int(h[i:i+2],16)/255 for i in (1,3,5))
def mix(a,b,t):
    t=max(0,min(1,t));return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def quant(t,n=12):return round(max(0,min(1,t))*n)/n
def material(name,col):
    m=bpy.data.materials.new(name);m.diffuse_color=(*(linear(v) for v in col),1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.65
    return m
def copyobj(o,c):
    out=o.copy();out.data=o.data.copy();c.objects.link(out);out.name=c.name+'_'+o.name.split('_',2)[-1];return out
def one_mat(o,m):
    o.data.materials.clear();o.data.materials.append(m)
    if o.type=='MESH':
        for p in o.data.polygons:p.material_index=0
def matmapper(mesh,key):
    cache={}
    def index(col):
        col=tuple(round(max(0,min(1,v))*255) for v in col)
        if col not in cache:
            cache[col]=len(mesh.materials);mesh.materials.append(material(key+' #%02x%02x%02x'%col,tuple(v/255 for v in col)))
        return cache[col]
    return index
def core_at(z):
    rows=[(1.235,.244,.124),(1.30,.261,.142),(1.47,.266,.156),(1.65,.282,.164),(1.78,.311,.153),(1.86,.294,.137),(1.92,.201,.106),(1.952,.127,.097)]
    for (z0,rx0,ry0),(z1,rx1,ry1) in zip(rows,rows[1:]):
        if z0-1e-8<=z<=z1+1e-8:
            f=(z-z0)/(z1-z0);return rx0+(rx1-rx0)*f,ry0+(ry1-ry0)*f
    return rows[-1][1:]
def profile(c,pattern):
    # Dense integral color geometry; no separate decal surfaces to float off the torso.
    N=320;R=250
    vs=[]
    for j in range(R+1):
        z=1.235+(1.952-1.235)*j/R;rx,ry=core_at(z)
        for i in range(N):
            t=2*pi*i/N;vs.append((rx*cos(t),.02+ry*sin(t),z))
    faces=[tuple(range(N-1,-1,-1))]
    for j in range(R):
        for i in range(N):faces.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    faces.append(tuple(R*N+i for i in range(N)))
    me=bpy.data.meshes.new(c.name+' fitted torso');me.from_pydata(vs,[],faces);me.update()
    o=bpy.data.objects.new(c.name+' fitted torso',me);c.objects.link(o)
    ix=matmapper(me,c.name)
    for p in me.polygons:
        p.use_smooth=len(p.vertices)==4
        x,y,z=p.center
        p.material_index=ix(pattern(x/.305,(z-1.235)/.717,y<.02))
    return o
# Custom 5 x 7 athletic jersey lettering; each glyph is original block lettering.
FONT={
'A':['01110','11011','10001','11111','10001','10001','10001'],
'B':['11110','10001','10001','11110','10001','10001','11110'],
'C':['01111','11000','10000','10000','10000','11000','01111'],
'D':['11110','10011','10001','10001','10001','10011','11110'],
'E':['11111','10000','10000','11110','10000','10000','11111'],
'F':['11111','10000','10000','11110','10000','10000','10000'],
'G':['01111','11000','10000','10111','10001','11001','01111'],
'H':['10001','10001','10001','11111','10001','10001','10001'],
'I':['11111','00100','00100','00100','00100','00100','11111'],
'J':['00111','00010','00010','00010','00010','10010','01100'],
'K':['10001','10010','10100','11000','10100','10010','10001'],
'L':['10000','10000','10000','10000','10000','10000','11111'],
'M':['10001','11011','10101','10101','10001','10001','10001'],
'N':['10001','11001','11001','10101','10011','10011','10001'],
'O':['01110','11011','10001','10001','10001','11011','01110'],
'P':['11110','10001','10001','11110','10000','10000','10000'],
'Q':['01110','11011','10001','10001','10101','11010','01101'],
'R':['11110','10001','10001','11110','10100','10010','10001'],
'S':['01111','10000','10000','01110','00001','00001','11110'],
'T':['11111','00100','00100','00100','00100','00100','00100'],
'U':['10001','10001','10001','10001','10001','11011','01110'],
'V':['10001','10001','10001','10001','01010','01010','00100'],
'W':['10001','10001','10001','10101','10101','11011','10001'],
'X':['10001','10001','01010','00100','01010','10001','10001'],
'Y':['10001','10001','01010','00100','00100','00100','00100'],
'Z':['11111','00001','00010','00100','01000','10000','11111'],
'0':['01110','11011','10001','10001','10001','11011','01110'],
'1':['00100','01100','00100','00100','00100','00100','01110'],
'2':['01110','10001','00001','00110','01000','10000','11111'],
'3':['11110','00001','00001','01110','00001','00001','11110'],
'4':['00010','00110','01010','10010','11111','00010','00010'],
'5':['11111','10000','10000','11110','00001','00001','11110'],
'6':['01110','10000','10000','11110','10001','10001','01110'],
'7':['11111','00001','00010','00100','01000','01000','01000'],
'8':['01110','10001','10001','01110','10001','10001','01110'],
'9':['01110','10001','10001','01111','00001','00001','01110'],
'-':['00000','00000','00000','11111','00000','00000','00000'],
' ':['00000']*7,
}
def text_at(u,y,txt,cx,cy,cell):
    width=(len(txt)*6-1)*cell
    x=(u-cx+width/2)/cell; yy=(cy+3.5*cell-y)/cell
    if not (0<=x<width/cell and 0<=yy<7):return False
    i=int(x)//6; j=int(x)%6
    return j<5 and FONT[txt[i]][int(yy)][j]=='1'
INK=rgb('#202529'); CREAM=rgb('#e5dfc7'); RED=rgb('#b93341'); GREEN=rgb('#25865a'); WIRE=rgb('#aeaca1')
SILVER=rgb('#d2dbe1'); GOLD=rgb('#e2bd77')
def board(u,y,cx,cy,r,mode='classic'):
    dx=(u-cx)/r;dy=(y-cy)/r
    rr=sqrt(dx*dx+dy*dy)
    if rr>1:return None
    t=math.atan2(dx,dy); w=(t+pi/20)%(2*pi)/(pi/10); wedge=int(w); even=wedge%2==0
    if rr>.955:return INK
    if rr<.044:return RED
    if rr<.106:return GREEN
    if abs(rr-.106)<.012 or abs(rr-.55)<.011 or abs(rr-.62)<.011 or abs(rr-.87)<.012 or abs(rr-.94)<.012:return WIRE
    if min(w%1,1-w%1)*rr<.015:return WIRE
    band=(.55<rr<.62 or .87<rr<.94)
    if mode=='double' and .87<rr<.94:return GOLD
    if mode=='triple' and wedge==0 and .55<rr<.62:return GOLD
    return (RED if even else GREEN) if band else (INK if even else CREAM)
def dart(u,y,cx,cy,s,angle,flight,metal=SILVER):
    # Local +X is dart point. Tapered needle, grooved barrel, shaft, shaped flight.
    ang=angle*pi/180;dx=(u-cx)/s;dy=(y-cy)/s
    x=dx*cos(ang)+dy*sin(ang);p=-dx*sin(ang)+dy*cos(ang);a=abs(p)
    if .29<=x<=.57 and a<.030*(.57-x)/.28+.006:return metal
    if -.015<=x<.30 and a<.054-.015*abs(x-.14)/.16:
        if (x+.01)% .075<.022:return mix(metal,INK,.48)
        return metal
    if -.23<=x<.0 and a<.020:return metal
    if -.52<=x<-.17:
        t=(x+.52)/.35
        width=.025+.145*sin(pi*t)**.75
        if a<width:
            return mix(flight,metal,.28) if p>0 and a<.023 else flight
    return None
def circle(u,y,cx,cy,r):return (u-cx)**2+(y-cy)**2<r*r
def ring(u,y,cx,cy,r,w):
    return abs(sqrt((u-cx)**2+(y-cy)**2)-r)<w
def shield(u,y,cx,cy,r):
    dx=abs(u-cx)/r;dy=(y-cy)/r
    return dy<.80 and dy>-.85 and dx<.83 and dx<(.55+.35*(dy+.75)) if dy<-.25 else dy<.80 and dx<.83
def fish_shape(u,y,cx,cy,r):
    dx=(u-cx)/r;dy=(y-cy)/r
    if (dx/.68)**2+(dy/.34)**2<1: return True
    if -.99<dx<-.48 and abs(dy)<.65*(-.48-dx):return True
    if -.15<dx<.14 and .25<dy<.48-.55*abs(dx):return True
    return False
def get_pattern(style):
    ident,name,hb,hm,hl,hp,hc,typ,tier,price=style
    B,M,L,P,C=map(rgb,(hb,hm,hl,hp,hc))
    white=rgb('#f6f1e4')
    def pat(u,v,front=True):
        # y is in the same world units as u, guaranteeing circular boards.
        y=v*.717/.305
        col=B
        if v>.83:col=M
        if v<.038:col=P
        if typ=='bull':
            # Traditional bristle board, prominently printed; striped side panels.
            if abs(u)>.66:col=M
            if .66<abs(u)<.685:col=P
            b=board(u,y,0,1.30,.64)
            if b is not None:col=b
            if ring(u,y,0,1.30,.662,.012):col=P
            if text_at(u,y,'BULLSEYE',0,.40,.030):col=white
        elif typ=='180':
            # Scoring shout on a dynamic diagonal two-tone print.
            d=y-(.75+.48*u)
            if d<-.15:col=M
            if abs(d+.15)<.028:col=L
            if text_at(u,y,'180',0,1.31,.092):col=P
            if text_at(u,y,'CLUB',0,.81,.039):col=white
            for i,dx in enumerate([-.45,0,.45]):
                d=dart(u,y,dx,1.86,.42,-60,L,white)
                if d:col=d
            if abs(u)>.79:col=M
        elif typ=='501':
            # Retro team crest, contrasted light base, dark shoulders.
            if abs(u)>.60 or v>.81:col=M
            if abs(abs(u)-.60)<.019:col=P
            if shield(u,y,0,1.36,.60):col=M
            if shield(u,y,0,1.36,.52):col=B
            if text_at(u,y,'501',0,1.42,.049):col=M
            if text_at(u,y,'CLUB',0,1.02,.024):col=L
            d=dart(u,y,0,.55,.72,0,M,L)
            if d:col=d
        elif typ=='t20':
            # Zoomed board with gold highlighted triple twenty wedge, actual alternating rings.
            if u<-.67:col=M
            b=board(u,y,-.07,1.20,.76,'triple')
            if b is not None:col=b
            if ring(u,y,-.07,1.20,.78,.018):col=L
            if text_at(u,y,'T20',0,.22,.038):col=P
            d=dart(u,y,.24,1.86,.65,213,L,white)
            if d:col=d
        elif typ=='fish':
            # The maximum checkout: T20 + T20 + inner bull = 170.
            if y<.75+.24*sin(u*2.7):col=M
            if abs(y-(.75+.24*sin(u*2.7)))<.025:col=L
            if text_at(u,y,'170',0,1.58,.075):col=P
            if fish_shape(u,y,0,.97,.65):col=L
            if circle(u,y,.26,.99,.043):col=B
            if text_at(u,y,'T20 T20 BULL',0,.39,.022):col=white
        elif typ=='nine':
            # Premium gold finish: nine dots, three groups of three.
            if abs(u)>.68:col=M
            if abs(abs(u)-.68)<.018:col=L
            if text_at(u,y,'9',0,1.46,.125):col=L
            if text_at(u,y,'DARTER',0,.87,.036):col=P
            for i in range(3):
                for j in range(3):
                    if circle(u,y,(i-1)*.43+(j-1)*.10,.50,.037):col=L
            if abs(y-(1.96-.19*abs(u)))<.025:col=L
        elif typ=='double':
            if u>.43:col=M
            b=board(u,y,-.16,1.12,.53,'double')
            if b is not None:col=b
            if ring(u,y,-.16,1.12,.548,.012):col=L
            if text_at(u,y,'DOUBLE',0,1.80,.036):col=white
            if text_at(u,y,'OUT',.16,.33,.063):col=L
            if abs(u-.55)<.013:col=P
        elif typ=='game':
            # Match-winning call: crossed darts and the words GAME SHOT.
            if y<.56+.38*abs(u):col=M
            if abs(y-(.56+.38*abs(u)))<.025:col=L
            for ang in (43,137):
                d=dart(u,y,0,1.23,1.05,ang,L,white)
                if d:col=d
            if text_at(u,y,'GAME',0,1.81,.046):col=white
            if text_at(u,y,'SHOT',0,.55,.055):col=P
            if ring(u,y,0,1.23,.35,.012):col=mix(L,B,.25)
        elif typ=='flight':
            # A patterned fabric built with tiny dart flights. Larger flight insignia.
            if abs(u)>.60:col=M
            i=round(u/.30);j=round(y/.32)
            dx=u-i*.30;dy=y-j*.32
            if abs(dx)<.082 and abs(dy)<.108-.70*abs(dx):
                col=mix(B,M,.78) if (i+j)%2 else mix(B,L,.18)
            if text_at(u,y,'FLIGHT',0,1.83,.038):col=P
            if text_at(u,y,'SCHOOL',0,.54,.035):col=P
            for offset,ang in [(-.36,74),(0,90),(.36,106)]:
                d=dart(u,y,offset,1.27,.91,ang,L,white)
                if d:col=d
        elif typ=='oche':
            # Understated classic darts club design; oche/toe line across the hem.
            if v>.79:col=M
            if abs(u)>.71:col=M
            if abs(y-.62)<.034:col=P
            if abs(y-.52)<.012:col=L
            if text_at(u,y,'OCHE',0,1.38,.060):col=P
            if text_at(u,y,'CLUB',0,1.02,.029):col=L
            b=board(u,y,.43,1.84,.16)
            if b is not None:col=b
            if abs(y-1.10)<.010 and abs(u)>.49:col=L
        elif typ=='robin':
            # Dart-on-dart reference: point of the second dart meets the flight of the first.
            if y<.58+.33*u:col=M
            if abs(y-(.58+.33*u))<.020:col=L
            d=dart(u,y,.27,1.63,.88,40,L,white)
            if d:col=d
            d=dart(u,y,-.39,1.077,.70,40,P,white)
            if d:col=d
            if text_at(u,y,'ROBIN',0,.73,.042):col=P
            if text_at(u,y,'HOOD',0,.40,.039):col=L
        elif typ=='shanghai':
            # Single, triple, double of the same number in one visit.
            if y<1.37:col=M
            if text_at(u,y,'SHANGHAI',0,1.83,.029):col=P
            for cx,ch,ac in [(-.50,'S',CREAM),(0,'T',RED),(.50,'D',GREEN)]:
                if circle(u,y,cx,1.25,.211):col=ac
                if ring(u,y,cx,1.25,.225,.019):col=P
                if text_at(u,y,ch,cx,1.25,.036):col=INK if ch=='S' else white
            if text_at(u,y,'SINGLE TRIPLE',0,.72,.020):col=P
            if text_at(u,y,'DOUBLE',0,.45,.026):col=P
        return col
    return pat,(B,M,L,P,C)
def create_jersey(style):
    ident=style[0];c=collection('jersey_'+ident);pat,colors=get_pattern(style);B,M,L,P,C=colors
    base,mid,accent,pipe,collar=[material(c.name+' '+k,col) for k,col in zip(['base','mid','accent','piping','collar'],colors)]
    profile(c,pat)
    for o in groups['jersey_azure'].objects:
        n=o.name
        if any(s in n for s in ('polo torso','facet','slash')):continue
        d=copyobj(o,c)
        if 'sleeve' in n:
            # Alternate armband panels on the existing fitted sleeves.
            one_mat(d,base)
            d.data.materials.append(mid);d.data.materials.append(accent);d.data.materials.append(pipe)
            for f in d.data.polygons:
                x,y,z=f.center
                if ident in ('dart-bullseye','dart-triple-twenty','dart-nine-darter','dart-big-fish'):
                    if z>1.82:f.material_index=2
                    elif z>1.79:f.material_index=1
                elif ident in ('dart-180-club','dart-double-out','dart-game-shot','dart-shanghai'):
                    if 1.695<z<1.755:f.material_index=2
                    if 1.755<z<1.77:f.material_index=3
                elif z>1.79:f.material_index=1
        elif 'cuff' in n:one_mat(d,pipe)
        elif 'zipper pull' in n:one_mat(d,accent)
        elif 'zipper' in n:one_mat(d,mid)
        else:one_mat(d,collar)
    return c.name
def show(keys):
    for k,c in groups.items():
        enabled=k in keys;c.hide_render=not enabled;c.hide_viewport=not enabled
def render(keys,path):
    show(keys);sc.render.filepath=path;bpy.ops.render.render(write_still=True)
sc.render.engine='BLENDER_WORKBENCH'
sc.display.shading.light='STUDIO';sc.display.shading.studio_light='paint.sl';sc.display.shading.color_type='MATERIAL';sc.display.shading.show_shadows=False
sc.display.shading.show_cavity=True;sc.display.shading.cavity_type='SCREEN';sc.display.shading.curvature_ridge_factor=.65;sc.display.shading.curvature_valley_factor=.48
sc.display.shading.show_specular_highlight=True;sc.display.shading.show_object_outline=False
sc.display.render_aa='8';sc.render.resolution_x=512;sc.render.resolution_y=768;sc.render.resolution_percentage=100
sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='8'
sc.view_settings.view_transform='Standard'
allkeys=[]
selected=STYLES
if '--refresh' in sys.argv:
    names=set(sys.argv[sys.argv.index('--refresh')+1:])
    selected=[row for row in STYLES if row[0] in names]
for row in selected:
    k='jersey_'+row[0]
    if k in groups:
        old=groups.pop(k)
        for obj in list(old.objects):bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.collections.remove(old)
    allkeys.append(create_jersey(row));print('MODEL',allkeys[-1],flush=True)
show(['skin','eyes','brows','hair_swept','jersey_dart-bullseye','trousers_black','shoes_black'])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'source','DartLab-darts-collection.blend'),compress=True)
for k in allkeys:
    slot,ident=k.split('_',1);d=os.path.join(OUT,slot);os.makedirs(d,exist_ok=True)
    render([k],os.path.join(d,ident+'.png'))
    print('FINISHED',k,flush=True)
patch={'jersey':[]};shop=[]
for row in STYLES:
    ident,name,color=row[:3];tier,price=row[-2:]
    patch['jersey'].append(dict(id=ident,label=name,color=color))
    shop.append(dict(id='jersey:'+ident,slot='jersey',assetId=ident,label=name,rarity=tier,suggestedCareerPrice=price,currency='career_money',statBonuses=False))
for fn,data in [('darts-options.patch.json',patch),('shop-items.suggested.json',shop)]:
    with open(os.path.join(ROOT,fn),'w') as f:json.dump(data,f,indent=2,ensure_ascii=False)
