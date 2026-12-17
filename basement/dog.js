import { React, THREE, useFrame } from './assets/scene.js'

const { createElement: h, useMemo, useRef } = React

// ─── Boston Terrier · little animated 3D dog that follows you around the house ─
// Built from primitives (feet units, ~1.25' at the shoulder before `scale`).
// Local space: dog faces +Z, paws on y = 0.

// Patrol loops per area, in world coordinates. y = floor height. `scale` makes
// it readable from the far exterior cameras without looking huge indoors.
const AREAS = {
  exterior: {
    y: 5.2, scale: 2.0, speed: 2.6,
    points: [[30.0, -15.5], [38.0, -16.0], [38.5, -8.0], [33.0, -7.0], [29.5, -10.5]]
  },
  driveway: {
    y: 5.2, scale: 1.8, speed: 2.6,
    points: [[24.0, 18.5], [34.0, 19.0], [34.5, 22.0], [24.5, 21.5]]
  },
  backyard: {
    y: 5.2, scale: 1.8, speed: 2.6,
    points: [[-33.0, -10.0], [-24.0, -12.0], [-23.0, -1.0], [-32.0, 1.0]]
  },
  attic: {
    y: 17.0, scale: 1.3, speed: 1.9,
    points: [[0.3, -11.0], [9.6, -11.5], [9.6, -4.5], [1.0, -4.0]]
  },
  closet: {
    y: 17.0, scale: 1.1, speed: 1.4,
    points: [[16.8, 2.6], [20.4, 2.7], [20.4, 3.3], [16.8, 3.4]]
  },
  main: {
    y: 8.0, scale: 1.3, speed: 1.9,
    points: [[3.5, -2.4], [17.2, -2.6], [17.4, -0.6], [3.5, -0.6]]
  },
  basement: {
    y: 0.0, scale: 1.3, speed: 1.9,
    points: [[-6.5, -11.0], [-2.5, -11.5], [-2.8, -3.5], [-6.5, -3.0]]
  },
  // Renovation mode before the walls are framed: open floor in front of the landing camera
  basementOpen: {
    y: 0.0, scale: 1.3, speed: 1.9,
    points: [[-6.0, -9.0], [-2.5, -9.5], [-2.5, -3.5], [-6.0, -3.0]]
  },
  // Renovation mode is unscaled in Z; this stays inside the bath/laundry room
  // that the finished plan walls off (x -9.6..0, z 0..15.7).
  basementReno: {
    y: 0.0, scale: 1.3, speed: 1.6,
    points: [[-5.2, 5.5], [-1.6, 5.5], [-1.6, 9.0], [-5.2, 9.0]]
  }
}

const C = {
  coat: '#17171b',
  white: '#f4f1ea',
  nose: '#0b0b0d',
  eye: '#1b120c',
  ear: '#c98f86',
  tongue: '#e06d7a',
  collar: '#e2513d',
  tag: '#e8c15a'
}

function mat(color, roughness = 0.6) {
  return h('meshStandardMaterial', { color, roughness, metalness: 0 })
}

function part(props, geometry, color, roughness) {
  return h('mesh', { castShadow: true, ...props }, geometry, mat(color, roughness))
}

const sphere = (r = 1) => h('sphereGeometry', { args: [r, 20, 14] })
const cyl = (rt, rb, len) => h('cylinderGeometry', { args: [rt, rb, len, 12] })

function Leg({ legRef, x, z }) {
  // Pivot at the hip/shoulder; leg hangs down to the paw.
  return h('group', { ref: legRef, position: [x, 0.64, z] },
    part({ position: [0, -0.2, 0] }, cyl(0.09, 0.075, 0.4), C.coat),
    part({ position: [0, -0.47, 0] }, cyl(0.075, 0.07, 0.2), C.white),
    part({ position: [0, -0.585, 0.035], scale: [1, 0.6, 1.3] }, sphere(0.085), C.white))
}

function Ear({ side }) {
  return h('group', { position: [0.13 * side, 0.2, -0.03], rotation: [-0.12, 0, -0.38 * side] },
    part({ position: [0, 0.13, 0], scale: [1, 1, 0.45] }, h('coneGeometry', { args: [0.1, 0.3, 14] }), C.coat),
    part({ position: [0, 0.11, 0.03], scale: [0.62, 0.72, 0.2] }, h('coneGeometry', { args: [0.1, 0.3, 14] }), C.ear, 0.8))
}

function Eye({ side }) {
  return h('group', { position: [0.095 * side, 0.06, 0.15] },
    part({ scale: [1, 1, 0.75] }, sphere(0.048), C.eye, 0.15),
    h('mesh', { position: [0.012 * side, 0.016, 0.034] }, sphere(0.012), h('meshBasicMaterial', { color: '#ffffff' })))
}

function TerrierModel({ parts }) {
  const { legFL, legFR, legBL, legBR, head, tail, body } = parts
  return h('group', null,
    // soft contact shadow so it reads as grounded even without shadow casting
    h('mesh', { rotation: [-Math.PI / 2, 0, 0], position: [0, 0.01, 0] },
      h('circleGeometry', { args: [0.42, 24] }),
      h('meshBasicMaterial', { color: '#000000', transparent: true, opacity: 0.16, depthWrite: false })),

    h('group', { ref: body },
      // torso: black coat with a white chest/belly
      part({ position: [0, 0.74, 0], scale: [0.29, 0.27, 0.44] }, sphere(1), C.coat),
      part({ position: [0, 0.69, 0.2], scale: [0.22, 0.21, 0.21] }, sphere(1), C.white),
      part({ position: [0, 0.6, 0.02], scale: [0.16, 0.1, 0.3] }, sphere(1), C.white),
      // collar + tag
      part({ position: [0, 0.86, 0.3], rotation: [1.25, 0, 0] }, h('torusGeometry', { args: [0.18, 0.026, 8, 24] }), C.collar, 0.5),
      part({ position: [0, 0.7, 0.41], rotation: [0.3, 0, 0] }, cyl(0.035, 0.035, 0.012), C.tag, 0.3),

      // head (pivots at the neck)
      h('group', { ref: head, position: [0, 1.0, 0.38] },
        part({ scale: [1.1, 0.95, 0.95] }, sphere(0.21), C.coat),
        // white blaze down the forehead
        part({ position: [0, 0.07, 0.15], scale: [0.32, 1, 0.5] }, sphere(0.1), C.white),
        // short, pushed-in white muzzle + nose + tongue
        part({ position: [0, -0.06, 0.16], scale: [1.15, 0.8, 0.75] }, sphere(0.11), C.white),
        part({ position: [0, -0.02, 0.245], scale: [1.3, 0.85, 0.8] }, sphere(0.035), C.nose, 0.25),
        part({ position: [0, -0.13, 0.2], scale: [0.7, 0.25, 0.9], rotation: [0.25, 0, 0] }, sphere(0.06), C.tongue, 0.4),
        h(Eye, { side: 1 }), h(Eye, { side: -1 }),
        h(Ear, { side: 1 }), h(Ear, { side: -1 })),

      // little screw tail
      h('group', { ref: tail, position: [0, 0.86, -0.4], rotation: [-0.9, 0, 0] },
        part({ position: [0, 0.05, 0] }, cyl(0.03, 0.045, 0.12), C.coat)),

      h(Leg, { legRef: legFL, x: 0.14, z: 0.25 }),
      h(Leg, { legRef: legFR, x: -0.14, z: 0.25 }),
      h(Leg, { legRef: legBL, x: 0.14, z: -0.25 }),
      h(Leg, { legRef: legBR, x: -0.14, z: -0.25 })))
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

export function BostonTerrier({ area = 'exterior' }) {
  const cfg = AREAS[area] || AREAS.exterior
  const root = useRef()
  const parts = {
    legFL: useRef(), legFR: useRef(), legBL: useRef(), legBR: useRef(),
    head: useRef(), tail: useRef(), body: useRef()
  }
  const points = useMemo(() => cfg.points.map(([x, z]) => new THREE.Vector3(x, cfg.y, z)), [cfg])
  // Mutable walk state (index of the waypoint we're heading to, pause timer…)
  const st = useRef(null)
  if (!st.current || st.current.area !== area) {
    st.current = { area, target: 1, pause: 1.2, gait: 0, clock: 0, yaw: 0, pos: points[0].clone(), moving: 0 }
    const d = points[1].clone().sub(points[0])
    st.current.yaw = Math.atan2(d.x, d.z)
  }

  useFrame((_, rawDelta) => {
    const s = st.current
    const g = root.current
    if (!g) return
    const delta = Math.min(rawDelta, 0.05)
    s.clock += delta
    const dest = points[s.target]
    const to = dest.clone().sub(s.pos).setY(0)
    const dist = to.length()

    if (s.pause > 0) {
      s.pause -= delta
      s.moving = Math.max(0, s.moving - delta * 4)
      if (s.pause <= 0) s.target = (s.target + 1) % points.length
    } else if (dist < 0.08) {
      s.pause = 1.5 + Math.random() * 3
    } else {
      // turn toward the waypoint first, then trot
      const want = Math.atan2(to.x, to.z)
      const diff = wrapAngle(want - s.yaw)
      s.yaw += diff * Math.min(1, delta * 5)
      const facing = Math.max(0, Math.cos(diff))
      const step = Math.min(dist, cfg.speed * delta * facing)
      s.pos.addScaledVector(to.normalize(), step)
      s.moving = Math.min(1, s.moving + delta * 4)
    }

    const m = s.moving
    s.gait += delta * (2 + 9 * m)
    const swing = Math.sin(s.gait) * 0.55 * m
    g.position.set(s.pos.x, cfg.y, s.pos.z)
    g.rotation.y = s.yaw

    // diagonal trot: FL+BR together, FR+BL together
    parts.legFL.current.rotation.x = swing
    parts.legBR.current.rotation.x = swing
    parts.legFR.current.rotation.x = -swing
    parts.legBL.current.rotation.x = -swing

    const body = parts.body.current
    body.position.y = Math.abs(Math.cos(s.gait)) * 0.04 * m + Math.sin(s.clock * 2.2) * 0.008 * (1 - m)
    body.rotation.z = Math.sin(s.gait) * 0.04 * m

    // head: bobs while trotting; looks around and tilts curiously when stopped
    const head = parts.head.current
    const idle = 1 - m
    head.rotation.y = Math.sin(s.clock * 0.9) * 0.6 * idle
    head.rotation.z = Math.sin(s.clock * 0.6 + 1) * 0.22 * idle
    head.rotation.x = Math.sin(s.gait * 2) * 0.05 * m - 0.08 * idle

    // happy little tail wag, faster when standing around
    parts.tail.current.rotation.z = Math.sin(s.clock * (14 + 8 * idle)) * 0.5
  })

  return h('group', { ref: root, scale: cfg.scale, name: 'boston-terrier' }, h(TerrierModel, { parts }))
}
