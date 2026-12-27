import * as T from 'three'

// Apply after clip evaluation. Undo before the next update so sparse clips never drift.
export function attention(model,cam){
  const head=model.getObjectByName('head'), base=new T.Quaternion()
  const parent=new T.Quaternion(), turn=new T.Quaternion(), face=new T.Vector3()
  const eyes=['eyeL','eyeR'].map(n=>model.getObjectByName(n)).filter(Boolean)
  const eyeBase=eyes.map(e=>e.position.clone())
  let mouse=null, click=null, yaw=0, pitch=0, applied=false
  function input(point){
    if(!point){click=mouse=null;return}
    if(point.click)click={...point,until:performance.now()+1150}
    else mouse=point
  }
  function restore(){if(applied){head.quaternion.copy(base);eyes.forEach((e,i)=>e.position.copy(eyeBase[i]))};applied=false}
  function update(dt,paused){
    if(paused){yaw=pitch=0;input(null);return}
    const glance=click&&performance.now()<click.until
    const target=glance?click:mouse
    let y=0,p=0
    if(target){
      cam.updateMatrixWorld()
      head.getWorldPosition(face)
      face.y+=.134
      face.project(cam)
      const dx=target.x-150*(1+face.x),dy=target.y-190*(1-face.y)
      const distance=Math.hypot(dx,dy)
      const weight=glance?1:1-T.MathUtils.smoothstep(distance,235,375)
      const scale=Math.max(135,distance)
      y=weight*(.14+.55*dx/scale)
      p=weight*(-.074+.29*dy/scale)
    }
    yaw=T.MathUtils.damp(yaw,y,glance?12:7,dt)
    pitch=T.MathUtils.damp(pitch,p,glance?12:7,dt)
    eyes.forEach((e,i)=>{eyeBase[i].copy(e.position);e.position.x+=yaw*.006;e.position.y-=pitch*.004})
    base.copy(head.quaternion)
    head.parent.getWorldQuaternion(parent)
    turn.setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))
    turn.multiply(parent).premultiply(parent.invert())
    head.quaternion.premultiply(turn)
    applied=true
    return [yaw,pitch]
  }
  return {input,restore,update}
}
