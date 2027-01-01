"""DartLab Hair Expansion V3 — original, scalp-fitted hairstyles.
Usage: blender -b <Hair V2 source.blend> --python source/build_hair_expansion.py
This adds 12 collections to V2, preserving the original camera and geometry.
"""
import bpy, math, os, random
from math import sin,cos,pi,sqrt
from mathutils import Vector
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
sc=bpy.context.scene
STYLES=['loose-curls','curly-fringe','side-fringe','curtains','medium-waves','spiky','fauxhawk','afro','twists','manbun','mullet','undercut']
# Remove only prior V3 collections if script is rerun.
for s in STYLES:
    old=bpy.data.collections.get('hair_'+s)
    if old:
        for obj in list(old.objects):bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.collections.remove(old)
def material(name,hx):
    old=bpy.data.materials.get(name)
    if old:return old
    h=hx.strip('#');rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    rgb=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Roughness'].default_value=.67
    return m
MAT=[material('V3 Hair','#81502e'),material('V3 Shadow','#75492c'),material('V3 Light','#925f39'),material('V3 Mid','#855432')]
headrows=[(2.005,-.013,.028,.045),(2.018,-.027,.087,.085),(2.045,-.016,.138,.119),(2.091,0,.177,.152),(2.15,.005,.196,.168),(2.22,.006,.198,.173),(2.29,.013,.193,.173),(2.36,.018,.178,.166),(2.415,.025,.14,.133),(2.456,.025,.079,.075),(2.47,.025,.018,.02),(2.481,.025,.0001,.0001)]
def smooth(a,b,x):
    q=max(0,min(1,(x-a)/(b-a)));return q*q*(3-2*q)
def radius(z):
    for i,(a,b) in enumerate(zip(headrows,headrows[1:])):
        if a[0]<=z<=b[0]:
            f=(z-a[0])/(b[0]-a[0]);p=headrows[max(0,i-1)];n=headrows[min(len(headrows)-1,i+2)]
            out=[]
            for k in (1,2,3):
                m0=(b[k]-p[k])/(b[0]-p[0])*(b[0]-a[0]);m1=(n[k]-a[k])/(n[0]-a[0])*(b[0]-a[0])
                out.append((2*f**3-3*f*f+1)*a[k]+(f**3-2*f*f+f)*m0+(-2*f**3+3*f*f)*b[k]+(f**3-f*f)*m1)
            return out[0],max(.0001,out[1]),max(.0001,out[2])
    return .025,.001,.001
class Builder:
    def __init__(self,name,g):
        self.name=name;self.g=g;self.v=[];self.f=[];self.m=[]
    def add(self,v,f,mi=0):
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(i+off for i in p) for p in f)
        self.m.extend(mi if isinstance(mi,list) else [mi]*len(f))
    def finish(self):
        me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.f);me.update()
        o=bpy.data.objects.new(self.name,me);self.g.objects.link(o)
        for m in MAT:me.materials.append(m)
        for p,m in zip(me.polygons,self.m):p.material_index=m;p.use_smooth=True
        return o

def base_pos(t,u,frontline,vol,side,backlow=2.16,part=0,rough=0):
    fr=max(0,-sin(t));ba=max(0,sin(t));sd=abs(cos(t))
    low=2.191+(frontline-2.191)*fr**.74+(backlow-2.191)*ba+.026*math.exp(-((fr-.63)/.2)**2)*sd
    low+=part*sin(2*t)*fr + .002*sin(17*t)
    z=low+(2.481-low)*u
    cy,rx,ry=radius(z)
    top=smooth(.20,.87,u);fade=smooth(0,.09,u);pole=1-smooth(.94,1,u)
    grain=rough*(sin(31*t+45*u)+.5*sin(27*t-39*u))*top*pole
    rad=(.005+side*top+grain)*fade*pole
    lift=(vol*top+grain)*fade
    return Vector(((rx+rad)*cos(t),cy+(ry+rad)*sin(t),z+lift))

def scalp(g,frontline,vol=.019,side=.008,backlow=2.16,part=0,rough=0):
    N=144;R=62;b=Builder('scalp: foundation',g)
    v=[];f=[];m=[]
    for j in range(R):
        for i in range(N):v.append(base_pos(2*pi*i/N,j/R,frontline,vol,side,backlow,part,rough))
    v.append(base_pos(0,1,frontline,vol,side,backlow,part,rough))
    f.append(tuple(range(N-1,-1,-1)));m.append(0)
    for j in range(R-1):
        for i in range(N):
            f.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
            # delicate grain, especially on fades
            signal=sin(i*1.7+j*.7)+sin(i*3.1-j*1.3)
            m.append(1 if signal<-1.65 else 3 if signal>1.5 else 0)
    for i in range(N):f.append(((R-1)*N+i,(R-1)*N+(i+1)%N,R*N));m.append(0)
    b.add(v,f,m);o=b.finish();o['scalp_n']=N;o['scalp_r']=R
    return o

def catmull(points,values,steps=6):
    points=[Vector(p) for p in points];vv=[]
    for i in range(len(points)-1):
        a,b,c,d=points[max(0,i-1)],points[i],points[i+1],points[min(len(points)-1,i+2)]
        va,vb,vc,vd=values[max(0,i-1)],values[i],values[i+1],values[min(len(points)-1,i+2)]
        for j in range(steps):
            t=j/steps
            p=.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
            q=[max(.0005,.5*(2*vb[k]+(-va[k]+vc[k])*t+(2*va[k]-5*vb[k]+4*vc[k]-vd[k])*t*t+(-va[k]+3*vb[k]-3*vc[k]+vd[k])*t**3)) for k in range(2)]
            vv.append((p,q))
    vv.append((points[-1],values[-1]));return vv

def lock(B,pts,widths,depths=None,mi=0,steps=7,facet=12,twist=0,normal=None,ridge=.10):
    """Continuous tapered sculpted lock with flattened, softly ribbed cross-section."""
    if depths is None:depths=[w*.52 for w in widths]
    sam=catmull(pts,list(zip(widths,depths)),steps)
    vv=[];ff=[];mm=[]
    for i,(p,(w,h)) in enumerate(sam):
        tang=(sam[min(i+1,len(sam)-1)][0]-sam[max(i-1,0)][0]).normalized()
        n=Vector(normal) if normal else Vector((p.x/.23,(p.y-.01)/.19,(p.z-2.28)/.17))
        n=n-tang*n.dot(tang)
        if n.length<.05:n=Vector((0,-1,0))-tang*tang.dot(Vector((0,-1,0)))
        if n.length<.05:n=Vector((1,0,0))-tang*tang.x
        n.normalize();e=tang.cross(n).normalized()
        t=i/max(1,len(sam)-1)
        for j in range(facet):
            a=2*pi*j/facet
            ribs=1+ridge*cos(3*a+twist*t*2*pi)
            vv.append(p+e*(w*sin(a)*ribs)+n*(h*cos(a)*ribs))
    ff.append(tuple(range(facet-1,-1,-1)));mm.append(mi)
    for i in range(len(sam)-1):
        for j in range(facet):
            ff.append((i*facet+j,i*facet+(j+1)%facet,(i+1)*facet+(j+1)%facet,(i+1)*facet+j))
            # discreet strand lighting, without separate thick strips
            mm.append(2 if j==0 and mi!=1 else mi)
    ff.append(tuple((len(sam)-1)*facet+j for j in range(facet)));mm.append(mi)
    B.add(vv,ff,mm)

def blob(B,c,scales,mi=0,N=24,R=14,rough=.0,seed=0):
    rng=random.Random(seed);phase=rng.uniform(0,2*pi);v=[];f=[]
    for j in range(1,R):
        a=pi*j/R
        for i in range(N):
            t=2*pi*i/N; r=1+rough*(sin(5*t+6*a+phase)+.45*sin(9*t-3*a))
            v.append((c[0]+scales[0]*r*sin(a)*cos(t),c[1]+scales[1]*r*sin(a)*sin(t),c[2]+scales[2]*r*cos(a)))
    v.append((c[0],c[1],c[2]+scales[2]));v.append((c[0],c[1],c[2]-scales[2]))
    top=len(v)-2;bot=len(v)-1
    for i in range(N):f.append((top,i,(i+1)%N))
    for j in range(R-2):
        for i in range(N):f.append((j*N+i,(j+1)*N+i,(j+1)*N+(i+1)%N,j*N+(i+1)%N))
    for i in range(N):f.append((bot,(R-2)*N+(i+1)%N,(R-2)*N+i))
    B.add(v,f,mi)

def curl(B,center,rad,thick,orientation=0,turns=1.18,mi=0,normal=(0,-1,0),seed=0):
    # A true 3D open, tapered curl. Two loops are spaced in depth to avoid
    # a flat stamped circle. Larger ringlets have visible gaps between ends.
    rng=random.Random(seed);cx,cy,cz=center
    n=Vector(normal).normalized()
    xaxis=Vector((1,0,0)); e=xaxis-n*xaxis.dot(n)
    if e.length<.05:e=Vector((0,0,1))-n*n.z
    e.normalize();f=n.cross(e).normalized()
    center=Vector(center)
    pts=[];ws=[];ds=[]
    stretch=rng.uniform(.67,1.08); wobble=rng.uniform(.75,1.25)
    turns*=rng.uniform(.76,.97)
    for i in range(14):
        s=i/13
        a=orientation+2*pi*turns*s
        rr=rad*(1.15-.72*s)*(1+.12*sin(2*a+.42))
        p=center+e*(rr*cos(a)*stretch)+f*(rr*sin(a)*wobble)+n*((s-.20)*thick*1.50+.002*sin(a))
        pts.append(p);w=thick*(.48+.60*sin(pi*s)**.55)*((1-s)**.36)
        ws.append(max(.001,w));ds.append(max(.001,w*.91))
    lock(B,pts,ws,ds,mi,steps=3,facet=12,normal=normal,ridge=.08)

def group(style):
    c=bpy.data.collections.new('hair_'+style);sc.collection.children.link(c);return c

def loose_curls():
    g=group('loose-curls');scalp(g,2.324,.036,.014,rough=.001)
    B=Builder('Loose ringlets — 3D sculpt',g);rng=random.Random(301)
    # layer crown clusters, visually distinct individual curls on front and silhouette
    for yi,y in enumerate([.070,.005,-.058]):
        for i,x in enumerate([-.149,-.098,-.047,.008,.062,.113,.155]):
            z=2.475+.051*(1-(abs(x)/.18)**1.6)+rng.uniform(-.011,.012)-.010*yi
            blob(B,(x,y,z-.012),(.040,.045,.038),rng.choice([0,0,3]),rough=.10,seed=i+yi*11)
            curl(B,(x,y-.025,z+.005),rng.uniform(.027,.039),rng.uniform(.013,.018),rng.uniform(0,2*pi),1.03,rng.choice([0,0,3]),normal=(0,-.8,.60),seed=i+yi*11)
    for i,x in enumerate([-.171,-.119,-.062,-.002,.058,.118,.165]):
        z=[2.403,2.370,2.402,2.382,2.420,2.368,2.408][i]
        rad=[.044,.049,.040,.051,.035,.048,.038][i]
        curl(B,(x,-.163+.029*abs(x)/.18+rng.uniform(-.009,.008),z),rad,.023,rng.uniform(0,2*pi),1.21,rng.choice([0,0,3]),seed=i)
    # longer, loosely falling temple ringlet on each side.
    for s in (-1,1):
        curl(B,(s*.186,-.101,2.342),.035,.015,s*.82,1.22,0,normal=(s*.30,-.95,0),seed=s+3)
    B.finish()

def curly_fringe():
    g=group('curly-fringe');scalp(g,2.34,.026,.008,rough=.001)
    B=Builder('Forward curls and cropped sides',g);rng=random.Random(912)
    for row,y in enumerate([.045,-.019,-.080]):
        for i,x in enumerate([-.132,-.080,-.025,.029,.083,.134]):
            z=2.473+.030*(1-abs(x)/.16)-.010*row+rng.uniform(-.012,.013)
            blob(B,(x,y,z),(.040,.038,.033),rng.choice([0,3,0]),rough=.12,seed=10+row*6+i)
            curl(B,(x,y-.019,z+.013),.028,.013,rng.uniform(0,2*pi),1.09,rng.choice([0,0,3]),normal=(0,-.78,.63),seed=i+row*7)
    for i in range(10):
        x=-.163+i*.036+rng.uniform(-.012,.012)
        z=2.355+rng.uniform(-.023,.040)
        # actual dangling spiral, deliberately longer than the old curly fade.
        curl(B,(x,-.173+.020*abs(x)/.17+rng.uniform(-.009,.008),z),rng.uniform(.030,.042),rng.uniform(.018,.022),rng.uniform(0,2*pi),1.15,rng.choice([0,3,0]),seed=60+i)
        blob(B,(x-.008,-.132,z+.038),(.027,.037,.036),0,rough=.12,seed=700+i)
    B.finish()

def side_fringe():
    g=group('side-fringe');scalp(g,2.351,.031,.013,part=.008)
    B=Builder('Side-swept forehead fringe',g)
    # Continuous sculpted sheet, not a row of individual sausage-shaped locks.
    # It sweeps diagonally downward from the part to the opposite temple, with
    # subtle curved grooves and tapered variable-length fringe tips.
    N=140;R=58;verts=[];faces=[];mats=[]
    for j in range(R+1):
        u=j/R
        for i in range(N+1):
            q=i/N
            xend=-.183+.374*q
            scallop=(.0045*sin(2*pi*q*11)+.0027*sin(2*pi*q*17+.9))*smooth(.55,1,u)
            zend=2.365-.079*q+.008*sin(pi*q)+scallop
            xroot=xend*.72-.039
            zroot=2.485-.023*abs(q-.39)
            x=(1-u)*xroot+u*xend+.031*sin(pi*u)
            z=(1-u)*zroot+u*zend
            cy,rx,ry=radius(min(z,2.478))
            y=cy-ry*sqrt(max(.025,1-(x/max(rx,.018))**2))
            # Convex surface volume, smoothly thinning near the fringe.
            groove=.0024*cos(q*2*pi*15+u*.75)+.0012*sin(q*2*pi*31+u*2)
            y-=.012+.027*sin(pi*u)**.9+groove
            if u>.84:y+=.005*smooth(.84,1,u)
            verts.append((x,y,z))
    for j in range(R):
        for i in range(N):
            faces.append((j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i))
            f=i/N
            texture=cos(f*2*pi*15+j/R*.75)
            mats.append(3 if texture>.75 else 0)
    B.add(verts,faces,mats);o=B.finish()
    mod=o.modifiers.new('Hair sheet thickness','SOLIDIFY');mod.thickness=.008
    # Top sweeps blend into the continuous fringe. Fine, flattened locks stay
    # well inside the outline rather than forming separate floating blocks.
    C=Builder('Brushed crown',g)
    for i in range(7):
        x=-.13+i*.04
        lock(C,[(x,.080,2.45),(x-.016,-.010,2.501),(x+.046,-.091,2.478),(x+.078,-.135,2.423)],
          [.016,.032,.027,.0015],[.009,.013,.012,.001],mi=0 if i%2 else 3,normal=(0,-.55,.84),ridge=.06)
    lock(C,[(-.16,-.052,2.449),(-.193,-.094,2.392),(-.200,-.11,2.330),(-.172,-.136,2.293)],[.016,.031,.025,.002],[.01,.016,.013,.001],normal=(-.4,-1,0))
    C.finish()

def curtains():
    g=group('curtains');scalp(g,2.373,.024,.010)
    B=Builder('Centre part with draping waves',g)
    for s in (-1,1):
        for i in range(7):
            f=i/6
            root=(s*(.012+.014*f),.057+.026*f,2.474)
            p1=(s*(.043+.042*f),-.064+.021*f,2.515+.006*sin(i))
            p2=(s*(.105+.046*f),-.143+.036*f,2.461+.014*f)
            p3=(s*(.158+.031*f),-.160+.047*f,2.365-.015*f)
            p4=(s*(.131+.073*f),-.171+.072*f,2.292-.020*f)
            lock(B,[root,p1,p2,p3,p4],[.014,.042,.044,.032,.002],
                [.011,.022,.021,.015,.001],mi=3 if i%4==0 else 0,normal=(s*.21,-1,.18),ridge=.09)
        # inner swept wisps with light lines
        lock(B,[(s*.013,-.012,2.504),(s*.058,-.115,2.496),(s*.109,-.175,2.415),(s*.149,-.179,2.330)],[.008,.018,.019,.002],mi=3,normal=(0,-1,0),ridge=.05)
    B.finish()

def medium_waves():
    g=group('medium-waves');scalp(g,2.357,.034,.015,backlow=2.105,part=-.01)
    B=Builder('Medium length layered waves',g)
    for s in (-1,1):
        for i in range(6):
            f=i/5
            lock(B,[(s*(.035+.08*f),.065,2.48),(s*(.105+.06*f),-.029+.03*f,2.512),
              (s*(.164+.03*f),-.083+.06*f,2.426),(s*(.202+.02*f),-.07+.093*f,2.328),
              (s*(.172+.046*f),-.05+.09*f,2.242),(s*(.184+.05*f),-.015+.09*f,2.176-.022*f)],
              [.021,.046,.046,.038,.031,.002],[.015,.028,.025,.022,.016,.002],
              mi=3 if i%3==0 else 0,normal=(s*.60,-.81,0),ridge=.08)
        for i in range(3):
            y=.045+i*.026
            lock(B,[(s*.15,y,2.43),(s*.218,y,2.33),(s*.211,y,2.21),(s*.171,y,2.12)],
               [.026,.044,.036,.003],mi=1 if i==2 else 0,normal=(s*.92,0,.3))
    for sgn in (-1,1):
        for i in range(3):
            f=i/2
            lock(B,[(sgn*(.157+.019*f),-.07+.021*f,2.425),
                    (sgn*(.201+.025*f),-.096+.023*f,2.342),
                    (sgn*(.227+.018*f),-.070+.032*f,2.254),
                    (sgn*(.222+.018*f),-.061+.035*f,2.167),
                    (sgn*(.187+.033*f),-.051+.033*f,2.105+.022*f)],
              [.020,.034,.033,.025,.002],[.013,.018,.018,.014,.001],
              mi=3 if i==0 else 0,normal=(sgn*.52,-.88,0),ridge=.10)
    # lifted side part, gentle top volume
    for i in range(4):
        x=-.12+.053*i
        lock(B,[(x,.071,2.46),(x-.034,-.02,2.522),(x+.03,-.12,2.488),(x+.12,-.151,2.408)],
             [.027,.044,.032,.002],normal=(0,-.5,.86),mi=0)
    B.finish()

def spiky():
    g=group('spiky');scalp(g,2.350,.015,.007,rough=.001)
    B=Builder('Textured short spikes',g);rng=random.Random(828)
    for row,y in enumerate([.093,.040,-.024,-.085]):
        n=6 if row<3 else 7
        for i in range(n):
            x=-.148+i*(.296/(n-1))+rng.uniform(-.009,.009)
            basez=2.418+.026*(1-abs(x)/.17)
            tx=x+rng.uniform(-.032,.032);ty=y+rng.uniform(-.03,.024);tz=basez+rng.uniform(.078,.125)-.030*abs(x)/.17
            lock(B,[(x,y,basez-.02),(x+.004,y-.012,basez+.009),(tx*.55+x*.45,ty,tz-.022),(tx,ty,tz)],
                 [.020,.038,.022,.0012],[.016,.026,.015,.0008],mi=rng.choice([0,0,3]),normal=(0,-.4,.92),ridge=.14)
    # front, uneven tapered little crop tips.
    for i in range(7):
        x=-.147+.049*i;z=2.389+rng.uniform(-.011,.018)
        lock(B,[(x,-.114,z+.066),(x-.012,-.154,z+.033),(x+.013,-.181,z)], [.014,.026,.001],[.011,.016,.001],normal=(0,-1,0),mi=0)
    B.finish()

def fauxhawk():
    g=group('fauxhawk');scalp(g,2.350,.009,.005,rough=.001)
    B=Builder('Tapered central fauxhawk ridge',g);rng=random.Random(109)
    for row,y in enumerate([.095,.055,.010,-.045,-.091]):
        for i,x in enumerate([-.086,-.043,0,.043,.086]):
            z=2.428+.022*(1-abs(x)/.09)
            h=.075+.062*(1-abs(x)/.09)*(.75+.25*sin(row))
            dx=rng.uniform(-.025,.025)
            lock(B,[(x,y,z-.016),(x*.82,y-.014,z+.036),(x*.75+dx,y-.016,z+h-.024),(x*.60+dx,y-.028,z+h)],
                [.025,.044,.025,.001],[.018,.029,.016,.001],mi=3 if i%3==0 else 0,normal=(0,-.55,.84),ridge=.08)
    B.finish()

def afro():
    g=group('afro');scalp(g,2.341,.091,.052,rough=.005)
    B=Builder('Dense rounded natural coils',g);rng=random.Random(712)
    for ring,(z,r,cy) in enumerate([(2.321,.209,.010),(2.372,.235,.011),(2.430,.249,.016),(2.490,.223,.022),(2.544,.175,.025),(2.583,.104,.025),(2.607,.034,.025)]):
        n=[22,29,30,26,22,14,6][ring]
        for i in range(n):
            t=2*pi*i/n+rng.uniform(-.09,.09);x=r*cos(t);y=cy+.81*r*sin(t);zz=z+rng.uniform(-.014,.016)
            if ring==0 and sin(t)<-.28:zz+=.046*(-sin(t))
            rr=rng.uniform(.024,.040)
            blob(B,(x,y,zz),(rr,rr*.94,rr*.92),rng.choice([0,0,3,1]),rough=.10,seed=ring*31+i)
            if sin(t)<.36:
                curl(B,(x,y-.015,zz+.008),rr*.52,rng.uniform(.008,.0105),rng.uniform(0,2*pi),1.22,mi=0,normal=(cos(t)*.5,sin(t)*.8,.48),seed=i)
    B.finish()

def twists():
    g=group('twists');scalp(g,2.351,.014,.010,rough=.001)
    B=Builder('Separately sculpted two-strand twists',g);rng=random.Random(51)
    for row,y in enumerate([.082,.019,-.042,-.097]):
        for i in range(6):
            x=-.145+i*.058+rng.uniform(-.008,.008)
            z=2.448+.025*(1-abs(x)/.16)+rng.uniform(-.008,.008)
            sgn=1 if x>=0 else -1
            if row==3:
                end=(x+sgn*.02,-.170+.02*abs(x)/.16,2.31+rng.uniform(-.014,.023))
                pts=[(x,y,z),(x+sgn*.014,-.138,z+.021),(x+sgn*.025,-.177,z-.030),end]
            else:
                end=(x+sgn*.038,y-.062,z-.014)
                pts=[(x,y,z-.016),(x+sgn*.021,y-.006,z+.041),(x+sgn*.041,y-.040,z+.029),end]
            # 3-lobed closed section with rotating lobes, recognizable twists.
            lock(B,pts,[.017,.024,.022,.003],[.015,.020,.019,.002],mi=0 if i%2 else 3,steps=12,facet=18,twist=4.2,normal=(0,-1,.2),ridge=.27)
    for s in (-1,1):
        lock(B,[(s*.172,-.02,2.44),(s*.204,-.035,2.39),(s*.214,-.068,2.30),(s*.205,-.077,2.244)],[.018,.025,.020,.003],steps=12,facet=18,twist=5.1,ridge=.26,normal=(s*.5,-1,0))
    B.finish()

def manbun():
    g=group('manbun');scalp(g,2.36,.017,.007)
    B=Builder('Pulled-back hair with coiled bun',g)
    # pulled-back thin broad locks follow the scalp.
    for i in range(14):
        t=-pi+pi*i/13
        path=[base_pos(t+.22*u,u,2.36,.017,.007) for u in [.13,.36,.61,.83]]
        path=[tuple(p+Vector((.003*cos(t),.003*sin(t),.003))) for p in path]
        lock(B,path,[.008,.015,.014,.001],[.003,.005,.005,.0008],mi=3 if i%4==0 else 0,normal=(0,-.6,.8),ridge=.06)
    # visible bun at high crown, slightly toward back. The tie is also hair-colored.
    blob(B,(.014,.092,2.527),(.077,.071,.083),0,rough=.06,seed=99)
    for i in range(9):
        a0=2*pi*i/9;pts=[]
        for j in range(7):
            f=j/6;a=a0+f*2.7
            pts.append((.014+.071*cos(a)*(.65+.32*sin(pi*f)),.092+.061*sin(a),2.483+.105*f))
        lock(B,pts,[.006,.013,.015,.014,.012,.008,.002],mi=3 if i%3==0 else 0,normal=(0,0,1),ridge=.04)
    B.finish()

def mullet():
    g=group('mullet');scalp(g,2.341,.027,.009,backlow=2.075)
    B=Builder('Modern textured mullet',g);rng=random.Random(505)
    for s in (-1,1):
        for i in range(6):
            f=i/5; y=.045+.115*f
            lock(B,[(s*(.135+.015*f),y,2.418),(s*(.192+.023*f),y-.014,2.310),
                (s*(.211+.016*f),y-.022,2.207),(s*(.208+.037*f),y-.031,2.105),
                (s*(.177+.045*f),y-.047,2.027+.027*sin(i))],
                [.027,.040,.040,.032,.002],[.019,.025,.025,.020,.001],mi=3 if i%3==0 else 0,
                normal=(s*.78,-.55,0),ridge=.10)
    for i in range(8):
        x=-.146+i*.041;z=2.436+.025*(1-abs(x)/.16)
        lock(B,[(x,.069,z),(x-.02,-.011,z+.047),(x+.013,-.095,z+.033),(x+.03,-.161,2.34+rng.uniform(-.007,.014))],
            [.024,.038,.037,.002],normal=(0,-.7,.73),mi=rng.choice([0,0,3]),ridge=.09)
    B.finish()

def undercut():
    g=group('undercut');scalp(g,2.349,.008,.005,rough=.001)
    B=Builder('Clean side-part undercut',g)
    # Low, sharply swept over shape with separate shaved side and part.
    for i in range(10):
        f=i/9; y=-.123+.214*f
        pts=[(.153,y+.011,2.402+.020*f),(.089,y-.011,2.477+.018*f),
             (-.023,y-.018,2.515+.013*f),(-.131,y-.017,2.489+.006*f),(-.184,y+.001,2.414+.014*f)]
        lock(B,pts,[.012,.033,.036,.031,.002],[.010,.020,.021,.017,.001],normal=(0,-.45,.89),mi=0 if i%3 else 3,ridge=.06)
    # Low fringe on parted side, clean visible edge.
    lock(B,[(.157,-.076,2.414),(.185,-.11,2.382),(.193,-.119,2.326)],[.012,.023,.003],[.008,.014,.002],mi=0,normal=(.6,-1,0))
    B.finish()

for style,fn in zip(STYLES,[loose_curls,curly_fringe,side_fringe,curtains,medium_waves,spiky,fauxhawk,afro,twists,manbun,mullet,undercut]):
    fn(); print('Created',style,flush=True)
# Preserve source scene and V2 styles. Default to existing V2 swept hair.
on={'skin','eyes','brows','hair_swept','beard_full','jersey_azure','trousers_black','shoes_black'}
for c in sc.collection.children:
    if c.name=='Collection':continue
    c.hide_render=c.name not in on;c.hide_viewport=c.name not in on
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'source','DartLab-avatar-v3.blend'))
