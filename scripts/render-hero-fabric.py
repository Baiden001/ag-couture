"""Render the transparent offline hero fabric from the same parametric geometry.

Run from the repo: blender -b -t 6 --python scripts/render-hero-fabric.py
Then convert the resulting PNG to WebP:
    python -c "from PIL import Image; Image.open('/tmp/ag-fabric-poster.png').save('public/hero/fabric-poster.webp',quality=91,method=6)"
The print is sourced from AG Couture's actual Dara campaign image.
"""
import bpy, math, os
from mathutils import Vector
from math import pi, sin, cos

root = os.getcwd()
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
columns, rows, time = 92, 34, 0.6

def fabric_vertex(u, v, time):
    tau = pi * 2
    t = time * .62
    along, cross = u - .5, v - .5
    width = .64 * (.96 + .07 * cos(u*tau - .2))
    twist = .36 + .58*sin(u*tau*.77-t*.46) + .26*sin(u*tau*1.21+t*.23)
    bend = .10*sin(u*tau*1.12+t*.45) + .025*sin(u*tau*2.3-t*.2)
    fold = .056*sin(v*tau*3.25+u*tau*.72-t*.45) + .021*sin(v*tau*6.1-u*tau*1.6+t*.22) + .012*sin(v*tau*8.4+u*tau*.5)
    cross_distance=cross*width
    return (along*1.64+.025*sin(v*tau*.9+u*tau*2.1-t*.4), bend+cross_distance*cos(twist)-fold*sin(twist), .11*sin(u*tau*.8-t*.37)+cross_distance*sin(twist)+fold*cos(twist))

verts, faces, uvs = [], [], []
for j in range(rows+1):
    for i in range(columns+1):
        u,v=i/columns,j/rows
        verts.append(fabric_vertex(u,v,time))
        uvs.append((u*2.4,v*.95))
        if i<columns and j<rows:
            a=j*(columns+1)+i;b=a+1;c=a+columns+1;d=c+1
            faces.extend([(a,b,c),(b,d,c)])
mesh=bpy.data.meshes.new("Dara cloth")
mesh.from_pydata(verts,[],faces);mesh.update()
cloth=bpy.data.objects.new("Dara cloth",mesh);bpy.context.collection.objects.link(cloth)
uv=mesh.uv_layers.new(name="Fabric")
for p in mesh.polygons:
    p.use_smooth=True
    for li in p.loop_indices: uv.data[li].uv=uvs[mesh.loops[li].vertex_index]
mat=bpy.data.materials.new("Wax print cotton");mat.use_nodes=True
nodes=mat.node_tree.nodes;links=mat.node_tree.links
p=nodes.get("Principled BSDF");p.inputs["Roughness"].default_value=.77;p.inputs["Sheen Weight"].default_value=.18;p.inputs["Specular IOR Level"].default_value=.28
tex=nodes.new("ShaderNodeTexImage");tex.image=bpy.data.images.load(root+"/public/hero/dara-fabric.webp");links.new(tex.outputs["Color"],p.inputs["Base Color"])
normaltex=nodes.new("ShaderNodeTexImage");normaltex.image=bpy.data.images.load(root+"/public/atelier/poplin-normal.jpg");normaltex.image.colorspace_settings.name="Non-Color"
normal=nodes.new("ShaderNodeNormalMap");normal.inputs["Strength"].default_value=.34;links.new(normaltex.outputs["Color"],normal.inputs["Color"]);links.new(normal.outputs["Normal"],p.inputs["Normal"])
cloth.data.materials.append(mat)

def area(name,loc,power,color,size):
    d=bpy.data.lights.new(name,"AREA");d.energy=power;d.color=color;d.size=size
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(-o.location).to_track_quat("-Z","Y").to_euler()
area("Large warm key",(-1.3,1.5,2.6),320,(1,.9,.77),2.0)
area("Soft fill",(1.7,-.2,2),155,(.87,.93,1),1.6)
area("Edge light",(.4,1.0,-2),285,(1,.78,.52),1.4)
scene=bpy.context.scene
scene.world.color=(.12,.12,.12)
bpy.ops.object.camera_add(location=(0,0,4))
cam=bpy.context.object;cam.rotation_euler=(0,0,0);cam.data.type="ORTHO";cam.data.ortho_scale=1.90;scene.camera=cam
scene.render.engine="CYCLES";scene.cycles.samples=40;scene.cycles.use_denoising=False
scene.render.resolution_x=1100;scene.render.resolution_y=570;scene.render.resolution_percentage=100
scene.render.film_transparent=True;scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
scene.view_settings.view_transform="Standard";scene.view_settings.look="None";scene.view_settings.exposure=-.65
scene.render.filepath="/tmp/ag-fabric-poster.png";bpy.ops.render.render(write_still=True)
