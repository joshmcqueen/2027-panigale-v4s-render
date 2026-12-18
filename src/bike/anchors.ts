import * as T from 'three'

/** Editable rig datums in millimetres. Empty nodes survive glTF export.
 * Wheel and swingarm rotation is about local Z, steering about local Y.
 * Attach part-specific datums to their owners to follow visibility and pose.
 */
export function addAnchors(pose: T.Group) {
  function mark(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
    const point = new T.Object3D()
    point.name = name
    point.position.set(x, y, z)
    parent.add(point)
    return point
  }

  const rig = mark(pose, 'ChassisAnchors')
  const front = mark(rig, 'FrontAxle')
  front.position.copy(pose.getObjectByName('frontTire')!.position)
  mark(rig, 'RearAxle').position.copy(pose.getObjectByName('rearTire')!.position)
  mark(rig, 'SwingarmPivot', 595, 420)
  mark(rig, 'SeatReference', 471, 850)

  // Project the published steering axis back from its intersection with
  // the ground, 98 mm ahead of the front contact patch, to the bearing.
  const rake = T.MathUtils.degToRad(24)
  const height = (684 + 843) / 2
  mark(rig, 'SteeringAxis', front.position.x + 98 - height * Math.tan(rake), height).rotation.z = rake

  // Follow the actual arm and shoe transforms, including the lean correction.
  mark(pose.getObjectByName('Side stand arm')!, 'KickstandPivot')
  mark(pose.getObjectByName('Cast stand foot')!, 'KickstandContact')
  const stand = pose.parent!.getObjectByName('paddock')!
  const stock = pose.getObjectByName('stock')!
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Right' : 'Left'
    // The spool centers coincide with the hook centers in the lifted pose.
    mark(rig, 'PaddockSpool' + side, 71, 309, 178 * s)
    mark(stand, 'StandInnerRoller' + side, 137, 0, 183 * s)
    mark(stand, 'StandOuterRoller' + side, 137, 0, 245 * s)
    mark(stand, 'StandSleeveContact' + side, -176.5, 0, 214 * s)

    // The concealed ports, silencer joints and carrier brackets are estimates
    // from exhausts.ts. Both header sets start at the same four ports.
    mark(rig, 'FrontExhaustPort' + side, 960, 466, 54 * s)
    mark(rig, 'RearExhaustPort' + side, 541, 563, 54 * s)
    mark(stock, 'StockSilencerJoint' + side, 716, 207, 54 * s)
    const can = pose.getObjectByName('Titanium silencer • ' + side.toLowerCase())!
    mark(can, 'UndertailMount' + side, 170, 93, -17 * s)
  }
}
