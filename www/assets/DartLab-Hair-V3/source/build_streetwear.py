"""Original modular lower-body cosmetics for DartLab, Blender 4.3+.
Run from the existing V3 avatar blend. All items use the same camera and canvas.
"""
import bpy, math, os, json
from math import sin, cos, pi, sqrt, floor
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=os.path.join(ROOT,'assets')
sc=bpy.context.scene
groups={c.name:c for c in sc.collection.children if c.name!='Collection'}
# id, name, fabric, panel, highlight/stitch, hardware, silhouette, style, rarity, fictitious price
PANTS=[
('olive-cargo','Olive Cargo','#626b4b','#444d38','#b0aa83','#a69b73','cargo','cargo','rare',2400),
('black-techwear','Black Techwear','#202633','#394450','#9c9fa7','#c5dcdb','tech','tech','epic',3800),
('indigo-denim','Indigo Denim','#284969','#476f94','#bd9860','#b9bec4','slim','denim','rare',1800),
('washed-denim','Washed Black Denim','#41434a','#656b76','#b0b3b8','#d0d2d3','regular','denim','rare',2200),
('sand-utility','Sand Utility','#b4a58c','#8d816d','#e2d6c1','#6b6757','cargo','cargo','rare',2300),
('carbon-jogger','Carbon Jogger','#313841','#1f242d','#78828a','#acb4b7','jogger','jogger','rare',2000),
('violet-track','Violet Track','#322641','#55416c','#aa80dc','#e3c9f5','jogger','track','epic',3300),
('neon-racer','Neon Racer','#1c252e','#3d4653','#9ce549','#63d4bc','tech','racer','epic',3500),
('chalk-tailored','Chalk Tailored','#d4d4cd','#a8abae','#686d75','#e9e9df','slim','tailored','epic',2800),
('heritage-check','Heritage Check','#424a53','#323943','#73818b','#bca884','regular','check','epic',3200),
('royal-tux','Royal Tux','#172235','#2b4157','#d4b16a','#e9dbab','slim','tux','legendary',5500),
('crimson-track','Crimson Track','#712a40','#3a2a3a','#f7a7b3','#e9d8d1','jogger','track','epic',3000),
]
# id, name, upper, panel, midsole, outsole, laces, accent, silhouette, pattern, rarity, fictitious price
SHOES=[
('retro-court','Retro Court','#e2ded1','#ac404c','#eae4d7','#9c7658','#f8f2e4','#4c6077','court','court','rare',2400),
('shadow-hightop','Shadow High','#222833','#46505d','#363b47','#171b24','#bebed1','#947bd1','high','high','epic',4200),
('volt-chunky','Volt Chunky','#222930','#4f5c60','#d7e5df','#36413b','#b4f06b','#94dc48','chunky','runner','epic',4300),
('arctic-runner','Arctic Runner','#dce9ec','#82afc8','#f1f5f4','#617d92','#fbfdf8','#40b6d2','runner','runner','epic',3000),
('copper-skate','Copper Skate','#ad7250','#d3a078','#e8d4b8','#815c42','#eee2cc','#5b4439','court','skate','rare',2500),
('checkmate-slip','Checkmate Slip','#dfdfd5','#32353c','#f0eadc','#33363d','#eee5d9','#3a3b43','slip','check','rare',2300),
('gold-loafer','Gold Loafer','#19212a','#263440','#45403a','#171d24','#daba77','#d8af57','loafer','loafer','legendary',5200),
('chestnut-oxford','Chestnut Oxford','#6b3f2d','#915b39','#573729','#292724','#e3c8a9','#b68b65','formal','formal','epic',3500),
('crimson-hightop','Crimson High','#a62e44','#e7d8d0','#f0e2d9','#5c3443','#f6e8df','#4c2835','high','high','epic',4200),
('aqua-knit','Aqua Knit','#286d6b','#5b9e91','#d7e7e1','#435d60','#f1ddd9','#f19680','runner','runner','rare',2700),
('moonstone-max','Moonstone Max','#a5a9bd','#d3bbdb','#e3e1ec','#6e6e8c','#f5eff4','#8d75c1','chunky','runner','legendary',5200),
('navy-canvas','Navy Canvas','#273e59','#486782','#eee6d4','#a98b6f','#eee6d1','#cd9b72','court','canvas','rare',2300),
]
def collection(k):
    c=bpy.data.collections.new(k);sc.collection.children.link(c);groups[k]=c;return c
def linear(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def rgb(h):return tuple(int(h[i:i+2],16)/255 for i in (1,3,5))
def mix(a,b,t):
    t=max(0,min(1,t));return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def quant(t,n=10):return round(max(0,min(1,t))*n)/n
def material(name,col):
    m=bpy.data.materials.new(name);m.diffuse_color=(*(linear(v) for v in col),1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.65
    return m
def mesh(name,verts,faces,mat,c):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    o=bpy.data.objects.new(c.name+' '+name,me);c.objects.link(o)
    if mat:me.materials.append(mat)
    for p in me.polygons:p.use_smooth=True
    return o
def matmapper(me,key):
    cache={}
    def index(col):
        col=tuple(round(max(0,min(1,v))*255) for v in col)
        if col not in cache:
            cache[col]=len(me.materials);me.materials.append(material(key+' #%02x%02x%02x'%col,tuple(v/255 for v in col)))
        return cache[col]
    return index
def clone(o,c):
    d=o.copy();d.data=o.data.copy();c.objects.link(d);d.name=c.name+' '+o.name.split('_',2)[-1];return d
def one_mat(o,m):
    o.data.materials.clear();o.data.materials.append(m)
    if o.type=='MESH':
        for p in o.data.polygons:p.material_index=0
def curve(name,pts,radius,mat,c,poly=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=12;cu.bevel_depth=radius;cu.bevel_resolution=3
    if poly:
        sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
        for p,co in zip(sp.points,pts):p.co=(*co,1)
    else:
        sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
        for p,co in zip(sp.bezier_points,pts):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    o=bpy.data.objects.new(c.name+' '+name,cu);c.objects.link(o);cu.materials.append(mat);return o
def interp(rows,z):
    if z<=rows[0][0]:return rows[0][1:]
    if z>=rows[-1][0]:return rows[-1][1:]
    for r0,r1 in zip(rows,rows[1:]):
        if r0[0]<=z<=r1[0]:
            f=(z-r0[0])/(r1[0]-r0[0]);return tuple(a*(1-f)+b*f for a,b in zip(r0[1:],r1[1:]))
def profile(name,rows,mat,c,N=80,sub=1,pat=None):
    # z, center-x, center-y, half-width, half-depth
    vs=[(cx+rx*cos(2*pi*i/N),cy+ry*sin(2*pi*i/N),z) for z,cx,cy,rx,ry in rows for i in range(N)]
    faces=[tuple(range(N-1,-1,-1))]
    for j in range(len(rows)-1):
        for i in range(N):faces.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    faces.append(tuple((len(rows)-1)*N+i for i in range(N)))
    o=mesh(name,vs,faces,mat,c)
    if pat:pat(o)
    if sub:
        mod=o.modifiers.new('Soft garment edges','SUBSURF');mod.levels=sub;mod.render_levels=sub
    return o
def densify(rows,n=8):
    out=[]
    for a,b in zip(rows,rows[1:]):
        for i in range(n):
            t=i/n;out.append(tuple(x*(1-t)+y*t for x,y in zip(a,b)))
    return out+[rows[-1]]
LEG=[(.105,.168,.022,.091,.092),(.17,.171,.025,.10,.098),(.30,.168,.025,.103,.101),(.50,.159,.026,.103,.107),(.69,.148,.02,.116,.115),(.91,.136,.02,.132,.133),(1.12,.115,.024,.141,.135),(1.20,.113,.022,.125,.125)]
SIL={
'regular':[(.10,1.02),(.24,1.02),(.65,1.02),(1.0,1.0)],
'slim':[(.10,.88),(.30,.90),(.62,.95),(1,1)],
'cargo':[(.10,1.05),(.26,1.08),(.57,1.17),(.84,1.12),(1.0,1)],
'jogger':[(.10,.85),(.16,.88),(.22,.96),(.48,1.04),(.78,1.07),(1,1)],
'tech':[(.10,.88),(.25,.88),(.53,1.03),(.79,1.11),(1,1)]
}
def scale_leg(z,sil):
    return interp(SIL[sil],z)[0]
def leg_info(z,side,sil):
    cx,cy,rx,ry=interp(LEG,z);f=scale_leg(z,sil)
    return side*cx,cy,rx*f,ry*(.92+.08*f)
def leg_pt(side,q,z,sil,off=.006):
    cx,cy,rx,ry=leg_info(z,side,sil)
    return (cx+side*q*rx,cy-ry*sqrt(max(.025,1-q*q))-off,z)
def panel(c,side,sil,q0,q1,z0,z1,m,off=.008,div=6):
    # Geometrically fitted cloth pocket/trim panel, curved around each leg.
    verts=[leg_pt(side,q0+(q1-q0)*i/div,z0+(z1-z0)*j/div,sil,off) for j in range(div+1) for i in range(div+1)]
    faces=[(j*(div+1)+i,j*(div+1)+i+1,(j+1)*(div+1)+i+1,(j+1)*(div+1)+i) for j in range(div) for i in range(div)]
    return mesh('fitted pocket panel',verts,faces,m,c)
def seam(c,side,sil,coords,m,rad=.0025,off=.009,poly=False):
    return curve('stitch or seam',[leg_pt(side,q,z,sil,off) for q,z in coords],rad,m,c,poly)
def pocket(c,side,sil,z0,z1,pocketmat,flapmat,stitch,hardware,variant='cargo'):
    q0=.07 if variant=='cargo' else -.16;q1=.84
    panel(c,side,sil,q0,q1,z0,z1,pocketmat,.012,8)
    panel(c,side,sil,q0-.035,q1+.035,z1-.055,z1+.010,flapmat,.020,8)
    seam(c,side,sil,[(q0,z1-.06),(q0,z0+.025),(q0+.12,z0),(q1-.10,z0),(q1,z0+.025),(q1,z1-.065)],stitch,.0024,.019,True)
    seam(c,side,sil,[(q0+.04,z1-.05),((q0+q1)/2,z1-.063),(q1-.04,z1-.05)],stitch,.0023,.027)
    # Discrete button tab or strap.
    panel(c,side,sil,(q0+q1)/2-.055,(q0+q1)/2+.055,z1-.074,z1-.016,hardware,.032,3)
def create_pants(row):
    ident,name,hb,hm,ha,hh,sil,style,tier,price=row
    B,M,A,H=map(rgb,(hb,hm,ha,hh));c=collection('trousers_'+ident)
    mm,st,hw,base=[material(c.name+' '+n,v) for n,v in [('panel',M),('thread',A),('hardware',H),('cloth',B)]]
    for o in groups['trousers_black'].objects:
        d=clone(o,c)
        if d.type!='MESH':one_mat(d,mm);continue
        # The original joined and smoothed legs stay joined at the upper hip and waist.
        for v in d.data.vertices:
            x,y,z=v.co;s=1 if x>=0 else -1
            cx,cy,rx,ry=interp(LEG,z);f=scale_leg(z,sil)
            if z<1.01:
                v.co.x=s*cx+(x-s*cx)*f
                v.co.y=cy+(y-cy)*(.92+.08*f)
        d.data.update();d.data.materials.clear();ix=matmapper(d.data,c.name)
        for p in d.data.polygons:
            x,y,z=p.center;s=1 if x>=0 else -1
            cx,cy,rx,ry=leg_info(z,s,sil);q=(x-cx)*s/rx
            front=y<cy+.025;col=B
            if front and z<1.10:
                if style=='denim':
                    f=max(0,1-abs(q+.08)*.98)*max(0,1-abs(z-.65)*1.6)
                    f*=.67 if ident=='indigo-denim' else .73
                    col=mix(B,M,quant(f,9))
                    if abs(q-.77)<.035:col=A
                    if z<.22:col=mix(M,B,.35)
                elif style=='cargo':
                    if z>.35 and z<.64 and q>.16:col=mix(B,M,.40)
                    if abs(q-.83)<.035:col=mix(B,A,.50)
                elif style=='tech':
                    if .40<z<.59 and abs(q)<.95:col=M
                    if q>.66 and z>.58:col=M
                    if abs(z-(.62+.07*q))<.010:col=A
                elif style=='jogger':
                    if q>.65:col=M
                    if abs(q-.64)<.026 and z>.23:col=A
                elif style in ('track','racer'):
                    if q>.50:col=M
                    if .52<q<.63 or .72<q<.81:col=A
                    if style=='racer' and .27<z<.56 and q<-.58:col=A
                elif style=='tailored':
                    if abs(q+.18)<.022:col=mix(B,M,.80)
                    if q>.82:col=M
                elif style=='tux':
                    if q>.75:col=M
                    if .79<q<.87:col=A
                    if abs(q+.12)<.02:col=mix(B,M,.65)
                elif style=='check':
                    cellx=floor((x+.4)/.038);cellz=floor(z/.044)
                    col=mix(B,M,.55) if (cellx+cellz)%2 else B
                    if ((x+.4)%.038<.004 or z%.044<.004):col=mix(B,A,.55)
                    if ((x+.4)%.152<.004 or z%.176<.004):col=mix(B,H,.55)
            if z<.195 and sil in ('jogger','tech'):
                col=M
                if z>.178:col=mix(A,M,.50)
            p.material_index=ix(col)
    for s in (-1,1):
        # Waist pocket slant seam: stop below jersey hem and leave layer alignment intact.
        seam(c,s,sil,[(.84,1.105),(.66,1.035),(.34,1.01)],st,.0027,.010)
        if style=='cargo':
            pocket(c,s,sil,.615,.83,mm,base,st,hw)
            seam(c,s,sil,[(-.74,.47),(0,.44),(.78,.48)],mm,.003,.009)
        elif style=='tech':
            pocket(c,s,sil,.695,.90,mm,base,st,hw,'tech')
            for z in (.38,.51):
                panel(c,s,sil,-.74,.78,z,z+.034,mm,.010)
                panel(c,s,sil,.40,.73,z+.002,z+.031,hw,.019,3)
            seam(c,s,sil,[(.68,.64),(.32,.54),(-.32,.53),(-.70,.57)],st,.003,.010)
        elif style=='denim':
            seam(c,s,sil,[(.30,1.075),(.54,1.024),(.77,1.03)],st,.003,.010)
            seam(c,s,sil,[(.67,.95),(.72,.72),(.71,.50),(.75,.27),(.72,.18)],st,.0022,.010)
            seam(c,s,sil,[(-.58,.72),(.02,.69),(.46,.71)],mm,.0019,.008)
        elif style=='jogger':
            seam(c,s,sil,[(.77,.91),(.63,.75)],st,.003,.011)
        elif style in ('tailored','tux'):
            seam(c,s,sil,[(-.10,.96),(-.12,.67),(-.12,.39),(-.12,.20)],mm,.0016,.008)
    return c.name

def shoe_rows(x,sil):
    # Softly sculpted cross sections (front toe y<0). Different lasts, heel height and collars.
    if sil=='high':
        raw=[(.074,-.077,.110,.180),(.085,-.090,.116,.187),(.105,-.095,.118,.185),(.142,-.087,.109,.166),(.18,-.050,.103,.135),(.223,-.003,.094,.104),(.265,.015,.087,.095),(.304,.015,.087,.092),(.313,.015,.071,.077)]
    elif sil=='chunky':
        raw=[(.091,-.090,.121,.194),(.103,-.101,.129,.198),(.132,-.104,.126,.184),(.168,-.075,.114,.158),(.213,-.026,.100,.119),(.241,.004,.087,.096),(.248,.010,.069,.075)]
    elif sil=='runner':
        raw=[(.073,-.089,.112,.187),(.086,-.10,.122,.190),(.120,-.105,.117,.180),(.155,-.078,.104,.154),(.195,-.036,.094,.122),(.222,.008,.083,.086),(.230,.010,.065,.067)]
    elif sil in ('loafer','formal'):
        raw=[(.053,-.085,.106,.183),(.064,-.112,.112,.198),(.092,-.120,.110,.184),(.119,-.087,.105,.155),(.147,-.046,.092,.121),(.178,.005,.080,.086),(.185,.014,.066,.071)]
    elif sil=='slip':
        raw=[(.066,-.086,.111,.181),(.081,-.112,.119,.191),(.108,-.113,.116,.181),(.143,-.080,.106,.147),(.171,-.025,.091,.105),(.191,.006,.082,.080),(.198,.012,.066,.069)]
    else:
        raw=[(.065,-.086,.113,.181),(.078,-.103,.122,.192),(.112,-.105,.119,.183),(.15,-.078,.106,.150),(.183,-.038,.095,.113),(.212,.005,.081,.090),(.22,.012,.067,.071)]
    return [(z,x,y,w,d) for z,y,w,d in raw]
def sole_rows(x,sil):
    top=.102 if sil=='chunky' else .078 if sil in ('high','runner') else .068 if sil in ('court','slip') else .058
    w=.139 if sil=='chunky' else .128 if sil in ('high','runner','court','slip') else .116
    d=.211 if sil=='chunky' else .207 if sil in ('high','runner','court','slip') else .205
    return [(.022,x,-.081,w*.87,d*.87),(.028,x,-.086,w,d),(.043,x,-.086,w,d),(top-.015,x,-.082,w*.995,d*.995),(top,x,-.078,w*.94,d*.95),(top+.006,x,-.078,w*.88,d*.89)]
def shoe_pt(rows,q,z,off=.006):
    cx,cy,rx,ry=interp(rows,z)
    return cx+q*rx,cy-ry*sqrt(max(.04,1-q*q))-off,z
def shoe_patch(c,rows,q0,q1,z0,z1,m,off=.007):
    n=8;v=[shoe_pt(rows,q0+(q1-q0)*i/n,z0+(z1-z0)*j/n,off) for j in range(n+1) for i in range(n+1)]
    f=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)]
    return mesh('fitted shoe panel',v,f,m,c)
def shline(c,rows,coords,m,r=.003,off=.009,poly=False):
    return curve('shoe stitch or lace',[shoe_pt(rows,q,z,off) for q,z in coords],r,m,c,poly)
def create_shoes(row):
    ident,name,hb,hp,hm,ho,hl,ha,sil,style,tier,price=row
    B,P,M,O,L,A=map(rgb,(hb,hp,hm,ho,hl,ha))
    c=collection('shoes_'+ident)
    bmat,pmat,mmat,omat,lmat,amat=[material(c.name+' '+k,v) for k,v in zip(('upper','panel','midsole','outsole','lace','accent'),(B,P,M,O,L,A))]
    for side in (-1,1):
        x=side*.169
        rows=shoe_rows(x,sil);srows=sole_rows(x,sil);top=srows[-2][0]
        def sole_pat(o):
            o.data.materials.clear();ix=matmapper(o.data,c.name+' sole')
            for p in o.data.polygons:
                px,y,z=p.center;rel=abs(px-x);col=M
                if z<.047:col=O
                if sil=='chunky' and z>.055 and y<-.10:
                    if int((px-x+.2)/.04)%2==0 and z<.081:col=mix(M,A,.50)
                if z>top-.009:col=A if sil=='chunky' else mix(M,P,.40)
                p.material_index=ix(col)
        profile('sculpted outsole and midsole',densify(srows,3),mmat,c,N=88,sub=1,pat=sole_pat)
        def upper_pat(o):
            o.data.materials.clear();ix=matmapper(o.data,c.name+' upper')
            for p in o.data.polygons:
                px,y,z=p.center;cx,cy,rx,ry=interp(rows,z);q=(px-x)/rx;front=y<cy;col=B
                if style=='check' and front and z<.17:
                    col=B if (floor((px-x+.15)/.037)+floor((z-.06)/.034))%2==0 else P
                elif style in ('runner','high','court','skate','canvas'):
                    # Multiple material panels: toe guard, wraparound side guards and padded collar.
                    if z<rows[1][0]+.018 and front:col=P
                    if abs(q)>.67 and z<rows[-1][0]-.025:col=P
                    if z>rows[-1][0]-.038:col=P
                    if style=='runner' and abs(q)>.44 and z>rows[1][0]+.025 and z<rows[-1][0]-.045:col=A
                    if style=='high' and front and abs(q)>.50 and z>.18:col=P
                    if style=='skate' and z<.11:col=P
                elif style in ('formal','loafer'):
                    if z<.081:col=P
                    if z>.15 and abs(q)>.68:col=P
                p.material_index=ix(col)
        profile('shaped shoe upper',densify(rows,7),bmat,c,N=112,sub=0,pat=upper_pat)
        if style=='loafer':
            # Raised tongue/kiltie plus a thin gold horsebit-style bar without any branding.
            shoe_patch(c,rows,-.50,.50,.124,.161,pmat,.012)
            shline(c,rows,[(-.42,.143),(0,.153),(.42,.143)],amat,.007,.022)
            shline(c,rows,[(-.53,.103),(0,.113),(.53,.103)],pmat,.003,.010)
        elif style=='check':
            shline(c,rows,[(-.63,.151),(0,.161),(.63,.151)],pmat,.006,.011)
            shline(c,rows,[(-.60,.085),(0,.090),(.60,.085)],pmat,.003,.010)
        elif style=='formal':
            shline(c,rows,[(-.72,.095),(0,.102),(.72,.095)],pmat,.003,.010)
            shoe_patch(c,rows,-.43,.43,.126,.173,pmat,.006)
            for i in range(3):
                z=.134+i*.016;shline(c,rows,[(-.30,z),(0,z+.003),(.30,z)],lmat,.0035,.012)
        else:
            lo=rows[1][0]+.046;hi=rows[-1][0]-.022
            if sil=='high':lo=.149;hi=.285
            shoe_patch(c,rows,-.46,.46,lo-.012,hi+.007,pmat,.007)
            n=5 if sil=='high' else 4
            for i in range(n):
                z=lo+(hi-lo)*i/max(1,n-1)
                shline(c,rows,[(-.36,z),(0,z+.006),(.36,z)],lmat,.0045,.020)
            # Toe cap seam and accent on the front are visible from the avatar camera.
            zt=rows[1][0]+.014
            shline(c,rows,[(-.71,zt),(0,zt+.010),(.71,zt)],amat,.0035,.011)
            if sil=='high':
                shoe_patch(c,rows,-.83,.83,.233,.251,amat,.012)
                shline(c,rows,[(-.74,.266),(0,.268),(.74,.266)],pmat,.004,.012)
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
for row in PANTS:
    allkeys.append(create_pants(row));print('MODEL',allkeys[-1],flush=True)
for row in SHOES:
    allkeys.append(create_shoes(row));print('MODEL',allkeys[-1],flush=True)
show(['skin','eyes','brows','hair_swept','jersey_azure','trousers_olive-cargo','shoes_retro-court'])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'source','DartLab-streetwear.blend'),compress=True)
for k in allkeys:
    slot,ident=k.split('_',1);d=os.path.join(OUT,slot);os.makedirs(d,exist_ok=True)
    render([k],os.path.join(d,ident+'.png'))
    print('FINISHED',k,flush=True)
patch={'trousers':[],'shoes':[]};shop=[]
for slot,rows in [('trousers',PANTS),('shoes',SHOES)]:
    for row in rows:
        ident,name,color=row[:3];tier,price=row[-2:]
        patch[slot].append(dict(id=ident,label=name,color=color))
        shop.append(dict(id=slot+':'+ident,slot=slot,assetId=ident,label=name,rarity=tier,suggestedCareerPrice=price,currency='career_money',statBonuses=False))
for fn,data in [('streetwear-options.patch.json',patch),('shop-items.suggested.json',shop)]:
    with open(os.path.join(ROOT,fn),'w') as f:json.dump(data,f,indent=2,ensure_ascii=False)
