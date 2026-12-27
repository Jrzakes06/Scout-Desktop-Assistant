import bpy,math,os
from mathutils import Quaternion
s=bpy.context.scene
r=next(o for o in s.objects if o.type=='ARMATURE')
base=os.path.dirname(bpy.data.filepath)
def export(name,anim):
    bpy.ops.export_scene.gltf(filepath=os.path.join(base,name+'.glb'),export_apply=True,export_animations=anim,export_animation_mode='ACTIVE_ACTIONS',export_optimize_animation_size=False,export_cameras=False,export_lights=False,use_selection=anim)
export('Scout',False)
bpy.ops.object.select_all(action='DESELECT')
r.select_set(True)
bpy.context.view_layer.objects.active=r
s.render.fps=24
for name,n in [('Breathe',96),('Hello',60),('Bounce',32)]:
    r.animation_data_clear()
    s.frame_start=1
    s.frame_end=n+1
    for i in range(n+1):
        t=i/n
        a=math.sin(math.pi*t)**2
        w=min(1,4*t,4-4*t)
        w=w*w*(3-2*w)
        angles={'chest':('X',-3*a),'head':('Y',4*a)}
        if name=='Hello':
            angles={'upper_arm.L':('Y',-94*w),'forearm.L':('Y',(-26+15*math.sin(10*math.pi*t))*w),'head':('Y',8*w)}
        if name=='Bounce':
            angles={'spine':('X',12*a),'head':('X',-19*math.sin(2*math.pi*t)*a)}
            for side,k in [('L',-1),('R',1)]:angles['upper_arm.'+side]=('Y',k*30*a)
        for p in r.pose.bones:
            axis,d=angles.get(p.name,('X',0))
            p.rotation_mode='QUATERNION'
            p.rotation_quaternion=Quaternion(p.bone.matrix_local.to_3x3().inverted() @ {'X':__import__('mathutils').Vector((1,0,0)),'Y':__import__('mathutils').Vector((0,1,0))}[axis],math.radians(d))
            p.keyframe_insert('rotation_quaternion',frame=i+1)
    r.animation_data.action.name=name
    s.frame_set(1)
    export(name,True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(base,'Hello.glb'))
print('ROUNDTRIP',[(a.name,a.frame_range[:]) for a in bpy.data.actions], [len(a.bones) for a in bpy.data.armatures])
