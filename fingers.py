import bpy, os, math
from mathutils import Vector
from pathlib import Path
root=Path(bpy.data.filepath).parent
r=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
s=bpy.context.scene
def vertices(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]
def center(o):
    return sum(vertices(o),Vector())/len(o.data.vertices)
def evaluated(o):
    return vertices(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
def distance(a,b):
    return max((x-y).length for x,y in zip(a,b))
old={b.name:b.matrix_local.copy() for b in r.data.bones}
assert len(old)==23
bpy.ops.object.select_all(action='DESELECT')
r.select_set(True)
bpy.context.view_layer.objects.active=r
chains=[]
for side,k in [('L',1),('R',-1)]:
    hand='hand.'+side
    parts=[o for o in s.objects if o.parent_bone==hand]
    digits=sorted([o for o in parts if o.name.startswith('Digit')],key=lambda o:k*center(o).x)
    thumb=next(o for o in parts if o.name.startswith('Thumb'))
    for i,n in enumerate(['index','middle','ring','pinky','thumb']):
        objs=digits[2*i:2*i+2] if i<4 else [thumb]
        a=center(objs[0])
        if i<4:
            direction=(center(objs[1])-a).normalized()
            lengths=[-.019,.016,.038,.060]
        else:
            direction=Vector((-.267*k,0,-.964)).normalized()
            lengths=[-.023,.003,.028]
        names=[f'{n}.{j+1:02}.{side}' for j in range(len(lengths)-1)]
        chains.append((hand,names,objs,a,direction,lengths))
rest={o:vertices(o) for _,_,objs,*_ in chains for o in objs}
coll=r.data.collections.new('Fingers')
bpy.ops.object.mode_set(mode='EDIT')
for hand,names,objs,a,d,l in chains:
    parent=r.data.edit_bones[hand]
    for j,name in enumerate(names):
        b=r.data.edit_bones.new(name)
        b.head=a+d*l[j]
        b.tail=a+d*l[j+1]
        b.parent=parent
        b.use_connect=j>0
        b.align_roll(Vector((0,-1,0)))
        coll.assign(b)
        parent=b
bpy.ops.object.mode_set(mode='OBJECT')
for hand,names,objs,a,d,l in chains:
    for o in objs:
        mat=o.matrix_world.copy()
        o.parent=None
        o.parent_type='OBJECT'
        o.parent_bone=''
        o.parent=r
        o.matrix_parent_inverse=r.matrix_world.inverted()
        o.matrix_world=mat
        mod=o.modifiers.new('Finger flex','ARMATURE')
        mod.object=r
        groups=[o.vertex_groups.new(name=n) for n in [hand]+names]
        for i,v in enumerate(rest[o]):
            u=(v-a).dot(d)
            weights=[max(0,min(1,.5+(u-x)/.018)) for x in l[:-1]]
            for g,x,y in zip(groups,[1]+weights,weights+[0]):
                if x>y:g.add([i],x-y,'REPLACE')
r.show_in_front=True
bpy.context.view_layer.update()
assert all(r.data.bones[n].matrix_local==m for n,m in old.items())
assert len(r.data.bones)==51
err=max(distance(evaluated(o),vs) for o,vs in rest.items())
print('REST ERROR',err)
assert err<.00001
for hand,names,objs,*_ in chains:
    for n in names:
        p=r.pose.bones[n]
        p.rotation_mode='XYZ'
        p.rotation_euler.x=.55
        bpy.context.view_layer.update()
        delta=max(distance(evaluated(o),rest[o]) for o in objs)
        assert delta>.002,(n,delta)
        assert max(distance(evaluated(o),rest[o]) for o in rest if o not in objs)<.00001
        p.rotation_euler.x=0
        bpy.context.view_layer.update()
print('PASS 28 independent joint tests')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Scout.blend'))
def export(name,anim):
    bpy.ops.export_scene.gltf(filepath=str(root/(name+'.glb')),export_apply=True,export_animations=anim,export_animation_mode='ACTIVE_ACTIONS',export_optimize_animation_size=False,export_cameras=False,export_lights=False,use_selection=anim)
export('Scout',False)
s.render.fps=24
s.frame_start=1
s.frame_end=73
for f in range(73):
    for i,(_,names,*_) in enumerate(chains):
        t=(f-2*(i%5)-5*(i//5))/56
        amount=math.sin(math.pi*t)**2 if 0<t<1 else 0
        for j,n in enumerate(names):
            p=r.pose.bones[n]
            p.rotation_euler.x=amount*([.62,.84,.45][j] if len(names)==3 else [.32,.5][j])
            p.keyframe_insert('rotation_euler',frame=f+1)
s.frame_set(1)
export('Finger Curl',True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'Finger Curl.glb'))
assert len(bpy.data.armatures[0].bones)==51 and len(bpy.data.actions)
print('PASS 51 bone reimport')
