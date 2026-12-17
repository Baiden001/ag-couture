"""Render transparent fallbacks of the same arc-length-preserving 3D cloth.

Run at the repository root:
    blender -b -t 6 --python scripts/render-hero-fabric.py
Then:
    python scripts/print/encode-fabric-posters.py
The fabric maps are sampled from AG Couture's actual campaign photographs.
"""
import bpy, math, os
from math import pi, sin, cos

root = os.getcwd()
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
columns, rows, time = 84, 34, 0.6
def tangent(u, v, t, energy):
    tau=pi*2
    twist=.20+.48*sin(u*tau*.78-t*.43)+.22*sin(u*tau*1.21+t*.21)+energy*.18*sin(pi*u)
    depth=.78+.16*cos(u*tau*.77+t*.32)+abs(energy)*.12
    return twist+depth*sin(tau*(2.75*v+.64*u)-t*.53)+.27*sin(tau*(5.3*v-.93*u)+t*.28)+.12*sin(tau*(8.1*v+.28*u)-t*.19)

def fabric_vertex(u,v,time,momentum=0):
    tau=pi*2;t=time*.58;a=u-.5;energy=momentum
    sag=-(.105+abs(energy)*.025)*(1-4*a*a)
    bend=sag+.043*sin(u*tau*1.1+t*.43)+energy*a*.047
    centre=.079*sin(u*tau*.83-t*.32)
    width=.70*(.97+.04*cos(u*tau-.2))
    steps=10;dv=(v-.5)/steps;y=z=0
    for i in range(steps):
        theta=tangent(u,.5+(i+.5)*dv,t,energy)
        y+=cos(theta)*dv*width;z+=sin(theta)*dv*width
    edge=2*abs(v-.5)
    x=a*1.74+edge*edge*.013*sin(v*tau*1.7+u*tau*2.1-t*.4)
    return x,bend+y,centre+z

verts, faces, uvs=[],[],[]
for j in range(rows+1):
    for i in range(columns+1):
        u,v=i/columns,j/rows
        verts.append(fabric_vertex(u,v,time));uvs.append((u,v))
        if i<columns and j<rows:
            a=j*(columns+1)+i;b=a+1;c=a+columns+1;d=c+1
            faces.extend([(a,b,c),(b,d,c)])
mesh=bpy.data.meshes.new("Campaign cloth");mesh.from_pydata(verts,[],faces);mesh.update()
cloth=bpy.data.objects.new("Campaign cloth",mesh);bpy.context.collection.objects.link(cloth)
uv=mesh.uv_layers.new(name="Fabric")
for p in mesh.polygons:
    p.use_smooth=True
    for li in p.loop_indices: uv.data[li].uv=uvs[mesh.loops[li].vertex_index]
mat=bpy.data.materials.new("Matte printed cotton");mat.use_nodes=True
nodes=mat.node_tree.nodes;links=mat.node_tree.links
p=nodes.get("Principled BSDF")
p.inputs["Roughness"].default_value=.90;p.inputs["Sheen Weight"].default_value=.23;p.inputs["Specular IOR Level"].default_value=.20
coords=nodes.new("ShaderNodeTexCoord")
def mapping(sx,sy):
    node=nodes.new("ShaderNodeVectorMath");node.operation="MULTIPLY";node.inputs[1].default_value=(sx,sy,1)
    links.new(coords.outputs["UV"],node.inputs[0]);return node
print_scale=mapping(2.4,.95)
tex=nodes.new("ShaderNodeTexImage");links.new(print_scale.outputs[0],tex.inputs["Vector"]);links.new(tex.outputs["Color"],p.inputs["Base Color"])
weave_scale=mapping(6.,2.4)
normaltex=nodes.new("ShaderNodeTexImage");normaltex.image=bpy.data.images.load(root+"/public/atelier/poplin-normal.jpg");normaltex.image.colorspace_settings.name="Non-Color"
links.new(weave_scale.outputs[0],normaltex.inputs["Vector"])
normal=nodes.new("ShaderNodeNormalMap");normal.inputs["Strength"].default_value=.35;links.new(normaltex.outputs["Color"],normal.inputs["Color"]);links.new(normal.outputs["Normal"],p.inputs["Normal"])
rough=nodes.new("ShaderNodeTexImage");rough.image=bpy.data.images.load(root+"/public/atelier/poplin-rough.jpg");rough.image.colorspace_settings.name="Non-Color"
links.new(weave_scale.outputs[0],rough.inputs["Vector"]);links.new(rough.outputs["Color"],p.inputs["Roughness"])
cloth.data.materials.append(mat)

def area(name,loc,power,color,size):
    d=bpy.data.lights.new(name,"AREA");d.energy=power;d.color=color;d.size=size
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(-o.location).to_track_quat("-Z","Y").to_euler()
area("Large warm key",(-1.1,1.25,2.5),290,(1,.91,.81),1.8)
area("Soft fill",(1.4,-.5,1.3),95,(.86,.92,1),1.7)
area("Edge light",(.6,1,-1.6),160,(1,.8,.6),1.5)
scene=bpy.context.scene;scene.world.color=(.10,.10,.10)
bpy.ops.object.camera_add(location=(0,0,4))
cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type="ORTHO";cam.data.ortho_scale=2.0;scene.camera=cam
scene.render.engine="CYCLES";scene.cycles.samples=44;scene.cycles.use_denoising=False
scene.render.resolution_x=1150;scene.render.resolution_y=590;scene.render.resolution_percentage=100
scene.render.film_transparent=True;scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
scene.view_settings.view_transform="Standard";scene.view_settings.look="None";scene.view_settings.exposure=-.55
for filename, sx, sy, repeat, output in [
    ("dara-fabric.webp",2.4,.95,"REPEAT","fabric-poster"),
    ("ember-fabric.webp",3.15,2.04,"MIRROR","ember-poster"),
    ("oyoe-fabric.webp",2.4,2.05,"MIRROR","oyoe-poster"),
]:
    print_scale.inputs[1].default_value=(sx,sy,1)
    tex.image=bpy.data.images.load(root+"/public/hero/"+filename)
    tex.extension=repeat
    scene.render.filepath="/tmp/ag-"+output+".png"
    bpy.ops.render.render(write_still=True)
