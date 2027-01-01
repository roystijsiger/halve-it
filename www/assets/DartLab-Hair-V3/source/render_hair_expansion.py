"""Render V3 hairstyle overlays; use apply_visibility_masks.sh after rendering.
Supports --test-composites for a fast all-styles visual check.
"""
import bpy,math,os,sys
from math import sin,cos,pi
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
OUT=os.path.join(ROOT,'assets')
STYLES=['loose-curls','curly-fringe','side-fringe','curtains','medium-waves','spiky','fauxhawk','afro','twists','manbun','mullet','undercut']
COLORS=[('black','#25262b'),('dark-brown','#493128'),('brown','#81502e'),('blond','#c69b58'),('ginger','#a9472c'),('grey','#91979c')]
sc=bpy.context.scene
groups={c.name:c for c in sc.collection.children if c.name!='Collection'}
def visible(keys):
    for k,c in groups.items():
        enabled=k in keys;c.hide_render=not enabled;c.hide_viewport=not enabled
def render(keys,p):
    visible(keys);sc.render.filepath=p;bpy.ops.render.render(write_still=True)
def smooth(a,b,x):
    q=max(0,min(1,(x-a)/(b-a)));return q*q*(3-2*q)
def set_color(m,hx):
    hx=hx.lstrip('#');rgb=[int(hx[i:i+2],16)/255 for i in (0,2,4)]
    rgb=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
    m.diffuse_color=(*rgb,1)
    if m.use_nodes:m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
def mixhex(hx,k,add=0):
    return '#'+''.join(f'{max(0,min(255,round(int(hx[i:i+2],16)*k+add))):02x}' for i in (1,3,5))
def hair_color(c):
    for name,k,add in [('V3 Hair',1,0),('V3 Shadow',.92,0),('V3 Light',1.09,2),('V3 Mid',1.025,0)]:
        set_color(bpy.data.materials[name],mixhex(c,k,add))
def graymat(v):
    mat=bpy.data.materials.new('opacity %02d'%v)
    val=v/16
    val=val/12.92 if val<=.04045 else ((val+.055)/1.055)**2.4
    mat.diffuse_color=(val,val,val,1)
    return mat
masked=[graymat(i) for i in range(17)]
os.makedirs(os.path.join(OUT,'hair'),exist_ok=True)
os.makedirs(os.path.join(OUT,'_masks'),exist_ok=True)
sc.render.resolution_x=512;sc.render.resolution_y=768;sc.render.resolution_percentage=100
sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.display.shading.light='STUDIO';sc.display.shading.color_type='MATERIAL';sc.display.shading.show_cavity=True
sc.display.shading.curvature_ridge_factor=.25;sc.display.shading.curvature_valley_factor=.18;sc.display.shading.show_specular_highlight=True
sc.display.render_aa='8'
if '--test-composites' in sys.argv:
    d=os.path.join(ROOT,'preview','test');os.makedirs(d,exist_ok=True)
    hair_color('#81502e')
    for sty in STYLES:
        render(['skin','eyes','brows','jersey_azure','trousers_black','shoes_black','hair_'+sty],os.path.join(d,sty+'.png'))
    sys.exit(0)
for color,c in COLORS:
    hair_color(c)
    for sty in STYLES:
        render(['hair_'+sty],os.path.join(OUT,'hair',sty+'_'+color+'.png'))
for sty in STYLES:
    k='hair_'+sty
    skin_saved={}
    for o in groups['skin'].objects:
        if not hasattr(o.data,'materials'):continue
        skin_saved[o]=list(o.data.materials)
        for i in range(len(o.data.materials)):o.data.materials[i]=masked[0]
    saved={}
    for o in groups[k].objects:
        if not hasattr(o.data,'materials'):continue
        mm=list(o.data.materials)
        if o.type=='MESH' and 'scalp: foundation' in o.name:
            inds=[p.material_index for p in o.data.polygons]
            saved[o]=(mm,inds);o.data.materials.clear()
            for m in masked:o.data.materials.append(m)
            N=int(o['scalp_n']);R=int(o['scalp_r'])
            for p in o.data.polygons:
                if len(p.vertices)!=4:p.material_index=16;continue
                idx=p.index-1;u=(idx//N+.5)/R;t=2*pi*(idx%N+.5)/N
                front=max(0,-sin(t));side=abs(cos(t))
                mix={'loose-curls':.38,'curly-fringe':.86,'side-fringe':.15,'curtains':.16,'medium-waves':.12,'spiky':.89,'fauxhawk':.95,'afro':.36,'twists':.6,'manbun':.22,'mullet':.82,'undercut':.94}[sty]
                fade=1-mix*(1-smooth(.015,.39,u))*side**.58*(1-front**3)
                p.material_index=max(0,min(16,round(fade*16)))
        else:
            saved[o]=(mm,None)
            for i in range(len(mm)):o.data.materials[i]=masked[16]
    sc.display.shading.light='FLAT';sc.display.shading.show_cavity=False;sc.display.shading.show_specular_highlight=False
    render(['skin',k],os.path.join(OUT,'_masks',k+'.png'))
    for o,mm in skin_saved.items():
        for i,m in enumerate(mm):o.data.materials[i]=m
    for o,(mm,inds) in saved.items():
        o.data.materials.clear()
        for m in mm:o.data.materials.append(m)
        if inds:
            for p,i in zip(o.data.polygons,inds):p.material_index=i
    sc.display.shading.show_specular_highlight=True
