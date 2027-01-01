"""Original premium DartLab kit. Run with Blender 4.3+ against the avatar V3 blend.
All garments retain the established orthographic camera, proportions and slots.
"""
import bpy, math, os, json, sys, random
from math import sin, cos, pi, sqrt, floor
from mathutils import Vector
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=os.path.join(ROOT,'assets')
sc=bpy.context.scene
STYLES=[
# id, name, base, mid, light, piping, collar, pattern, tier, suggested price
('imperial','Imperial Gold','#14171d','#37333a','#d9ad54','#f4d288','#16191f','imperial','legendary',7500),
('obsidian','Obsidian Carbon','#151820','#343b47','#aeb7c2','#c27f49','#151820','carbon','epic',4500),
('aurora','Aurora','#101e42','#166d85','#57e2c5','#a9fbf0','#102740','aurora','epic',4200),
('neon-pulse','Neon Pulse','#21162f','#4b267b','#ee4dcc','#55e4f2','#1b1229','neon','epic',4500),
('redline','Redline','#1a1b22','#9a203b','#f34448','#f6f0eb','#202128','redline','rare',2600),
('glacier','Glacier','#e5edf5','#86bddb','#246aa5','#d7f5ff','#21394c','glacier','epic',4000),
('royal','Royal Purple','#292045','#614ca1','#d5aa5e','#f3d9a0','#241c3d','royal','legendary',6800),
('emerald-circuit','Emerald Circuit','#112923','#23614b','#60d49e','#ccf5c2','#102820','circuit','rare',3000),
('midnight-galaxy','Midnight Galaxy','#131b39','#4e367e','#907cec','#8fe4ff','#161a36','galaxy','legendary',7200),
('monarch','Monarch','#f0eade','#c2b49b','#23272c','#c89c55','#202126','monarch','legendary',8000),
('sakura','Sakura','#252333','#9a4c79','#f2a0bc','#f9d5de','#252333','sakura','epic',4200),
('prism','Prism','#1c2231','#445a82','#5dd1ee','#e8f1ff','#172035','prism','epic',4800),
]
PANTS=[
('champion-black','Champion Tailored','#222831','#444b53','#d5ab60','epic',2900),
('storm-slate','Storm Slate','#506174','#273b52','#91a3b8','rare',1800),
('ivory-tailored','Ivory Tailored','#ded9cf','#b0a89a','#eee8da','epic',2600),
('burgundy-tailored','Burgundy Tailored','#4c2332','#6e394a','#a97082','rare',1900),
]
SHOES=[
('gold-edition','Gold Edition','#20242a','#a47b3d','#ecd087','#56452f','legendary',4500),
('ice-runner','Ice Runner','#dce9ef','#a8c0d0','#f4f9fa','#3d8fb3','epic',2400),
('crimson-pro','Crimson Pro','#a92c3f','#302730','#f5e0dc','#df5563','rare',1800),
('midnight-pro','Midnight Pro','#202a42','#d4d8e0','#8c9bbb','#4666ab','epic',2600),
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
    N=224;R=180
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
def hexgrid(u,v,size):
    # Regular offset hex cells, with an inset boundary distance.
    xx=u/size; yy=v/(size*.866); rr=round(yy); cc=round(xx-.5*(rr%2))
    dx=xx-(cc+.5*(rr%2));dy=(yy-rr)*.866
    return max(abs(dx),abs(dx*.5+dy*.866),abs(dx*.5-dy*.866)), cc,rr
def rand01(a,b):
    return (sin(a*127.1+b*311.7)*43758.5453)%1
def get_pattern(style):
    ident,name,hb,hm,hl,hp,hc,typ,tier,price=style
    B,M,L,P,C=map(rgb,(hb,hm,hl,hp,hc))
    white=rgb('#edf4f6')
    rainbow=[rgb(h) for h in ('#f56c8c','#f5bd59','#72ddd1','#5899e9','#9372e0')]
    def pat(u,v,front=True):
        # Coordinates: u=-1..1 across torso, v=0..1 from hem to neck.
        col=B
        if typ=='imperial':
            d=v-(.48+.26*abs(u))
            col=M if d>.20 else B
            if abs(d)<.055:col=L
            elif abs(d+.085)<.012 or abs(d-.082)<.009:col=P
            elif abs(d-.125)<.013:col=mix(M,L,.35)
            if v<.038:col=L
            if v>.79 and abs(u)>.46:col=L if abs(u)>.82 else M
        elif typ=='carbon':
            h,i,j=hexgrid(u,v,.115)
            col=mix(B,M,.25+(.30 if (i+j)%3==0 else .03)) if h<.40 else B
            if abs(u+.78-.10*v)<.12:col=M
            if abs(u+.67-.10*v)<.018:col=P
            if v>.79 and abs(u)>.45:col=M
            if v<.035:col=P
        elif typ=='aurora':
            d=v-(.38+.23*sin(u*2.35)-.11*u)
            col=mix(B,M,quant((1-v)*.92,12))
            if abs(d)<.20:col=mix(col,M,quant(1-abs(d)/.20))
            if abs(d-.015)<.024:col=L
            if abs(d+.045)<.010:col=P
            if abs(d-.085)<.012:col=mix(M,L,.55)
            if v>.81:col=B
        elif typ=='neon':
            d=v-(.44+.26*u+.16*(abs(u+.12)-.4))
            col=M if d<-.045 and u>.15 else B
            if -.08<d<.07:col=L
            if abs(d-.086)<.012:col=P
            if abs(v-(.19-.28*u))<.021:col=P
            if abs(v-(.19-.28*u))<.068 and u<-.18:col=mix(B,M,.6)
            if u>.70 and v>.70:col=M
        elif typ=='redline':
            d=v-(.46+.47*u)
            col=M if d<-.12 else B
            if -.12<d<.05:col=L
            if .055<d<.082:col=P
            if .09<d<.145:col=M
            if v>.83:col=M
        elif typ=='glacier':
            # Irregular faceted ice triangles.
            xx=(u+1)*5;yy=v*8; i=floor(xx);j=floor(yy)
            triangle=int((xx-i)+(yy-j)>1)
            r=rand01(i+triangle*1.7,j)
            base=mix(B,M,quant(.07+.4*r,8))
            col=base if v>.52 else mix(M,L,quant(r*.7+(1-v)*.16,8))
            if abs(v-(.50+.10*u))<.016:col=P
            if v>.83 and abs(u)>.48:col=L
        elif typ=='royal':
            d=v-(.55-.23*abs(u))
            col=mix(B,M,quant(v*.53,12))
            if abs(d)<.045:col=L
            elif .06<abs(d)<.074:col=P
            if v<.22:
                if abs(u)>.55:col=M
                if .49<abs(u)<.53:col=L
                if abs(sin((u)*pi*6))*abs(sin(v*pi*14))>.66:col=mix(B,M,.55)
            if v>.82 and abs(u)>.50:col=L
        elif typ=='circuit':
            col=mix(B,M,quant((1-v)*.5,8))
            k=round(u*8)/8
            lane=abs(u-k)
            step=.12+.08*(int(round(k*8))%4)
            if lane<.010 and (v<step or v>.70):col=L
            if abs(v-step)<.009 and lane<.038:col=L
            if abs(v-(.7+.05*(int(round(k*8))%4)))<.009 and lane<.038:col=L
            if abs(v-(.44+.16*u))<.057:col=M
            if abs(v-(.44+.16*u))<.012:col=P
        elif typ=='galaxy':
            q=.45+.35*sin(u*2.6+v*5.5)+.2*cos(u*5-v*4)
            col=mix(B,M,quant(q,14))
            d=v-(.48+.13*sin(3*u))
            if abs(d)<.17:col=mix(col,L,quant((1-abs(d)/.17)*.40,10))
            i,j=floor((u+1)*16),floor(v*19)
            fx=(u+1)*16-i-.5;fy=v*19-j-.5
            if rand01(i,j)>.83 and fx*fx+fy*fy<.018:col=P
            if rand01(i,j)>.96 and (abs(fx)<.07 and abs(fy)<.28 or abs(fy)<.06 and abs(fx)<.25):col=P
            if v>.86:col=B
        elif typ=='monarch':
            col=B
            if v>.77+.11*abs(u) or abs(u)>.67+.16*v:col=L
            if abs(v-(.77+.11*abs(u)))<.012 or abs(abs(u)-(.67+.16*v))<.017:col=P
            if .23<v<.29:col=mix(B,M,.45)
            if abs(v-.30)<.012:col=P
            if v<.04:col=L
        elif typ=='sakura':
            col=mix(B,M,quant((1-v)*.72,12))
            # Stylized blossom clusters, in five-petal silhouettes.
            for cx,cy,r in [(-.68,.22,.145),(-.38,.33,.11),(-.77,.49,.09),(.67,.18,.12),(.78,.38,.085),(.46,.13,.06)]:
                dx=u-cx;dy=(v-cy)*1.8
                a=math.atan2(dy,dx);rr=sqrt(dx*dx+dy*dy)
                if rr<r*(.72+.24*cos(a*5)):col=L
                if rr<r*.19:col=P
            if v>.8:col=B
            if abs(v-(.58-.15*u))<.010:col=M
        elif typ=='prism':
            d=v-(.48+.28*u)
            if -.16<d<.19:
                col=rainbow[max(0,min(4,int((d+.16)/.07)))]
                # Micro seperator between colored bands.
                if (d+.16)%.07<.008:col=mix(B,col,.55)
            elif d<-.16:col=mix(B,M,quant(.34*(1-v)))
            if v>.82 and abs(u)>.50:col=rainbow[0] if u<0 else rainbow[3]
        # Distinct graphic club emblem on wearer's left chest: an original bullseye diamond.
        # Kept tiny but readable at the established sprite size.
        if front:
            dx=(u-.37);dy=(v-.73)*2.34
            q=abs(dx)+abs(dy)
            if q<.088:col=C
            if .064<q<.082:col=P if typ!='monarch' else M
            if q<.036:col=L if typ!='monarch' else P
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
                if ident in ('monarch','glacier','royal','imperial'):
                    if z>1.82:f.material_index=2
                    elif z>1.79:f.material_index=1
                elif ident in ('redline','neon-pulse','prism'):
                    if 1.695<z<1.755:f.material_index=2
                    if 1.755<z<1.77:f.material_index=3
                elif z>1.79:f.material_index=1
        elif 'cuff' in n:one_mat(d,pipe)
        elif 'zipper pull' in n:one_mat(d,accent)
        elif 'zipper' in n:one_mat(d,mid)
        else:one_mat(d,collar)
    return c.name
def create_pants(row):
    ident,name,b,m,a,*_=row;c=collection('trousers_'+ident)
    B,M,L=map(rgb,(b,m,a))
    mats=[material(c.name+' base',B),material(c.name+' seam',M),material(c.name+' piping',L)]
    for o in groups['trousers_black'].objects:
        d=copyobj(o,c);one_mat(d,mats[1] if d.type=='CURVE' else mats[0])
        if d.type=='MESH':
            d.data.materials.append(mats[1]);d.data.materials.append(mats[2])
            for p in d.data.polygons:
                x,y,z=p.center
                if y>.05:continue
                xx=abs(x)
                outer=.26+(.29-.26)*min(1,z)
                if z<1.08 and xx>outer-.026:p.material_index=1
                if z<1.08 and outer-.024<xx<outer-.016:p.material_index=2
                if z<.17 and ident=='storm-slate':p.material_index=1
    return c.name
def create_shoes(row):
    ident,name,b,s,l,heel,*_=row;c=collection('shoes_'+ident)
    base,sole,lace,accent=[material(c.name+' '+k,rgb(v)) for k,v in zip(['base','sole','laces','accent'],[b,s,l,heel])]
    for o in groups['shoes_black'].objects:
        d=copyobj(o,c)
        if 'sole' in o.name:one_mat(d,sole)
        elif 'lace' in o.name:one_mat(d,lace)
        elif 'heel collar' in o.name or 'tongue' in o.name:one_mat(d,accent)
        else:
            one_mat(d,base)
            d.data.materials.append(accent)
            for p in d.data.polygons:
                # Mesh coordinates before scaled shoe placement; keep toe cap and side accents.
                x,y,z=p.center
                if (abs(x)>.65 and z>-.25) or (y<-.66 and z>.05):p.material_index=1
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
for row in STYLES:
    allkeys.append(create_jersey(row));print('MODEL',allkeys[-1],flush=True)
for row in PANTS:allkeys.append(create_pants(row))
for row in SHOES:allkeys.append(create_shoes(row))
show(['skin','eyes','brows','hair_swept','jersey_imperial','trousers_champion-black','shoes_gold-edition'])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'source','DartLab-premium-clothing.blend'),compress=True)
for k in allkeys:
    slot,ident=k.split('_',1);d=os.path.join(OUT,slot);os.makedirs(d,exist_ok=True)
    render([k],os.path.join(d,ident+'.png'))
    print('FINISHED',k,flush=True)
patch={'jersey':[], 'trousers':[], 'shoes':[]}
shop=[]
for slot,rows in [('jersey',STYLES),('trousers',PANTS),('shoes',SHOES)]:
    for row in rows:
        ident,name,color=row[:3];tier,price=row[-2:]
        patch[slot].append(dict(id=ident,label=name,color=color))
        shop.append(dict(id=slot+':'+ident,slot=slot,assetId=ident,label=name,rarity=tier,suggestedCareerPrice=price,currency='career_money',statBonuses=False))
for fn,data in [('clothing-options.patch.json',patch),('shop-items.suggested.json',shop)]:
    with open(os.path.join(ROOT,fn),'w') as f:json.dump(data,f,indent=2,ensure_ascii=False)
