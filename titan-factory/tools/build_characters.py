"""Bake CC0 MakeHuman export meshes into compact game-ready GLBs (Blender 4.3+)."""
import bpy, pathlib, bmesh
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[1]; SRC=ROOT/'assets/models'

def build(name, female, hair, params):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(SRC/'base_body_anim.glb'))
 arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
 if arm.animation_data: arm.animation_data.action=None
 for b in arm.pose.bones:b.matrix_basis.identity()
 base=list(bpy.data.objects)
 for part in ([hair,'clothing_shirt','clothing_jacket','clothing_jeans','clothing_boots'] if female else [hair,'clothing_shorts']):
  before=set(bpy.data.objects)
  bpy.ops.import_scene.gltf(filepath=str(SRC/(part+'.glb')))
  added=set(bpy.data.objects)-before
  for ob in list(added):
   if ob.type=='MESH':
    ob.parent=arm
    for mod in ob.modifiers:
     if mod.type=='ARMATURE':mod.object=arm
   elif ob.type=='ARMATURE': bpy.data.objects.remove(ob,do_unlink=True)
 for ob in list(bpy.data.objects):
  if ob.type!='MESH':continue
  if ob.name.startswith('Icosphere'):bpy.data.objects.remove(ob,do_unlink=True);continue
  bpy.context.view_layer.objects.active=ob;ob.select_set(True)
  if ob.data.shape_keys:
   keys=ob.data.shape_keys.key_blocks
   for k in keys:k.value=0
   for k,v in params.items():
    if k in keys:keys[k].value=v
   for k in keys:
    if k.name.startswith('corr_'):
     pair=k.name[5:].split('__');k.value=min(params.get(pair[0],0),params.get(pair[1],0))
   # Bake shape deltas without a context-sensitive Blender operator.
   basis=keys[0]
   coords=[v.co.copy() for v in basis.data]
   for key in list(keys)[1:]:
    if key.value:
     for i,v in enumerate(key.data):coords[i]+=(v.co-basis.data[i].co)*key.value
   ob.shape_key_clear()
   for v,co in zip(ob.data.vertices,coords):v.co=co
  ob.select_set(False)
  if ob.name=='Body':
   hands={vg.index for vg in ob.vertex_groups if any(n in vg.name for n in ['hand','index','middle','pinky','ring','thumb'])}
   bm=bmesh.new();bm.from_mesh(ob.data);bm.verts.ensure_lookup_table()
   remove=[]
   for face in bm.faces:
    inds=[v.index for v in face.verts]
    if female:
     hidden=all(ob.data.vertices[i].co.z<1.30 and not any(g.group in hands and g.weight>.1 for g in ob.data.vertices[i].groups) for i in inds)
    else:hidden=all(.59<ob.data.vertices[i].co.z<1.01 and abs(ob.data.vertices[i].co.x)<.28 for i in inds)
    if hidden:remove.append(face)
   bmesh.ops.delete(bm,geom=remove,context='FACES');bm.to_mesh(ob.data);bm.free()
  # Remove transient Blender material extensions unsupported by tablet GPUs.
  for mat in ob.data.materials:
   if mat and mat.use_nodes:
    for node in mat.node_tree.nodes:
     if node.type=='BSDF_PRINCIPLED':node.inputs['Roughness'].default_value=.78
  for face in ob.data.polygons:face.use_smooth=True
 # Resize packed source maps; keep UV data and authored normal maps.
 for image in bpy.data.images:
  if image.size[0]>1024:image.scale(1024,1024)
 # Keep source motion clips (no copied upstream runtime code).
 bpy.ops.export_scene.gltf(filepath=str(SRC/(name+'.glb')),export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_morph=False,export_yup=True,export_image_format='JPEG',export_jpeg_quality=85,export_extras=False)
 print('BUILT',name,flush=True)

build('explorer-sarah',True,'hair_ponytail01',{'gender_female':1.,'weight_min':.1,'face_eye_size_incr':.12})
build('explorer-lou',True,'hair_bob02',{'gender_female':1.,'face_cheekbones_incr':.24,'face_nose_width_decr':.2,'face_jaw_width_decr':.15})
build('titan',False,'hair_short02',{'gender_male':1.,'muscle_max':.65,'face_mouth_width_incr':1.,'face_jaw_width_incr':.75,'face_eye_size_incr':.45,'face_lips_decr':.7})
