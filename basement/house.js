import {
  React, THREE, useThree, useFrame, OrbitControls, Grid, Html,
  BasementShell, BasementBeamPosts, BasementStairs, BasementMechanicals,
  wallWithOpenings
} from './assets/scene.js'

const { createElement: h, useState, useMemo, useRef, useEffect } = React

// ─── Exterior Customizer Palettes (Front Yard Fence Posts/Slats + Front Door) ──
export const FENCE_PALETTE = [
  { id: 'cedar', label: 'Cedar', swatch: '#a65e32', texKey: 'stainedCedar', color: '#ffffff', postColor: '#f0dfd2', cap: '#7b4322', capTop: '#69371b', rough: 0.78 },
  { id: 'white', label: 'White', swatch: '#f5f4ef', texKey: null, color: '#f5f4ef', postColor: '#efeee8', cap: '#e4e2da', capTop: '#dad7cd', rough: 0.58 },
  { id: 'black', label: 'Black', swatch: '#23262b', texKey: null, color: '#23262b', postColor: '#1d2025', cap: '#16181c', capTop: '#111317', rough: 0.55 },
  { id: 'lightWood', label: 'Light wood', swatch: '#d6ae7b', texKey: 'lightCedar', color: '#ffffff', postColor: '#f7ebd8', cap: '#bd9360', capTop: '#a67d4c', rough: 0.76 },
  { id: 'darkWood', label: 'Dark wood', swatch: '#543521', texKey: 'darkCedar', color: '#ffffff', postColor: '#ecdcd0', cap: '#3b2416', capTop: '#2d1a0f', rough: 0.78 },
  { id: 'sage', label: 'Sage', swatch: '#7e9690', texKey: null, color: '#839b95', postColor: '#758d87', cap: '#627873', capTop: '#546964', rough: 0.68 }
]

export const FRONT_DOOR_PALETTE = [
  { id: 'coral', label: 'Coral', swatch: '#df7f6c', texKey: null, color: '#df7f6c', mullion: '#f7f6f2', rough: 0.6 },
  { id: 'black', label: 'Black', swatch: '#22262b', texKey: null, color: '#22262b', mullion: '#22262b', rough: 0.48 },
  { id: 'white', label: 'White', swatch: '#f5f4ef', texKey: null, color: '#f5f4ef', mullion: '#f5f4ef', rough: 0.52 },
  { id: 'turquoise', label: 'Turquoise', swatch: '#2c999e', texKey: null, color: '#2c999e', mullion: '#f7f6f2', rough: 0.54 },
  { id: 'lightWood', label: 'Light wood', swatch: '#d6ae7b', texKey: 'lightCedar', color: '#ffffff', mullion: '#c89e6b', rough: 0.62 },
  { id: 'darkWood', label: 'Dark wood', swatch: '#543521', texKey: 'darkCedar', color: '#ffffff', mullion: '#4d301d', rough: 0.6 }
]

// ─── Exact Blueprint Coordinates (feet, 100% aligned to existing basement in scene.js) ──
// -X = West / Back of house (backofthehouse.png, basement laundry wall at X=-9)
// +X = East / Front of house (NE 47th Ave, outside1.webp, front gable at X=+26)
// -Z = North / Right side from street (Living Room fireplace & brick chimney, Z=-13.75)
// +Z = South / Left side from street (Driveway, coral side door sidehousebackyard.webp, Z=+13.75)
export const HOUSE = {
  backX: -9.75,         // Exact match to basement outer west wall (-9 - 0.75)
  basementEastX: 6.4,   // Exact match to basement inner east wall (stairs X: 3.4..6.4)
  frontX: 20.8,         // Living Room & Kitchen street-facing front exterior wall (flush per blueprint.jpg!)
  gableFrontX: 26.6,    // Projecting Front Clipped Gable (Dining + Coral Front Door, 5.8' forward of frontX)
  kitchenEastX: 20.8,   // Kitchen East street-facing wall (flush with frontX, 6.55' wide Z=7.2..13.75 per blueprint.jpg!)
  northZ: -15.84,       // Blueprint-exact 30'7" attic / 30'5" basement interior N-S (inner face -15.29!)
  gableNorthZ: -5.2,    // Entry North step-out wall (Living front wall Z=-15.84..-5.2, Gable Z=-5.2..+7.2)
  diningSouthZ: 7.2,    // Dining Room South exterior wall (6-over-1 window; Kitchen street wall Z=7.2..15.84!)
  southZ: 15.84,        // Blueprint-exact South exterior wall (inner face +15.29, coral side door!)
  gradeY: 5.2,          // Exterior ground / driveway elevation
  floor1Y: 8.0,         // Main floor (Floor 1) finished oak surface
  ceil1Y: 16.4,         // Main floor ceiling (8.4' ceiling height)
  floor2Y: 17.0,        // Finished attic (Floor 2) wood floor surface
  kneeY: 21.333,        // Attic knee-wall top (52" = 4'4", exact measurement from /bath/projects.json!)
  atticCeilY: 25.0,     // Attic flat collar-tie ceiling (96" = 8'0", exact measurement from /bath/projects.json!)
  ridgeY: 28.5,         // Main exterior N-S roof ridge peak (along X = 5.4, clears 52"->96" attic vault cleanly!)
  ridgeX: 5.4,          // Centerline of main N-S roof ridge
  wallT: 0.55,          // Exterior wall thickness
  intT: 0.40            // Interior partition thickness
}

// ─── Level focus stages (Whole House mode) ────────────────────────────────────
export const houseLevels = [
  {
    id: 'exterior',
    shortLabel: 'Exterior',
    title: 'Full exterior · 1927 English Bungalow',
    description: 'Painted cedar shake siding, sage-green trim, coral front & side doors, clipped front gable, brick chimney and front concrete steps.'
  },
  {
    id: 'attic',
    shortLabel: 'Attic (Fl. 2)',
    title: 'Finished attic · Primary suite & walk-in closet',
    description: 'Roof removed to show the vaulted 30\'×14\' wood-floor primary bedroom, knee-wall shelves, stairs and carpeted clipped-gable closet.'
  },
  {
    id: 'main',
    shortLabel: 'Main floor',
    title: 'Main floor (Floor 1) · Living, dining, oblique kitchen, hall, bath & 2 beds',
    description: 'Blueprint-accurate Floor 1: front entry with dining room & 45° oblique kitchen on the left, fireplace living room on the right, arched stair entry, Bed 1, rear hall, bath & Bed 2.'
  },
  {
    id: 'basement',
    shortLabel: 'Basement',
    title: 'Existing basement · Barebone foundation below',
    description: 'Main floor removed to show the existing barebone basement (15\'4" wide) aligned directly beneath the rear bedrooms, bath, stairs and side door.'
  },
  {
    id: 'cutaway',
    shortLabel: 'Dollhouse',
    title: 'Three-level architectural cutaway',
    description: 'All three levels stacked with roof lifted and camera-facing exterior walls peeled back for a full architectural cross-section.'
  }
]

export const walkthroughSpawns = {
  main: {
    position: [18.0, HOUSE.floor1Y + 5.35, -2.0],
    yaw: Math.PI * 0.44,
    pitch: -0.04,
    speed: 9.0,
    bounds: { x: [-8.8, 25.6], z: [-14.7, 14.7] }
  },
  attic: {
    position: [4.9, HOUSE.floor2Y + 5.25, -1.5],
    yaw: 0.0,
    pitch: -0.04,
    speed: 8.5,
    bounds: { x: [-1.8, 25.4], z: [-14.7, 14.7] }
  },
  closet: {
    position: [14.2, HOUSE.floor2Y + 4.45, 3.0],
    yaw: -Math.PI * 0.5,
    pitch: -0.06,
    speed: 6.0,
    bounds: { x: [12.0, 25.4], z: [-0.1, 6.1] }
  },
  basement: {
    position: [1.5, 5.35, 4.0],
    yaw: Math.PI * 0.28,
    pitch: -0.05,
    speed: 8.5,
    bounds: { x: [-8.3, 25.2], z: [-14.4, 14.4] }
  },
  basementReno: {
    position: [1.5, 5.35, 4.0],
    yaw: Math.PI * 0.28,
    pitch: -0.05,
    speed: 8.5,
    bounds: { x: [-8.3, 5.6], z: [-12.2, 12.2] }
  },
  backyard: {
    position: [-28.5, HOUSE.gradeY + 5.4, -3.5],
    yaw: -Math.PI * 0.62,
    pitch: -0.04,
    speed: 13.5,
    bounds: { x: [-47.2, 40.5], z: [-17.8, 26.4] }
  },
  exterior: {
    position: [37.5, HOUSE.gradeY + 5.4, -3.0],
    yaw: Math.PI * 0.5,
    pitch: 0.03,
    speed: 13.5,
    bounds: { x: [-47.2, 44.5], z: [-18.0, 26.4] }
  }
}

// ─── Reusable First-Person Walkthrough Controller (Arrow Keys + WASD + Drag Look) ─
export function FirstPersonWalkRig({ active, areaKey, resetTrigger, controls, apiRef, poseRef }) {
  const { camera, gl, controls: threeControls } = useThree()
  const orbitControls = controls || threeControls
  const yawRef = useRef(0)
  const pitchRef = useRef(0)
  const velRef = useRef({ x: 0, z: 0 })
  const keysRef = useRef(new Set())
  const dragRef = useRef({ down: false, x: 0, y: 0 })
  const spawnRef = useRef(walkthroughSpawns.main)

  function applyCameraLook() {
    camera.rotation.order = 'YXZ'
    camera.rotation.y = yawRef.current
    camera.rotation.x = pitchRef.current
    camera.rotation.z = 0
  }

  function clampToBounds(x, z, b) {
    return [
      Math.max(b.x[0], Math.min(b.x[1], x)),
      Math.max(b.z[0], Math.min(b.z[1], z))
    ]
  }

  // Enter / reset first-person spawn whenever walkMode activates or area/reset changes
  useEffect(() => {
    if (!active) return
    const spawn = walkthroughSpawns[areaKey] || walkthroughSpawns.main
    spawnRef.current = spawn
    if (orbitControls) orbitControls.enabled = false
    camera.position.set(...spawn.position)
    yawRef.current = spawn.yaw
    pitchRef.current = spawn.pitch
    velRef.current.x = 0
    velRef.current.z = 0
    camera.fov = 66
    camera.updateProjectionMatrix()
    applyCameraLook()
  }, [active, areaKey, resetTrigger, camera, orbitControls])

  // Keyboard arrows + WASD listeners (capture movement keys while walkthrough is active)
  useEffect(() => {
    if (!active) {
      keysRef.current.clear()
      return
    }
    const navKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'])
    const onKeyDown = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target?.closest?.('input,textarea,select')) return
      if (!navKeys.has(e.code)) return
      e.preventDefault()
      keysRef.current.add(e.code)
      if (e.shiftKey) keysRef.current.add('Shift')
    }
    const onKeyUp = e => {
      keysRef.current.delete(e.code)
      if (!e.shiftKey) keysRef.current.delete('Shift')
    }
    const onBlur = () => keysRef.current.clear()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      keysRef.current.clear()
    }
  }, [active])

  // Pointer / touch drag on the WebGL canvas to look around 360° smoothly
  useEffect(() => {
    if (!active) return
    const dom = gl.domElement
    const onDown = e => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return
      dragRef.current = { down: true, x: e.clientX, y: e.clientY }
    }
    const onMove = e => {
      if (!dragRef.current.down) return
      const dx = e.clientX - dragRef.current.x
      const dy = e.clientY - dragRef.current.y
      dragRef.current.x = e.clientX
      dragRef.current.y = e.clientY
      yawRef.current += dx * 0.0044
      pitchRef.current = Math.max(-1.1, Math.min(1.1, pitchRef.current + dy * 0.0036))
    }
    const onUp = () => { dragRef.current.down = false }
    dom.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      dom.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      dragRef.current.down = false
    }
  }, [active, gl])

  // Wire HUD buttons (+/-/Turn/Pose) while walking
  useEffect(() => {
    if (!active) return
    if (poseRef) {
      poseRef.current = () => {
        const fwdX = -Math.sin(yawRef.current) * Math.cos(pitchRef.current)
        const fwdY = Math.sin(pitchRef.current)
        const fwdZ = -Math.cos(yawRef.current) * Math.cos(pitchRef.current)
        return [
          camera.position.x, camera.position.y, camera.position.z,
          camera.position.x + fwdX * 8, camera.position.y + fwdY * 8, camera.position.z + fwdZ * 8
        ]
      }
    }
    if (!apiRef) return
    apiRef.current = {
      zoom(factor) {
        // + (factor < 1) steps forward; - (factor > 1) steps backward
        const step = factor < 1 ? 2.6 : -2.6
        const fx = -Math.sin(yawRef.current)
        const fz = -Math.cos(yawRef.current)
        const [nx, nz] = clampToBounds(camera.position.x + fx * step, camera.position.z + fz * step, spawnRef.current.bounds)
        camera.position.x = nx
        camera.position.z = nz
      },
      turn(dir) {
        yawRef.current += dir * (Math.PI / 6)
        applyCameraLook()
      }
    }
  }, [active, camera, apiRef, poseRef])

  useFrame((_, delta) => {
    if (!active) return
    const dt = Math.min(delta, 0.05)
    const keys = keysRef.current
    const spawn = spawnRef.current
    const turnSpeed = 1.75
    const shift = keys.has('Shift')

    // ArrowLeft/ArrowRight turn smoothly (or strafe when holding Shift)
    if (!shift) {
      if (keys.has('ArrowLeft')) yawRef.current += turnSpeed * dt
      if (keys.has('ArrowRight')) yawRef.current -= turnSpeed * dt
    }

    const fwd = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0)
    const strafe = (keys.has('KeyD') || (shift && keys.has('ArrowRight')) ? 1 : 0) - (keys.has('KeyA') || (shift && keys.has('ArrowLeft')) ? 1 : 0)

    const fx = -Math.sin(yawRef.current)
    const fz = -Math.cos(yawRef.current)
    const rx = Math.cos(yawRef.current)
    const rz = -Math.sin(yawRef.current)

    let dx = fx * fwd + rx * strafe
    let dz = fz * fwd + rz * strafe
    const mag = Math.hypot(dx, dz)
    if (mag > 0.001) {
      dx = (dx / mag) * spawn.speed
      dz = (dz / mag) * spawn.speed
    }

    const damp = 1 - Math.exp(-12 * dt)
    velRef.current.x += (dx - velRef.current.x) * damp
    velRef.current.z += (dz - velRef.current.z) * damp

    const [nx, nz] = clampToBounds(
      camera.position.x + velRef.current.x * dt,
      camera.position.z + velRef.current.z * dt,
      spawn.bounds
    )
    camera.position.x = nx
    camera.position.y = spawn.position[1]
    camera.position.z = nz
    applyCameraLook()
  })

  return null
}

// ─── Per-area navigation constraints (smooth, bounded interior & exterior orbit) ─
export const areaNavConfig = {
  exterior: {
    minDistance: 6.5,
    maxDistance: 135,
    minCamY: HOUSE.gradeY + 0.6,
    maxPolarAngle: Math.PI * 0.52,
    rotateSpeed: 0.82,
    zoomSpeed: 0.95,
    panSpeed: 0.95,
    targetBounds: { x: [-48, 44], y: [5.6, 26.0], z: [-24, 30] }
  },
  main: {
    minDistance: 1.5,
    maxDistance: 68,
    minCamY: HOUSE.floor1Y + 1.2,
    maxPolarAngle: Math.PI * 0.56,
    rotateSpeed: 0.78,
    zoomSpeed: 0.9,
    panSpeed: 0.85,
    targetBounds: { x: [-11, 27], y: [8.8, 16.0], z: [-17, 17] }
  },
  basement: {
    minDistance: 1.4,
    maxDistance: 60,
    minCamY: 1.2,
    maxPolarAngle: Math.PI * 0.56,
    rotateSpeed: 0.78,
    zoomSpeed: 0.9,
    panSpeed: 0.85,
    targetBounds: { x: [-11, 27], y: [0.6, 7.6], z: [-17, 17] }
  },
  attic: {
    minDistance: 1.4,
    maxDistance: 58,
    minCamY: HOUSE.floor2Y + 1.2,
    maxPolarAngle: Math.PI * 0.56,
    rotateSpeed: 0.76,
    zoomSpeed: 0.88,
    panSpeed: 0.82,
    targetBounds: { x: [-4, 26], y: [17.8, 25.0], z: [-17, 17] }
  },
  closet: {
    minDistance: 1.2,
    maxDistance: 26,
    minCamY: HOUSE.floor2Y + 1.0,
    maxPolarAngle: Math.PI * 0.56,
    rotateSpeed: 0.65,
    zoomSpeed: 0.8,
    panSpeed: 0.65,
    targetBounds: { x: [12.5, 26.2], y: [17.6, 22.2], z: [-1.0, 7.0] }
  },
  dollhouse: {
    minDistance: 3.0,
    maxDistance: 95,
    minCamY: 1.2,
    maxPolarAngle: Math.PI * 0.54,
    rotateSpeed: 0.8,
    zoomSpeed: 0.95,
    panSpeed: 0.9,
    targetBounds: { x: [-16, 34], y: [1.0, 26.0], z: [-22, 22] }
  }
}

// ─── Camera presets for Whole House mode ──────────────────────────────────────
export const houseCameras = [
  {
    id: 'house-overview',
    name: '3D overview',
    description: 'Isometric 3/4 street view of the house, fenced front yard, driveway & backyard',
    position: [58, 34, 46],
    target: [6.0, 11.8, 3.5],
    fov: 52,
    topDown: false,
    outside: true,
    navArea: 'exterior'
  },
  {
    id: 'house-main',
    name: 'Main floor',
    description: 'Zoomed 3/4 architectural cutaway of the entire main floor',
    position: [31, 30, 26],
    target: [7.5, 10.4, 0.5],
    fov: 54,
    topDown: false,
    outside: false,
    suggestLevel: 2,
    navArea: 'main'
  },
  {
    id: 'house-basement',
    name: 'Basement',
    description: 'Zoomed 3/4 architectural cutaway of the existing basement & storage room',
    position: [26, 24, 24],
    target: [5.5, 2.6, 1.5],
    fov: 54,
    topDown: false,
    outside: false,
    suggestLevel: 3,
    navArea: 'basement'
  },
  {
    id: 'house-attic',
    name: 'Finished attic',
    description: 'Zoomed 3/4 view of the vaulted primary suite, stairs, storage walls & closet opening',
    position: [25, 35, 24],
    target: [7.5, 19.4, 0.8],
    fov: 54,
    topDown: false,
    outside: false,
    suggestLevel: 1,
    navArea: 'attic'
  },
  {
    id: 'house-attic-closet',
    name: 'Attic closet',
    description: 'Clipped-gable walk-in closet off the primary suite, looking East toward its small 6-lite window (attic3closetfloor2.webp)',
    position: [13.5, 24.4, 5.4],
    target: [20.0, 18.8, 2.9],
    fov: 56,
    topDown: false,
    outside: false,
    suggestLevel: 1,
    navArea: 'closet'
  },
  {
    id: 'house-plan',
    name: 'Floor plan',
    description: 'Top-down blueprint plan view (Front at bottom, matching blueprint.jpg)',
    position: [8.0, 68, 0.1],
    target: [8.0, 9.0, 0.0],
    fov: 54,
    topDown: true,
    outside: true,
    navArea: 'exterior'
  },
  {
    id: 'house-front',
    name: 'Front yard & fence',
    description: 'Street view of the stained cedar front yard fence, walkway, lawn, driveway & car gate',
    position: [59, 15.2, 11.5],
    target: [26.0, 10.6, 2.2],
    fov: 52,
    topDown: false,
    outside: true,
    navArea: 'exterior'
  },
  {
    id: 'house-back',
    name: 'Driveway & car gate',
    description: 'Looking straight down the left-side car driveway, through the wooden car gate & coral side door toward the garage',
    position: [45, 16.2, 21.5],
    target: [-2.0, 9.5, 18.5],
    fov: 52,
    topDown: false,
    outside: true,
    navArea: 'exterior'
  },
  {
    id: 'house-backyard',
    name: 'Backyard, pergola & garage',
    description: 'Backyard grass lawn, raised rock-bordered garden beds, cedar pergola, basketball hoop & 2-car garage',
    position: [-44, 25.5, -1.5],
    target: [-19.0, 9.2, 5.0],
    fov: 56,
    topDown: false,
    outside: true,
    navArea: 'exterior'
  },
  {
    id: 'house-pergola',
    name: 'Pergola & rock garden',
    description: 'Close-up of the cedar pergola with string lights, concrete patio & rock-bordered raised garden beds',
    position: [-27.5, 13.5, -2.8],
    target: [-14.2, 8.4, 3.2],
    fov: 56,
    topDown: false,
    outside: true,
    navArea: 'exterior'
  },
  {
    id: 'house-living',
    name: 'Living & arch entry',
    description: 'Living room, fireplace, built-in hutch, sconce wall & arched entry to upstairs',
    position: [19.2, 13.0, -3.5],
    target: [4.5, 11.4, -3.5],
    fov: 60,
    topDown: false,
    outside: false,
    suggestLevel: 2,
    navArea: 'main'
  },
  {
    id: 'house-kitchen',
    name: 'Dining & oblique kitchen',
    description: 'Dining room looking through the 45° oblique entry into the pale-sage kitchen',
    position: [22.8, 13.0, 4.2],
    target: [11.0, 11.2, 9.8],
    fov: 60,
    topDown: false,
    outside: false,
    suggestLevel: 2,
    navArea: 'main'
  },
  {
    id: 'house-attic-bath',
    name: 'Attic bath (proposed)',
    description: 'Proposed second-floor L-shaped bathroom tucked beside the attic stairs',
    position: [11.2, 27.8, -5.2],
    target: [2.0, 19.2, 3.4],
    fov: 58,
    topDown: false,
    outside: false,
    suggestLevel: 1,
    suggestAtticBath: true,
    navArea: 'attic'
  },
  {
    id: 'house-attic-storage',
    name: 'Attic built-in storage',
    description: 'Proposed knee-wall built-in drawers and cabinets carved under the roof eaves',
    position: [5.4, 24.4, 5.2],
    target: [5.4, 18.6, -7.8],
    fov: 58,
    topDown: false,
    outside: false,
    suggestLevel: 1,
    suggestAtticStorage: true,
    navArea: 'attic'
  },
  {
    id: 'house-hall-bath',
    name: 'Stairs, Bed 1 & hall',
    description: 'Facing the bottom of the attic stairs from the living room through the aligned arched entry',
    position: [4.9, 12.5, -3.8],
    target: [4.9, 11.4, 6.4],
    fov: 60,
    topDown: false,
    outside: false,
    suggestLevel: 2,
    navArea: 'main'
  }
]

// ─── Procedural architectural textures (cached once) ──────────────────────────
let _texCache = null
function getTextures() {
  if (_texCache) return _texCache

  const make = (w, h, repX, repY, draw) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repX, repY)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }

  const oakFloor = make(512, 512, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#c49660'
    ctx.fillRect(0, 0, w, h)
    const rows = 16
    const rh = h / rows
    for (let i = 0; i < rows; i++) {
      const shade = ((i * 37) % 19) - 9
      ctx.fillStyle = `rgb(${194 + shade}, ${148 + Math.round(shade * 0.85)}, ${94 + Math.round(shade * 0.65)})`
      ctx.fillRect(0, i * rh, w, rh)
      ctx.fillStyle = 'rgba(110, 72, 34, 0.08)'
      for (let g = 0; g < 3; g++) ctx.fillRect(0, i * rh + ((g * 11 + i * 5) % rh), w, 1.5)
      ctx.fillStyle = 'rgba(92, 58, 26, 0.24)'
      ctx.fillRect(0, i * rh, w, 1.2)
      ctx.fillRect((i * 157 + 43) % w, i * rh, 1.5, rh)
    }
  })

  const atticFloor = make(512, 512, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#b98249'
    ctx.fillRect(0, 0, w, h)
    const rows = 14
    const rh = h / rows
    for (let i = 0; i < rows; i++) {
      const shade = ((i * 41) % 21) - 10
      ctx.fillStyle = `rgb(${186 + shade}, ${131 + Math.round(shade * 0.85)}, ${74 + Math.round(shade * 0.6)})`
      ctx.fillRect(0, i * rh, w, rh)
      ctx.fillStyle = 'rgba(90, 52, 22, 0.22)'
      ctx.fillRect(0, i * rh, w, 1.2)
      ctx.fillRect((i * 179 + 61) % w, i * rh, 1.5, rh)
    }
  })

  const travertine = make(512, 512, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#cfc1aa'
    ctx.fillRect(0, 0, w, h)
    const n = 4
    const s = w / n
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const d = ((r * 7 + c * 13) % 13) - 6
        ctx.fillStyle = `rgb(${207 + d}, ${192 + d}, ${169 + d})`
        ctx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4)
        ctx.fillStyle = 'rgba(130, 112, 88, 0.10)'
        ctx.fillRect(c * s + 16, r * s + 22, 28, 12)
        ctx.fillRect(c * s + 64, r * s + 74, 24, 9)
      }
    }
    ctx.strokeStyle = '#a4947e'
    ctx.lineWidth = 3
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke()
    }
  })

  const bathTile = make(512, 512, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = '#f5f4ef'
    ctx.fillRect(0, 0, w, h)
    const n = 8
    const s = w / n
    ctx.strokeStyle = '#d6d4cc'
    ctx.lineWidth = 2
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke()
    }
  })

  const cedarShake = make(512, 512, 3, 3, (ctx, w, h) => {
    ctx.fillStyle = '#eceae2'
    ctx.fillRect(0, 0, w, h)
    const courses = 10
    const ch = h / courses
    for (let r = 0; r < courses; r++) {
      const y = r * ch
      const grad = ctx.createLinearGradient(0, y, 0, y + ch)
      grad.addColorStop(0, '#dad7cd')
      grad.addColorStop(0.14, '#eeece4')
      grad.addColorStop(0.88, '#e8e6dd')
      grad.addColorStop(1, '#cfccc2')
      ctx.fillStyle = grad
      ctx.fillRect(0, y, w, ch)
      ctx.fillStyle = 'rgba(72, 74, 70, 0.28)'
      ctx.fillRect(0, y + ch - 2, w, 2)
      ctx.fillStyle = 'rgba(85, 86, 80, 0.16)'
      let x = (r * 53) % 72
      while (x < w) {
        ctx.fillRect(x, y, 1.5, ch)
        x += 58 + ((r * 29 + x) % 34)
      }
    }
  })

  const roofShingle = make(512, 512, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#5b544c'
    ctx.fillRect(0, 0, w, h)
    const rows = 14
    const rh = h / rows
    for (let r = 0; r < rows; r++) {
      const y = r * rh
      let x = -((r * 47) % 64)
      while (x < w) {
        const sw = 48 + ((r * 19 + Math.abs(x)) % 36)
        const d = ((r * 13 + Math.abs(x) * 7) % 18) - 9
        ctx.fillStyle = `rgb(${92 + d}, ${85 + d}, ${77 + d})`
        ctx.fillRect(x, y, sw - 2, rh - 2)
        ctx.fillStyle = 'rgba(26, 22, 18, 0.36)'
        ctx.fillRect(x, y + rh - 2.5, sw, 2.5)
        ctx.fillRect(x + sw - 2, y, 2, rh)
        x += sw
      }
    }
  })

  const fireplaceTile = make(256, 256, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = '#c8b396'
    ctx.fillRect(0, 0, w, h)
    const n = 6
    const s = w / n
    const palette = ['#cbb597', '#b99c79', '#d6c6ae', '#bfa685', '#ceb99c', '#a98d6c']
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = palette[(r * 5 + c * 3) % palette.length]
        ctx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4)
      }
    }
  })

  const redBrick = make(256, 256, 2, 5, (ctx, w, h) => {
    ctx.fillStyle = '#c2b9ad'
    ctx.fillRect(0, 0, w, h)
    const rows = 10
    const rh = h / rows
    const bw = w / 4
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2)
      for (let c = -1; c <= 4; c++) {
        const d = ((r * 11 + c * 17) % 24) - 12
        ctx.fillStyle = `rgb(${156 + d}, ${82 + Math.round(d * 0.5)}, ${65 + Math.round(d * 0.4)})`
        ctx.fillRect(c * bw + off + 2, r * rh + 2, bw - 4, rh - 4)
      }
    }
  })

  const closetCarpet = make(256, 256, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#cfc6b5'
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(130,118,98,0.12)' : 'rgba(255,250,242,0.12)'
      ctx.fillRect(0, y, w, 2)
    }
  })

  // Unfinished concrete walls & slab matching existing barebone basement in scene.js
  const concreteWall = make(256, 256, 3, 2, (ctx, w, h) => {
    ctx.fillStyle = '#d6d3ca'
    ctx.fillRect(0, 0, w, h)
    let seed = 4219
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    for (let i = 0; i < 900; i++) {
      const x = rnd() * w
      const y = rnd() * h
      const sw = 3 + rnd() * 14
      const sh = 3 + rnd() * 10
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(110,106,98,0.045)' : 'rgba(250,248,242,0.055)'
      ctx.fillRect(x, y, sw, sh)
    }
    ctx.fillStyle = 'rgba(120,116,108,0.08)'
    for (let y = 32; y < h; y += 64) ctx.fillRect(0, y, w, 1.5)
  })

  const concreteFloor = make(256, 256, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#8b8e89'
    ctx.fillRect(0, 0, w, h)
    let seed = 9187
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    for (let i = 0; i < 1200; i++) {
      const x = rnd() * w
      const y = rnd() * h
      const s = 2 + rnd() * 9
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(50,52,48,0.055)' : 'rgba(220,222,216,0.045)'
      ctx.fillRect(x, y, s, s)
    }
  })

  // Dark walnut LVP floor planks matching /bath (angle-wallheater: #5a3a24)
  const darkWalnutLvp = make(512, 512, 3, 3, (ctx, w, h) => {
    ctx.fillStyle = '#5a3a24'
    ctx.fillRect(0, 0, w, h)
    const rows = 12
    const rh = h / rows
    for (let i = 0; i < rows; i++) {
      const shade = ((i * 29) % 15) - 7
      ctx.fillStyle = `rgb(${90 + shade}, ${58 + Math.round(shade * 0.75)}, ${36 + Math.round(shade * 0.55)})`
      ctx.fillRect(0, i * rh, w, rh)
      ctx.fillStyle = 'rgba(28, 16, 8, 0.14)'
      for (let g = 0; g < 3; g++) ctx.fillRect(0, i * rh + ((g * 13 + i * 7) % rh), w, 1.4)
      ctx.fillStyle = 'rgba(24, 14, 8, 0.34)'
      ctx.fillRect(0, i * rh, w, 1.3)
      ctx.fillRect((i * 193 + 71) % w, i * rh, 1.6, rh)
    }
  })

  // Sage-green 3x6 running-bond subway tile with light grout matching /bath (#9fae99)
  const sageSubwayTile = make(512, 512, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = '#e7eae4'
    ctx.fillRect(0, 0, w, h)
    const rows = 12
    const cols = 6
    const rh = h / rows
    const cw = w / cols
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw / 2)
      for (let c = -1; c <= cols; c++) {
        const d = ((r * 13 + c * 17) % 11) - 5
        ctx.fillStyle = `rgb(${159 + d}, ${174 + d}, ${153 + d})`
        ctx.fillRect(c * cw + off + 2.2, r * rh + 2.2, cw - 4.4, rh - 4.4)
        ctx.fillStyle = 'rgba(255,255,255,0.09)'
        ctx.fillRect(c * cw + off + 3, r * rh + 3, cw - 6, 4)
      }
    }
  })

  // Lush Pacific Northwest lawn grass texture
  const lawnGrass = make(512, 512, 6, 6, (ctx, w, h) => {
    ctx.fillStyle = '#5f873f'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 4200; i++) {
      const x = (i * 157 + 23) % w
      const y = (i * 211 + 41) % h
      const v = (i * 31) % 30 - 15
      ctx.fillStyle = `rgb(${95 + v}, ${136 + Math.round(v * 1.1)}, ${60 + Math.round(v * 0.6)})`
      ctx.fillRect(x, y, 2.5, 6 + (i % 5))
    }
    for (let i = 0; i < 900; i++) {
      const x = (i * 331 + 17) % w
      const y = (i * 197 + 89) % h
      ctx.fillStyle = i % 3 === 0 ? 'rgba(156, 178, 92, 0.24)' : 'rgba(54, 86, 36, 0.22)'
      ctx.fillRect(x, y, 10, 8)
    }
  })

  // Weathered Portland driveway / patio concrete with hairline joints & subtle warmth
  const drivewayConcrete = make(512, 512, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#aba89e'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2400; i++) {
      const x = (i * 173 + 19) % w
      const y = (i * 263 + 37) % h
      const s = 3 + (i % 10)
      const d = (i % 26) - 13
      ctx.fillStyle = `rgba(${158 + d}, ${156 + d}, ${146 + d}, 0.28)`
      ctx.fillRect(x, y, s, s)
    }
    ctx.strokeStyle = 'rgba(72, 70, 62, 0.26)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2)
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h)
    ctx.stroke()
  })

  // Dark basalt crushed gravel / river-rock garden bed fill (IMG_4195)
  const darkGravel = make(512, 512, 5, 5, (ctx, w, h) => {
    ctx.fillStyle = '#53575c'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 3600; i++) {
      const x = (i * 139 + 11) % w
      const y = (i * 277 + 53) % h
      const r = 1.6 + (i % 4)
      const d = (i % 54) - 24
      ctx.fillStyle = `rgb(${84 + d}, ${88 + d}, ${92 + d})`
      ctx.beginPath()
      ctx.ellipse(x, y, r * 1.25, r * 0.85, (i % 6) * 0.5, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // Rich dark bark mulch for front planting beds
  const barkMulch = make(512, 512, 4, 4, (ctx, w, h) => {
    ctx.fillStyle = '#473426'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i++) {
      const x = (i * 149 + 31) % w
      const y = (i * 223 + 17) % h
      const d = (i % 24) - 12
      ctx.fillStyle = `rgb(${76 + d}, ${55 + Math.round(d * 0.8)}, ${39 + Math.round(d * 0.6)})`
      ctx.fillRect(x, y, 7 + (i % 6), 2.5 + (i % 3))
    }
  })

  // Weathered vertical cedar privacy fence boards
  const weatheredFence = make(512, 512, 3, 1, (ctx, w, h) => {
    ctx.fillStyle = '#8b7b6b'
    ctx.fillRect(0, 0, w, h)
    const planks = 12
    const pw = w / planks
    for (let i = 0; i < planks; i++) {
      const d = ((i * 23) % 24) - 12
      ctx.fillStyle = `rgb(${139 + d}, ${122 + Math.round(d * 0.9)}, ${105 + Math.round(d * 0.8)})`
      ctx.fillRect(i * pw + 1.5, 0, pw - 3, h)
      ctx.fillStyle = 'rgba(55, 45, 36, 0.16)'
      for (let g = 0; g < 4; g++) ctx.fillRect(i * pw + ((g * 9 + i * 5) % pw), 0, 1.5, h)
      ctx.fillStyle = 'rgba(42, 34, 28, 0.5)'
      ctx.fillRect(i * pw, 0, 2, h)
    }
  })

  // Warm sunlit reddish-brown stained cedar wood (front horizontal fence & backyard pergola — IMG_0414 & IMG_4195)
  const stainedCedar = make(512, 512, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = '#ad6338'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 42; i++) {
      const y = (i * 13) % h
      const d = ((i * 19) % 24) - 12
      ctx.fillStyle = `rgba(${164 + d}, ${92 + Math.round(d * 0.65)}, ${52 + Math.round(d * 0.5)}, 0.52)`
      ctx.fillRect(0, y, w, 5 + (i % 6))
    }
  })

  const lightCedar = make(512, 512, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = '#d7b282'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 42; i++) {
      const y = (i * 13) % h
      const d = ((i * 19) % 22) - 11
      ctx.fillStyle = `rgba(${206 + d}, ${168 + Math.round(d * 0.8)}, ${118 + Math.round(d * 0.65)}, 0.52)`
      ctx.fillRect(0, y, w, 5 + (i % 6))
    }
  })

  const darkCedar = make(512, 512, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = '#563622'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 42; i++) {
      const y = (i * 13) % h
      const d = ((i * 19) % 18) - 9
      ctx.fillStyle = `rgba(${78 + d}, ${48 + Math.round(d * 0.7)}, ${30 + Math.round(d * 0.5)}, 0.55)`
      ctx.fillRect(0, y, w, 5 + (i % 6))
    }
  })

  // Turquoise & coral patterned outdoor patio rug under the pergola (IMG_4195)
  const patioRug = make(512, 512, 1, 1, (ctx, w, h) => {
    ctx.fillStyle = '#48b8c2'
    ctx.fillRect(0, 0, w, h)
    // Coral-pink & warm-gold decorative border
    ctx.strokeStyle = '#e07a9c'; ctx.lineWidth = 34; ctx.strokeRect(24, 24, w - 48, h - 48)
    ctx.strokeStyle = '#e6b462'; ctx.lineWidth = 10; ctx.strokeRect(48, 48, w - 96, h - 96)
    ctx.strokeStyle = '#e07a9c'; ctx.lineWidth = 6; ctx.strokeRect(64, 64, w - 128, h - 128)
    // Soft floral medallion motifs
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const cx = 165 + c * 182
        const cy = 128 + r * 128
        ctx.fillStyle = 'rgba(182, 214, 118, 0.55)'
        ctx.beginPath(); ctx.ellipse(cx, cy, 48, 34, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(224, 122, 156, 0.55)'
        ctx.beginPath(); ctx.ellipse(cx, cy, 24, 18, 0, 0, Math.PI * 2); ctx.fill()
      }
    }
  })

  _texCache = {
    oakFloor, atticFloor, travertine, bathTile, cedarShake, roofShingle,
    fireplaceTile, redBrick, closetCarpet, concreteWall, concreteFloor,
    darkWalnutLvp, sageSubwayTile,
    lawnGrass, drivewayConcrete, darkGravel, barkMulch, weatheredFence, stainedCedar, lightCedar, darkCedar, patioRug
  }
  return _texCache
}

// ─── Reusable architectural primitives ────────────────────────────────────────

// Axis-aligned wall with openings in world coordinates
// axis === 'x': spans X from min..max at world Z = fixed (centered on fixed)
// axis === 'z': spans Z from min..max at world X = fixed (centered on fixed)
function Wall({
  axis, fixed, min, max, y, height, thickness,
  openings = [], color = '#f5f4ef', map = null, roughness = 0.85,
  metalness = 0, name
}) {
  const length = max - min
  const mid = (min + max) / 2
  const geom = useMemo(() => {
    const localOpenings = openings.map(o => ({
      centerU: o.center - mid,
      centerV: o.bottomY - y + o.height / 2,
      width: o.width,
      height: o.height
    }))
    return wallWithOpenings(length, height, thickness, localOpenings)
  }, [length, height, thickness, y, mid, JSON.stringify(openings)])

  const position = axis === 'x'
    ? [mid, y, fixed - thickness / 2]
    : [fixed + thickness / 2, y, mid]
  const rotation = axis === 'x' ? [0, 0, 0] : [0, -Math.PI / 2, 0]

  return h('mesh', { name, geometry: geom, position, rotation, castShadow: true, receiveShadow: true },
    h('meshStandardMaterial', { color, map, roughness, metalness }))
}

// Bungalow window (interior white casing, exterior sage-green casing, glass + mullions)
// exteriorSide: +1 => local +Z; -1 => local -Z
//   axis === 'x': local +Z = world +Z (South wall +Z => +1, North wall -Z => -1)
//   axis === 'z': rot -PI/2 => local +Z = world -X (Back/West wall -X => +1, Front/East wall +X => -1)
function WindowUnit({
  axis, fixed, center, sillY, width, height, depth = 0.62,
  style = '6over1', exteriorSide = 1, showExteriorTrim = true
}) {
  const pos = axis === 'x'
    ? [center, sillY + height / 2, fixed]
    : [fixed, sillY + height / 2, center]
  const rot = axis === 'x' ? [0, 0, 0] : [0, -Math.PI / 2, 0]
  const extZ = exteriorSide * (depth / 2 + 0.03)
  const intZ = -exteriorSide * (depth / 2 + 0.02)
  const frameT = 0.14
  const trimW = 0.28
  const sage = '#8ea59f'
  const white = '#f7f6f2'

  const mullions = []
  if (style === 'picture') {
    const barY = height * 0.28
    mullions.push([0, barY, width - frameT * 2, 0.055])
    const cols = 6
    const topH = height / 2 - barY - frameT / 2
    const topMidY = barY + topH / 2
    for (let i = 1; i < cols; i++) {
      mullions.push([-width / 2 + (width / cols) * i, topMidY, 0.04, topH])
    }
  } else if (style === '6over1') {
    mullions.push([0, 0.02, width - frameT * 2, 0.07])
    const uh = height / 2 - frameT
    mullions.push([0, uh / 2 + 0.02, width - frameT * 2, 0.038])
    mullions.push([-width / 6, uh / 2 + 0.02, 0.038, uh])
    mullions.push([width / 6, uh / 2 + 0.02, 0.038, uh])
  } else if (style === 'double-wide') {
    mullions.push([0, 0, 0.09, height - frameT * 2])
    mullions.push([0, 0.05, width - frameT * 2, 0.04])
    mullions.push([-width / 4, 0, 0.04, height - frameT * 2])
    mullions.push([width / 4, 0, 0.04, height - frameT * 2])
  } else {
    mullions.push([0, 0, width - frameT * 2, 0.042])
    mullions.push([-width / 6, 0, 0.04, height - frameT * 2])
    mullions.push([width / 6, 0, 0.04, height - frameT * 2])
  }

  return h('group', { position: pos, rotation: rot },
    h('mesh', null,
      h('boxGeometry', { args: [width - frameT, height - frameT, 0.05] }),
      h('meshStandardMaterial', { color: '#b8d4e8', transparent: true, opacity: 0.34, roughness: 0.12, metalness: 0.15 })),
    h('mesh', { position: [0, height / 2 - frameT / 2, 0] },
      h('boxGeometry', { args: [width, frameT, depth] }),
      h('meshStandardMaterial', { color: white, roughness: 0.65 })),
    h('mesh', { position: [0, -height / 2 + frameT / 2, 0] },
      h('boxGeometry', { args: [width + 0.16, frameT, depth + 0.14] }),
      h('meshStandardMaterial', { color: white, roughness: 0.65 })),
    h('mesh', { position: [-width / 2 + frameT / 2, 0, 0] },
      h('boxGeometry', { args: [frameT, height - frameT * 2, depth] }),
      h('meshStandardMaterial', { color: white, roughness: 0.65 })),
    h('mesh', { position: [width / 2 - frameT / 2, 0, 0] },
      h('boxGeometry', { args: [frameT, height - frameT * 2, depth] }),
      h('meshStandardMaterial', { color: white, roughness: 0.65 })),
    mullions.map(([mx, my, mw, mh], i) =>
      h('mesh', { key: i, position: [mx, my, 0] },
        h('boxGeometry', { args: [mw, mh, mw > mh ? 0.086 : 0.076] }),
        h('meshStandardMaterial', { color: white, roughness: 0.6 }))),
    // Interior white casing
    h('group', { position: [0, 0, intZ] },
      h('mesh', { position: [0, height / 2 + trimW / 2 - 0.04, 0] },
        h('boxGeometry', { args: [width + trimW * 2 + 0.12, trimW, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [0, -height / 2 - 0.06, 0] },
        h('boxGeometry', { args: [width + trimW * 2 + 0.14, 0.16, 0.16] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [-width / 2 - trimW / 2 + 0.04, -0.02, 0] },
        h('boxGeometry', { args: [trimW, height - 0.04, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [width / 2 + trimW / 2 - 0.04, -0.02, 0] },
        h('boxGeometry', { args: [trimW, height - 0.04, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 }))),
    // Exterior sage-green bungalow casing
    showExteriorTrim && h('group', { position: [0, 0, extZ] },
      h('mesh', { position: [0, height / 2 + trimW / 2 - 0.03, 0], castShadow: true },
        h('boxGeometry', { args: [width + trimW * 2 + 0.14, trimW + 0.04, 0.09] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [0, -height / 2 - 0.06, 0.02 * exteriorSide], castShadow: true },
        h('boxGeometry', { args: [width + trimW * 2 + 0.18, 0.18, 0.2] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [-width / 2 - trimW / 2 + 0.04, -0.015, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height - 0.03, 0.08] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [width / 2 + trimW / 2 - 0.04, -0.015, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height - 0.03, 0.08] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 }))))
}

// Sage-green planter box on corbel brackets (mounted on East +X front walls!)
function FlowerBox({ x, y, z, width = 6.0 }) {
  const sage = '#8ea59f'
  return h('group', { position: [x, y, z], rotation: [0, -Math.PI / 2, 0] },
    h('mesh', { castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [width, 0.62, 0.72] }),
      h('meshStandardMaterial', { color: sage, roughness: 0.75 })),
    h('mesh', { position: [0, 0.28, 0] },
      h('boxGeometry', { args: [width - 0.2, 0.12, 0.54] }),
      h('meshStandardMaterial', { color: '#4c3e32', roughness: 0.95 })),
    [-width * 0.34, width * 0.34].map((bx, i) =>
      h('mesh', { key: i, position: [bx, -0.42, 0.14], castShadow: true },
        h('boxGeometry', { args: [0.22, 0.38, 0.44] }),
        h('meshStandardMaterial', { color: '#7a918b', roughness: 0.78 }))))
}

// Exterior door (axis === 'z' for East front door, axis === 'x' for South side door; supports custom front door palette!)
function ExteriorDoor({
  axis = 'z', x, y, z, width = 3.0, height = 6.8, exteriorSide = -1, glass15 = true, finishId = 'coral', tex
}) {
  const finish = FRONT_DOOR_PALETTE.find(f => f.id === finishId) || FRONT_DOOR_PALETTE[0]
  const doorMap = finish.texKey && tex ? tex[finish.texKey] : null
  const sage = '#8ea59f'
  const white = '#f7f6f2'
  const mullionCol = glass15 ? (finish.mullion || white) : white
  const extZ = exteriorSide * 0.31
  const intZ = -exteriorSide * 0.30
  const trimW = 0.34
  const rot = axis === 'x' ? [0, 0, 0] : [0, -Math.PI / 2, 0]

  return h('group', { position: [x, y + height / 2, z], rotation: rot },
    h('mesh', { position: [0, 0, exteriorSide * 0.07], castShadow: true },
      h('boxGeometry', { args: [width - 0.14, height - 0.12, 0.14] }),
      h('meshStandardMaterial', { key: finish.id, color: finish.color, map: doorMap, roughness: finish.rough })),
    h('mesh', { position: [0, 0, -exteriorSide * 0.07] },
      h('boxGeometry', { args: [width - 0.14, height - 0.12, 0.12] }),
      h('meshStandardMaterial', { color: white, roughness: 0.62 })),
    glass15 && h('group', null,
      h('mesh', { position: [0, 0.18, 0] },
        h('boxGeometry', { args: [width - 0.85, height - 1.55, 0.29] }),
        h('meshStandardMaterial', { color: '#bdd8eb', transparent: true, opacity: 0.42, roughness: 0.12 })),
      [-0.36, 0.36].map((mx, i) =>
        h('mesh', { key: 'v' + i, position: [mx, 0.18, 0] },
          h('boxGeometry', { args: [0.055, height - 1.55, 0.305] }),
          h('meshStandardMaterial', { color: mullionCol, roughness: 0.58 }))),
      [-1.55, -0.68, 0.18, 1.04, 1.90].map((my, i) =>
        h('mesh', { key: 'h' + i, position: [0, my, 0] },
          h('boxGeometry', { args: [width - 0.85, 0.055, 0.315] }),
          h('meshStandardMaterial', { color: mullionCol, roughness: 0.58 })))),
    !glass15 && [-0.62, 0.62].map((px, xi) =>
      [2.0, 0.1, -1.7].map((py, yi) =>
        h('mesh', { key: `${xi}-${yi}`, position: [px, py, exteriorSide * 0.15] },
          h('boxGeometry', { args: [0.82, yi === 0 ? 1.15 : 1.55, 0.04] }),
          h('meshStandardMaterial', { color: '#d4715e', roughness: 0.68 })))),
    h('mesh', { position: [width / 2 - 0.32, -0.25, exteriorSide * 0.2] },
      h('boxGeometry', { args: [0.09, 0.52, 0.12] }),
      h('meshStandardMaterial', { color: '#2b2d30', metalness: 0.72, roughness: 0.35 })),
    h('group', { position: [0, 0, extZ] },
      h('mesh', { position: [0, height / 2 + trimW / 2 - 0.04, 0], castShadow: true },
        h('boxGeometry', { args: [width + trimW * 2, trimW, 0.09] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [-width / 2 - trimW / 2 + 0.04, -0.02, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height - 0.04, 0.09] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [width / 2 + trimW / 2 - 0.04, -0.02, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height - 0.04, 0.09] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 }))),
    h('group', { position: [0, 0, intZ] },
      h('mesh', { position: [0, height / 2 + 0.14, 0] },
        h('boxGeometry', { args: [width + 0.56, 0.28, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [-width / 2 - 0.14, 0, 0] },
        h('boxGeometry', { args: [0.28, height, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [width / 2 + 0.14, 0, 0] },
        h('boxGeometry', { args: [0.28, height, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 }))))
}

// ─── Clean Minimalist Furniture Primitives (Palm Harbor modern-craftsman style) ──
function AreaRug({ x, z, w, d, color = '#e4ddd1', border = '#d5ccbe' }) {
  return h('group', { position: [x, 0.02, z] },
    h('mesh', { receiveShadow: true },
      h('boxGeometry', { args: [w, 0.035, d] }),
      h('meshStandardMaterial', { color: border, roughness: 0.95 })),
    h('mesh', { position: [0, 0.006, 0], receiveShadow: true },
      h('boxGeometry', { args: [w - 0.45, 0.03, d - 0.45] }),
      h('meshStandardMaterial', { color, roughness: 0.95 })))
}

function PlushSofa({ x, z, rotY = 0, width = 7.8, color = '#ded8ce', pillowColor = '#8fa391' }) {
  const depth = 3.05
  const seats = 3
  const cw = (width - 1.1) / seats
  return h('group', { position: [x, 0, z], rotation: [0, rotY, 0] },
    h('mesh', { position: [0, 0.56, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [width, 0.68, depth] }),
      h('meshStandardMaterial', { color, roughness: 0.9 })),
    [[-width / 2 + 0.3, -depth / 2 + 0.3], [width / 2 - 0.3, -depth / 2 + 0.3],
      [-width / 2 + 0.3, depth / 2 - 0.3], [width / 2 - 0.3, depth / 2 - 0.3]].map(([fx, fz], i) =>
      h('mesh', { key: 'f' + i, position: [fx, 0.12, fz] },
        h('boxGeometry', { args: [0.16, 0.24, 0.16] }),
        h('meshStandardMaterial', { color: '#3b2e24', roughness: 0.55 }))),
    h('mesh', { position: [-width / 2 + 0.3, 1.32, 0], castShadow: true },
      h('boxGeometry', { args: [0.6, 1.56, depth] }),
      h('meshStandardMaterial', { color, roughness: 0.9 })),
    h('mesh', { position: [width / 2 - 0.3, 1.32, 0], castShadow: true },
      h('boxGeometry', { args: [0.6, 1.56, depth] }),
      h('meshStandardMaterial', { color, roughness: 0.9 })),
    h('mesh', { position: [0, 1.66, -depth / 2 + 0.34], castShadow: true },
      h('boxGeometry', { args: [width, 2.1, 0.68] }),
      h('meshStandardMaterial', { color, roughness: 0.9 })),
    Array.from({ length: seats }, (_, i) => {
      const cx = -((seats - 1) / 2) * cw + i * cw
      return h(React.Fragment, { key: 'c' + i },
        h('mesh', { position: [cx, 1.1, 0.2], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [cw - 0.08, 0.42, depth - 0.82] }),
          h('meshStandardMaterial', { color: '#e6e0d6', roughness: 0.9 })),
        h('mesh', { position: [cx, 1.92, -depth / 2 + 0.8], rotation: [-0.14, 0, 0], castShadow: true },
          h('boxGeometry', { args: [cw - 0.1, 1.38, 0.48] }),
          h('meshStandardMaterial', { color: '#e6e0d6', roughness: 0.9 })))
    }),
    [-width / 2 + 0.95, width / 2 - 0.95].map((px, i) =>
      h('mesh', { key: 'p' + i, position: [px, 1.65, -0.58], rotation: [-0.18, i ? -0.35 : 0.35, 0], castShadow: true },
        h('boxGeometry', { args: [1.05, 0.95, 0.3] }),
        h('meshStandardMaterial', { color: pillowColor, roughness: 0.88 }))))
}

function AccentChair({ x, z, rotY = 0, color = '#d6cfc4' }) {
  return h('group', { position: [x, 0, z], rotation: [0, rotY, 0] },
    h('mesh', { position: [0, 0.82, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [2.45, 0.62, 2.35] }),
      h('meshStandardMaterial', { color, roughness: 0.9 })),
    h('mesh', { position: [0, 1.76, -0.88], rotation: [-0.15, 0, 0], castShadow: true },
      h('boxGeometry', { args: [2.45, 1.48, 0.52] }),
      h('meshStandardMaterial', { color, roughness: 0.9 })),
    [-1.08, 1.08].map((ax, i) =>
      h('mesh', { key: 'a' + i, position: [ax, 1.32, 0], castShadow: true },
        h('boxGeometry', { args: [0.3, 1.1, 2.35] }),
        h('meshStandardMaterial', { color, roughness: 0.9 }))),
    [[-1.0, -0.95], [1.0, -0.95], [-1.0, 0.95], [1.0, 0.95]].map(([lx, lz], i) =>
      h('mesh', { key: 'l' + i, position: [lx, 0.26, lz] },
        h('cylinderGeometry', { args: [0.065, 0.048, 0.52, 8] }),
        h('meshStandardMaterial', { color: '#473628', roughness: 0.5 }))))
}

function CoffeeTable({ x, z, w = 4.2, d = 2.1, round = false, wood = '#a5794d' }) {
  if (round) {
    const r = w / 2
    return h('group', { position: [x, 0, z] },
      h('mesh', { position: [0, 1.45, 0], castShadow: true, receiveShadow: true },
        h('cylinderGeometry', { args: [r, r, 0.12, 20] }),
        h('meshStandardMaterial', { color: wood, roughness: 0.5 })),
      [0, 2.09, 4.19].map((a, i) =>
        h('mesh', { key: i, position: [Math.cos(a) * r * 0.62, 0.7, Math.sin(a) * r * 0.62] },
          h('cylinderGeometry', { args: [0.055, 0.045, 1.4, 8] }),
          h('meshStandardMaterial', { color: '#5c422a', roughness: 0.5 }))))
  }
  return h('group', { position: [x, 0, z] },
    h('mesh', { position: [0, 1.32, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [w, 0.14, d] }),
      h('meshStandardMaterial', { color: wood, roughness: 0.48 })),
    [[-w / 2 + 0.28, -d / 2 + 0.24], [w / 2 - 0.28, -d / 2 + 0.24],
      [-w / 2 + 0.28, d / 2 - 0.24], [w / 2 - 0.28, d / 2 - 0.24]].map(([lx, lz], i) =>
      h('mesh', { key: i, position: [lx, 0.64, lz], castShadow: true },
        h('cylinderGeometry', { args: [0.06, 0.045, 1.28, 8] }),
        h('meshStandardMaterial', { color: '#4c3826', roughness: 0.5 }))),
    h('mesh', { position: [-0.55, 1.44, 0.1] },
      h('boxGeometry', { args: [1.15, 0.08, 0.8] }),
      h('meshStandardMaterial', { color: '#f3f1eb', roughness: 0.6 })),
    h('mesh', { position: [0.75, 1.46, -0.15] },
      h('cylinderGeometry', { args: [0.22, 0.18, 0.18, 12] }),
      h('meshStandardMaterial', { color: '#8fa391', roughness: 0.45 })))
}

function DiningChair({ x, z, rotY = 0, wood = '#9d7248' }) {
  return h('group', { position: [x, 0, z], rotation: [0, rotY, 0] },
    h('mesh', { position: [0, 1.48, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [1.4, 0.18, 1.38] }),
      h('meshStandardMaterial', { color: '#e3ddd2', roughness: 0.85 })),
    h('group', { position: [0, 2.38, -0.62] },
      [-0.54, -0.18, 0.18, 0.54].map((sx, i) =>
        h('mesh', { key: i, position: [sx, 0, 0], castShadow: true },
          h('boxGeometry', { args: [0.09, 1.75, 0.08] }),
          h('meshStandardMaterial', { color: wood, roughness: 0.5 }))),
      h('mesh', { position: [0, 0.86, 0] },
        h('boxGeometry', { args: [1.3, 0.18, 0.1] }),
        h('meshStandardMaterial', { color: wood, roughness: 0.5 }))),
    [[-0.58, -0.58], [0.58, -0.58], [-0.58, 0.58], [0.58, 0.58]].map(([lx, lz], i) =>
      h('mesh', { key: 'dl' + i, position: [lx, 0.72, lz], castShadow: true },
        h('boxGeometry', { args: [0.1, 1.44, 0.1] }),
        h('meshStandardMaterial', { color: wood, roughness: 0.5 }))))
}

function StagedBed({ x, z, rotY = 0, width = 5.4, length = 6.7, throwColor = '#8ea391', wood = '#a87c4f' }) {
  return h('group', { position: [x, 0, z], rotation: [0, rotY, 0] },
    h('mesh', { position: [0, 0.62, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [width + 0.24, 0.68, length + 0.24] }),
      h('meshStandardMaterial', { color: wood, roughness: 0.52 })),
    h('mesh', { position: [0, 1.95, -length / 2 - 0.12], castShadow: true },
      h('boxGeometry', { args: [width + 0.32, 3.3, 0.24] }),
      h('meshStandardMaterial', { color: wood, roughness: 0.5 })),
    h('mesh', { position: [0, 2.32, -length / 2 + 0.03] },
      h('boxGeometry', { args: [width - 0.18, 1.85, 0.16] }),
      h('meshStandardMaterial', { color: '#e8e2d7', roughness: 0.9 })),
    h('mesh', { position: [0, 1.38, 0.08], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [width, 0.88, length - 0.18] }),
      h('meshStandardMaterial', { color: '#faf8f4', roughness: 0.88 })),
    h('mesh', { position: [0, 1.48, length * 0.26], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [width + 0.08, 0.78, length * 0.36] }),
      h('meshStandardMaterial', { color: throwColor, roughness: 0.88 })),
    [-width * 0.24, width * 0.24].map((px, i) =>
      h('group', { key: 'bp' + i, position: [px, 2.02, -length / 2 + 0.88] },
        h('mesh', { rotation: [0.22, 0, 0], castShadow: true },
          h('boxGeometry', { args: [width * 0.42, 0.42, 1.05] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.88 })),
        h('mesh', { position: [0, -0.02, 0.58], rotation: [0.32, 0, 0], castShadow: true },
          h('boxGeometry', { args: [width * 0.34, 0.34, 0.72] }),
          h('meshStandardMaterial', { color: '#ebe6dc', roughness: 0.88 })))))
}

function NightstandLamp({ x, z, wood = '#a87c4f' }) {
  return h('group', { position: [x, 0, z] },
    h('mesh', { position: [0, 1.08, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [1.65, 1.45, 1.45] }),
      h('meshStandardMaterial', { color: wood, roughness: 0.52 })),
    [[-0.7, -0.58], [0.7, -0.58], [-0.7, 0.58], [0.7, 0.58]].map(([lx, lz], i) =>
      h('mesh', { key: i, position: [lx, 0.18, lz] },
        h('boxGeometry', { args: [0.1, 0.36, 0.1] }),
        h('meshStandardMaterial', { color: '#4c3826', roughness: 0.5 }))),
    h('mesh', { position: [0, 2.15, 0], castShadow: true },
      h('cylinderGeometry', { args: [0.18, 0.24, 0.65, 12] }),
      h('meshStandardMaterial', { color: '#e8e3d9', roughness: 0.5 })),
    h('mesh', { position: [0, 2.75, 0] },
      h('cylinderGeometry', { args: [0.28, 0.42, 0.62, 14] }),
      h('meshStandardMaterial', { color: '#fff8ea', emissive: '#ffdfab', emissiveIntensity: 0.38, roughness: 0.75 })))
}

function OakCredenza({ x, z, rotY = 0, w = 4.4, d = 1.45, hBox = 2.45, wood = '#a6794c' }) {
  return h('group', { position: [x, 0, z], rotation: [0, rotY, 0] },
    h('mesh', { position: [0, hBox / 2 + 0.35, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [w, hBox, d] }),
      h('meshStandardMaterial', { color: wood, roughness: 0.52 })),
    [[-w / 2 + 0.22, -d / 2 + 0.2], [w / 2 - 0.22, -d / 2 + 0.2],
      [-w / 2 + 0.22, d / 2 - 0.2], [w / 2 - 0.22, d / 2 - 0.2]].map(([lx, lz], i) =>
      h('mesh', { key: i, position: [lx, 0.18, lz] },
        h('boxGeometry', { args: [0.1, 0.36, 0.1] }),
        h('meshStandardMaterial', { color: '#4c3826', roughness: 0.5 }))),
    [-w * 0.26, w * 0.26].map((px, i) =>
      h('mesh', { key: 'h' + i, position: [px, hBox * 0.72 + 0.35, d / 2 + 0.04], rotation: [0, 0, Math.PI / 2] },
        h('cylinderGeometry', { args: [0.03, 0.03, 0.36, 8] }),
        h('meshStandardMaterial', { color: '#9e7d47', metalness: 0.75, roughness: 0.3 }))))
}

function WritingDesk({ x, z, rotY = 0, w = 4.0, d = 1.85, wood = '#ae8356' }) {
  return h('group', { position: [x, 0, z], rotation: [0, rotY, 0] },
    h('mesh', { position: [0, 2.42, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [w, 0.14, d] }),
      h('meshStandardMaterial', { color: wood, roughness: 0.48 })),
    [[-w / 2 + 0.18, -d / 2 + 0.18], [w / 2 - 0.18, -d / 2 + 0.18],
      [-w / 2 + 0.18, d / 2 - 0.18], [w / 2 - 0.18, d / 2 - 0.18]].map(([lx, lz], i) =>
      h('mesh', { key: i, position: [lx, 1.18, lz], castShadow: true },
        h('boxGeometry', { args: [0.11, 2.36, 0.11] }),
        h('meshStandardMaterial', { color: '#3b2e24', roughness: 0.55 }))),
    h('mesh', { position: [0, 2.52, -0.15] },
      h('boxGeometry', { args: [1.05, 0.04, 0.72] }),
      h('meshStandardMaterial', { color: '#cfd5dc', metalness: 0.6, roughness: 0.3 })),
    h('mesh', { position: [0, 2.84, -0.48], rotation: [-0.22, 0, 0] },
      h('boxGeometry', { args: [1.05, 0.68, 0.04] }),
      h('meshStandardMaterial', { color: '#2b3038', metalness: 0.4, roughness: 0.3 })),
    h('group', { position: [0, 0, 1.15] },
      h('mesh', { position: [0, 1.5, 0], castShadow: true },
        h('boxGeometry', { args: [1.45, 0.2, 1.4] }),
        h('meshStandardMaterial', { color: '#454a52', roughness: 0.8 })),
      h('mesh', { position: [0, 2.32, 0.62], castShadow: true },
        h('boxGeometry', { args: [1.38, 1.48, 0.18] }),
        h('meshStandardMaterial', { color: '#454a52', roughness: 0.8 })),
      h('mesh', { position: [0, 0.75, 0] },
        h('cylinderGeometry', { args: [0.09, 0.09, 1.45, 10] }),
        h('meshStandardMaterial', { color: '#2b2e33', metalness: 0.6, roughness: 0.35 })),
      h('mesh', { position: [0, 0.08, 0] },
        h('cylinderGeometry', { args: [0.72, 0.72, 0.1, 14] }),
        h('meshStandardMaterial', { color: '#2b2e33', metalness: 0.6, roughness: 0.35 }))))
}

function PottedTree({ x, z, scale = 1 }) {
  return h('group', { position: [x, 0, z], scale: [scale, scale, scale] },
    h('mesh', { position: [0, 0.65, 0], castShadow: true },
      h('cylinderGeometry', { args: [0.62, 0.46, 1.3, 14] }),
      h('meshStandardMaterial', { color: '#dfd9ce', roughness: 0.82 })),
    h('mesh', { position: [0, 2.35, 0], castShadow: true },
      h('cylinderGeometry', { args: [0.07, 0.1, 2.6, 8] }),
      h('meshStandardMaterial', { color: '#694e36', roughness: 0.85 })),
    [[0, 3.85, 0, 0.92], [-0.48, 3.35, 0.35, 0.68], [0.46, 3.42, -0.3, 0.72], [0.1, 4.45, 0.15, 0.62]].map(([fx, fy, fz, r], i) =>
      h('mesh', { key: i, position: [fx, fy, fz], castShadow: true },
        h('dodecahedronGeometry', { args: [r, 1] }),
        h('meshStandardMaterial', { color: i % 2 ? '#6e8767' : '#7b9473', roughness: 0.85 }))))
}

function FloorLamp({ x, z }) {
  return h('group', { position: [x, 0, z] },
    h('mesh', { position: [0, 0.05, 0] },
      h('cylinderGeometry', { args: [0.46, 0.48, 0.08, 16] }),
      h('meshStandardMaterial', { color: '#9e7d47', metalness: 0.75, roughness: 0.3 })),
    h('mesh', { position: [0, 2.65, 0], castShadow: true },
      h('cylinderGeometry', { args: [0.04, 0.04, 5.2, 10] }),
      h('meshStandardMaterial', { color: '#9e7d47', metalness: 0.75, roughness: 0.3 })),
    h('mesh', { position: [0, 5.25, 0] },
      h('cylinderGeometry', { args: [0.42, 0.56, 0.95, 16] }),
      h('meshStandardMaterial', { color: '#fff8ea', emissive: '#ffdfab', emissiveIntensity: 0.35, roughness: 0.75 })))
}

// ─── Animated Main Floor Furniture (Living, Dining, Bed 1 & Bed 2/Office!) ────
function AnimatedMainFurniture({ visible }) {
  const rootRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = visible ? 1 : 0
    const speed = visible ? 1.35 : 2.6
    if (progRef.current < target) progRef.current = Math.min(target, progRef.current + dt * speed)
    else if (progRef.current > target) progRef.current = Math.max(target, progRef.current - dt * speed)
    const p = progRef.current
    if (rootRef.current) {
      rootRef.current.visible = p > 0.004
      const e = 1 - Math.pow(1 - p, 3)
      rootRef.current.scale.set(1, Math.max(0.01, e), 1)
    }
  })

  return h('group', { ref: rootRef, name: 'main-floor-furniture', position: [0, HOUSE.floor1Y, 0], visible },
    // 1) Living Room: Fireplace conversation lounge (North wall at Z = -15.29!)
    h(AreaRug, { x: 11.8, z: -8.2, w: 10.6, d: 7.4, color: '#e6dfd3' }),
    h(PlushSofa, { x: 11.8, z: -4.9, rotY: Math.PI, width: 7.8, color: '#e2dcd2', pillowColor: '#8ea391' }),
    h(CoffeeTable, { x: 11.8, z: -8.5, w: 4.3, d: 2.15 }),
    h(AccentChair, { x: 17.5, z: -9.0, rotY: -Math.PI * 0.68, color: '#d2d8cf' }),
    h(AccentChair, { x: 5.7, z: -9.7, rotY: Math.PI * 0.64, color: '#ddd5c7' }),
    h(OakCredenza, { x: 2.35, z: -8.2, rotY: Math.PI / 2, w: 4.8, d: 1.35, hBox: 2.35 }),
    h(PottedTree, { x: 18.8, z: -13.2, scale: 1.05 }),
    h(FloorLamp, { x: 7.1, z: -4.6 }),

    // 2) Dining Room: Oak table for 6 + jute rug centered beneath chandelier & picture window
    h(AreaRug, { x: 21.2, z: 2.2, w: 5.8, d: 7.4, color: '#ddd3c1', border: '#cec1ab' }),
    h('group', { position: [21.2, 0, 2.2] },
      h('mesh', { position: [0, 2.48, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [3.1, 0.14, 5.6] }),
        h('meshStandardMaterial', { color: '#a87b4e', roughness: 0.48 })),
      [[-1.28, -2.42], [1.28, -2.42], [-1.28, 2.42], [1.28, 2.42]].map(([lx, lz], i) =>
        h('mesh', { key: i, position: [lx, 1.22, lz], castShadow: true },
          h('boxGeometry', { args: [0.14, 2.44, 0.14] }),
          h('meshStandardMaterial', { color: '#8f653d', roughness: 0.5 }))),
      h('mesh', { position: [0, 2.86, 0] },
        h('cylinderGeometry', { args: [0.22, 0.3, 0.64, 14] }),
        h('meshStandardMaterial', { color: '#f3f1eb', roughness: 0.45 })),
      h(DiningChair, { x: -1.75, z: -1.2, rotY: Math.PI / 2 }),
      h(DiningChair, { x: -1.75, z: 1.2, rotY: Math.PI / 2 }),
      h(DiningChair, { x: 1.75, z: -1.2, rotY: -Math.PI / 2 }),
      h(DiningChair, { x: 1.75, z: 1.2, rotY: -Math.PI / 2 }),
      h(DiningChair, { x: 0, z: -3.15, rotY: 0 }),
      h(DiningChair, { x: 0, z: 3.15, rotY: Math.PI })),

    // 3) Bedroom 1 (11'9" × 11'2"): Queen bed against South wall (Z = +15.29), nightstands & dresser
    h(AreaRug, { x: -4.2, z: 10.1, w: 7.4, d: 6.2, color: '#e5dfd6' }),
    h(StagedBed, { x: -4.2, z: 11.35, rotY: Math.PI, width: 5.2, length: 6.6, throwColor: '#c38568' }),
    h(NightstandLamp, { x: -7.75, z: 13.8 }),
    h(NightstandLamp, { x: -0.65, z: 13.8 }),
    h(OakCredenza, { x: 2.35, z: 9.8, rotY: -Math.PI / 2, w: 4.2, d: 1.45, hBox: 2.55 }),
    h(PottedTree, { x: -7.8, z: 5.1, scale: 0.82 }),

    // 4) Bedroom 2 (10'5" × 11'2"): Guest bedroom + sunny North-window home office!
    h(AreaRug, { x: -4.6, z: -10.0, w: 6.8, d: 5.6, color: '#e3ded4' }),
    h(StagedBed, { x: -5.65, z: -9.3, rotY: Math.PI / 2, width: 4.6, length: 6.3, throwColor: '#8ea391' }),
    h(NightstandLamp, { x: -8.0, z: -12.9 }),
    h(WritingDesk, { x: -2.2, z: -13.85, rotY: 0, w: 4.0, d: 1.8 })
  )
}

// ─── Animated Adaptive Attic Furniture (adapts cleanly to Attic Bath & Built-In Storage!) ──
function AnimatedAtticFurniture({ visible, showAtticBath, showAtticStorage, hasSwRoom }) {
  const rootRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = visible ? 1 : 0
    const speed = visible ? 1.35 : 2.6
    if (progRef.current < target) progRef.current = Math.min(target, progRef.current + dt * speed)
    else if (progRef.current > target) progRef.current = Math.max(target, progRef.current - dt * speed)
    const p = progRef.current
    if (rootRef.current) {
      rootRef.current.visible = p > 0.004
      const e = 1 - Math.pow(1 - p, 3)
      rootRef.current.scale.set(1, Math.max(0.01, e), 1)
    }
  })

  const nsOffset = showAtticStorage ? 3.85 : 4.15
  const eastChairX = showAtticStorage ? 9.1 : 9.65
  // Desk tucked along the East knee wall (X = 11.983 inner face, South of closet opening) so top of stairs stays completely clear!
  const deskProps = showAtticStorage
    ? { x: 10.95, z: 7.1, rotY: -Math.PI / 2, w: 3.3, d: 1.7 }
    : { x: 11.02, z: 9.2, rotY: -Math.PI / 2, w: 3.8, d: 1.75 }

  return h('group', { ref: rootRef, name: 'attic-furniture', position: [0, HOUSE.floor2Y, 0], visible },
    // Primary Suite Sleeping Zone (North gable wall at Z = -15.29 -> spacious 14'4" × 14'3" bedroom North of bath!)
    h(AreaRug, { x: 4.9, z: -10.3, w: 9.0, d: 7.4, color: '#e7e1d6' }),
    h(StagedBed, { x: 4.9, z: -11.35, rotY: 0, width: 6.0, length: 6.8, throwColor: '#8ea391' }),
    h(NightstandLamp, { x: 4.9 - nsOffset, z: -13.8 }),
    h(NightstandLamp, { x: 4.9 + nsOffset, z: -13.8 }),
    h('group', { position: [4.9, 0, -6.85] },
      h('mesh', { position: [0, 1.32, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [4.5, 0.42, 1.45] }),
        h('meshStandardMaterial', { color: '#e2dcd1', roughness: 0.9 })),
      [[-1.95, -0.52], [1.95, -0.52], [-1.95, 0.52], [1.95, 0.52]].map(([lx, lz], i) =>
        h('mesh', { key: i, position: [lx, 0.56, lz] },
          h('cylinderGeometry', { args: [0.06, 0.05, 1.12, 8] }),
          h('meshStandardMaterial', { color: '#6b4d32', roughness: 0.5 })))),

    // Adaptive Mid & South Attic Zones
    showAtticBath
      ? h('group', { name: 'attic-furn-with-bath' },
        // Bath occupies West-center (X = -2.27..6.53, Z = -0.96..+5.75) + smoke door swings North to Z = -3.3
        // Reading / dressing nook sits cleanly on the East side outside the walk-in closet!
        h(AreaRug, { x: eastChairX - 0.3, z: -1.1, w: 3.8, d: 4.4, color: '#e2dbd0' }),
        h(AccentChair, { x: eastChairX, z: -1.6, rotY: -Math.PI * 0.62, color: '#d7ddd4' }),
        h(CoffeeTable, { x: eastChairX - 0.85, z: 0.45, w: 1.45, round: true }),
        h(FloorLamp, { x: eastChairX + 0.95, z: -3.0 }),
        // Desk tucked against the East knee wall (South of closet opening) so the top of stairs is wide open!
        h(WritingDesk, deskProps),
        !hasSwRoom && h(PottedTree, { x: showAtticStorage ? 0.9 : -0.4, z: 13.4, scale: 0.88 }))
      : h('group', { name: 'attic-furn-open-loft' },
        // Full open attic (no bath): West-center lounge or credenza + desk along East knee wall!
        !showAtticStorage && h(OakCredenza, { x: -1.3, z: -0.4, rotY: Math.PI / 2, w: 4.4, d: 1.4, hBox: 2.35 }),
        h(AreaRug, { x: 1.4, z: -0.4, w: 4.4, d: 4.8, color: '#e2dbd0' }),
        h(AccentChair, { x: showAtticStorage ? 1.1 : 1.8, z: -1.3, rotY: Math.PI * 0.32, color: '#d7ddd4' }),
        h(CoffeeTable, { x: 1.8, z: 1.1, w: 1.6, round: true }),
        h(FloorLamp, { x: -0.3, z: -3.1 }),
        h(WritingDesk, deskProps),
        h(AccentChair, { x: 0.9, z: 12.2, rotY: Math.PI * 0.8, color: '#e0d8cc' }),
        h(PottedTree, { x: 10.6, z: 13.6, scale: 0.88 }))
  )
}

// ─── Main Floor (Floor 1) — 100% Grounded in blueprint.jpg + all 22 photos ────
function MainFloor({ autoCutaway, showCeilings, showExterior, showFurniture, frontDoorColor = 'coral' }) {
  const tex = useMemo(() => getTextures(), [])
  const { camera } = useThree()
  const northRef = useRef(null)
  const frontRef = useRef(null)
  const backRef = useRef(null)
  const southRef = useRef(null)

  const Y = HOUSE.floor1Y
  const H = HOUSE.ceil1Y - HOUSE.floor1Y // 8.4'
  const WT = HOUSE.wallT
  const IT = HOUSE.intT

  useFrame(() => {
    if (!autoCutaway) {
      if (frontRef.current) frontRef.current.visible = true
      if (backRef.current) backRef.current.visible = true
      if (northRef.current) northRef.current.visible = true
      if (southRef.current) southRef.current.visible = true
      return
    }
    const above = camera.position.y > HOUSE.ceil1Y + 0.25
    if (frontRef.current) frontRef.current.visible = !(camera.position.x > HOUSE.gableFrontX - 0.5 || (above && camera.position.x > 17.5))
    if (backRef.current) backRef.current.visible = !(camera.position.x < HOUSE.backX + 0.5 || (above && camera.position.x < -5.5))
    if (northRef.current) northRef.current.visible = !(camera.position.z < HOUSE.northZ + 0.5 || (above && camera.position.z < -9.5))
    if (southRef.current) southRef.current.visible = !(camera.position.z > HOUSE.southZ - 0.5 || (above && camera.position.z > 9.5))
  })

  // Flat white Main Floor ceiling sheet (visible in Exterior & Walkthrough views; inset 0.25' inside walls, stairwell open!)
  const ceil1Geom = useMemo(() => {
    const IN = 0.25
    const s = new THREE.Shape()
    s.moveTo(HOUSE.backX + IN, -(HOUSE.southZ - IN))
    s.lineTo(HOUSE.kitchenEastX - IN, -(HOUSE.southZ - IN))
    s.lineTo(HOUSE.kitchenEastX - IN, -(HOUSE.diningSouthZ - IN))
    s.lineTo(HOUSE.gableFrontX - IN, -(HOUSE.diningSouthZ - IN))
    s.lineTo(HOUSE.gableFrontX - IN, -(HOUSE.gableNorthZ + IN))
    s.lineTo(HOUSE.frontX - IN, -(HOUSE.gableNorthZ + IN))
    s.lineTo(HOUSE.frontX - IN, -(HOUSE.northZ + IN))
    s.lineTo(HOUSE.backX + IN, -(HOUSE.northZ + IN))
    s.closePath()
    const stairHole = new THREE.Path()
    stairHole.moveTo(3.4, -12.12)
    stairHole.lineTo(6.4, -12.12)
    stairHole.lineTo(6.4, -2.54)
    stairHole.lineTo(3.4, -2.54)
    stairHole.closePath()
    s.holes.push(stairHole)
    const g = new THREE.ShapeGeometry(s)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  // Floor 1 Oak Hardwood Slab (Living, Dining, Entry, Hall, Bed 1, Bed 2)
  // Inset 0.16' inside all exterior wall faces so the slab never Z-fights the concrete foundation or siding!
  const oakSlabGeom = useMemo(() => {
    const IN = 0.16
    const s = new THREE.Shape()
    s.moveTo(HOUSE.backX + IN, -(HOUSE.southZ - IN))
    s.lineTo(3.4, -(HOUSE.southZ - IN))
    s.lineTo(3.4, -1.2)
    s.lineTo(12.2, -1.2)
    s.lineTo(12.2, -4.6)
    s.lineTo(18.0, -HOUSE.diningSouthZ)
    s.lineTo(HOUSE.kitchenEastX - IN, -HOUSE.diningSouthZ)
    s.lineTo(HOUSE.kitchenEastX - IN, -(HOUSE.diningSouthZ - IN))
    s.lineTo(HOUSE.gableFrontX - IN, -(HOUSE.diningSouthZ - IN))
    s.lineTo(HOUSE.gableFrontX - IN, -(HOUSE.gableNorthZ + IN))
    s.lineTo(HOUSE.frontX - IN, -(HOUSE.gableNorthZ + IN))
    s.lineTo(HOUSE.frontX - IN, -(HOUSE.northZ + IN))
    s.lineTo(HOUSE.backX + IN, -(HOUSE.northZ + IN))
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  // Kitchen Travertine Tile Slab (inset 0.16' inside exterior East & South walls so it never Z-fights foundation/siding!)
  const kitchenTileGeom = useMemo(() => {
    const IN = 0.16
    const s = new THREE.Shape()
    s.moveTo(6.4, -12.2)
    s.lineTo(8.0, -12.2)
    s.lineTo(8.0, -(HOUSE.southZ - IN))
    s.lineTo(HOUSE.kitchenEastX - IN, -(HOUSE.southZ - IN))
    s.lineTo(HOUSE.kitchenEastX - IN, -HOUSE.diningSouthZ)
    s.lineTo(18.0, -HOUSE.diningSouthZ)
    s.lineTo(12.2, -4.6)
    s.lineTo(12.2, -1.2)
    s.lineTo(6.4, -1.2)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 8, pos.getZ(i) / 8)
    uv.needsUpdate = true
    return g
  }, [])

  // Segmental-Arched Little Entry on the LEFT when walking West into Living Room!
  // Located on Z = +0.5, spanning X = +3.4..+6.4 (clear opening X = +3.55..+6.25) so it aligns
  // EXACTLY with the bottom of the Attic Stairs doorway (X = +3.4..+6.4 at Z = +3.7),
  // with a generous 3.2' walk space in between and a solid return wall at X = +1.4..+3.4 screening Bed 1's door!
  const hallArchGeom = useMemo(() => {
    const w = 3.0
    const s = new THREE.Shape()
    s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, H); s.lineTo(0, H); s.closePath()
    const hole = new THREE.Path()
    const aL = 0.15, aR = 2.85, springY = 6.25, topY = 7.1
    hole.moveTo(aL, 0.005)
    hole.lineTo(aR, 0.005)
    hole.lineTo(aR, springY)
    hole.quadraticCurveTo(aR, topY, aR - 0.65, topY)
    hole.lineTo(aL + 0.65, topY)
    hole.quadraticCurveTo(aL, topY, aL, springY)
    hole.closePath()
    s.holes.push(hole)
    return new THREE.ExtrudeGeometry(s, { depth: IT, bevelEnabled: false })
  }, [H, IT])

  // Angled Kitchen–Dining Entry Wall connecting Pantry/Hutch SE corner (X=12.2, Z=4.55) -> Dishwasher wall (X=18.0, Z=7.2)
  // Adds ~1.6' solid cheek walls on BOTH sides of a framed 3.1' × 6.9' entrance (matches IMG_5144, diningroomfloor1 & blueprint.jpg!)
  const kdDx = 18.0 - 12.2
  const kdDz = HOUSE.diningSouthZ - 4.55
  const obliqueLen = Math.hypot(kdDx, kdDz) + 0.16 // slight overlap into corners for seamless joints
  const obliqueAngle = -Math.atan2(kdDz, kdDx)
  const obliqueWallGeom = useMemo(() => {
    return wallWithOpenings(obliqueLen, H, IT, [
      { centerU: 0, centerV: 3.45, width: 3.1, height: 6.9 }
    ])
  }, [obliqueLen, H, IT])

  // Bathroom Arched Alcove Header over Back-wall Tub (at X = -6.6, spanning Z = -4.3..+3.7 = 8.0' wide!)
  const bathArchGeom = useMemo(() => {
    const w = 8.0
    const s = new THREE.Shape()
    s.moveTo(0, 6.2); s.lineTo(w, 6.2); s.lineTo(w, H); s.lineTo(0, H); s.closePath()
    const hole = new THREE.Path()
    hole.moveTo(0.18, 6.205)
    hole.lineTo(w - 0.18, 6.205)
    hole.quadraticCurveTo(w - 0.28, 7.15, w - 1.15, 7.15)
    hole.lineTo(1.15, 7.15)
    hole.quadraticCurveTo(0.28, 7.15, 0.18, 6.205)
    hole.closePath()
    s.holes.push(hole)
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false })
  }, [H])

  const extColor = showExterior ? '#eceae2' : '#eef1f5'
  const extMap = showExterior ? tex.cedarShake : null
  const sageCab = '#a9bfc0'
  const counterTan = '#bba78f'
  const steel = '#b8bec4'

  // Enclosed Attic Staircase climbing SOUTH (+Z) along X = 3.4..6.4 (matches exact 9'7" stairwell Z = 2.54..12.12 on blueprint.jpg!)
  const stairCount = 14
  const stairSteps = useMemo(() => Array.from({ length: stairCount }, (_, i) => {
    const frac = i / stairCount
    const sy = Y + (i + 1) * (9.0 / stairCount)
    const sz = 2.85 + frac * 9.15
    return { y: sy, z: sz, rise: 9.0 / stairCount, run: 9.15 / stairCount }
  }), [Y])

  return h('group', { name: 'floor1-main' },
    // ── Floor Slabs ──
    h('mesh', { geometry: oakSlabGeom, position: [0, Y - 0.48, 0], receiveShadow: true, castShadow: true },
      h('meshStandardMaterial', { map: tex.oakFloor, color: '#ffffff', roughness: 0.58 })),
    h('mesh', { geometry: kitchenTileGeom, position: [0, Y - 0.48, 0], receiveShadow: true, castShadow: true },
      h('meshStandardMaterial', { map: tex.travertine, color: '#ffffff', roughness: 0.62 })),
    // Bathroom travertine tile overlay (X = -9.2..-1.4, Z = -4.3..+3.7)
    h('mesh', { position: [-5.3, Y + 0.015, -0.3], receiveShadow: true },
      h('boxGeometry', { args: [7.8, 0.03, 8.0] }),
      h('meshStandardMaterial', { map: tex.travertine, roughness: 0.62 })),

    // ── EXTERIOR PERIMETER WALLS ──
    // 1) NORTH exterior wall (Z = -13.75, X = -9.75..+20.8: Bed 2 North window + Living Fireplace + 2 flankers!)
    h('group', { ref: northRef, name: 'f1-north-wall' },
      h(Wall, {
        axis: 'x', fixed: HOUSE.northZ + WT / 2, min: HOUSE.backX, max: HOUSE.frontX,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [
          { center: -4.2, bottomY: Y + 2.2, width: 3.1, height: 4.7 }, // Bed 2 North 6-over-1 window
          { center: 8.6, bottomY: Y + 3.9, width: 2.5, height: 2.5 },  // Fireplace flanker West
          { center: 16.4, bottomY: Y + 3.9, width: 2.5, height: 2.5 }  // Fireplace flanker East
        ]
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.northZ + WT + 0.045, min: HOUSE.backX + WT + 0.09, max: HOUSE.frontX - WT - 0.09,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [
          { center: -4.2, bottomY: Y + 2.2, width: 3.1, height: 4.7 },
          { center: 8.6, bottomY: Y + 3.9, width: 2.5, height: 2.5 },
          { center: 16.4, bottomY: Y + 3.9, width: 2.5, height: 2.5 }
        ]
      }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.northZ + WT / 2, center: -4.2, sillY: Y + 2.2, width: 3.1, height: 4.7, style: '6over1', exteriorSide: -1, showExteriorTrim: showExterior }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.northZ + WT / 2, center: 8.6, sillY: Y + 3.9, width: 2.5, height: 2.5, style: '6lite', exteriorSide: -1, showExteriorTrim: showExterior }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.northZ + WT / 2, center: 16.4, sillY: Y + 3.9, width: 2.5, height: 2.5, style: '6lite', exteriorSide: -1, showExteriorTrim: showExterior }),

      // Living Room Traditional White Wood Fireplace Mantel + Mosaic Tile Surround (centered at X = 12.5, Z = -13.2)
      h('group', { name: 'living-fireplace', position: [12.5, Y, HOUSE.northZ + WT + 0.42] },
        h('mesh', { position: [0, 0.03, 0.65], receiveShadow: true },
          h('boxGeometry', { args: [5.4, 0.06, 1.5] }),
          h('meshStandardMaterial', { map: tex.fireplaceTile, roughness: 0.72 })),
        h('mesh', { position: [0, 2.25, -0.08], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [5.2, 4.5, 0.82] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.65 })),
        h('mesh', { position: [0, 1.75, 0.35] },
          h('boxGeometry', { args: [3.7, 3.25, 0.06] }),
          h('meshStandardMaterial', { map: tex.fireplaceTile, roughness: 0.7 })),
        h('mesh', { position: [0, 1.35, 0.39] },
          h('boxGeometry', { args: [2.65, 2.4, 0.08] }),
          h('meshStandardMaterial', { color: '#222120', roughness: 0.95 })),
        [-0.8, -0.35, 0.1, 0.55, 0.9].map((lx, i) =>
          h('mesh', { key: i, position: [lx, 0.42 + (i % 2) * 0.24, 0.46], rotation: [Math.PI / 2, 0, 0] },
            h('cylinderGeometry', { args: [0.14, 0.16, 0.45, 8] }),
            h('meshStandardMaterial', { color: '#785438', roughness: 0.92 }))),
        [-2.25, 2.25].map((px, i) =>
          h('mesh', { key: i, position: [px, 2.15, 0.38], castShadow: true },
            h('boxGeometry', { args: [0.68, 4.3, 0.28] }),
            h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),
        h('mesh', { position: [0, 3.85, 0.42], castShadow: true },
          h('boxGeometry', { args: [5.35, 0.9, 0.32] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [0, 4.42, 0.54], castShadow: true },
          h('boxGeometry', { args: [5.85, 0.26, 0.72] }),
          h('meshStandardMaterial', { color: '#fcfbf8', roughness: 0.5 })),
        [-2.3, 2.3].map((sx, i) =>
          h('group', { key: 'sc' + i, position: [sx, 5.5, 0.22] },
            h('mesh', null,
              h('boxGeometry', { args: [0.24, 0.34, 0.18] }),
              h('meshStandardMaterial', { color: '#6b553e', metalness: 0.55, roughness: 0.4 })),
            h('mesh', { position: [0, 0.22, 0.14] },
              h('cylinderGeometry', { args: [0.12, 0.08, 0.28, 10] }),
              h('meshStandardMaterial', { color: '#fff7e6', emissive: '#ffdfad', emissiveIntensity: 0.35 })))))
    ),

    // 2) FRONT (EAST) exterior walls — trimmed cleanly at all corners so zero corner boxes overlap!
    h('group', { ref: frontRef, name: 'f1-front-wall' },
      // Living Room recessed front wall (X = 20.8, Z = -15.29..-5.2)
      h(Wall, {
        axis: 'z', fixed: HOUSE.frontX - WT / 2, min: HOUSE.northZ + WT, max: HOUSE.gableNorthZ,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: -10.5, bottomY: Y + 1.9, width: 5.4, height: 5.1 }]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.frontX - WT - 0.045, min: HOUSE.northZ + WT, max: HOUSE.gableNorthZ + WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: -10.5, bottomY: Y + 1.9, width: 5.4, height: 5.1 }]
      }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.frontX - WT / 2, center: -10.5, sillY: Y + 1.9, width: 5.4, height: 5.1, style: 'picture', exteriorSide: -1, showExteriorTrim: showExterior }),
      showExterior && h(FlowerBox, { x: HOUSE.frontX + 0.36, y: Y + 1.45, z: -10.5, width: 5.7 }),

      // Step-out jog wall between Living Room & Entry Foyer (Z = -5.2, X = 20.25..26.05)
      h(Wall, { axis: 'x', fixed: HOUSE.gableNorthZ + WT / 2, min: HOUSE.frontX - WT, max: HOUSE.gableFrontX - WT, y: Y, height: H, thickness: WT, color: extColor, map: extMap }),
      h(Wall, { axis: 'x', fixed: HOUSE.gableNorthZ + WT + 0.045, min: HOUSE.frontX - WT, max: HOUSE.gableFrontX - WT - 0.09, y: Y, height: H, thickness: 0.08, color: '#f6f5f0' }),

      // Front Clipped-Gable wall (Entry + Dining Room, X = 26.6, Z = -5.2..+7.2)
      h(Wall, {
        axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, min: HOUSE.gableNorthZ, max: HOUSE.diningSouthZ,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [
          { center: -3.0, bottomY: Y, width: 3.05, height: 6.85 },    // Coral 15-lite front door
          { center: 2.8, bottomY: Y + 1.9, width: 5.8, height: 5.1 }  // Dining front picture window
        ]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.gableFrontX - WT - 0.045, min: HOUSE.gableNorthZ + WT, max: HOUSE.diningSouthZ - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [
          { center: -3.0, bottomY: Y, width: 3.05, height: 6.85 },
          { center: 2.8, bottomY: Y + 1.9, width: 5.8, height: 5.1 }
        ]
      }),
      h(ExteriorDoor, { axis: 'z', x: HOUSE.gableFrontX - WT / 2, y: Y, z: -3.0, width: 3.05, height: 6.85, exteriorSide: -1, glass15: true, finishId: frontDoorColor, tex }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, center: 2.8, sillY: Y + 1.9, width: 5.8, height: 5.1, style: 'picture', exteriorSide: -1, showExteriorTrim: showExterior }),
      showExterior && h(FlowerBox, { x: HOUSE.gableFrontX + 0.36, y: Y + 1.45, z: 2.8, width: 6.1 }),
      // Porch carriage lantern & 3425 plaque (between front door & dining window, outside1.webp)
      showExterior && h('group', { position: [HOUSE.gableFrontX + 0.14, Y + 5.75, -0.85] },
        h('mesh', null,
          h('boxGeometry', { args: [0.32, 0.62, 0.34] }),
          h('meshStandardMaterial', { color: '#24272c', metalness: 0.65, roughness: 0.35 })),
        h('mesh', { position: [0.05, -0.04, 0] },
          h('boxGeometry', { args: [0.24, 0.36, 0.22] }),
          h('meshStandardMaterial', { color: '#ffe8b6', emissive: '#ffcf78', emissiveIntensity: 0.65 })),
        h('mesh', { position: [-0.08, -0.78, 0] },
          h('boxGeometry', { args: [0.05, 0.34, 0.92] }),
          h('meshStandardMaterial', { color: '#f7f6f0', roughness: 0.5 }))),

      // Kitchen East street-facing wall (X = 20.8 flush with Living front, Z = 7.2..15.29 — butts cleanly against Dining South & Main South!)
      h(Wall, {
        axis: 'z', fixed: HOUSE.kitchenEastX - WT / 2, min: HOUSE.diningSouthZ, max: HOUSE.southZ - WT,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: 11.4, bottomY: Y + 3.55, width: 2.35, height: 2.45 }]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.kitchenEastX - WT - 0.045, min: HOUSE.diningSouthZ, max: HOUSE.southZ - WT - 0.09,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: 11.4, bottomY: Y + 3.55, width: 2.35, height: 2.45 }]
      }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.kitchenEastX - WT / 2, center: 11.4, sillY: Y + 3.55, width: 2.35, height: 2.45, style: '6lite', exteriorSide: -1, showExteriorTrim: showExterior })
    ),

    // 3) SOUTH (Driveway) exterior walls — starts cleanly at Y=8.00 so cedar siding never overlaps concrete foundation!
    h('group', { ref: southRef, name: 'f1-south-wall' },
      // Dining South wall (Z = 7.2, X = 20.25..26.05 — owns inner corner cleanly with zero coplanar seam!)
      h(Wall, {
        axis: 'x', fixed: HOUSE.diningSouthZ - WT / 2, min: HOUSE.kitchenEastX - WT, max: HOUSE.gableFrontX - WT,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: 23.7, bottomY: Y + 2.1, width: 3.3, height: 4.9 }]
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.diningSouthZ - WT - 0.045, min: HOUSE.kitchenEastX - WT, max: HOUSE.gableFrontX - WT - 0.09,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: 23.7, bottomY: Y + 2.1, width: 3.3, height: 4.9 }]
      }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.diningSouthZ - WT / 2, center: 23.7, sillY: Y + 2.1, width: 3.3, height: 4.9, style: '6over1', exteriorSide: 1, showExteriorTrim: showExterior }),

      // Main South driveway wall split cleanly around the Coral Side Door (X = 3.5..6.5) so zero sill strip crosses the door!
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: HOUSE.backX, max: 3.5,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: 3.5, max: 6.5,
        y: 12.45, height: HOUSE.ceil1Y - 12.45, thickness: WT, color: extColor, map: extMap
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: 6.5, max: HOUSE.kitchenEastX,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: 10.6, bottomY: Y + 2.6, width: 3.4, height: 4.5 }]
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT - 0.045, min: HOUSE.backX + WT + 0.09, max: 3.5,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0'
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT - 0.045, min: 3.5, max: 6.5,
        y: 12.45, height: HOUSE.ceil1Y - 12.45, thickness: 0.08, color: '#f6f5f0'
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT - 0.045, min: 6.5, max: HOUSE.kitchenEastX - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: 10.6, bottomY: Y + 2.6, width: 3.4, height: 4.5 }]
      }),
      h(ExteriorDoor, { axis: 'x', x: 5.0, y: 5.75, z: HOUSE.southZ - WT / 2, width: 3.0, height: 6.7, exteriorSide: 1, glass15: false }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.southZ - WT / 2, center: 10.6, sillY: Y + 2.6, width: 3.4, height: 4.5, style: '6over1', exteriorSide: 1, showExteriorTrim: showExterior }),
      // Outdoor black lantern beside coral side door (sidehousebackyard.webp)
      showExterior && h('group', { position: [2.85, 11.1, HOUSE.southZ + 0.14] },
        h('mesh', null,
          h('boxGeometry', { args: [0.32, 0.56, 0.30] }),
          h('meshStandardMaterial', { color: '#24272c', metalness: 0.65, roughness: 0.35 })),
        h('mesh', { position: [0, -0.04, 0.06] },
          h('boxGeometry', { args: [0.22, 0.34, 0.22] }),
          h('meshStandardMaterial', { color: '#ffdf88', emissive: '#ffbe44', emissiveIntensity: 0.85 })))
    ),

    // 4) BACK (WEST) exterior wall (X = -9.75, trimmed cleanly between North & South exterior walls!)
    h('group', { ref: backRef, name: 'f1-back-wall' },
      h(Wall, {
        axis: 'z', fixed: HOUSE.backX + WT / 2, min: HOUSE.northZ + WT, max: HOUSE.southZ - WT,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [
          { center: -9.8, bottomY: Y + 2.2, width: 3.2, height: 4.7 }, // Bed 2 back 6-over-1 window (left in backofthehouse.png!)
          { center: 9.8, bottomY: Y + 3.4, width: 5.2, height: 3.2 }   // Bed 1 wide double window (right in backofthehouse.png!)
        ]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.backX + WT + 0.045, min: HOUSE.northZ + WT, max: HOUSE.southZ - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [
          { center: -9.8, bottomY: Y + 2.2, width: 3.2, height: 4.7 },
          { center: 9.8, bottomY: Y + 3.4, width: 5.2, height: 3.2 }
        ]
      }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.backX + WT / 2, center: -9.8, sillY: Y + 2.2, width: 3.2, height: 4.7, style: '6over1', exteriorSide: 1, showExteriorTrim: showExterior }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.backX + WT / 2, center: 9.8, sillY: Y + 3.4, width: 5.2, height: 3.2, style: 'double-wide', exteriorSide: 1, showExteriorTrim: showExterior })
    ),

    // ── INTERIOR PARTITIONS (EXACT BLUEPRINT.JPG LAYOUT!) ──
    // 1) Living Room West wall (X = +1.4, Z = -13.2..+0.5) — solid white wall behind sofa/playpen (IMG_5119!)
    h(Wall, { axis: 'z', fixed: 1.4, min: HOUSE.northZ + WT, max: 0.5, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),

    // 2) Living Room South Sconce Wall (Z = +0.5, X = +6.4..+10.8, facing North -Z into Living Room — IMG_5119!)
    h(Wall, { axis: 'x', fixed: 0.5, min: 6.4, max: 10.8, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
    [7.2, 9.8].map((sx, i) =>
      h('group', { key: 'lvsc' + i, position: [sx, Y + 5.7, 0.2] },
        h('mesh', null,
          h('boxGeometry', { args: [0.22, 0.34, 0.16] }),
          h('meshStandardMaterial', { color: '#6b553e', metalness: 0.55, roughness: 0.4 })),
        h('mesh', { position: [0, 0.2, -0.14] },
          h('cylinderGeometry', { args: [0.12, 0.08, 0.26, 10] }),
          h('meshStandardMaterial', { color: '#fff7e6', emissive: '#ffdfad', emissiveIntensity: 0.35 })))),

    // 2b) Solid white return wall on Z = +0.5 (X = +1.4..+3.4) screening Bedroom 1 door when facing stairs from Living Room!
    h(Wall, { axis: 'x', fixed: 0.5, min: 1.4, max: 3.4, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),

    // 3) Segmental-Arched Little Entry EXACTLY aligned with Attic Stairs (Z = +0.5, X = +3.4..+6.4 — IMG_5119 & IMG_5120!)
    h('mesh', { geometry: hallArchGeom, position: [3.4, Y, 0.5 - IT / 2], castShadow: true, receiveShadow: true },
      h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),

    // Cute recessed arched telephone niche on East wall inside stair entry (X = 6.2, Z = 0.5..2.54) + open white glass stair door!
    h('group', { name: 'entry-niche-and-stair-door' },
      h('mesh', { position: [6.14, Y + 4.4, 1.5] },
        h('boxGeometry', { args: [0.16, 1.4, 0.85] }),
        h('meshStandardMaterial', { color: '#e4e2da', roughness: 0.85 })),
      h('mesh', { position: [5.98, Y + 3.68, 1.5] },
        h('boxGeometry', { args: [0.32, 0.09, 0.95] }),
        h('meshStandardMaterial', { color: '#9c6838', roughness: 0.5 })),
      // White glass-panel stair door hinged at Z = 2.52, swung open into the landing along X = 6.08
      h('group', { position: [6.08, Y + 3.4, 2.52], rotation: [0, 0.14, 0] },
        h('mesh', { position: [-0.06, 0, -1.0], castShadow: true },
          h('boxGeometry', { args: [0.12, 6.7, 2.0] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [-0.06, 0.75, -1.0] },
          h('boxGeometry', { args: [0.14, 3.6, 1.4] }),
          h('meshStandardMaterial', { color: '#c4d9e8', transparent: true, opacity: 0.4, roughness: 0.12 })))),

    // 4) Recessed Fridge Alcove + White Built-in Leaded-Glass Buffet / Hutch (EXACT blueprint.jpg & kitchen3floor1.webp!)
    //    West side (X = 6.6..10.0, Z = 1.4..4.4): carved open toward Kitchen (+Z) for the embedded Stainless Fridge + upper sage cabinet!
    //    East side (X = 10.0..12.2, Z = 1.4..4.5): solid enclosure + leaded-glass built-in hutch facing EAST (+X) toward Dining/Entry!
    h('group', { name: 'fridge-alcove-and-hutch' },
      // North back wall behind both Fridge Alcove & Built-in Hutch (Z = 1.35, X = 6.4..12.2)
      h(Wall, { axis: 'x', fixed: 1.35, min: 6.4, max: 12.2, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
      // Solid East half housing the Built-in Hutch (X = 10.0..12.2, Z = 1.4..4.5 — flush with fridge alcove face so fridge is completely visible from Kitchen!)
      h('mesh', { position: [11.1, Y + H / 2, 2.95], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.2, H, 3.1] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.82 })),
      // Drywall header soffit directly above the recessed fridge & upper cabinet (X = 6.6..10.0, Z = 1.5..4.4)
      h('mesh', { position: [8.3, Y + H - 0.32, 2.95], castShadow: true },
        h('boxGeometry', { args: [3.4, 0.64, 2.9] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      // Framed B&W artwork on the West wall strip right between the stove upper cabinet & embedded fridge (kitchen3floor1.webp!)
      h('group', { position: [6.65, Y + 5.15, 5.5] },
        h('mesh', null, h('boxGeometry', { args: [0.06, 2.35, 1.85] }), h('meshStandardMaterial', { color: '#9c834f', roughness: 0.55 })),
        h('mesh', { position: [0.035, 0, 0] }, h('boxGeometry', { args: [0.02, 2.1, 1.62] }), h('meshStandardMaterial', { color: '#f2efe6', roughness: 0.85 })),
        h('mesh', { position: [0.05, 0, 0] }, h('boxGeometry', { args: [0.02, 1.65, 1.25] }), h('meshStandardMaterial', { color: '#26292e', roughness: 0.8 }))),

      // Built-in tall pale-sage recessed pantry door & dark cast-iron floor register on South face right beside the fridge (IMG_5148.HEIC!)
      h('group', { name: 'kitchen-built-in-pantry-door', position: [11.1, Y, 4.52] },
        h('mesh', { position: [0, 4.35, 0], castShadow: true },
          h('boxGeometry', { args: [1.58, 4.85, 0.08] }),
          h('meshStandardMaterial', { color: '#9eb6b8', roughness: 0.52 })),
        h('mesh', { position: [0, 4.35, 0.045] },
          h('boxGeometry', { args: [1.24, 4.45, 0.02] }),
          h('meshStandardMaterial', { color: '#afc5c7', roughness: 0.55 })),
        h('mesh', { position: [0.58, 4.15, 0.09] },
          h('sphereGeometry', { args: [0.06, 8, 8] }),
          h('meshStandardMaterial', { color: '#cfd4d9', metalness: 0.75, roughness: 0.25 })),
        // Dark cast-iron floor heat register below pantry door
        h('mesh', { position: [0, 0.72, 0.03] },
          h('boxGeometry', { args: [1.15, 0.82, 0.06] }),
          h('meshStandardMaterial', { color: '#332e2a', roughness: 0.65 }))),

      // Built-in Leaded-Glass Buffet / Hutch facing EAST (+X) toward Entry/Dining (X = 12.2, Z = 2.95)
      h('group', { name: 'builtin-hutch', position: [12.2, Y, 2.95] },
        h('mesh', { position: [0.12, 1.55, 0], castShadow: true },
          h('boxGeometry', { args: [0.32, 3.1, 2.8] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [0.18, 3.15, 0] },
          h('boxGeometry', { args: [0.48, 0.12, 3.0] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.45 })),
        h('mesh', { position: [0.02, 3.7, 0] },
          h('boxGeometry', { args: [0.38, 0.98, 2.6] }),
          h('meshStandardMaterial', { color: '#e6e4dc', roughness: 0.85 })),
        h('mesh', { position: [0.12, 5.25, 0], castShadow: true },
          h('boxGeometry', { args: [0.32, 2.15, 2.8] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        [-0.68, 0.68].map((gz, i) =>
          h('mesh', { key: i, position: [0.29, 5.25, gz] },
            h('boxGeometry', { args: [0.04, 1.62, 1.05] }),
            h('meshStandardMaterial', { color: '#cadbe6', transparent: true, opacity: 0.55, roughness: 0.15 }))),
        h('mesh', { position: [0.16, 6.45, 0] },
          h('boxGeometry', { args: [0.46, 0.22, 3.05] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })))),

    // 5) Kitchen-Dining entrance partition: Dishwasher stub + angled doorway wall with ~1.6' side walls flanking the 3.1' framed opening
    h(Wall, { axis: 'x', fixed: HOUSE.diningSouthZ, min: 17.8, max: HOUSE.kitchenEastX, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
    h('group', { name: 'kitchen-dining-entry-wall', position: [15.1, Y, (4.55 + HOUSE.diningSouthZ) / 2], rotation: [0, obliqueAngle, 0] },
      h('mesh', { geometry: obliqueWallGeom, position: [0, 0, -IT / 2], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h('group', { position: [0, 3.45, 0] },
        h('mesh', { position: [-1.62, 0, 0] }, h('boxGeometry', { args: [0.18, 6.9, IT + 0.09] }), h('meshStandardMaterial', { color: '#faf9f5' })),
        h('mesh', { position: [1.62, 0, 0] }, h('boxGeometry', { args: [0.18, 6.9, IT + 0.09] }), h('meshStandardMaterial', { color: '#faf9f5' })),
        h('mesh', { position: [0, 3.54, 0] }, h('boxGeometry', { args: [3.42, 0.22, IT + 0.09] }), h('meshStandardMaterial', { color: '#faf9f5' })))),

    // 6) Attic & Basement Stairwell Enclosure Walls (stairs run SOUTH +Z along X = 3.4..6.4, Z = 2.54..12.12!)
    // East wall of stairwell (X = 6.4, Z = 0.5..12.3) — separates stairs & landing from Hutch/Kitchen
    h(Wall, { axis: 'z', fixed: 6.4, min: 0.5, max: 12.3, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
    // West wall of stairwell (X = 3.4, Z = 2.54..15.3) — clean solid wall between Attic Stairs & Bedroom 1!
    h(Wall, { axis: 'z', fixed: 3.4, min: 2.54, max: HOUSE.southZ - WT, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
    // Doorframe header around the Attic Stairs entrance (Z = 2.54, X = 3.4..6.4, aligned with Floor 2 stairwell!)
    h('group', { position: [4.9, Y + 3.45, 2.54] },
      h('mesh', { position: [-1.42, 0, 0] }, h('boxGeometry', { args: [0.18, 6.9, 0.3] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [1.42, 0, 0] }, h('boxGeometry', { args: [0.18, 6.9, 0.3] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [0, 3.55, 0] }, h('boxGeometry', { args: [3.05, 0.24, 0.3] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [0, 4.3, 0] }, h('boxGeometry', { args: [3.05, 1.35, 0.28] }), h('meshStandardMaterial', { color: '#f6f5f0' }))),

    // 7) Rear Hallway, Bedroom 1, Bathroom & Bedroom 2 Partitions (EXACT blueprint.jpg!)
    // Bedroom 1 North wall (Z = +3.7, X = -9.2..+3.4) — ONE SINGLE DOORWAY at X = +0.15 (screened behind solid return wall when facing stairs from Living Room!)
    h(Wall, {
      axis: 'x', fixed: 3.7, min: HOUSE.backX + WT, max: 3.4, y: Y, height: H, thickness: IT, color: '#f6f5f0',
      openings: [{ center: 0.15, bottomY: Y, width: 2.4, height: 6.7 }]
    }),
    // Crisp white doorway trim around the single Bedroom 1 doorway (X = +0.15, Z = +3.7)
    h('group', { position: [0.15, Y + 3.35, 3.7] },
      h('mesh', { position: [-1.27, 0, 0] }, h('boxGeometry', { args: [0.16, 6.7, IT + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [1.27, 0, 0] }, h('boxGeometry', { args: [0.16, 6.7, IT + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [0, 3.42, 0] }, h('boxGeometry', { args: [2.72, 0.18, IT + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5' }))),
    // Rear Hallway West wall (X = -1.4, Z = -4.3..+3.7 = 8.0' hallway matching 8'7" on blueprint.jpg!) — Bathroom doorway at Z = -0.5
    h(Wall, {
      axis: 'z', fixed: -1.4, min: -4.3, max: 3.7, y: Y, height: H, thickness: IT, color: '#f6f5f0',
      openings: [{ center: -0.5, bottomY: Y, width: 2.4, height: 6.7 }]
    }),
    // Bedroom 2 South wall (Z = -4.3, X = -9.2..+1.4) — open doorway straight at end of elongated Hallway at X = 0.0 (IMG_5122!)
    h(Wall, {
      axis: 'x', fixed: -4.3, min: HOUSE.backX + WT, max: 1.4, y: Y, height: H, thickness: IT, color: '#f6f5f0',
      openings: [{ center: 0.0, bottomY: Y, width: 2.5, height: 6.7 }]
    }),
    // Crisp white doorway trim around Bedroom 2 doorway (X = 0.0, Z = -4.3)
    h('group', { position: [0.0, Y + 3.35, -4.3] },
      h('mesh', { position: [-1.32, 0, 0] }, h('boxGeometry', { args: [0.16, 6.7, IT + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [1.32, 0, 0] }, h('boxGeometry', { args: [0.16, 6.7, IT + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5' })),
      h('mesh', { position: [0, 3.42, 0] }, h('boxGeometry', { args: [2.82, 0.18, IT + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5' }))),

    // ── KITCHEN MILLWORK & MINIMAL APPLIANCES (EXACT blueprint.jpg + kitchen1/2/3 + IMG_5118!) ──
    h('group', { name: 'kitchen-millwork-and-appliances' },
      // 1) WEST KITCHEN WALL (X = 6.6, backing onto Attic/Basement Stairs): Gas Range + Sloped Sage Hood + Flanking Cabinets!
      // Flanking narrow base cabinets (Z = 10.9 & Z = 7.1) facing EAST (+X)
      h('mesh', { position: [7.6, Y + 1.5, 11.05], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.0, 3.0, 1.25] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [7.65, Y + 3.06, 11.05] },
        h('boxGeometry', { args: [2.12, 0.14, 1.32] }),
        h('meshStandardMaterial', { color: counterTan, roughness: 0.55 })),
      h('mesh', { position: [7.6, Y + 1.5, 7.15], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.0, 3.0, 1.25] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [7.65, Y + 3.06, 7.15] },
        h('boxGeometry', { args: [2.12, 0.14, 1.32] }),
        h('meshStandardMaterial', { color: counterTan, roughness: 0.55 })),

      // Free-standing Stainless Gas Range (centered at Z = 9.1, backing onto X = 6.6, facing EAST +X into Kitchen!)
      h('group', { name: 'gas-range', position: [7.8, Y, 9.1] },
        h('mesh', { position: [0, 1.5, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [2.35, 3.0, 2.58] }),
          h('meshStandardMaterial', { color: steel, metalness: 0.62, roughness: 0.32 })),
        h('mesh', { position: [0.05, 3.03, 0] },
          h('boxGeometry', { args: [2.15, 0.06, 2.45] }),
          h('meshStandardMaterial', { color: '#2b2e33', roughness: 0.65 })),
        [[-0.45, -0.55], [-0.45, 0.55], [0.45, -0.55], [0.45, 0.55]].map(([bx, bz], i) =>
          h('mesh', { key: i, position: [bx, 3.1, bz] },
            h('cylinderGeometry', { args: [0.34, 0.36, 0.08, 12] }),
            h('meshStandardMaterial', { color: '#1f2124', metalness: 0.5, roughness: 0.55 }))),
        h('mesh', { position: [-1.02, 3.48, 0], castShadow: true },
          h('boxGeometry', { args: [0.28, 0.88, 2.58] }),
          h('meshStandardMaterial', { color: '#cfd4d9', metalness: 0.55, roughness: 0.35 })),
        h('mesh', { position: [1.19, 1.85, 0] },
          h('boxGeometry', { args: [0.04, 1.15, 1.65] }),
          h('meshStandardMaterial', { color: '#26292e', roughness: 0.2, metalness: 0.4 })),
        h('mesh', { position: [1.28, 2.55, 0] },
          h('boxGeometry', { args: [0.08, 0.08, 2.1] }),
          h('meshStandardMaterial', { color: '#e1e5ea', metalness: 0.8, roughness: 0.25 })),
        [-0.9, -0.42, 0.42, 0.9].map((kz, i) =>
          h('mesh', { key: 'k' + i, position: [1.22, 2.86, kz], rotation: [0, 0, Math.PI / 2] },
            h('cylinderGeometry', { args: [0.075, 0.08, 0.1, 10] }),
            h('meshStandardMaterial', { color: '#23262b', roughness: 0.45 })))),

      // Custom Pale-Sage Sloped Range Hood + Flanking Upper Cabinets (above gas range at X = 7.25, Z = 9.1)
      h('group', { name: 'sage-range-hood', position: [7.25, Y + 5.2, 9.1] },
        h('mesh', { position: [0.35, 0.22, 0], castShadow: true },
          h('boxGeometry', { args: [1.82, 0.46, 2.85] }),
          h('meshStandardMaterial', { color: sageCab, roughness: 0.5 })),
        h('mesh', { position: [0.06, 1.45, 0], rotation: [0, 0, 0.22], castShadow: true },
          h('boxGeometry', { args: [1.2, 2.3, 2.65] }),
          h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
        [-1.98, 1.98].map((cz, i) =>
          h('mesh', { key: i, position: [0, 1.4, cz], castShadow: true },
            h('boxGeometry', { args: [1.15, 3.0, 1.15] }),
            h('meshStandardMaterial', { color: sageCab, roughness: 0.52 }))),
        h('mesh', { position: [0.08, 2.95, 0] },
          h('boxGeometry', { args: [1.45, 0.26, 5.35] }),
          h('meshStandardMaterial', { color: '#9bb3b5', roughness: 0.55 }))),

      // 2) RECESSED FRIDGE ALCOVE (embedded inside the wall on the right of the stove top, X = 8.3, Z = 3.1, facing SOUTH +Z into Kitchen — kitchen3floor1.webp & blueprint.jpg!)
      h('group', { name: 'refrigerator', position: [8.35, Y, 3.1] },
        // Stainless top-freezer refrigerator body recessed neatly inside the alcove
        h('mesh', { position: [0, 2.98, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [2.85, 5.95, 2.55] }),
          h('meshStandardMaterial', { color: '#bcc2c8', metalness: 0.58, roughness: 0.34 })),
        // Horizontal seam between upper freezer door & lower fridge door (facing South +Z)
        h('mesh', { position: [0, 4.2, 1.29] },
          h('boxGeometry', { args: [2.82, 0.06, 0.04] }),
          h('meshStandardMaterial', { color: '#454a50' })),
        // Subtle recessed vertical stainless handles on right edge
        h('mesh', { position: [1.18, 4.95, 1.32] },
          h('boxGeometry', { args: [0.06, 0.9, 0.06] }),
          h('meshStandardMaterial', { color: '#9ea5ac', metalness: 0.72, roughness: 0.28 })),
        h('mesh', { position: [1.18, 3.35, 1.32] },
          h('boxGeometry', { args: [0.06, 1.3, 0.06] }),
          h('meshStandardMaterial', { color: '#9ea5ac', metalness: 0.72, roughness: 0.28 })),
        // Pale-sage built-in upper cabinet directly above the embedded fridge (kitchen3floor1.webp!)
        h('mesh', { position: [0, 6.95, 0.35], castShadow: true },
          h('boxGeometry', { args: [3.05, 1.7, 1.85] }),
          h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
        // Cabinet double-door seam & brushed knobs
        h('mesh', { position: [0, 6.95, 1.29] },
          h('boxGeometry', { args: [0.03, 1.55, 0.02] }),
          h('meshStandardMaterial', { color: '#7a9496' })),
        [-0.22, 0.22].map((kx, i) =>
          h('mesh', { key: 'fk' + i, position: [kx, 6.45, 1.31] },
            h('sphereGeometry', { args: [0.055, 8, 8] }),
            h('meshStandardMaterial', { color: '#cfd4d9', metalness: 0.75, roughness: 0.25 })))),

      // 3) EAST STREET-FACING KITCHEN WALL (X = 20.2, Z = 7.4..15.3): Dishwasher + Sink under 6-lite window (blueprint.jpg & kitchenfloor1.webp!)
      h('group', { name: 'dishwasher', position: [19.2, Y, 8.6] },
        h('mesh', { position: [0, 1.48, 0], castShadow: true },
          h('boxGeometry', { args: [1.95, 2.95, 1.98] }),
          h('meshStandardMaterial', { color: '#adb4ba', metalness: 0.58, roughness: 0.34 })),
        h('mesh', { position: [-0.99, 2.72, 0] },
          h('boxGeometry', { args: [0.06, 0.38, 1.94] }),
          h('meshStandardMaterial', { color: '#26292e', roughness: 0.4 }))),
      h('mesh', { position: [19.7, Y + 6.45, 8.6], castShadow: true },
        h('boxGeometry', { args: [1.05, 3.05, 2.05] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [19.2, Y + 1.5, 12.4], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.05, 3.0, 5.4] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [19.15, Y + 3.06, 11.4], receiveShadow: true },
        h('boxGeometry', { args: [2.18, 0.14, 7.6] }),
        h('meshStandardMaterial', { color: counterTan, roughness: 0.55 })),
      h('mesh', { position: [19.25, Y + 3.14, 11.4] },
        h('boxGeometry', { args: [1.45, 0.04, 2.05] }),
        h('meshStandardMaterial', { color: '#8e969e', metalness: 0.72, roughness: 0.28 })),
      h('group', { position: [19.9, Y + 3.15, 11.4] },
        h('mesh', { position: [0, 0.55, 0] },
          h('cylinderGeometry', { args: [0.045, 0.055, 1.1, 10] }),
          h('meshStandardMaterial', { color: '#d8dde2', metalness: 0.85, roughness: 0.2 })),
        h('mesh', { position: [-0.24, 1.05, 0], rotation: [0, 0, Math.PI / 2] },
          h('cylinderGeometry', { args: [0.04, 0.04, 0.48, 10] }),
          h('meshStandardMaterial', { color: '#d8dde2', metalness: 0.85, roughness: 0.2 }))),

      // 4) SOUTH WALL L-COUNTER (Z = 14.25, X = 12.8..18.2): Lower & Upper Pale-Sage Cabinets + Tan Counter (IMG_5145.HEIC!)
      h('mesh', { position: [15.5, Y + 1.5, HOUSE.southZ - 1.55], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [5.4, 3.0, 2.05] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [15.5, Y + 3.06, HOUSE.southZ - 1.6], receiveShadow: true },
        h('boxGeometry', { args: [5.5, 0.14, 2.18] }),
        h('meshStandardMaterial', { color: counterTan, roughness: 0.55 })),
      h('mesh', { position: [16.4, Y + 6.45, HOUSE.southZ - 1.1], castShadow: true },
        h('boxGeometry', { args: [6.4, 3.05, 1.15] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      // 4 upper shaker door seam lines & brushed knobs on South wall cabinets (IMG_5145.HEIC!)
      [14.8, 16.4, 18.0].map((sx, i) =>
        h('mesh', { key: 'su' + i, position: [sx, Y + 6.45, HOUSE.southZ - 1.69] },
          h('boxGeometry', { args: [0.03, 2.85, 0.02] }),
          h('meshStandardMaterial', { color: '#7a9496' }))),
      // Cantilevered wooden window ledge + black kitchen trash bin under South window (IMG_5144.HEIC!)
      h('mesh', { position: [10.8, Y + 2.55, HOUSE.southZ - 0.97], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [3.95, 0.12, 1.25] }),
        h('meshStandardMaterial', { color: '#d8be9a', roughness: 0.62 })),
      h('mesh', { position: [11.9, Y + 1.15, HOUSE.southZ - 1.2], castShadow: true },
        h('cylinderGeometry', { args: [0.56, 0.48, 2.3, 14] }),
        h('meshStandardMaterial', { color: '#222428', roughness: 0.55 })),

      // 5) 3 Tiled Steps down to Coral Side Door & Basement Stair Landing (X = 6.4..8.0, Z = 12.2..15.3)
      [0, 1, 2].map(i =>
        h('mesh', { key: 'ks' + i, position: [7.75 - i * 0.62, Y - 0.5 - i * 0.62, HOUSE.southZ - 2.05], receiveShadow: true },
          h('boxGeometry', { args: [0.66, 0.62, 2.8] }),
          h('meshStandardMaterial', { map: tex.travertine, roughness: 0.65 }))),
      h('mesh', { position: [4.9, 5.65, HOUSE.southZ - 2.05], receiveShadow: true },
        h('boxGeometry', { args: [3.0, 0.22, 3.0] }),
        h('meshStandardMaterial', { map: tex.travertine, roughness: 0.68 }))),

    // ── MAIN FLOOR BATHROOM (at Back-Center X=-9.2..-1.4, Z=-4.3..+3.7 — matches IMG_5123!) ──
    h('group', { name: 'main-bathroom' },
      // Arched drywall header over Back-wall tub alcove (X = -6.6, rotated -PI/2 so it spans Z = -4.3..+3.7!)
      h('mesh', { geometry: bathArchGeom, position: [-6.45, Y, -4.3], rotation: [0, -Math.PI / 2, 0], castShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      // White tiled tub surround walls inside Back-wall alcove (X = -9.15..-6.6, Z = -4.3..+3.7)
      h('mesh', { position: [-9.12, Y + 4.1, -0.3] },
        h('boxGeometry', { args: [0.06, 8.2, 7.8] }),
        h('meshStandardMaterial', { map: tex.bathTile, roughness: 0.32 })),
      h('mesh', { position: [-7.9, Y + 4.1, -4.06] },
        h('boxGeometry', { args: [2.5, 8.2, 0.06] }),
        h('meshStandardMaterial', { map: tex.bathTile, roughness: 0.32 })),
      h('mesh', { position: [-7.9, Y + 4.1, 3.46] },
        h('boxGeometry', { args: [2.5, 8.2, 0.06] }),
        h('meshStandardMaterial', { map: tex.bathTile, roughness: 0.32 })),
      // White enameled bathtub with tiled apron
      h('mesh', { position: [-7.9, Y + 0.82, -0.3], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.42, 1.62, 7.4] }),
        h('meshStandardMaterial', { map: tex.bathTile, color: '#ffffff', roughness: 0.25 })),
      h('mesh', { position: [-7.9, Y + 1.56, -0.3] },
        h('boxGeometry', { args: [1.85, 0.22, 6.2] }),
        h('meshStandardMaterial', { color: '#eef2f5', roughness: 0.2 })),
      // Chrome shower rod
      h('mesh', { position: [-6.72, Y + 6.45, -0.3], rotation: [Math.PI / 2, 0, 0] },
        h('cylinderGeometry', { args: [0.04, 0.04, 7.45, 10] }),
        h('meshStandardMaterial', { color: '#cfd5dc', metalness: 0.85, roughness: 0.22 })),
      // Classic porcelain pedestal sink + recessed white mirror cabinet on LEFT wall (Z = +3.45, X = -4.9)
      h('group', { position: [-4.9, Y, 2.82] },
        h('mesh', { position: [0, 1.35, 0], castShadow: true },
          h('cylinderGeometry', { args: [0.24, 0.32, 2.7, 12] }),
          h('meshStandardMaterial', { color: '#fcfcfa', roughness: 0.2 })),
        h('mesh', { position: [0, 2.82, -0.12], castShadow: true },
          h('boxGeometry', { args: [1.85, 0.34, 1.32] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.18 })),
        h('mesh', { position: [0, 5.2, 0.62] },
          h('boxGeometry', { args: [1.9, 2.4, 0.12] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [0, 5.2, 0.55] },
          h('boxGeometry', { args: [1.4, 1.9, 0.04] }),
          h('meshStandardMaterial', { color: '#c4d8e6', metalness: 0.85, roughness: 0.08 }))),
      // White toilet foreground-left (Z = +2.85, X = -2.6, matches IMG_5123!)
      h('group', { position: [-2.6, Y, 2.85] },
        h('mesh', { position: [0, 1.95, 0.45], castShadow: true },
          h('boxGeometry', { args: [1.38, 1.25, 0.65] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.2 })),
        h('mesh', { position: [0, 0.72, -0.25], castShadow: true },
          h('cylinderGeometry', { args: [0.58, 0.42, 1.42, 14] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.2 })))),

    // ── ENCLOSED ATTIC STAIRCASE climbing SOUTH (+Z) from Z=3.7..10.7 along X=3.5..6.2 (matches IMG_5120 & blueprint.jpg!) ──
    h('group', { name: 'attic-staircase' },
      stairSteps.map((st, i) =>
        h('group', { key: i },
          h('mesh', { position: [4.85, st.y, st.z], castShadow: true, receiveShadow: true },
            h('boxGeometry', { args: [2.56, 0.12, st.run + 0.1] }),
            h('meshStandardMaterial', { color: '#b57e44', roughness: 0.55 })),
          h('mesh', { position: [4.85, st.y - st.rise / 2, st.z - st.run / 2] },
            h('boxGeometry', { args: [2.56, st.rise, 0.08] }),
            h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.78 })))),
      // Wood handrail along Left (East, X = 6.02) side of attic stairs climbing SOUTH (+Z) (IMG_5120!)
      h('mesh', { position: [6.02, Y + 7.7, 7.25], rotation: [Math.PI / 2 - Math.atan2(9.0, 9.15), 0, 0] },
        h('cylinderGeometry', { args: [0.065, 0.065, 12.0, 10] }),
        h('meshStandardMaterial', { color: '#a8723c', roughness: 0.5 }))),

    // ── Main Floor Flat Ceiling, Recessed Tray Ceilings & Dining Chandelier ──
    showCeilings && h('group', { name: 'floor1-tray-ceilings' },
      h('mesh', { geometry: ceil1Geom, position: [0, HOUSE.ceil1Y - 0.02, 0] },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.9, side: THREE.DoubleSide })),
      h('mesh', { position: [11.0, HOUSE.ceil1Y - 0.18, HOUSE.northZ + 1.15] },
        h('boxGeometry', { args: [18.5, 0.36, 1.6] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88 })),
      h('mesh', { position: [11.0, HOUSE.ceil1Y - 0.18, 0.4] },
        h('boxGeometry', { args: [18.5, 0.36, 1.6] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88 })),
      h('group', { position: [19.8, HOUSE.ceil1Y - 1.35, 6.2] },
        h('mesh', { position: [0, 0.7, 0] },
          h('cylinderGeometry', { args: [0.035, 0.035, 1.4, 8] }),
          h('meshStandardMaterial', { color: '#6b553e', metalness: 0.65, roughness: 0.35 })),
        [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a, i) =>
          h('mesh', { key: i, position: [Math.cos(a) * 0.72, 0.08, Math.sin(a) * 0.72] },
            h('cylinderGeometry', { args: [0.16, 0.12, 0.42, 10] }),
            h('meshStandardMaterial', { color: '#fff8ec', emissive: '#ffdfab', emissiveIntensity: 0.35 }))))),

    // ── Animated Main Floor Furniture (Living, Dining, Bed 1 & Bed 2/Office) ──
    h(AnimatedMainFurniture, { visible: Boolean(showFurniture) })
  )
}

// ─── Exact Attic Interior Dimensions (blueprint.jpg 30'7" × 14'3" + /bath/projects.json "angle-wallheater") ─
// E-W (14'3" = 171"): West inner X=-2.267 -> 68" to stairs X=3.40 (MAX SMALL WIDTH) -> 36" stairs X=3.40..6.40 (MAX BIG WIDTH 104") -> 67" to East inner X=11.983!
// N-S (30'7" = 367"): North inner Z=-15.29 -> 17'10" to stairs Z=+2.54 -> 9'7" stairs Z=+2.54..+12.12 -> 3'2" landing to South inner Z=+15.29!
const ATTIC = {
  westInnerX: -2.267,
  eastInnerX: 11.983,
  westKneeX: -2.427,   // 0.32' thick wall centered at -2.427 -> inner face -2.267
  eastKneeX: 12.143,   // 0.32' thick wall centered at +12.143 -> inner face +11.983
  northInnerZ: -15.29, // 30'7" = 30.58' interior length (-15.29..+15.29)
  southInnerZ: 15.29,
  stairWestX: 3.40,
  stairEastX: 6.40,
  stairNorthZ: 2.54,   // 17'10" (214") South of North gable wall (-15.29)
  stairSouthZ: 12.12,  // 3'2" (38") North of South gable wall (+15.29) -> 9'7" (115") stairwell!
  kneeH: 52 / 12,      // 4.333' (52" measured in /bath)
  ceilH: 96 / 12       // 8.000' (96" flat collar ceiling measured in /bath)
}

// Exact 4-point sloped ceiling profile measured in /bath/projects.json:
//   d = 0" -> 52", d = 12" -> 69", d = 36" -> 81", d = 62" -> 96" (flat ceiling)
function atticCeilingH(x) {
  const dIn = Math.min(x - ATTIC.westInnerX, ATTIC.eastInnerX - x) * 12
  if (dIn <= 0) return 52 / 12
  if (dIn < 12) return (52 + (dIn / 12) * (69 - 52)) / 12
  if (dIn < 36) return (69 + ((dIn - 12) / 24) * (81 - 69)) / 12
  if (dIn < 62) return (81 + ((dIn - 36) / 26) * (96 - 81)) / 12
  return 96 / 12
}

// Helper to trace the exact multi-segment sloped top edge of an attic partition between x0 and x1 (x0 < x1)
function traceAtticRoofTop(shape, x0, x1) {
  const breaks = [
    ATTIC.westInnerX,
    ATTIC.westInnerX + 12 / 12,
    ATTIC.westInnerX + 36 / 12,
    ATTIC.westInnerX + 62 / 12,
    ATTIC.eastInnerX - 62 / 12,
    ATTIC.eastInnerX - 36 / 12,
    ATTIC.eastInnerX - 12 / 12,
    ATTIC.eastInnerX
  ]
  const pts = [x1, ...breaks.filter(bx => bx > x0 + 0.01 && bx < x1 - 0.01).reverse(), x0]
  for (const bx of pts) shape.lineTo(bx, atticCeilingH(bx))
}

// ─── Animated Proposed Second-Floor Attic Bathroom (EXACT 1:1 from /bath/projects.json "angle-wallheater"!) ──
// Exact interior polygon: 37.5" -> 34" -> 57" -> 71.5" (West knee wall) -> 94.5" -> 37.5", wallT = 4.5" OUTSIDE polygon!
function AnimatedAtticBath({ visible, autoCutaway, onOpenBathStudio }) {
  const tex = useMemo(() => getTextures(), [])
  const { camera, scene } = useThree()

  // R3F only raycasts objects with handlers, so check that no wall, floor or roof hides the mirror from the pointer
  const mirrorInSight = e => {
    if (!visible || !onOpenBathStudio) return false
    const solids = []
    scene.traverseVisible(o => {
      // Shader materials are the floor grid and the invisible planes behind Html labels
      if (!o.isMesh || o.isLineSegments2 || o.material.isShaderMaterial) return
      if (!(o.material.transparent && o.material.opacity < 0.6)) solids.push(o)
    })
    const ray = new THREE.Raycaster(e.ray.origin, e.ray.direction, 0.25, Math.max(0.3, e.distance - 0.05))
    ray.camera = camera
    return ray.intersectObjects(solids, false).length === 0
  }
  const rootRef = useRef(null)
  const floorRef = useRef(null)
  const wallsRef = useRef(null)
  const eastWallRef = useRef(null)
  const eastTileRef = useRef(null)
  const showerRef = useRef(null)
  const fixturesRef = useRef(null)
  const doorPivotRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)
  const [doorOpen, setDoorOpen] = useState(false)
  const slideRef = useRef(0)

  const Y = HOUSE.floor2Y // 17.0
  const wt = 4.5 / 12     // 0.375' = exact 4.5" stud wall thickness matching /bath wallT=4.5"
  const skinT = 0.11      // 2 × 0.11' drywall skins leave a real 0.155' hollow pocket cavity inside the 4.5" wall!

  // Exact inch-to-world mapping anchored to Attic Stairwell (X = 3.40..6.40, Z = 3.70..10.70):
  //   seg 1 (u = 37.5") interior face at X = 3.40 - 0.375 = 3.025 -> outer 4.5" wall sits FLUSH on West stair edge (3.40)!
  //   seg 5 (u = 0")    interior face at X = 6.150 -> outer 4.5" wall sits at X = 6.525 (aligned with East stair edge 6.40)!
  //   seg 3 (u = 94.5") interior face at X = -1.725 -> 6.5" plumbing chase behind toilet back to West knee wall (-2.267)!
  //     57" interior + 4.5" stair wall + 6.5" West chase = 68.0" (MAX SMALL WIDTH: 68in!)
  //     94.5" interior + 3.0" East offset + 6.5" West chase = 104.0" (MAX BIG WIDTH: 104in!)
  const toX = uIn => (ATTIC.stairWestX - wt) + (37.5 - uIn) / 12
  const toZ = vIn => ATTIC.stairNorthZ - vIn / 12

  const xEast = toX(0)      // +6.150 (interior East shower wall; outer face +6.525)
  const xNotch = toX(37.5)  // +3.025 (interior West stair wall; outer face +3.400)
  const xWest = toX(94.5)   // -1.725 (interior West toilet wall; 6.5" chase back to ATTIC.westInnerX = -2.267)
  const zNorth = toZ(37.5)  // -0.585 (interior North entry wall; outer face -0.960 -> 14'4" clear bedroom North!)
  const zStair = toZ(0)     // +2.540 (North edge of stairs; outer face +2.915)
  const zSouth = toZ(-34)   // +5.373 (interior South sink & towel wall; outer face +5.748 -> 9'6.5" SW alcove South!)

  // 1) L-shaped Dark Walnut LVP Floor (#5a3a24, exact 6-segment /bath interior polygon!)
  const lvpFloorGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(xEast, -zStair)
    s.lineTo(xNotch, -zStair)
    s.lineTo(xNotch, -zSouth)
    s.lineTo(xWest, -zSouth)
    s.lineTo(xWest, -zNorth)
    s.lineTo(xEast, -zNorth)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 4, pos.getZ(i) / 4)
    uv.needsUpdate = true
    return g
  }, [xEast, xNotch, xWest, zNorth, zStair, zSouth])

  // 2) North Entry Wall (seg 4) built as twin drywall skins with a real hollow pocket cavity on the East (+X) side!
  const doorWestX = toX(68.5) // +0.442 (off: 26" from u = 94.5")
  const doorEastX = toX(40.5) // +2.775 (w: 28" = 2.333')
  const doorH = 6.35          // clears exact West slope (atticCeilingH(0.442) = 6.60') cleanly!
  const northWallSkinGeom = useMemo(() => {
    const x0 = ATTIC.westInnerX
    const x1 = xEast + wt
    const s = new THREE.Shape()
    s.moveTo(x0, 0)
    s.lineTo(x1, 0)
    traceAtticRoofTop(s, x0, x1)
    s.closePath()
    const hole = new THREE.Path()
    hole.moveTo(doorWestX, 0.005)
    hole.lineTo(doorEastX, 0.005)
    hole.lineTo(doorEastX, doorH)
    hole.lineTo(doorWestX, doorH)
    hole.closePath()
    s.holes.push(hole)
    return new THREE.ExtrudeGeometry(s, { depth: skinT, bevelEnabled: false })
  }, [xEast, doorWestX, doorEastX, doorH, wt, skinT])
  // Solid West wall infill & top pocket header sealing the top/West edges of the pocket wall cleanly
  const northWallWestFillGeom = useMemo(() => {
    const x0 = ATTIC.westInnerX
    const x1 = doorWestX
    const s = new THREE.Shape()
    s.moveTo(x0, 0)
    s.lineTo(x1, 0)
    traceAtticRoofTop(s, x0, x1)
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [doorWestX, wt])
  const northWallTopCapGeom = useMemo(() => {
    const x0 = doorWestX
    const x1 = xEast + wt
    const s = new THREE.Shape()
    s.moveTo(x0, doorH)
    s.lineTo(x1, doorH)
    traceAtticRoofTop(s, x0, x1)
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [doorWestX, xEast, doorH, wt])

  // 3) South Sink & Towel-Warmer Wall (seg 2, Z = zSouth .. zSouth + wt, X = ATTIC.westInnerX .. xNotch + wt) sloped to exact roof!
  const southWallGeom = useMemo(() => {
    const x0 = ATTIC.westInnerX
    const x1 = xNotch + wt
    const s = new THREE.Shape()
    s.moveTo(x0, 0)
    s.lineTo(x1, 0)
    traceAtticRoofTop(s, x0, x1)
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [xNotch, wt])

  // Smooth staged build-in / retract animation driven directly in useFrame (0 -> 1 over ~1.55s)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = visible ? 1 : 0
    const speed = visible ? 0.68 : 2.1
    if (progRef.current < target) progRef.current = Math.min(target, progRef.current + dt * speed)
    else if (progRef.current > target) progRef.current = Math.max(target, progRef.current - dt * speed)

    const p = progRef.current
    if (rootRef.current) rootRef.current.visible = p > 0.003
    if (p <= 0.003) return

    const easeOut = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)
    const easeBack = t => {
      const c = Math.max(0, Math.min(1, t))
      const c1 = 1.45, c3 = c1 + 1
      return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2)
    }
    const seg = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)))

    // Stage 1 (0.00..0.24): Dark walnut LVP floor glides in
    const pFloor = easeOut(seg(0.0, 0.24))
    if (floorRef.current) {
      floorRef.current.visible = pFloor > 0.01
      floorRef.current.scale.set(1, Math.max(0.01, pFloor), 1)
      floorRef.current.position.y = (1 - pFloor) * 0.35
    }

    // Stage 2 (0.14..0.52): Framed sloped drywall walls rise smoothly from the floor
    const pWalls = easeOut(seg(0.14, 0.52))
    if (wallsRef.current) {
      wallsRef.current.visible = pWalls > 0.01
      wallsRef.current.scale.set(1, Math.max(0.005, pWalls), 1)
    }

    // Stage 3 (0.38..0.74): 36"x36" Sage subway tile shower & glass enclosure rise into place
    const pShower = easeOut(seg(0.38, 0.74))
    if (showerRef.current) {
      showerRef.current.visible = pShower > 0.01
      showerRef.current.scale.set(1, Math.max(0.005, pShower), 1)
    }

    // Stage 4 (0.58..0.88): Wall-hung sink, heated towel warmer & toilet pop in cleanly
    const pFix = easeBack(seg(0.58, 0.88))
    if (fixturesRef.current) {
      fixturesRef.current.visible = seg(0.58, 0.88) > 0.01
      const s = Math.max(0.005, pFix)
      fixturesRef.current.scale.set(s, s, s)
    }

    // Stage 5 (0.74..1.00): Frosted glass pocket door fades in + smoothly slides IN (+X into East wall pocket) / OUT on click!
    const pDoor = easeOut(seg(0.74, 1.0))
    const slideTarget = doorOpen ? 1 : 0
    const slideSpeed = 2.6
    if (slideRef.current < slideTarget) slideRef.current = Math.min(slideTarget, slideRef.current + dt * slideSpeed)
    else if (slideRef.current > slideTarget) slideRef.current = Math.max(slideTarget, slideRef.current - dt * slideSpeed)
    const st = slideRef.current
    const slideEase = st < 0.5 ? 2 * st * st : 1 - Math.pow(-2 * st + 2, 2) / 2
    if (doorPivotRef.current) {
      doorPivotRef.current.visible = pDoor > 0.01
      doorPivotRef.current.scale.set(1, Math.max(0.01, Math.min(1, pDoor * 2.2)), 1)
      // Slides smoothly inside the hollow East pocket wall (leaving ~3.4" of leading stile + chrome edge pull clickable!)
      doorPivotRef.current.position.x = (doorWestX + doorEastX) / 2 + slideEase * (doorW - 0.30)
    }

    // Smart cutaway on East outer shower wall when viewing from the East side in 3D cutaway mode
    const hideEast = Boolean(autoCutaway && camera.position.x > 8.2 && camera.position.y < 42)
    if (eastWallRef.current) eastWallRef.current.visible = !hideEast
    if (eastTileRef.current) eastTileRef.current.visible = !hideEast
  })

  // Fixture world positions (exact match to /bath angle-wallheater!)
  const sinkX = toX(41.5 + 11)   // +1.945 (22" wide, u = 41.5..63.5")
  const towelX = toX(67.5 + 10)  // -0.14  (20" wide, u = 67.5..87.5")
  const toiletZ = toZ(8.5 + 10)  // +2.16  (20"x28" rot:90, v = 8.5..28.5")
  const showerCx = (toX(1) + toX(37)) / 2  // +4.74 (36"x36" shower base!)
  const showerCz = (toZ(0.5) + toZ(36.5)) / 2 // +2.16
  const doorW = doorEastX - doorWestX // 2.333' (28")

  return h('group', { ref: rootRef, name: 'proposed-attic-bath', position: [0, Y, 0], visible },
    // ── Stage 1: L-Shaped Dark Walnut LVP Floor (#5a3a24) ──
    h('group', { ref: floorRef, name: 'attic-bath-floor' },
      h('mesh', { geometry: lvpFloorGeom, position: [0, 0.015, 0], receiveShadow: true },
        h('meshStandardMaterial', { map: tex.darkWalnutLvp, roughness: 0.48 }))),

    // ── Stage 2: L-Shaped White Drywall Perimeter Walls (exact 4.5" walls OUTSIDE the /bath interior polygon!) ──
    h('group', { ref: wallsRef, name: 'attic-bath-walls' },
      // North entry pocket wall (seg 4): twin drywall skins around a real hollow pocket cavity on the East (+X) side!
      h('mesh', { geometry: northWallSkinGeom, position: [0, 0, zNorth - wt], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      h('mesh', { geometry: northWallSkinGeom, position: [0, 0, zNorth - skinT], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      h('mesh', { geometry: northWallWestFillGeom, position: [0, 0, zNorth - wt], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      h('mesh', { geometry: northWallTopCapGeom, position: [0, 0, zNorth - wt], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // Crisp white pocket doorway casing + dark recessed pocket track slot on East jamb!
      h('group', { position: [(doorWestX + doorEastX) / 2, 0, zNorth - wt / 2] },
        h('mesh', { position: [-doorW / 2 - 0.06, doorH / 2, 0] }, h('boxGeometry', { args: [0.14, doorH, wt + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        // Split East jamb trim leaving the hollow pocket slot visible!
        [-wt / 2 + skinT / 2, wt / 2 - skinT / 2].map((jz, ji) =>
          h('mesh', { key: 'ej' + ji, position: [doorW / 2 + 0.05, doorH / 2, jz] },
            h('boxGeometry', { args: [0.12, doorH, skinT + 0.04] }),
            h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),
        // Dark shadow reveal inside pocket jamb slot + overhead aluminum pocket track
        h('mesh', { position: [doorW / 2 + 0.07, doorH / 2, 0] },
          h('boxGeometry', { args: [0.04, doorH - 0.04, wt - skinT * 2] }),
          h('meshStandardMaterial', { color: '#2b2f35', roughness: 0.85 })),
        h('mesh', { position: [0, doorH - 0.03, 0] },
          h('boxGeometry', { args: [doorW, 0.06, 0.09] }),
          h('meshStandardMaterial', { color: '#adb5bd', metalness: 0.72, roughness: 0.28 })),
        h('mesh', { position: [0, doorH + 0.07, 0] }, h('boxGeometry', { args: [doorW + 0.26, 0.16, wt + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),
      // South sink & towel-warmer wall (seg 2, Z = zSouth .. zSouth + wt)
      h('mesh', { geometry: southWallGeom, position: [0, 0, zSouth], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // West 6.5" plumbing chase / furring wall back to West knee wall (X = ATTIC.westInnerX .. xWest)
      h('mesh', { position: [(ATTIC.westInnerX + xWest) / 2, atticCeilingH(xWest) / 2, (zNorth + zSouth) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [xWest - ATTIC.westInnerX, atticCeilingH(xWest), zSouth - zNorth + wt * 2] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // East shower wall (seg 5, X = xEast .. xEast + wt, Z = zNorth - wt .. zStair + wt) — auto-cuts away from East!
      h('mesh', { ref: eastWallRef, position: [xEast + wt / 2, ATTIC.ceilH / 2, (zNorth + zStair) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [wt, ATTIC.ceilH, zStair - zNorth + wt * 2] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // Stair-North wall (seg 0, Z = zStair .. zStair + wt, X = xNotch .. xEast + wt)
      h('mesh', { position: [(xNotch + xEast + wt) / 2, ATTIC.ceilH / 2, zStair + wt / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [xEast + wt - xNotch, ATTIC.ceilH, wt] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // Stair-West wall (seg 1, X = xNotch .. xNotch + wt, flush on West stair edge X = 3.40!)
      h('mesh', { position: [xNotch + wt / 2, ATTIC.ceilH / 2, (zStair + zSouth + wt) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [wt, ATTIC.ceilH, zSouth + wt - zStair] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 }))),

    // ── Stage 3: 36"×36" Sage-Green 3×6 Subway Tile Shower (#9fae99) + Frameless Glass + Rain Head ──
    h('group', { ref: showerRef, name: 'attic-bath-shower' },
      // White acrylic shower pan & 4" curb
      h('mesh', { position: [showerCx, 0.16, showerCz], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.98, 0.32, 2.98] }),
        h('meshStandardMaterial', { color: '#fafaf7', roughness: 0.24 })),
      h('mesh', { position: [showerCx, 0.29, showerCz], receiveShadow: true },
        h('boxGeometry', { args: [2.68, 0.08, 2.68] }),
        h('meshStandardMaterial', { color: '#eef2f5', roughness: 0.2 })),
      // Chrome drain
      h('mesh', { position: [showerCx, 0.335, showerCz] },
        h('cylinderGeometry', { args: [0.15, 0.15, 0.02, 16] }),
        h('meshStandardMaterial', { color: '#b7c0c9', metalness: 0.85, roughness: 0.2 })),
      // 3 Sage-green 3x6 subway tile shower surround walls (East, North, South interior faces!)
      h('mesh', { ref: eastTileRef, position: [xEast - 0.03, 3.8, showerCz], receiveShadow: true },
        h('boxGeometry', { args: [0.06, 7.5, 2.98] }),
        h('meshStandardMaterial', { map: tex.sageSubwayTile, roughness: 0.34 })),
      h('mesh', { position: [showerCx, 3.8, zNorth + 0.03], receiveShadow: true },
        h('boxGeometry', { args: [2.98, 7.5, 0.06] }),
        h('meshStandardMaterial', { map: tex.sageSubwayTile, roughness: 0.34 })),
      h('mesh', { position: [showerCx, 3.8, zStair - 0.03], receiveShadow: true },
        h('boxGeometry', { args: [2.98, 7.5, 0.06] }),
        h('meshStandardMaterial', { map: tex.sageSubwayTile, roughness: 0.34 })),
      // Chrome mixing valve + gooseneck shower arm + rain showerhead (h = 80" = 6.67' on South shower wall!)
      h('group', { position: [showerCx, 0, zStair - 0.08] },
        h('mesh', { position: [0, 3.83, -0.04], rotation: [Math.PI / 2, 0, 0] },
          h('cylinderGeometry', { args: [0.22, 0.22, 0.05, 16] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })),
        h('mesh', { position: [0, 3.83, -0.18] },
          h('boxGeometry', { args: [0.07, 0.07, 0.28] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })),
        h('mesh', { position: [0, 6.67, -0.32], rotation: [Math.PI / 2, 0, 0] },
          h('cylinderGeometry', { args: [0.04, 0.04, 0.62, 10] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })),
        h('mesh', { position: [0, 6.52, -0.62] },
          h('cylinderGeometry', { args: [0.28, 0.22, 0.08, 18] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 }))),
      // Frameless clear glass enclosure on West side of shower pan (X = toX(37) = 3.067)
      h('mesh', { position: [toX(37), 3.65, zStair - 0.75] },
        h('boxGeometry', { args: [0.04, 6.75, 1.32] }),
        h('meshStandardMaterial', { color: '#d9eef5', transparent: true, opacity: 0.36, roughness: 0.08, metalness: 0.1 })),
      h('group', { position: [toX(37), 3.65, zNorth + 0.2], rotation: [0, -0.35, 0] },
        h('mesh', { position: [0, 0, 0.78] },
          h('boxGeometry', { args: [0.04, 6.75, 1.54] }),
          h('meshStandardMaterial', { color: '#d9eef5', transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1 })),
        h('mesh', { position: [-0.07, 0.0, 1.38] },
          h('cylinderGeometry', { args: [0.03, 0.03, 0.72, 10] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })))),

    // ── Stage 4: Wall-Hung Sink (P-1), Heated Towel Warmer (P-5) & Toilet (P-2) ──
    h('group', { ref: fixturesRef, name: 'attic-bath-fixtures' },
      // P-1: Wall-Hung White Ceramic Sink (22" x 18", backing on South interior wall Z = zSouth!)
      h('group', { name: 'attic-bath-sink', position: [sinkX, 0, zSouth] },
        h('mesh', { position: [0, 2.82, -0.75], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [1.84, 0.46, 1.48] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.18 })),
        h('mesh', { position: [0, 3.04, -0.78] },
          h('boxGeometry', { args: [1.46, 0.06, 1.02] }),
          h('meshStandardMaterial', { color: '#edf2f6', roughness: 0.16 })),
        // Chrome faucet & exposed wall-hung P-trap
        h('mesh', { position: [0, 3.24, -0.18] },
          h('cylinderGeometry', { args: [0.045, 0.055, 0.42, 12] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })),
        h('mesh', { position: [0, 3.4, -0.34], rotation: [Math.PI / 2, 0, 0] },
          h('cylinderGeometry', { args: [0.035, 0.035, 0.34, 10] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })),
        h('mesh', { position: [0, 2.25, -0.62] },
          h('cylinderGeometry', { args: [0.055, 0.055, 0.72, 10] }),
          h('meshStandardMaterial', { color: '#cfd6dc', metalness: 0.85, roughness: 0.22 })),
        h('mesh', { position: [0, 1.92, -0.32], rotation: [Math.PI / 2, 0, 0] },
          h('cylinderGeometry', { args: [0.055, 0.055, 0.62, 10] }),
          h('meshStandardMaterial', { color: '#cfd6dc', metalness: 0.85, roughness: 0.22 })),
        // Wall mirror & warm sconce above wall-hung sink (inboard of South drywall face so back stays clean white!)
        h('mesh', { position: [0, 4.95, -0.10] },
          h('boxGeometry', { args: [1.65, 2.15, 0.05] }),
          h('meshStandardMaterial', { color: '#2b3036', metalness: 0.55, roughness: 0.4 })),
        // Click the mirror to open the /bath blueprint studio over this page
        h('mesh', {
          name: 'attic-bath-mirror',
          position: [0, 4.95, -0.135],
          onClick: e => {
            if (e.delta > 6 || !mirrorInSight(e)) return // a drag that ends on the mirror is not a click
            e.stopPropagation()
            document.body.style.cursor = ''
            onOpenBathStudio()
          },
          onPointerOver: e => { if (mirrorInSight(e)) document.body.style.cursor = 'pointer' },
          onPointerOut: () => { document.body.style.cursor = '' }
        },
          h('boxGeometry', { args: [1.54, 2.04, 0.025] }),
          h('meshStandardMaterial', { color: '#c4d8e6', metalness: 0.88, roughness: 0.08 })),
        h('mesh', { position: [0, 6.26, -0.14], rotation: [0, 0, Math.PI / 2] },
          h('cylinderGeometry', { args: [0.075, 0.075, 1.15, 12] }),
          h('meshStandardMaterial', { color: '#fff6e0', emissive: '#ffdf9e', emissiveIntensity: 0.48 }))),

      // P-5: Wall-Mounted Chrome Heated Towel Warmer Ladder (20" W x 32" H, elev 26" on South interior wall Z = zSouth!)
      h('group', { name: 'attic-bath-towel-warmer', position: [towelX, 2.16, zSouth] },
        [-0.76, 0.76].map((ux, i) =>
          h('group', { key: 'twu' + i, position: [ux, 0, 0] },
            h('mesh', { position: [0, 1.2, -0.22], castShadow: true },
              h('cylinderGeometry', { args: [0.05, 0.05, 2.45, 12] }),
              h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.2 })),
            [0.25, 2.15].map((by, bi) =>
              h('mesh', { key: bi, position: [0, by, -0.11], rotation: [Math.PI / 2, 0, 0] },
                h('cylinderGeometry', { args: [0.03, 0.03, 0.22, 10] }),
                h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.2 }))))),
        Array.from({ length: 7 }, (_, k) => 0.14 + k * (2.15 / 6)).map((ry, k) =>
          h('mesh', { key: 'twr' + k, position: [0, ry, -0.22], rotation: [0, 0, Math.PI / 2] },
            h('cylinderGeometry', { args: [0.032, 0.032, 1.52, 10] }),
            h('meshStandardMaterial', { color: '#d8dee4', metalness: 0.88, roughness: 0.18 })))),

      // P-2: White Ceramic Toilet (20" x 28", rot: 90, backing onto West knee wall facing East +X!)
      h('group', { name: 'attic-bath-toilet', position: [xWest + 0.12, 0, toiletZ], rotation: [0, Math.PI / 2, 0] },
        h('mesh', { position: [0, 1.88, 0.36], castShadow: true },
          h('boxGeometry', { args: [1.42, 1.25, 0.64] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.18 })),
        h('mesh', { position: [0, 2.52, 0.36] },
          h('boxGeometry', { args: [1.48, 0.1, 0.7] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.16 })),
        h('mesh', { position: [0, 0.72, 1.22], castShadow: true },
          h('cylinderGeometry', { args: [0.56, 0.42, 1.38, 16] }),
          h('meshStandardMaterial', { color: '#ffffff', roughness: 0.18 })),
        h('mesh', { position: [0, 1.44, 1.22] },
          h('cylinderGeometry', { args: [0.6, 0.6, 0.09, 16] }),
          h('meshStandardMaterial', { color: '#f8fafc', roughness: 0.22 })))),

    // ── Stage 5: Clickable Frosted Glass Pocket Door (slides IN/OUT inside the hollow East wall cavity!) ──
    h('group', {
      ref: doorPivotRef,
      name: 'attic-bath-pocket-door',
      position: [(doorWestX + doorEastX) / 2, 0, zNorth - wt / 2],
      onClick: e => { e.stopPropagation(); setDoorOpen(o => !o) },
      onPointerOver: e => { e.stopPropagation(); document.body.style.cursor = 'pointer' },
      onPointerOut: () => { document.body.style.cursor = '' }
    },
      // White satin pocket door frame stiles & rails (0.10' thin to glide cleanly inside 0.155' hollow wall pocket!)
      h('mesh', { position: [-(doorW - 0.04) / 2 + 0.09, doorH / 2, 0], castShadow: true },
        h('boxGeometry', { args: [0.18, doorH - 0.06, 0.10] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.48 })),
      h('mesh', { position: [(doorW - 0.04) / 2 - 0.09, doorH / 2, 0], castShadow: true },
        h('boxGeometry', { args: [0.18, doorH - 0.06, 0.10] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.48 })),
      h('mesh', { position: [0, doorH - 0.12, 0], castShadow: true },
        h('boxGeometry', { args: [doorW - 0.40, 0.18, 0.10] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.48 })),
      h('mesh', { position: [0, 0.18, 0], castShadow: true },
        h('boxGeometry', { args: [doorW - 0.40, 0.36, 0.10] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.48 })),
      // Translucent white frosted satin glass panel
      h('mesh', { position: [0, 0.36 + (doorH - 0.56) / 2, 0] },
        h('boxGeometry', { args: [doorW - 0.38, doorH - 0.56, 0.045] }),
        h('meshStandardMaterial', { color: '#e6eff5', transparent: true, opacity: 0.74, roughness: 0.42, metalness: 0.04 })),
      // Recessed brushed-chrome pocket door pulls on both faces + leading edge pull (always clickable even when slid in!)
      [-0.056, 0.056].map((hz, i) =>
        h('mesh', { key: 'fp' + i, position: [-(doorW - 0.04) / 2 + 0.13, 3.0, hz] },
          h('boxGeometry', { args: [0.09, 0.42, 0.018] }),
          h('meshStandardMaterial', { color: '#cfd6dc', metalness: 0.85, roughness: 0.22 }))),
      h('mesh', { position: [-(doorW - 0.04) / 2 - 0.008, 3.0, 0] },
        h('boxGeometry', { args: [0.02, 0.36, 0.06] }),
        h('meshStandardMaterial', { color: '#cfd6dc', metalness: 0.85, roughness: 0.22 })))
  )
}

// ─── Animated Under-Eave Knee-Wall Built-In Storage (classic 1920s bungalow attic upgrade!) ──
function AnimatedAtticStorage({ visible }) {
  const rootRef = useRef(null)
  const boxesRef = useRef(null)
  const frontsRef = useRef(null)
  const openDrawerWRef = useRef(null)
  const openDrawerERef = useRef(null)
  const openDoorWRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)

  const Y = HOUSE.floor2Y // 17.0
  const westKneeX = ATTIC.westKneeX
  const eastKneeX = ATTIC.eastKneeX
  const depth = 2.4       // 2.4' deep under the sloped roof eaves (clears exterior roof by >1'!)
  const frontH = 3.05     // sits cleanly inside the 52" (4'4") knee wall
  const backH = 1.85      // slopes cleanly with roof pitch under the eaves!

  // Reusable sloped-top under-eave storage cabinet shell extruded along Z (length = len)
  // side = -1 (West wall, extends toward -X) or +1 (East wall, extends toward +X)
  const makeShellGeom = (len, side) => {
    const s = new THREE.Shape()
    if (side === -1) {
      s.moveTo(0, 0)
      s.lineTo(-depth, 0)
      s.lineTo(-depth, backH)
      s.lineTo(0, frontH)
    } else {
      s.moveTo(0, 0)
      s.lineTo(depth, 0)
      s.lineTo(depth, backH)
      s.lineTo(0, frontH)
    }
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false })
    g.translate(0, 0, -len / 2)
    return g
  }

  // Exact non-overlapping runs right next to the existing North cubby shelves (Z = -14.8..-12.4)
  // Clears Proposed Attic Bath (West Z = -0.96..+5.75) and Walk-In Closet (East Z = +1.3..+4.7)!
  const geoms = useMemo(() => ({
    wMain: makeShellGeom(10.2, -1),  // West primary bedroom run: Z = -11.8..-1.6
    wSouth: makeShellGeom(7.6, -1),  // West South alcove run: Z = +6.6..+14.2 (inside full 9'6.5" SW alcove!)
    eMain: makeShellGeom(11.4, 1),   // East primary bedroom run: Z = -11.8..-0.4
    eSouth: makeShellGeom(4.8, 1)    // East South run: Z = +9.4..+14.2
  }), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = visible ? 1 : 0
    const speed = visible ? 0.72 : 2.2
    if (progRef.current < target) progRef.current = Math.min(target, progRef.current + dt * speed)
    else if (progRef.current > target) progRef.current = Math.max(target, progRef.current - dt * speed)

    const p = progRef.current
    if (rootRef.current) rootRef.current.visible = p > 0.003
    if (p <= 0.003) return

    const easeOut = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)
    const seg = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)))

    // Stage 1 (0.00..0.42): Under-eave sloped storage boxes expand smoothly behind both knee walls
    const pBox = easeOut(seg(0.0, 0.42))
    if (boxesRef.current) {
      boxesRef.current.visible = pBox > 0.01
      boxesRef.current.scale.set(1, Math.max(0.01, pBox), 1)
    }

    // Stage 2 (0.28..0.68): Craftsman shaker face frames, drawers & doors pop in along the knee walls
    const pFront = easeOut(seg(0.28, 0.68))
    if (frontsRef.current) {
      frontsRef.current.visible = pFront > 0.01
      frontsRef.current.scale.set(1, Math.max(0.01, pFront), 1)
    }

    // Stage 3 (0.62..1.00): Showcase drawers glide open into the room & cabinet door swings open!
    const pOpen = easeOut(seg(0.62, 1.0))
    if (openDrawerWRef.current) openDrawerWRef.current.position.x = pOpen * 0.92
    if (openDrawerERef.current) openDrawerERef.current.position.x = -pOpen * 0.92
    if (openDoorWRef.current) openDoorWRef.current.rotation.y = -pOpen * 0.82
  })

  const frameWhite = '#faf9f5'
  const shakerFace = '#f3f1ea'
  const oakBox = '#c69963'
  const oakDark = '#a67a47'
  const brass = '#9e7d47'

  // Reusable 3-drawer knee-wall dresser bank (facing into attic room along dir = +1 for West wall, -1 for East wall)
  const DrawerBank = ({ x, z, width, dir, openTopRef }) => {
    const faceX = x + dir * 0.16
    const hRows = [0.58, 1.48, 2.38]
    const rowH = 0.78
    return h('group', { position: [0, 0, z] },
      // Crisp shaker outer frame surround
      h('mesh', { position: [faceX, 3.02, 0] }, h('boxGeometry', { args: [0.14, 0.12, width + 0.24] }), h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 })),
      h('mesh', { position: [faceX, 0.08, 0] }, h('boxGeometry', { args: [0.14, 0.16, width + 0.24] }), h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 })),
      [-width / 2 - 0.06, width / 2 + 0.06].map((dz, i) =>
        h('mesh', { key: 'st' + i, position: [faceX, 1.54, dz] },
          h('boxGeometry', { args: [0.14, 3.04, 0.12] }),
          h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 }))),
      // 3 deep pull-out drawers
      hRows.map((ry, idx) => {
        const isShowcase = idx === 1 && openTopRef
        return h('group', { key: 'dr' + idx, ref: isShowcase ? openTopRef : undefined },
          // Recessed warm oak drawer box extending deep under the roof eave!
          isShowcase && h('group', null,
            h('mesh', { position: [faceX - dir * 0.75, ry - 0.28, 0], castShadow: true },
              h('boxGeometry', { args: [1.5, 0.06, width - 0.14] }),
              h('meshStandardMaterial', { color: oakBox, roughness: 0.6 })),
            [-width / 2 + 0.09, width / 2 - 0.09].map((sz, si) =>
              h('mesh', { key: si, position: [faceX - dir * 0.75, ry - 0.03, sz], castShadow: true },
                h('boxGeometry', { args: [1.5, 0.52, 0.06] }),
                h('meshStandardMaterial', { color: oakBox, roughness: 0.58 }))),
            h('mesh', { position: [faceX - dir * 1.48, ry - 0.03, 0] },
              h('boxGeometry', { args: [0.06, 0.52, width - 0.14] }),
              h('meshStandardMaterial', { color: oakDark, roughness: 0.62 }))),
          // Shaker drawer face
          h('mesh', { position: [faceX + dir * 0.04, ry, 0], castShadow: true, receiveShadow: true },
            h('boxGeometry', { args: [0.09, rowH, width - 0.08] }),
            h('meshStandardMaterial', { color: shakerFace, roughness: 0.52 })),
          // Subtle recessed shaker panel bevel
          h('mesh', { position: [faceX + dir * 0.09, ry, 0] },
            h('boxGeometry', { args: [0.02, rowH - 0.22, width - 0.34] }),
            h('meshStandardMaterial', { color: '#eae7de', roughness: 0.6 })),
          // Warm brushed-brass cup pull handle
          h('mesh', { position: [faceX + dir * 0.12, ry + 0.05, 0], rotation: [Math.PI / 2, 0, 0] },
            h('cylinderGeometry', { args: [0.035, 0.035, 0.42, 10] }),
            h('meshStandardMaterial', { color: brass, metalness: 0.78, roughness: 0.28 })))
      }))
  }

  // Reusable double shaker-door under-eave cabinet bay (with optional ajar left door revealing oak shelves!)
  const CabinetBay = ({ x, z, width, dir, openDoorRef }) => {
    const faceX = x + dir * 0.16
    const doorW = (width - 0.12) / 2
    const doorH = 2.74
    return h('group', { position: [0, 0, z] },
      // Frame + dark oak interior shelves visible behind open door
      h('mesh', { position: [faceX - dir * 0.55, 1.5, 0] },
        h('boxGeometry', { args: [1.1, 2.8, width - 0.08] }),
        h('meshStandardMaterial', { color: '#8f693e', roughness: 0.75 })),
      [1.0, 1.95].map((sy, i) =>
        h('mesh', { key: 'sh' + i, position: [faceX - dir * 0.5, sy, 0] },
          h('boxGeometry', { args: [1.0, 0.07, width - 0.12] }),
          h('meshStandardMaterial', { color: oakBox, roughness: 0.55 }))),
      h('mesh', { position: [faceX, 3.02, 0] }, h('boxGeometry', { args: [0.14, 0.12, width + 0.24] }), h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 })),
      h('mesh', { position: [faceX, 0.08, 0] }, h('boxGeometry', { args: [0.14, 0.16, width + 0.24] }), h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 })),
      // Left door (optionally hinged & swinging open!)
      h('group', { ref: openDoorRef, position: [faceX + dir * 0.04, 1.54, -width / 2 + 0.04] },
        h('mesh', { position: [0, 0, doorW / 2], castShadow: true },
          h('boxGeometry', { args: [0.09, doorH, doorW - 0.04] }),
          h('meshStandardMaterial', { color: shakerFace, roughness: 0.52 })),
        h('mesh', { position: [dir * 0.05, 0, doorW / 2] },
          h('boxGeometry', { args: [0.02, doorH - 0.34, doorW - 0.3] }),
          h('meshStandardMaterial', { color: '#eae7de', roughness: 0.6 })),
        h('mesh', { position: [dir * 0.09, 0.15, doorW - 0.18] },
          h('sphereGeometry', { args: [0.055, 10, 10] }),
          h('meshStandardMaterial', { color: brass, metalness: 0.78, roughness: 0.28 }))),
      // Right door (closed)
      h('group', { position: [faceX + dir * 0.04, 1.54, width / 2 - 0.04] },
        h('mesh', { position: [0, 0, -doorW / 2], castShadow: true },
          h('boxGeometry', { args: [0.09, doorH, doorW - 0.04] }),
          h('meshStandardMaterial', { color: shakerFace, roughness: 0.52 })),
        h('mesh', { position: [dir * 0.05, 0, -doorW / 2] },
          h('boxGeometry', { args: [0.02, doorH - 0.34, doorW - 0.3] }),
          h('meshStandardMaterial', { color: '#eae7de', roughness: 0.6 })),
        h('mesh', { position: [dir * 0.09, 0.15, -doorW + 0.18] },
          h('sphereGeometry', { args: [0.055, 10, 10] }),
          h('meshStandardMaterial', { color: brass, metalness: 0.78, roughness: 0.28 }))))
  }

  // Reusable recessed open oak bookcase bay tucked under the eaves (depth tapered cleanly below eave slope!)
  const OpenCubbyBay = ({ x, z, width, dir }) => {
    const faceX = x + dir * 0.16
    return h('group', { position: [0, 0, z] },
      h('mesh', { position: [faceX - dir * 0.42, 1.44, 0], receiveShadow: true },
        h('boxGeometry', { args: [0.82, 2.66, width] }),
        h('meshStandardMaterial', { color: '#d7cab6', roughness: 0.78 })),
      [[0.14, 0.96], [1.02, 0.92], [1.9, 0.84], [2.78, 0.48]].map(([sy, sd], i) =>
        h('mesh', { key: 'os' + i, position: [faceX - dir * (sd / 2 - 0.04), sy, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [sd, 0.09, width + 0.06] }),
          h('meshStandardMaterial', { color: oakBox, roughness: 0.55 }))),
      h('mesh', { position: [faceX, 3.0, 0] },
        h('boxGeometry', { args: [0.16, 0.14, width + 0.22] }),
        h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 })),
      [-width / 2 - 0.05, width / 2 + 0.05].map((dz, i) =>
        h('mesh', { key: 'ost' + i, position: [faceX, 1.54, dz] },
          h('boxGeometry', { args: [0.16, 3.04, 0.12] }),
          h('meshStandardMaterial', { color: frameWhite, roughness: 0.55 }))))
  }

  return h('group', { ref: rootRef, name: 'proposed-attic-storage', position: [0, Y, 0], visible },
    // ── Stage 1: Sloped Under-Eave Storage Boxes tucked behind BOTH knee walls! ──
    h('group', { ref: boxesRef, name: 'attic-storage-eave-boxes' },
      h('mesh', { geometry: geoms.wMain, position: [westKneeX - 0.12, 0.02, -6.7], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 })),
      h('mesh', { geometry: geoms.wSouth, position: [westKneeX - 0.12, 0.02, 10.4], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 })),
      h('mesh', { geometry: geoms.eMain, position: [eastKneeX + 0.12, 0.02, -6.1], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 })),
      h('mesh', { geometry: geoms.eSouth, position: [eastKneeX + 0.12, 0.02, 11.8], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 }))),

    // ── Stage 2 & 3: Craftsman Shaker Drawers, Cabinets & Open Oak Bookcases along both knee walls! ──
    h('group', { ref: frontsRef, name: 'attic-storage-millwork' },
      // WEST KNEE WALL (facing East +X into Primary Suite)
      h(DrawerBank, { x: westKneeX, z: -10.0, width: 3.0, dir: 1, openTopRef: openDrawerWRef }),
      h(CabinetBay, { x: westKneeX, z: -6.7, width: 3.1, dir: 1, openDoorRef: openDoorWRef }),
      h(DrawerBank, { x: westKneeX, z: -3.4, width: 3.0, dir: 1 }),
      // West South run (inside full 9'6.5" SW alcove South of Proposed Attic Bath!)
      h(DrawerBank, { x: westKneeX, z: 8.1, width: 2.4, dir: 1 }),
      h(OpenCubbyBay, { x: westKneeX, z: 10.6, width: 2.3, dir: 1 }),
      h(DrawerBank, { x: westKneeX, z: 13.0, width: 2.2, dir: 1 }),

      // EAST KNEE WALL (facing West -X into Primary Suite)
      h(DrawerBank, { x: eastKneeX, z: -10.0, width: 3.0, dir: -1 }),
      h(OpenCubbyBay, { x: eastKneeX, z: -6.5, width: 3.2, dir: -1 }),
      h(DrawerBank, { x: eastKneeX, z: -2.8, width: 3.2, dir: -1, openTopRef: openDrawerERef }),
      // East South run (South of walk-in closet!)
      h(DrawerBank, { x: eastKneeX, z: 10.7, width: 2.2, dir: -1 }),
      h(OpenCubbyBay, { x: eastKneeX, z: 13.0, width: 2.1, dir: -1 }))
  )
}


// ─── Attic Closet Layouts (clipped-gable closet X = 12.8..25.25, Z = 1.4..9.0, flat 5.8' peak at Z = 4.0..6.4) ──
// Low 1.8' knee walls at Z = 1.56 (North) & 8.84 (South); headroom ≈ 1.8 + 1.64' per foot in from either knee wall.
function useGrowIn(visible) {
  const rootRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = visible ? 1 : 0
    const speed = visible ? 1.35 : 2.6
    if (progRef.current < target) progRef.current = Math.min(target, progRef.current + dt * speed)
    else if (progRef.current > target) progRef.current = Math.max(target, progRef.current - dt * speed)
    const p = progRef.current
    if (rootRef.current) {
      rootRef.current.visible = p > 0.004
      const e = 1 - Math.pow(1 - p, 3)
      rootRef.current.scale.set(1, Math.max(0.01, e), 1)
    }
  })
  return rootRef
}

const mat = (color, roughness = 0.6, extra = {}) => h('meshStandardMaterial', { color, roughness, ...extra })

function Box({ p, s, color, rough = 0.6, rot, shadow = true, extra }) {
  return h('mesh', { position: p, rotation: rot, castShadow: shadow, receiveShadow: shadow },
    h('boxGeometry', { args: s }), mat(color, rough, extra))
}

// Hanging garment on a wooden hanger (rod runs along X; garment plane spans Z)
function HangingGarment({ x, rodY, z, len, color, accent, wide = 1.55, tilt = 0 }) {
  return h('group', { position: [x, rodY, z], rotation: [0, tilt, 0] },
    // Hook + hanger bar
    h('mesh', { position: [0, -0.07, 0] },
      h('torusGeometry', { args: [0.07, 0.014, 6, 12, Math.PI * 1.3] }),
      mat('#b9bcc2', 0.3, { metalness: 0.7 })),
    h(Box, { p: [0, -0.2, 0], s: [0.05, 0.06, wide - 0.1], color: '#c79a66', rough: 0.5, shadow: false }),
    // Shoulders + body
    h(Box, { p: [0, -0.32, 0], s: [0.2, 0.2, wide], color, rough: 0.9 }),
    h(Box, { p: [0, -0.32 - len / 2, 0], s: [0.17, len, wide - 0.12], color, rough: 0.9 }),
    accent && h(Box, { p: [0.09, -0.32 - len * 0.38, 0], s: [0.02, len * 0.72, 0.1], color: accent, rough: 0.7, shadow: false }))
}

function ChestOfDrawers({ x, z, w, hgt = 2.55, d = 1.35, wood = '#d9cfbf', drawers = 4, faceDir = -1 }) {
  const dh = (hgt - 0.35) / drawers
  return h('group', { position: [x, 0, z] },
    h(Box, { p: [0, hgt / 2 + 0.15, 0], s: [w, hgt - 0.1, d], color: wood, rough: 0.55 }),
    h(Box, { p: [0, hgt + 0.12, 0], s: [w + 0.08, 0.08, d + 0.06], color: '#b88b5c', rough: 0.45 }),
    Array.from({ length: drawers }, (_, i) => {
      const y = 0.32 + dh / 2 + i * dh
      return h(React.Fragment, { key: i },
        h(Box, { p: [0, y, faceDir * (d / 2 + 0.02)], s: [w - 0.2, dh - 0.08, 0.04], color: '#f2ede4', rough: 0.55, shadow: false }),
        h(Box, { p: [0, y, faceDir * (d / 2 + 0.07)], s: [0.42, 0.05, 0.05], color: '#9e7d47', rough: 0.3, shadow: false, extra: { metalness: 0.7 } }))
    }))
}

// Open cube shelving with folded clothes stacks & fabric bins
function CubeShelf({ x, z, cols = 3, rows = 2, cell = 1.05, d = 1.3, faceDir = -1 }) {
  const w = cols * cell
  const hgt = rows * cell
  const stack = ['#e8e1d5', '#7d93a8', '#c98b6b', '#3f4a57', '#a6b79c', '#efe9df']
  const items = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = -w / 2 + cell / 2 + c * cell
    const cy = 0.12 + cell / 2 + r * cell
    const k = r * cols + c
    if ((k + r) % 3 === 1) {
      items.push(h(Box, { key: 'bin' + k, p: [cx, cy - 0.06, faceDir * 0.05], s: [cell - 0.2, cell - 0.2, d - 0.25], color: k % 2 ? '#cbbfa8' : '#8fa391', rough: 0.95 }))
    } else {
      for (let f = 0; f < 4; f++) {
        items.push(h(Box, { key: 'f' + k + '-' + f, p: [cx + (f % 2 ? 0.03 : -0.03), cy - cell / 2 + 0.1 + f * 0.17, faceDir * 0.1], s: [cell - 0.3, 0.15, d - 0.5], color: stack[(k + f) % stack.length], rough: 0.95, shadow: false }))
      }
    }
  }
  return h('group', { position: [x, 0, z] },
    h(Box, { p: [0, hgt / 2 + 0.12, -faceDir * (d / 2 - 0.03)], s: [w, hgt, 0.06], color: '#efe9df', rough: 0.6 }),
    Array.from({ length: cols + 1 }, (_, i) =>
      h(Box, { key: 'v' + i, p: [-w / 2 + i * cell, hgt / 2 + 0.12, 0], s: [0.07, hgt, d], color: '#f6f2ea', rough: 0.55 })),
    Array.from({ length: rows + 1 }, (_, i) =>
      h(Box, { key: 'h' + i, p: [0, 0.12 + i * cell, 0], s: [w + 0.07, 0.07, d], color: '#f6f2ea', rough: 0.55 })),
    items)
}

function WovenBasket({ x, z, r = 0.75, hgt = 0.85, color = '#c9a46a' }) {
  return h('group', { position: [x, 0, z] },
    h('mesh', { position: [0, hgt / 2, 0], castShadow: true },
      h('cylinderGeometry', { args: [r, r * 0.82, hgt, 18, 1, true] }),
      mat(color, 0.95, { side: THREE.DoubleSide })),
    h('mesh', { position: [0, 0.03, 0] }, h('cylinderGeometry', { args: [r * 0.82, r * 0.82, 0.05, 18] }), mat(color, 0.95)),
    h('mesh', { position: [0, hgt, 0], rotation: [Math.PI / 2, 0, 0] }, h('torusGeometry', { args: [r, 0.06, 6, 20] }), mat('#b48c52', 0.9)))
}

function StorageOttoman({ x, z, w = 1.5, d = 1.3, hgt = 1.45, color = '#cdbbbd' }) {
  return h('group', { position: [x, 0, z] },
    h(Box, { p: [0, hgt / 2, 0], s: [w, hgt - 0.08, d], color, rough: 0.98 }),
    h(Box, { p: [0, hgt - 0.02, 0], s: [w + 0.06, 0.12, d + 0.06], color, rough: 0.98 }))
}

function SmallPlant({ x, z, scale = 1 }) {
  return h('group', { position: [x, 0, z], scale: [scale, scale, scale] },
    h('mesh', { position: [0, 0.45, 0], castShadow: true }, h('cylinderGeometry', { args: [0.48, 0.38, 0.9, 14] }), mat('#d8c7a4', 0.9)),
    [[0, 1.35, 0, 0.62], [-0.38, 1.1, 0.22, 0.48], [0.36, 1.15, -0.2, 0.5], [0.12, 1.65, 0.1, 0.4]].map(([fx, fy, fz, r], i) =>
      h('mesh', { key: i, position: [fx, fy, fz], castShadow: true },
        h('dodecahedronGeometry', { args: [r, 1] }), mat(i % 2 ? '#5f7d59' : '#6f8f66', 0.85))))
}

function RugRunner({ x, z, w, d, base = '#2f8a85', stripe = '#f3efe6' }) {
  const n = Math.max(3, Math.round(w / 0.9))
  return h('group', { position: [x, 0.02, z] },
    h(Box, { p: [0, 0, 0], s: [w, 0.035, d], color: stripe, rough: 0.95, shadow: false }),
    Array.from({ length: n }, (_, i) => {
      const cx = -w / 2 + (i + 0.5) * (w / n)
      return h(React.Fragment, { key: i },
        h(Box, { p: [cx, 0.022, -d / 4], s: [w / n * 0.62, 0.012, d / 2 * 0.9], rot: [0, 0.55, 0], color: base, rough: 0.95, shadow: false }),
        h(Box, { p: [cx, 0.022, d / 4], s: [w / n * 0.62, 0.012, d / 2 * 0.9], rot: [0, -0.55, 0], color: base, rough: 0.95, shadow: false }))
    }))
}

function LowBookcase({ x, z, w, hgt = 1.6, d = 1.0, faceDir = 1 }) {
  const bookColors = ['#7d93a8', '#c98b6b', '#3f4a57', '#a6b79c', '#d9c9a3', '#8c5a4a', '#e8e1d5']
  const books = []
  for (let shelf = 0; shelf < 2; shelf++) {
    let bx = -w / 2 + 0.2
    let i = 0
    while (bx < w / 2 - 0.5) {
      const bw = 0.1 + ((i * 7 + shelf * 3) % 4) * 0.04
      const bh = 0.5 + ((i * 5 + shelf) % 3) * 0.08
      if ((i + shelf * 2) % 9 !== 8) {
        books.push(h(Box, { key: shelf + '-' + i, p: [bx + bw / 2, 0.2 + shelf * 0.72 + bh / 2, faceDir * 0.08], s: [bw, bh, d - 0.35], color: bookColors[(i + shelf * 3) % bookColors.length], rough: 0.8, shadow: false }))
      }
      bx += bw + 0.015 + ((i % 9 === 8) ? 0.35 : 0)
      i++
    }
  }
  return h('group', { position: [x, 0, z] },
    h(Box, { p: [0, hgt / 2, -faceDir * (d / 2 - 0.03)], s: [w, hgt, 0.06], color: '#f2ede4' }),
    [-w / 2, w / 2].map((sx, i) => h(Box, { key: 's' + i, p: [sx, hgt / 2, 0], s: [0.08, hgt, d], color: '#c49a6c', rough: 0.5 })),
    [0.12, 0.84, hgt].map((sy, i) => h(Box, { key: 'b' + i, p: [0, sy, 0], s: [w, 0.07, d], color: '#c49a6c', rough: 0.5 })),
    books)
}

function AnimatedClosetWardrobe({ visible }) {
  const rootRef = useGrowIn(visible)
  const rodY = 4.05
  const rodZ = 3.3
  // Long coats nearest the door, then mid-length jackets (with a shoe rack tucked underneath)
  const palette = [
    ['#3c4a5c', 3.25], ['#8c6b4f', 3.1], ['#2f3236', 3.3], ['#a8714f', 2.95], ['#6f7d6a', 3.05],
    ['#d6c7b0', 2.9], ['#4e5b70', 3.15], ['#7b3f3a', 2.85],
    ['#b8925f', 2.15, '#6b4b2c'], ['#384656', 2.05, '#b9bcc2'], ['#c4553f', 2.0], ['#5a6b4f', 2.2, '#3b2e24'],
    ['#e3ddd2', 1.95], ['#2d3a4a', 2.1, '#b9bcc2'], ['#9b7b5d', 2.0], ['#6d7f93', 1.9], ['#3f3a36', 2.2], ['#cfa35e', 1.95]
  ]
  return h('group', { ref: rootRef, name: 'attic-closet-wardrobe', position: [0.6, HOUSE.floor2Y, -2.2], visible },
    // ── LEFT (North): coat & jacket rod spanning the closet ──
    h('mesh', { position: [18.85, rodY, rodZ], rotation: [0, 0, Math.PI / 2], castShadow: true },
      h('cylinderGeometry', { args: [0.065, 0.065, 10.3, 12] }), mat('#b07b48', 0.45)),
    [13.85, 18.85, 23.85].map((bx, i) =>
      h(Box, { key: 'br' + i, p: [bx, rodY + 0.28, rodZ - 0.18], s: [0.12, 0.62, 0.12], rot: [-0.55, 0, 0], color: '#f4f2ec', rough: 0.5 })),
    palette.map(([color, len, accent], i) =>
      h(HangingGarment, {
        key: i, x: 14.3 + i * 0.5 + (i >= 8 ? 0.25 : 0), rodY, z: rodZ, len, color, accent,
        wide: len > 2.5 ? 1.6 : 1.45, tilt: ((i * 37) % 7 - 3) * 0.025
      })),
    // Shoe & boot rack under the shorter jackets
    h('group', { name: 'shoe-rack' },
      h(Box, { p: [21.0, 0.42, 2.85], s: [4.4, 0.06, 1.05], color: '#c49a6c', rough: 0.5 }),
      h(Box, { p: [21.0, 0.06, 2.85], s: [4.4, 0.06, 1.05], color: '#c49a6c', rough: 0.5 }),
      [18.85, 23.15].map((sx, i) => h(Box, { key: i, p: [sx, 0.24, 2.85], s: [0.07, 0.45, 1.05], color: '#a87c4f' })),
      [[19.3, '#5b3e2b'], [19.95, '#2f3236'], [20.6, '#d6c7b0'], [21.25, '#8c6b4f'], [21.9, '#3c4a5c'], [22.55, '#7b3f3a']].map(([sx, c], i) =>
        h(Box, { key: 'sh' + i, p: [sx, 0.55, 2.9], s: [0.42, 0.2, 0.95], color: c, rough: 0.7 })),
      // Tall boots beside the rack (attic3closetfloor2.webp!)
      [23.75, 24.1].map((bx, i) => h(Box, { key: 'bt' + i, p: [bx, 0.6, 2.9], s: [0.28, 1.2, 0.42], color: '#a66f3c', rough: 0.6 }))),

    // ── RIGHT (South): clothes storage along the South knee wall ──
    h(ChestOfDrawers, { x: 15.6, z: 7.45, w: 2.5, hgt: 2.55, drawers: 4 }),
    h(CubeShelf, { x: 18.55, z: 7.45, cols: 3, rows: 2, cell: 1.05 }),
    h(ChestOfDrawers, { x: 21.55, z: 7.45, w: 2.5, hgt: 2.55, drawers: 4 }),
    // Folded throw + small tray on dresser tops
    h(Box, { p: [15.3, 2.85, 7.45], s: [1.2, 0.22, 0.9], color: '#c98b6b', rough: 0.95 }),
    h(Box, { p: [21.8, 2.75, 7.45], s: [0.9, 0.05, 0.6], color: '#c79a66', rough: 0.5 }),
    // Window corner: storage ottoman + vase (photo!) and laundry basket by the door
    h(StorageOttoman, { x: 24.1, z: 7.5, w: 1.45, d: 1.3 }),
    h('mesh', { position: [24.1, 1.75, 7.5], castShadow: true }, h('sphereGeometry', { args: [0.26, 14, 10] }), mat('#a8714f', 0.6)),
    h(WovenBasket, { x: 13.85, z: 7.7, r: 0.62, hgt: 0.8 }),
    h(SmallPlant, { x: 24.55, z: 4.0, scale: 0.85 }),

    // Chevron runner down the middle (teal & cream like the listing photo)
    h(RugRunner, { x: 19.2, z: 5.25, w: 7.0, d: 2.1 })
  )
}

function AnimatedClosetOffice({ visible }) {
  const rootRef = useGrowIn(visible)
  return h('group', { ref: rootRef, name: 'attic-closet-office', position: [0.6, HOUSE.floor2Y, -2.2], visible },
    h(AreaRug, { x: 20.2, z: 5.2, w: 8.6, d: 3.6, color: '#e6ddcd', border: '#cdbfa7' }),
    // Desk tucked under the small 6-lite gable window (top at 2.5', just above the 2' sill)
    h(WritingDesk, { x: 24.15, z: 5.2, rotY: -Math.PI / 2, w: 4.6, d: 1.85 }),
    // External monitor offset to the North end so the window stays clear
    h('group', { position: [24.55, 2.49, 3.55], rotation: [0, -Math.PI / 2 + 0.35, 0] },
      h(Box, { p: [0, 0.04, 0], s: [0.55, 0.05, 0.4], color: '#2b2e33', rough: 0.4 }),
      h(Box, { p: [0, 0.38, 0], s: [0.08, 0.68, 0.08], color: '#2b2e33', rough: 0.4 }),
      h(Box, { p: [0, 0.92, 0.04], s: [1.65, 0.98, 0.07], color: '#1f2329', rough: 0.3 })),
    // Brass task lamp on the South end of the desk
    h('group', { position: [24.5, 2.49, 7.05] },
      h('mesh', null, h('cylinderGeometry', { args: [0.2, 0.22, 0.06, 14] }), mat('#9e7d47', 0.3, { metalness: 0.75 })),
      h('mesh', { position: [0, 0.55, 0], rotation: [0, 0, 0.25] }, h('cylinderGeometry', { args: [0.025, 0.025, 1.1, 8] }), mat('#9e7d47', 0.3, { metalness: 0.75 })),
      h('mesh', { position: [-0.22, 1.08, 0], rotation: [0, 0, 1.1] }, h('coneGeometry', { args: [0.22, 0.38, 14, 1, true] }), mat('#fff6e2', 0.6, { emissive: '#ffd79a', emissiveIntensity: 0.4, side: THREE.DoubleSide }))),
    // Mobile drawer pedestal under the desk's South end
    h(ChestOfDrawers, { x: 24.25, z: 6.75, w: 1.3, hgt: 1.75, d: 1.35, drawers: 3, wood: '#e8e3d9' }),

    // North knee wall: low oak bookcases + plant
    h(LowBookcase, { x: 16.2, z: 2.35, w: 3.6, hgt: 1.65, d: 1.05, faceDir: 1 }),
    h(LowBookcase, { x: 20.0, z: 2.35, w: 3.6, hgt: 1.65, d: 1.05, faceDir: 1 }),
    h(SmallPlant, { x: 22.6, z: 2.5, scale: 0.9 }),
    h(Box, { p: [15.4, 1.75, 2.35], s: [0.9, 0.1, 0.7], color: '#8fa391', rough: 0.8 }), // boxed files on top
    h('mesh', { position: [19.2, 1.98, 2.35], castShadow: true }, h('cylinderGeometry', { args: [0.16, 0.2, 0.55, 12] }), mat('#e6e0d6', 0.5)),

    // South knee wall: reading chair + side table lamp, printer cabinet near the desk
    h(AccentChair, { x: 16.0, z: 7.25, rotY: Math.PI * 0.78, color: '#c9d2c6' }),
    h(NightstandLamp, { x: 18.35, z: 7.85, wood: '#c49a6c' }),
    h('group', { position: [21.6, 0, 7.6] },
      h(Box, { p: [0, 1.0, 0], s: [1.9, 1.9, 1.3], color: '#e8e3d9', rough: 0.55 }),
      h(Box, { p: [0, 1.0, -0.67], s: [1.7, 0.04, 0.02], color: '#9e7d47', shadow: false }),
      h(Box, { p: [0, 2.17, 0.05], s: [1.35, 0.45, 1.0], color: '#f4f4f2', rough: 0.4 }),
      h(Box, { p: [0, 2.42, 0.05], s: [1.0, 0.04, 0.7], color: '#2b2e33', rough: 0.4 }))
  )
}

// ─── Animated SW Attic Closed Room (Office OR Walk-In Closet between outer wall & Proposed Attic Bath!) ──
// Anchored to the SW alcove on the right when climbing the attic stairs:
//   North: South wall of Proposed Attic Bath (Z = 6.533, South face 6.713)
//   South: South exterior gable wall (Z = 13.05, window X = 2.7..8.1 cleared cleanly by doorway step at X = 2.38!)
//   West:  West knee wall (X = -1.84 inner face, sloped roof vaultH(x))
//   East:  Solid partition along stairwell (X = 3.195, Z = 6.533..10.50) + framed 26" doorway (X = 2.38, Z = 10.50..13.05)
function AnimatedAtticSwRoom({ mode, autoCutaway, showAtticStorage }) {
  const { camera } = useThree()
  const visible = mode === 'office' || mode === 'closet'
  const rootRef = useRef(null)
  const wallsRef = useRef(null)
  const eastStairWallRef = useRef(null)
  const doorPivotRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)
  const officeRef = useGrowIn(mode === 'office')
  const closetRef = useGrowIn(mode === 'closet')

  const Y = HOUSE.floor2Y // 17.0
  const wt = 4.5 / 12     // 0.375' = exact 4.5" stud wall matching /bath
  const xWest = ATTIC.westInnerX // -2.267 (68" = 5'8" West of stairs X = 3.40 -> 5'3.5" clear interior width!)
  const xStair = ATTIC.stairWestX - wt / 2 // +3.2125 (flush continuation of bath's Stair-West wall 3.025..3.400!)
  const xDoorWall = 2.38  // Steps West of South gable window trim (X = 2.55) & widens top-of-stairs landing
  const zNorth = ATTIC.stairNorthZ + 34 / 12 + wt // +5.748 (exact outer South face of Proposed Attic Bath!)
  const zStep = ATTIC.stairSouthZ                 // +12.12 (exact South edge of stairwell -> 6'4.5" along stairs!)
  const zSouth = ATTIC.southInnerZ                // +15.29 (South gable interior face -> 9'6.5" total SW room depth!)
  const doorZ1 = 12.50    // North jamb of 28" doorway (generous entry right off top of stairs!)
  const doorZ2 = 14.83    // South jamb of 28" doorway (2.33' clear width!)
  const doorW = doorZ2 - doorZ1
  const doorH = 6.50

  const doorWallH = atticCeilingH(xDoorWall) // 7.67'

  // Sloped return wall connecting East stair wall (X = 3.2125) to doorway wall (X = 2.38) at Z = zStep
  const returnWallGeom = useMemo(() => {
    const x0 = xDoorWall - wt / 2
    const x1 = xStair + wt / 2
    const s = new THREE.Shape()
    s.moveTo(x0, 0)
    s.lineTo(x1, 0)
    traceAtticRoofTop(s, x0, x1)
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [xDoorWall, xStair, wt])

  // East doorway wall along X = xDoorWall (Z = zStep..zSouth) with framed 26" doorway opening
  // Shape in (u = Z - zStep, y = height); rotated -PI/2 around Y so +u maps to +Z and +depth maps to -X
  const doorWallGeom = useMemo(() => {
    const len = zSouth - zStep
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(len, 0)
    s.lineTo(len, doorWallH)
    s.lineTo(0, doorWallH)
    s.closePath()
    const hole = new THREE.Path()
    hole.moveTo(doorZ1 - zStep, 0.005)
    hole.lineTo(doorZ2 - zStep, 0.005)
    hole.lineTo(doorZ2 - zStep, doorH)
    hole.lineTo(doorZ1 - zStep, doorH)
    hole.closePath()
    s.holes.push(hole)
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [zStep, zSouth, doorZ1, doorZ2, doorH, doorWallH, wt])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = visible ? 1 : 0
    const speed = visible ? 0.95 : 2.3
    if (progRef.current < target) progRef.current = Math.min(target, progRef.current + dt * speed)
    else if (progRef.current > target) progRef.current = Math.max(target, progRef.current - dt * speed)

    const p = progRef.current
    if (rootRef.current) rootRef.current.visible = p > 0.003
    if (p <= 0.003) return

    const easeOut = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)
    const seg = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)))

    // Stage 1 (0.00..0.62): Partition walls rise smoothly from the attic floor
    const pWalls = easeOut(seg(0.0, 0.62))
    if (wallsRef.current) {
      wallsRef.current.visible = pWalls > 0.01
      wallsRef.current.scale.set(1, Math.max(0.005, pWalls), 1)
    }

    // Stage 2 (0.50..1.00): Entry door swings gracefully inward (~82°) flat against the South gable wall
    const pDoor = easeOut(seg(0.50, 1.0))
    if (doorPivotRef.current) {
      doorPivotRef.current.visible = pDoor > 0.01
      doorPivotRef.current.scale.set(1, Math.max(0.01, Math.min(1, pDoor * 2.2)), 1)
      doorPivotRef.current.rotation.y = pDoor * 1.44
    }

    // Smart cutaway matching AnimatedAtticBath: peel East stair wall when viewing from East/SE cutaway so the
    // interior desk or wardrobe is immediately visible, while keeping the framed doorway & return wall solid!
    const hideEast = Boolean(autoCutaway && camera.position.x > 8.2 && camera.position.y < 42)
    if (eastStairWallRef.current) eastStairWallRef.current.visible = !hideEast
  })

  // Hanging wardrobe palette for the Walk-In Closet option
  const tallCoats = [
    ['#3c4a5c', 3.45], ['#8c6b4f', 3.25], ['#2f3236', 3.5]
  ]
  const shortShirts = [
    ['#e6e0d5', 2.05], ['#7d93a8', 2.0], ['#c98b6b', 1.95], ['#3f4a57', 2.1]
  ]
  const isOfficeDoor = mode !== 'closet'

  return h('group', { ref: rootRef, name: 'attic-sw-closed-room', position: [0, Y, 0], visible },
    // ── Enclosure Partition Walls & Framed Doorway ──
    h('group', { ref: wallsRef, name: 'attic-sw-room-walls' },
      // East stair-side partition wall (continues bath's Stair-West wall cleanly along Z = 6.908..10.50; auto-cuts from East/SE!)
      h('group', { ref: eastStairWallRef, name: 'attic-sw-east-partition' },
        h('mesh', { position: [xStair, ATTIC.ceilH / 2, (zNorth + zStep) / 2], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [wt, ATTIC.ceilH, zStep - zNorth + wt] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
        // Crisp white baseboard along both faces of East stair wall
        h('mesh', { position: [xStair, 0.22, (zNorth + zStep) / 2] },
          h('boxGeometry', { args: [wt + 0.06, 0.44, zStep - zNorth + 0.04] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        // Warm brass wall sconce mounted on East interior wall (cuts away cleanly with the wall)
        h('group', { position: [xStair - wt / 2 - 0.04, 5.75, 9.2] },
          h('mesh', { rotation: [0, 0, Math.PI / 2] },
            h('cylinderGeometry', { args: [0.16, 0.16, 0.06, 14] }),
            mat('#9e7d47', 0.3, { metalness: 0.78 })),
          h('mesh', { position: [-0.2, 0.06, 0] },
            h('sphereGeometry', { args: [0.16, 14, 10] }),
            mat('#fff7e6', 0.55, { emissive: '#ffdca0', emissiveIntensity: 0.45 }))),
        // Office botanical print OR Closet full-length brass mirror mounted on East interior wall
        isOfficeDoor
          ? h('group', { position: [xStair - wt / 2 - 0.04, 4.35, 9.8] },
            h(Box, { p: [0, 0, 0], s: [0.06, 1.65, 1.25], color: '#c49a6c', rough: 0.5, shadow: false }),
            h(Box, { p: [-0.035, 0, 0], s: [0.02, 1.45, 1.05], color: '#f4f0e6', rough: 0.85, shadow: false }),
            h(Box, { p: [-0.05, 0.05, 0], s: [0.015, 0.85, 0.62], color: '#8ea391', rough: 0.9, shadow: false }))
          : h('group', { position: [xStair - wt / 2 - 0.04, 3.15, 9.8] },
            h(Box, { p: [0, 0, 0], s: [0.06, 4.9, 1.35], color: '#9e7d47', rough: 0.3, shadow: false, extra: { metalness: 0.78 } }),
            h('mesh', { position: [-0.036, 0, 0] },
              h('boxGeometry', { args: [0.02, 4.76, 1.22] }),
              h('meshStandardMaterial', { color: '#dce6ee', metalness: 0.88, roughness: 0.08 })))),

      // Sloped return wall connecting X = 2.38 to X = 3.195 at Z = zStep (10.50)
      h('mesh', { geometry: returnWallGeom, position: [0, 0, zStep - wt / 2], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),

      // East doorway wall at X = 2.38 (Z = 10.50..13.05, clears South gable window!)
      h('mesh', { geometry: doorWallGeom, position: [xDoorWall + wt / 2, 0, zStep], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),

      // White craftsman door casing around the 26" doorway
      h('group', { position: [xDoorWall, 0, (doorZ1 + doorZ2) / 2] },
        h('mesh', { position: [0, doorH / 2, -doorW / 2 - 0.06] },
          h('boxGeometry', { args: [wt + 0.08, doorH, 0.13] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [0, doorH / 2, doorW / 2 + 0.06] },
          h('boxGeometry', { args: [wt + 0.08, doorH, 0.13] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [0, doorH + 0.07, 0] },
          h('boxGeometry', { args: [wt + 0.08, 0.16, doorW + 0.25] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })))),

    // ── Hinged Interior Entry Door (pivots inward from South jamb Z = doorZ2) ──
    h('group', { ref: doorPivotRef, name: 'attic-sw-door', position: [xDoorWall - wt / 2 + 0.04, 0, doorZ2 - 0.05] },
      h('group', { position: [0, 0, -(doorW - 0.1) / 2] },
        // Outer white stiles & rails
        h(Box, { p: [0, doorH / 2, -(doorW - 0.1) / 2 + 0.09], s: [0.12, doorH, 0.18], color: '#faf9f5', rough: 0.5 }),
        h(Box, { p: [0, doorH / 2, (doorW - 0.1) / 2 - 0.09], s: [0.12, doorH, 0.18], color: '#faf9f5', rough: 0.5 }),
        h(Box, { p: [0, doorH - 0.09, 0], s: [0.12, 0.18, doorW - 0.42], color: '#faf9f5', rough: 0.5 }),
        h(Box, { p: [0, 1.35, 0], s: [0.12, 2.7, doorW - 0.42], color: '#f3f1ea', rough: 0.55 }),
        isOfficeDoor
          // Office door: frosted glass upper lite letting natural light through from the South gable window
          ? h('mesh', { position: [0, 2.7 + (doorH - 2.88) / 2, 0] },
            h('boxGeometry', { args: [0.05, doorH - 2.88, doorW - 0.44] }),
            h('meshStandardMaterial', { color: '#dde5ec', transparent: true, opacity: 0.56, roughness: 0.35, metalness: 0.08 }))
          // Walk-in closet door: solid 2-panel shaker white door
          : h(Box, { p: [0, 2.7 + (doorH - 2.88) / 2, 0], s: [0.09, doorH - 2.88, doorW - 0.44], color: '#f3f1ea', rough: 0.55 }),
        // Brushed brass lever handles on both sides
        [-0.1, 0.1].map((hx, i) =>
          h(Box, { key: i, p: [hx, 2.95, -(doorW - 0.1) / 2 + 0.26], s: [0.055, 0.055, 0.32], color: '#9e7d47', rough: 0.28, shadow: false, extra: { metalness: 0.78 } })))),

    // ══════════════════════════════════════════════════════════════════════════
    // OPTION 1: CLOSED SW ATTIC OFFICE (Full 9'6.5" × 5'3.5" — Desk, Shelves, Bookcase & Reading Ottoman!)
    // ══════════════════════════════════════════════════════════════════════════
    h('group', { ref: officeRef, name: 'attic-sw-office-interior', visible: mode === 'office' },
      // Generous warm oatmeal area rug centering the 9'6.5" × 5'3.5" office
      h(AreaRug, { x: 0.55, z: 9.75, w: 4.0, d: 5.6, color: '#e6ded1', border: '#cdc1ad' }),

      // Writing desk & swivel chair tucked cleanly against the North (bath) wall (Z = 5.75)
      h(WritingDesk, { x: 0.72, z: 6.75, rotY: 0, w: 4.1, d: 1.65 }),

      // External wide monitor on the East/taller half of the desk (facing South +Z toward chair)
      h('group', { position: [1.05, 2.49, 6.26] },
        h(Box, { p: [0, 0.04, 0], s: [0.52, 0.05, 0.38], color: '#2b2e33', rough: 0.4 }),
        h(Box, { p: [0, 0.38, 0], s: [0.08, 0.68, 0.08], color: '#2b2e33', rough: 0.4 }),
        h(Box, { p: [0, 0.9, 0.04], s: [1.55, 0.92, 0.07], color: '#1f2329', rough: 0.3 })),

      // Brass task lamp on the East corner of the desk
      h('group', { position: [2.38, 2.49, 6.26] },
        h('mesh', null, h('cylinderGeometry', { args: [0.18, 0.2, 0.06, 14] }), mat('#9e7d47', 0.3, { metalness: 0.75 })),
        h('mesh', { position: [0, 0.52, 0], rotation: [0, 0, 0.2] }, h('cylinderGeometry', { args: [0.024, 0.024, 1.04, 8] }), mat('#9e7d47', 0.3, { metalness: 0.75 })),
        h('mesh', { position: [-0.2, 1.02, 0], rotation: [0, 0, 1.05] }, h('coneGeometry', { args: [0.2, 0.36, 14, 1, true] }), mat('#fff6e2', 0.6, { emissive: '#ffd79a', emissiveIntensity: 0.4, side: THREE.DoubleSide }))),

      // Two floating oak shelves on the North (bath) wall above the desk (clears exact 52"->96" roof slope!)
      [4.45, 5.52].map((sy, si) =>
        h('group', { key: 'osh' + si, position: [1.45, sy, zNorth + 0.36] },
          h(Box, { p: [0, 0, 0], s: [2.4, 0.09, 0.68], color: '#c49a6c', rough: 0.48 }),
          [-0.82, -0.62, -0.44, -0.26].map((bx, bi) =>
            h(Box, { key: bi, p: [bx, 0.32 + (bi % 2) * 0.06, -0.05], s: [0.14, 0.55 + (bi % 2) * 0.12, 0.44], color: ['#7d93a8', '#c98b6b', '#e8e1d5', '#5f7d59'][(bi + si * 2) % 4], rough: 0.8, shadow: false })),
          h('mesh', { position: [0.72, 0.26, 0], castShadow: true },
            h('cylinderGeometry', { args: [0.16, 0.14, 0.42, 12] }),
            mat(si === 0 ? '#e6dfd3' : '#8fa391', 0.6)))),

      // Double low oak bookcases along the full West knee wall (Z = 8.4..13.8, adapts to built-in storage!)
      !showAtticStorage && h('group', { position: [-1.62, 0, 10.9], rotation: [0, Math.PI / 2, 0] },
        h(LowBookcase, { x: -1.1, z: 0, w: 2.8, hgt: 1.65, d: 0.95, faceDir: 1 }),
        h(LowBookcase, { x: 1.85, z: 0, w: 2.8, hgt: 1.65, d: 0.95, faceDir: 1 }),
        h(Box, { p: [-1.5, 1.75, 0], s: [0.85, 0.12, 0.65], color: '#8fa391', rough: 0.8 }),
        h('mesh', { position: [1.4, 1.95, 0], castShadow: true },
          h('cylinderGeometry', { args: [0.15, 0.18, 0.48, 12] }),
          mat('#e6e0d6', 0.5))),

      // Compact reading/guest ottoman & potted greenery near the South end (clear of 28" door swing!)
      h(StorageOttoman, { x: 1.65, z: 10.95, w: 1.45, d: 1.35, hgt: 1.4, color: '#d5ddd2' }),
      h(SmallPlant, { x: showAtticStorage ? -0.85 : -1.52, z: 14.45, scale: 0.88 })),

    // ══════════════════════════════════════════════════════════════════════════
    // OPTION 2: CLOSED SW WALK-IN CLOSET (Full 9'6.5" × 5'3.5" — Wardrobe Wall, Tower, Double Dresser & Runner!)
    // ══════════════════════════════════════════════════════════════════════════
    h('group', { ref: closetRef, name: 'attic-sw-closet-interior', visible: mode === 'closet' },
      // Long chevron woven runner down the center of the 9'6.5" walk-in closet
      h('group', { position: [0.55, 0, 10.75], rotation: [0, Math.PI / 2, 0] },
        h(RugRunner, { x: 0, z: 0, w: 5.4, d: 1.85, base: '#6f8578', stripe: '#f3efe6' })),

      // ── North Wall (Bath outer wall, Z = 5.75..7.35): Full Built-In Boutique Wardrobe Wall (facing South +Z!) ──
      h(Box, { p: [0.12, 2.95, 6.50], s: [0.09, 5.9, 1.45], color: '#f6f2ea', rough: 0.55 }),
      h('mesh', { position: [-0.95, 3.85, 6.54], rotation: [0, 0, Math.PI / 2], castShadow: true },
        h('cylinderGeometry', { args: [0.055, 0.055, 2.1, 12] }), mat('#b07b48', 0.45)),
      shortShirts.map(([color, len], i) =>
        h(HangingGarment, {
          key: 'ss' + i, x: -1.70 + i * 0.48, rodY: 3.85, z: 6.54, len, color,
          wide: 1.32, tilt: ((i * 5) % 3 - 1) * 0.03
        })),
      // 2-tier oak shoe rack under the shirts
      h(Box, { p: [-0.95, 0.46, 6.48], s: [2.02, 0.06, 1.05], color: '#c49a6c', rough: 0.5 }),
      h(Box, { p: [-0.95, 0.08, 6.48], s: [2.02, 0.06, 1.05], color: '#c49a6c', rough: 0.5 }),
      [-1.92, 0.02].map((sx, i) => h(Box, { key: 'sr' + i, p: [sx, 0.27, 6.48], s: [0.07, 0.46, 1.05], color: '#a87c4f' })),
      [[-1.55, '#5b3e2b'], [-0.96, '#2f3236'], [-0.36, '#d6c7b0']].map(([sx, c], i) =>
        h(Box, { key: 'sh' + i, p: [sx, 0.6, 6.52], s: [0.38, 0.2, 0.88], color: c, rough: 0.7 })),

      // Center Tall Hanging Zone (X = 0.20..1.65): Long coats + top woven bin shelf
      h('mesh', { position: [0.92, 5.45, 6.54], rotation: [0, 0, Math.PI / 2], castShadow: true },
        h('cylinderGeometry', { args: [0.055, 0.055, 1.48, 12] }), mat('#b07b48', 0.45)),
      tallCoats.map(([color, len], i) =>
        h(HangingGarment, {
          key: 'tc' + i, x: 0.46 + i * 0.46, rodY: 5.45, z: 6.54, len, color,
          wide: 1.36, tilt: (i % 2 ? 0.03 : -0.03)
        })),
      h(Box, { p: [0.92, 5.9, 6.48], s: [1.52, 0.08, 1.35], color: '#f6f2ea', rough: 0.55 }),
      h(Box, { p: [0.92, 6.32, 6.48], s: [0.92, 0.76, 0.98], color: '#cbbfa8', rough: 0.92 }),

      // Right/North-East Tall Built-In Closet Cubby & Sweater Tower (X = 2.34, Z = 6.48, facing South +Z!)
      h(CubeShelf, { x: 2.34, z: 6.48, cols: 1, rows: 5, cell: 1.15, d: 1.3, faceDir: 1 }),
      h(Box, { p: [2.34, 6.08, 6.48], s: [0.82, 0.34, 0.72], color: '#c98b6b', rough: 0.92 }),

      // ── West Knee Wall (X = -2.27 inner face, Z = 8.0..14.6): Double-Zone 4-Drawer Dresser + Folded Cube Shelf + Hamper! ──
      !showAtticStorage && h('group', { position: [-1.54, 0, 10.6], rotation: [0, Math.PI / 2, 0] },
        h(ChestOfDrawers, { x: -1.45, z: 0, w: 2.75, hgt: 2.45, d: 1.25, drawers: 4, faceDir: 1 }),
        h(CubeShelf, { x: 1.5, z: 0, cols: 3, rows: 2, cell: 0.95, d: 1.2, faceDir: 1 }),
        h(Box, { p: [-1.9, 2.72, 0], s: [0.95, 0.2, 0.75], color: '#d6c7b0', rough: 0.92 }),
        h(Box, { p: [-0.8, 2.64, 0], s: [0.75, 0.06, 0.52], color: '#c79a66', rough: 0.5 })),
      h(WovenBasket, { x: showAtticStorage ? -0.95 : -1.52, z: 14.35, r: 0.58, hgt: 0.9 }))
  )
}

// ─── Floor 2: Finished Attic (EXACT blueprint.jpg: 30'7" × 14'3" Primary + Front Clipped-Gable Closet!) ──
function FinishedAttic({ showRoof, showVault, autoCutaway, showAtticBath, showAtticSwOffice, showAtticSwCloset, showAtticStorage, showFurniture, showClosetWardrobe, showClosetOffice, onOpenBathStudio }) {
  const swRoomMode = showAtticBath ? (showAtticSwOffice ? 'office' : showAtticSwCloset ? 'closet' : null) : null
  const hasSwRoom = Boolean(swRoomMode)
  const tex = useMemo(() => getTextures(), [])
  const { camera } = useThree()
  const northGableRef = useRef(null)
  const southGableRef = useRef(null)
  const frontClosetRef = useRef(null)

  const Y = HOUSE.floor2Y       // 17.0
  const KY = HOUSE.kneeY        // 21.333 (52" = 4'4" knee wall measured in /bath!)
  const CY = HOUSE.atticCeilY   // 25.0 (96" = 8'0" collar ceiling measured in /bath!)
  const WT = HOUSE.wallT
  const westKneeX = ATTIC.westKneeX // -2.427 (inner face -2.267 -> 68" West of stairs X = 3.40!)
  const eastKneeX = ATTIC.eastKneeX // +12.143 (inner face +11.983 -> exact 14'3" = 171" interior width!)
  const winCenterX = HOUSE.ridgeX   // +5.4 (aligned with ExteriorShell gable window cutouts!)
  const midX = (ATTIC.westInnerX + ATTIC.eastInnerX) / 2 // +4.858
  const flatHalfX = (ATTIC.eastInnerX - ATTIC.westInnerX) / 2 - 62 / 12 // 1.958' (47" flat ceiling between d=62" slopes!)

  // Main attic wood floor slab (EXACT 30'7" × 14'3" interior: Z = -15.4..+15.4, stairwell X = 3.4..6.4, Z = +2.54..+12.12!)
  const atticFloorGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(westKneeX, -15.4)
    s.lineTo(eastKneeX, -15.4)
    s.lineTo(eastKneeX, 15.4)
    s.lineTo(westKneeX, 15.4)
    s.closePath()
    // Exact 36" × 9'7" stairwell opening directly over Floor 1 attic stairs (X: 3.4..6.4, Z: 2.54..12.12 -> shape Y: -12.12..-2.54)
    const hole = new THREE.Path()
    hole.moveTo(ATTIC.stairWestX, -ATTIC.stairSouthZ)
    hole.lineTo(ATTIC.stairEastX, -ATTIC.stairSouthZ)
    hole.lineTo(ATTIC.stairEastX, -ATTIC.stairNorthZ)
    hole.lineTo(ATTIC.stairWestX, -ATTIC.stairNorthZ)
    hole.closePath()
    s.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14)
    uv.needsUpdate = true
    return g
  }, [westKneeX, eastKneeX])

  // North & South gable end walls tracing the EXACT 4-point /bath ceiling profile (52"->69"->81"->96")!
  // Coordinates in world X directly (so mesh sits at position x = 0)
  const gableEndWithWinGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(westKneeX, 0)
    s.lineTo(eastKneeX, 0)
    traceAtticRoofTop(s, westKneeX, eastKneeX)
    s.closePath()
    const win = new THREE.Path()
    win.moveTo(winCenterX - 2.7, 2.5); win.lineTo(winCenterX + 2.7, 2.5); win.lineTo(winCenterX + 2.7, 5.7); win.lineTo(winCenterX - 2.7, 5.7); win.closePath()
    s.holes.push(win)
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false })
  }, [westKneeX, eastKneeX, winCenterX])

  // East knee wall (X = 12.14, Z = -15.4..+15.4 = 30.8') with pentagonal walk-in closet doorway centered at Z = +3.0 (u = 18.4!)
  const buildEastKnee = withStorage => {
    const len = 30.8 // Z = -15.4..+15.4 -> u = z + 15.4 (so Z = +3.0 is u = 18.4!)
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(len, 0)
    s.lineTo(len, KY - Y)
    s.lineTo(20.6, KY - Y)
    s.lineTo(19.8, 6.7)
    s.lineTo(17.0, 6.7)
    s.lineTo(16.2, KY - Y)
    s.lineTo(0, KY - Y)
    s.closePath()
    const door = new THREE.Path()
    door.moveTo(16.7, 0.01)
    door.lineTo(20.1, 0.01)
    door.lineTo(20.1, 5.2)
    door.lineTo(19.35, 6.2)
    door.lineTo(17.45, 6.2)
    door.lineTo(16.7, 5.2)
    door.closePath()
    s.holes.push(door)
    if (withStorage) {
      // Carved under-eave storage openings (u = z + 15.4): Z = -11.8..-0.4 -> u = 3.6..15.0; Z = +9.4..+14.2 -> u = 24.8..29.6
      for (const [u0, u1] of [[3.6, 15.0], [24.8, 29.6]]) {
        const bay = new THREE.Path()
        bay.moveTo(u0, 0.05); bay.lineTo(u1, 0.05); bay.lineTo(u1, 2.98); bay.lineTo(u0, 2.98); bay.closePath()
        s.holes.push(bay)
      }
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false })
  }
  const eastKneeWithClosetGeom = useMemo(() => buildEastKnee(false), [Y, KY])
  const eastKneeWithStorageGeom = useMemo(() => buildEastKnee(true), [Y, KY])

  // West knee wall with carved under-eave storage bays (X = -2.43, Z = -15.4..+15.4) when showAtticStorage is enabled
  const westKneeWithStorageGeom = useMemo(() => {
    const len = 30.8
    const s = new THREE.Shape()
    s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, KY - Y); s.lineTo(0, KY - Y); s.closePath()
    // Z = -11.8..-1.6 -> u = 3.6..13.8; Z = +6.6..+14.2 -> u = 22.0..29.6
    for (const [u0, u1] of [[3.6, 13.8], [22.0, 29.6]]) {
      const bay = new THREE.Path()
      bay.moveTo(u0, 0.05); bay.lineTo(u1, 0.05); bay.lineTo(u1, 2.98); bay.lineTo(u0, 2.98); bay.closePath()
      s.holes.push(bay)
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false })
  }, [Y, KY])

  // Front clipped-gable closet end wall (X = 25.25, Z = +1.4..+9.0, centered at Z = +5.2, small 6-lite window!)
  const closetEndGeom = useMemo(() => {
    const w = 7.6
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(w, 0)
    s.lineTo(w, 1.3)
    s.lineTo(w - 2.6, 5.8)
    s.lineTo(2.6, 5.8)
    s.lineTo(0, 1.3)
    s.closePath()
    const win = new THREE.Path()
    const cx = w / 2
    win.moveTo(cx - 1.35, 2.0); win.lineTo(cx + 1.35, 2.0); win.lineTo(cx + 1.35, 3.85); win.lineTo(cx - 1.35, 3.85); win.closePath()
    s.holes.push(win)
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false })
  }, [])

  useFrame(() => {
    if (!autoCutaway || showRoof) {
      if (northGableRef.current) northGableRef.current.visible = true
      if (southGableRef.current) southGableRef.current.visible = true
      if (frontClosetRef.current) frontClosetRef.current.visible = true
      return
    }
    const above = camera.position.y > Y + 5.2
    if (northGableRef.current) northGableRef.current.visible = !(camera.position.z < -15.0 || (above && camera.position.z < -11.5))
    if (southGableRef.current) southGableRef.current.visible = !(camera.position.z > 15.0 || (above && camera.position.z > 11.5))
    if (frontClosetRef.current) frontClosetRef.current.visible = !(camera.position.x > 24.4)
  })

  const slopeRun = 62 / 12           // 5.167' (62" slope run from knee wall to flat collar ceiling!)
  const slopeRise = CY - KY          // 3.667' (44" rise from 52" knee wall to 96" ceiling!)
  const slopeLen = Math.hypot(slopeRun, slopeRise)
  const slopeAng = Math.atan2(slopeRise, slopeRun)

  // Exact right-triangle dormer cheek wall sealing the East vault dormer recess (Z = +1.2 & +4.8) flush with the sloped ceiling!
  const dormerCheekGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(midX + flatHalfX, CY - 0.15)
    s.lineTo(eastKneeX + 0.25, KY - 0.15)
    s.lineTo(eastKneeX + 0.25, CY - 0.15)
    s.closePath()
    return new THREE.ShapeGeometry(s)
  }, [midX, flatHalfX, eastKneeX, KY, CY])

  return h('group', { name: 'floor2-finished-attic' },
    // Main attic wood plank floor
    h('mesh', { geometry: atticFloorGeom, position: [0, Y - 0.45, 0], receiveShadow: true, castShadow: true },
      h('meshStandardMaterial', { map: tex.atticFloor, roughness: 0.55 })),

    // Walk-in closet carpeted floor (X = 12.14..26.05, Z = -0.8..+6.8, centered at Z = +3.0 per blueprint.jpg!)
    h('mesh', { position: [19.10, Y - 0.22, 3.0], receiveShadow: true },
      h('boxGeometry', { args: [13.91, 0.45, 7.6] }),
      h('meshStandardMaterial', { map: tex.closetCarpet, roughness: 0.92 })),

    // North gable end wall + wide horizontal window (Z = -15.29 interior face!)
    h('group', { ref: northGableRef },
      h('mesh', { geometry: gableEndWithWinGeom, position: [0, Y, -15.64], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.northZ + WT / 2, center: winCenterX, sillY: Y + 2.5, width: 5.4, height: 3.2, style: 'double-wide', exteriorSide: -1, showExteriorTrim: showRoof }),
      [-3.7, 3.7].map((dx, i) =>
        h('mesh', { key: i, position: [winCenterX + dx, Y + 4.85, -15.16] },
          h('boxGeometry', { args: [0.22, 0.35, 0.22] }),
          h('meshStandardMaterial', { color: '#6b553e', metalness: 0.55, roughness: 0.4 })))),

    // South gable end wall + window (Z = +15.29 interior face) — peels back in cutaway mode when viewing from South!
    h('group', { ref: southGableRef },
      h('mesh', { geometry: gableEndWithWinGeom, position: [0, Y, 15.29], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.southZ - WT / 2, center: winCenterX, sillY: Y + 2.5, width: 5.4, height: 3.2, style: 'double-wide', exteriorSide: 1, showExteriorTrim: showRoof })),

    // West knee wall (X = -2.43, Z = -15.4..+15.4 = 30'7" interior — carved open when built-in under-eave storage is shown!)
    showAtticStorage
      ? h('mesh', { geometry: westKneeWithStorageGeom, position: [westKneeX + 0.16, Y, -15.4], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 }))
      : h('mesh', { position: [westKneeX, Y + (KY - Y) / 2, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [0.32, KY - Y, 30.8] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),

    // East knee wall with pentagonal walk-in closet doorway (X = +12.14, rotated -PI/2 so u=0 -> Z=-15.4, u=30.8 -> Z=+15.4!)
    h('mesh', {
      geometry: showAtticStorage ? eastKneeWithStorageGeom : eastKneeWithClosetGeom,
      position: [eastKneeX + 0.16, Y, -15.4], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true
    },
      h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),

    // Built-in recessed knee-wall cubby shelves on BOTH North corners (matches atticfloor2.webp!)
    [westKneeX + 0.18, eastKneeX - 0.18].map((sx, sideIdx) =>
      h('group', { key: 'cubby' + sideIdx, position: [sx, Y + 1.55, -13.6] },
        h('mesh', null,
          h('boxGeometry', { args: [0.32, 2.7, 2.4] }),
          h('meshStandardMaterial', { color: '#e6e4dc', roughness: 0.88 })),
        [-0.75, 0.0, 0.75].map((sy, i) =>
          h('mesh', { key: i, position: [sideIdx === 0 ? 0.08 : -0.08, sy, 0] },
            h('boxGeometry', { args: [0.36, 0.09, 2.28] }),
            h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.6 }))))),

    // White wood balustrade guarding the exact 36" × 9'7" attic stairwell (X = 3.40..6.40, Z = +2.54..+12.12!)
    // When Proposed Attic Bath is shown, its North/West stair walls cleanly enclose Z = 2.54..5.75 on the West & Z = 2.54 on the North!
    // When a closed SW Office or Walk-In Closet is active, its East partition wall replaces the remaining West railing (Z = 5.75..12.12)!
    h('group', { name: 'attic-stair-railing' },
      // West handrail
      !hasSwRoom && h('mesh', { position: [ATTIC.stairWestX, Y + 3.05, showAtticBath ? (5.75 + ATTIC.stairSouthZ) / 2 : (ATTIC.stairNorthZ + ATTIC.stairSouthZ) / 2], castShadow: true },
        h('boxGeometry', { args: [0.22, 0.16, showAtticBath ? (ATTIC.stairSouthZ - 5.75 + 0.1) : (ATTIC.stairSouthZ - ATTIC.stairNorthZ + 0.1)] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      // North handrail (hidden when bath encloses the North end of the stairs)
      !showAtticBath && h('mesh', { position: [(ATTIC.stairWestX + ATTIC.stairEastX) / 2, Y + 3.05, ATTIC.stairNorthZ], castShadow: true },
        h('boxGeometry', { args: [3.1, 0.16, 0.22] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      // East handrail (always full length along X = 6.40)
      h('mesh', { position: [ATTIC.stairEastX, Y + 3.05, (ATTIC.stairNorthZ + ATTIC.stairSouthZ) / 2], castShadow: true },
        h('boxGeometry', { args: [0.22, 0.16, ATTIC.stairSouthZ - ATTIC.stairNorthZ + 0.1] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      // Newel posts
      (hasSwRoom ? [[ATTIC.stairEastX, ATTIC.stairNorthZ], [ATTIC.stairEastX, ATTIC.stairSouthZ]]
        : showAtticBath ? [[ATTIC.stairEastX, ATTIC.stairNorthZ], [ATTIC.stairWestX, ATTIC.stairSouthZ], [ATTIC.stairEastX, ATTIC.stairSouthZ]]
        : [[ATTIC.stairWestX, ATTIC.stairNorthZ], [ATTIC.stairEastX, ATTIC.stairNorthZ], [ATTIC.stairWestX, ATTIC.stairSouthZ], [ATTIC.stairEastX, ATTIC.stairSouthZ]]).map(([px, pz], i) =>
        h('mesh', { key: 'np' + i, position: [px, Y + 1.65, pz], castShadow: true },
          h('boxGeometry', { args: [0.32, 3.3, 0.32] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),
      // Balusters (West & East long sides)
      Array.from({ length: 15 }, (_, i) => ATTIC.stairNorthZ + 0.5 + i * 0.61).map((bz, i) =>
        h(React.Fragment, { key: 'bal' + i },
          (!hasSwRoom && (!showAtticBath || bz > 5.8)) && h('mesh', { position: [ATTIC.stairWestX, Y + 1.5, bz] },
            h('boxGeometry', { args: [0.08, 2.95, 0.08] }),
            h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.6 })),
          h('mesh', { position: [ATTIC.stairEastX, Y + 1.5, bz] },
            h('boxGeometry', { args: [0.08, 2.95, 0.08] }),
            h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.6 })))),
      // Balusters (North small side, hidden when bath encloses the North end of the stairs)
      !showAtticBath && Array.from({ length: 4 }, (_, i) => ATTIC.stairWestX + (i + 1) * ((ATTIC.stairEastX - ATTIC.stairWestX) / 5)).map((bx, i) =>
        h('mesh', { key: 'nbal' + i, position: [bx, Y + 1.5, ATTIC.stairNorthZ] },
          h('boxGeometry', { args: [0.08, 2.95, 0.08] }),
          h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.6 })))),

    // Proposed Second-Floor Bathroom animated in/out around the North & West sides of the attic stairs!
    h(AnimatedAtticBath, { visible: Boolean(showAtticBath), autoCutaway: Boolean(autoCutaway && !showRoof), onOpenBathStudio }),

    // Optional Closed SW Attic Office or Walk-In Closet between outer wall & Proposed Attic Bath!
    h(AnimatedAtticSwRoom, { mode: swRoomMode, autoCutaway: Boolean(autoCutaway && !showRoof), showAtticStorage: Boolean(showAtticStorage) }),

    // Proposed Under-Eave Knee-Wall Built-In Storage animated in/out beside the existing cubby shelves!
    h(AnimatedAtticStorage, { visible: Boolean(showAtticStorage) }),

    // Adaptive Attic Furniture (automatically adapts when Attic Bath, SW Room, or Knee-Wall Storage is toggled!)
    h(AnimatedAtticFurniture, { visible: Boolean(showFurniture), showAtticBath: Boolean(showAtticBath), showAtticStorage: Boolean(showAtticStorage), hasSwRoom }),

    // Walk-in closet front clipped-gable end wall (peels away cleanly when orbiting to East) + fixed knee walls & clothes rod
    h('group', { name: 'attic-walkin-closet' },
      h('group', { ref: frontClosetRef, name: 'attic-closet-east-gable' },
        h('mesh', { geometry: closetEndGeom, position: [26.35, Y, -0.8], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true },
          h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
        h(WindowUnit, { axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, center: 3.0, sillY: Y + 2.0, width: 2.7, height: 1.85, style: '6lite', exteriorSide: -1, showExteriorTrim: showRoof })),
      // Existing wooden clothes rod along North side of closet (Z = 0.65) — replaced by either closet layout
      !showClosetWardrobe && !showClosetOffice && h('mesh', { position: [19.4, Y + 4.15, 0.65], rotation: [0, 0, Math.PI / 2] },
        h('cylinderGeometry', { args: [0.06, 0.06, 9.2, 10] }),
        h('meshStandardMaterial', { color: '#b07b48', roughness: 0.55 })),
      // Low knee walls enclosing North & South sides of walk-in closet (meets East knee wall at X = 12.14!)
      h('mesh', { position: [19.1, Y + 0.9, -0.64], castShadow: true },
        h('boxGeometry', { args: [13.9, 1.8, 0.32] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h('mesh', { position: [19.1, Y + 0.9, 6.64], castShadow: true },
        h('boxGeometry', { args: [13.9, 1.8, 0.32] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 }))),

    // Attic closet layouts: coats & clothes storage, or a small office under the gable window
    h(AnimatedClosetWardrobe, { visible: Boolean(showClosetWardrobe) }),
    h(AnimatedClosetOffice, { visible: Boolean(showClosetOffice) }),

    // Interior sloped vaulted ceiling planes (shown with roof or during first-person walkthrough!)
    (showRoof || showVault) && h('group', { name: 'attic-interior-vault' },
      // West slope
      h('mesh', { position: [(westKneeX + midX - flatHalfX) / 2, (KY + CY) / 2 - 0.15, 0], rotation: [0, Math.PI / 2, 0] },
        h('mesh', { rotation: [Math.PI / 2 - slopeAng, 0, 0] },
          h('planeGeometry', { args: [30.6, slopeLen] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide }))),
      // East slope (cleanly spans Z = -15.3..+15.3, split only across the walk-in closet opening Z = +1.2..+4.8 with a white dormer ceiling header so zero roof underside peeks inside!)
      h('mesh', { position: [(eastKneeX + midX + flatHalfX) / 2, (KY + CY) / 2 - 0.15, -7.05], rotation: [0, Math.PI / 2, 0] },
        h('mesh', { rotation: [Math.PI / 2 + slopeAng, 0, 0] },
          h('planeGeometry', { args: [16.5, slopeLen] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide }))),
      h('mesh', { position: [(eastKneeX + midX + flatHalfX) / 2, (KY + CY) / 2 - 0.15, 10.05], rotation: [0, Math.PI / 2, 0] },
        h('mesh', { rotation: [Math.PI / 2 + slopeAng, 0, 0] },
          h('planeGeometry', { args: [10.5, slopeLen] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide }))),
      // White dormer ceiling & exact triangular cheek walls bridging the attic East vault seamlessly into the walk-in closet (Z = +1.2..+4.8)
      h('mesh', { position: [(midX + flatHalfX + eastKneeX + 0.25) / 2, CY - 0.15, 3.0], rotation: [Math.PI / 2, 0, 0] },
        h('planeGeometry', { args: [(eastKneeX + 0.25) - (midX + flatHalfX), 3.65] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide })),
      [1.2, 4.8].map((dz, i) =>
        h('mesh', { key: 'dc' + i, geometry: dormerCheekGeom, position: [0, 0, dz] },
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide }))),
      // Flat collar-tie ridge ceiling
      h('mesh', { position: [midX, CY - 0.15, 0], rotation: [Math.PI / 2, 0, 0] },
        h('planeGeometry', { args: [flatHalfX * 2, 30.6] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide })),
      // Clipped-gable walk-in closet sloped interior ceiling (X = 12.14..26.14, Z = -0.8..+6.8, flat 5.8' peak at Z = 1.8..4.2!)
      h('mesh', { position: [19.14, Y + 3.55, 0.5], rotation: [Math.PI / 2 - Math.atan2(4.5, 2.6), 0, 0] },
        h('planeGeometry', { args: [14.0, Math.hypot(2.6, 4.5)] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide })),
      h('mesh', { position: [19.14, Y + 3.55, 5.5], rotation: [Math.PI / 2 + Math.atan2(4.5, 2.6), 0, 0] },
        h('planeGeometry', { args: [14.0, Math.hypot(2.6, 4.5)] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide })),
      h('mesh', { position: [19.14, Y + 5.8, 3.0], rotation: [Math.PI / 2, 0, 0] },
        h('planeGeometry', { args: [14.0, 2.4] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide })))
  )
}

// ─── Exterior Shell: Foundation Skirt, Front Steps, Chimney, Clipped-Gable Roof ─
function ExteriorShell({ showRoof, showFoundation, showSteps = showFoundation, showMainExterior, showAttic, showYard }) {
  const tex = useMemo(() => getTextures(), [])
  const sage = '#8ea59f'

  // Exact East-slope pitch of main N-S gable roof (used to clip intersecting front-gable valley cleanly so ZERO roof enters the attic!)
  const mainEastSlope = (HOUSE.ridgeY - 16.35) / ((HOUSE.frontX + 1.0) - HOUSE.ridgeX) // 12.15 / 16.4 = 0.7408537
  const mainEastValleyX = y => Math.min(HOUSE.frontX + 1.0, (HOUSE.frontX + 1.0) - (y - 16.35) / mainEastSlope)

  // Main N-S Gable Roof — West slope (ONE clean unbroken plane on Back -X matching backofthehouse.png!)
  const mainRoofWestGeom = useMemo(() => {
    const s = new THREE.Shape()
    const wX = HOUSE.backX - 1.1    // -10.85 (West back eave)
    const rX = HOUSE.ridgeX         // +5.4
    const eY = 16.35
    const rY = HOUSE.ridgeY
    const t = 0.68
    s.moveTo(wX, eY)
    s.lineTo(rX, rY)
    s.lineTo(rX, rY - t)
    s.lineTo(wX, eY - t)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 33.8, bevelEnabled: false })
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 10, (pos.getX(i) + pos.getY(i)) / 10)
    uv.needsUpdate = true
    return g
  }, [])

  // Main N-S Gable Roof — East slope with EXACT valley cutout for the Front Clipped Gable so the walk-in closet & attic stay 100% open!
  const mainRoofEastGeom = useMemo(() => {
    const eX = HOUSE.frontX + 1.0   // +21.8 (East front eave)
    const rX = HOUSE.ridgeX         // +5.4
    const t = 0.68
    const xShoulder = mainEastValleyX(24.4) // 10.934
    const xPeak = mainEastValleyX(26.55)    // 8.033
    // 2D polygon in (u = worldZ, v = worldX), extruded vertically in w in [0, t] then sheared onto the exact East roof slope!
    const s = new THREE.Shape()
    s.moveTo(-16.9, rX)
    s.lineTo(16.9, rX)
    s.lineTo(16.9, eX)
    s.lineTo(7.88, eX)
    s.lineTo(4.60, xShoulder)
    s.lineTo(3.00, xPeak)
    s.lineTo(1.40, xShoulder)
    s.lineTo(-5.73, eX)
    s.lineTo(-16.9, eX)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false })
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      const worldZ = pos.getX(i)
      const worldX = pos.getY(i)
      const w = pos.getZ(i) // 0 = underside, t = top shingle surface
      const worldY = HOUSE.ridgeY - mainEastSlope * (worldX - rX) - (t - w)
      pos.setXYZ(i, worldX, worldY, worldZ)
      uv.setXY(i, worldZ / 10, (worldX + worldY) / 10)
    }
    pos.needsUpdate = true
    uv.needsUpdate = true
    g.computeVertexNormals()
    return g
  }, [])

  // North & South Exterior Gable Triangles (Cedar Shake siding cleanly above Y=16.40, zero overlap with Floor 1 walls!)
  const nsGableWallGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(HOUSE.backX, HOUSE.ceil1Y)
    s.lineTo(HOUSE.frontX, HOUSE.ceil1Y)
    s.lineTo(HOUSE.ridgeX, HOUSE.ridgeY - 0.5)
    s.closePath()
    const win = new THREE.Path()
    win.moveTo(HOUSE.ridgeX - 2.7, 19.5)
    win.lineTo(HOUSE.ridgeX + 2.7, 19.5)
    win.lineTo(HOUSE.ridgeX + 2.7, 22.7)
    win.lineTo(HOUSE.ridgeX - 2.7, 22.7)
    win.closePath()
    s.holes.push(win)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: false })
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getY(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  // Front Clipped (Jerkinhead) Gable Roof projecting EAST (+X) from exact main-roof valley out to X=27.45 (zero intrusion into attic!)
  const frontGableRoofGeom = useMemo(() => {
    const s = new THREE.Shape()
    const t = 0.65
    s.moveTo(-6.0, 16.05)
    s.lineTo(1.4, 24.4)
    s.lineTo(4.6, 24.4)
    s.lineTo(8.0, 16.05)
    s.lineTo(8.0, 16.05 - t)
    s.lineTo(4.6, 24.4 - t)
    s.lineTo(1.4, 24.4 - t)
    s.lineTo(-6.0, 16.05 - t)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 22.1, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      if (pos.getX(i) < -1.0) {
        const y = pos.getY(i)
        const xVal = mainEastValleyX(y) - 0.08
        pos.setX(i, xVal - 27.45)
      }
      uv.setXY(i, (27.45 + pos.getX(i)) / 10, (pos.getZ(i) + pos.getY(i)) / 10)
    }
    pos.needsUpdate = true
    uv.needsUpdate = true
    g.computeVertexNormals()
    return g
  }, [])

  // Upper peak ridge prism behind clipped hip (trimmed cleanly at exact main-roof valley so zero roof enters attic!)
  const frontClippedPeakGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(1.1, 24.25)
    s.lineTo(3.0, 26.55)
    s.lineTo(4.9, 24.25)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 19.3, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) {
      if (pos.getX(i) < -1.0) {
        const y = pos.getY(i)
        const xVal = mainEastValleyX(y) - 0.08
        pos.setX(i, xVal - 24.6)
      }
      uv.setXY(i, (24.6 + pos.getX(i)) / 8, pos.getZ(i) / 8)
    }
    pos.needsUpdate = true
    uv.needsUpdate = true
    g.computeVertexNormals()
    return g
  }, [])

  // Clipped Jerkinhead Hip Facet at very front peak (X = 24.6..27.45, centered at Z = +3.0)
  const jerkinheadFacetGeom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const verts = new Float32Array([
      // Front sloped triangle facing +X (East)
      27.45, 24.25, 1.1,
      27.45, 24.25, 4.9,
      24.6, 26.55, 3.0,
      // North hip triangle
      27.45, 24.25, 1.1,
      24.6, 26.55, 3.0,
      24.6, 24.25, 1.1,
      // South hip triangle
      27.45, 24.25, 4.9,
      24.6, 24.25, 4.9,
      24.6, 26.55, 3.0
    ])
    const uvs = new Float32Array([
      0, 0, 0.5, 0, 0.25, 0.4,
      0, 0, 0.35, 0, 0.18, 0.4,
      0, 0, 0.35, 0, 0.18, 0.4
    ])
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.computeVertexNormals()
    return g
  }, [])

  // Front Clipped-Gable Cedar Shake Face (starts cleanly at Y=16.40, zero overlap with Floor 1 gable wall!)
  const frontGableWallGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-5.2, HOUSE.ceil1Y)
    s.lineTo(7.2, HOUSE.ceil1Y)
    s.lineTo(7.2, 17.5)
    s.lineTo(4.55, 24.05)
    s.lineTo(1.45, 24.05)
    s.lineTo(-5.2, 16.95)
    s.closePath()
    const win = new THREE.Path()
    win.moveTo(1.65, 19.0); win.lineTo(4.35, 19.0); win.lineTo(4.35, 20.85); win.lineTo(1.65, 20.85); win.closePath()
    s.holes.push(win)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 14, pos.getY(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  const WT = HOUSE.wallT
  const foundH = HOUSE.floor1Y - HOUSE.gradeY - 0.015 // 2.785' (stops cleanly below Y=8.00 siding seam!)
  const foundY = HOUSE.gradeY + foundH / 2
  const spanNS = HOUSE.southZ - HOUSE.northZ

  return h('group', { name: 'exterior-architecture' },
    // ── Concrete Foundation Skirt (single non-overlapping perimeter, zero Z-fighting with siding or floor slabs!) ──
    showFoundation && h('group', { name: 'foundation-skirt' },
      // Clean architectural plinth at grade Y = 5.2 (hidden when full PropertyYard lot replaces it)
      !showYard && h('mesh', { position: [8.0, HOUSE.gradeY - 0.18, 0], receiveShadow: true },
        h('boxGeometry', { args: [48, 0.36, 38] }),
        h('meshStandardMaterial', { color: '#dde3ea', roughness: 0.92 })),
      // North concrete foundation wall (X = -9.75..20.8, Z = -15.84)
      h('mesh', { position: [(HOUSE.backX + HOUSE.frontX) / 2, foundY, HOUSE.northZ + WT / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [HOUSE.frontX - HOUSE.backX, foundH, WT] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // West (Back) concrete foundation wall (trimmed cleanly inside North & South walls!)
      h('mesh', { position: [HOUSE.backX + WT / 2, foundY, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [WT, foundH, spanNS - WT * 2] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Two low back-wall basement windows (cleanly proud of X = -9.75 West concrete wall)
      [-2.8, 6.7].map((bz, i) =>
        h('group', { key: 'bw' + i, position: [HOUSE.backX - 0.06, 6.1, bz] },
          h('mesh', null, h('boxGeometry', { args: [0.12, 1.3, 3.0] }), h('meshStandardMaterial', { color: sage })),
          h('mesh', { position: [-0.04, 0, 0] }, h('boxGeometry', { args: [0.06, 0.95, 2.6] }), h('meshStandardMaterial', { color: '#42494d', roughness: 0.4 })))),
      // South (Driveway) concrete foundation split cleanly around the Coral Side Door (X = 3.5..6.5) so zero concrete bar crosses the door!
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: HOUSE.backX, max: 3.5,
        y: HOUSE.gradeY, height: foundH, thickness: WT, color: '#d8d6ce', roughness: 0.9,
        openings: [{ center: 1.55, bottomY: 5.42, width: 2.8, height: 1.55 }]
      }),
      // Low concrete sill directly below Coral Side Door (X = 3.5..6.5, Y = 5.20..5.75)
      h('mesh', { position: [5.0, HOUSE.gradeY + 0.275, HOUSE.southZ - WT / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [3.0, 0.55, WT] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // East half of South concrete foundation (X = 6.5..20.8)
      h('mesh', { position: [(6.5 + HOUSE.kitchenEastX) / 2, foundY, HOUSE.southZ - WT / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [HOUSE.kitchenEastX - 6.5, foundH, WT] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Recessed dark glazing inside South basement window opening + non-overlapping sage trim collar
      h('mesh', { position: [1.55, 6.195, HOUSE.southZ - 0.14] },
        h('boxGeometry', { args: [2.76, 1.52, 0.06] }),
        h('meshStandardMaterial', { color: '#3b4248', roughness: 0.38 })),
      h('group', { position: [1.55, 6.195, HOUSE.southZ + 0.07] },
        h('mesh', { position: [0, 0.86, 0] }, h('boxGeometry', { args: [3.16, 0.2, 0.14] }), h('meshStandardMaterial', { color: sage })),
        h('mesh', { position: [0, -0.86, 0.02] }, h('boxGeometry', { args: [3.16, 0.2, 0.18] }), h('meshStandardMaterial', { color: sage })),
        h('mesh', { position: [-1.48, 0, 0] }, h('boxGeometry', { args: [0.2, 1.52, 0.14] }), h('meshStandardMaterial', { color: sage })),
        h('mesh', { position: [1.48, 0, 0] }, h('boxGeometry', { args: [0.2, 1.52, 0.14] }), h('meshStandardMaterial', { color: sage }))),
      // East Living Room foundation strip (X = 20.8, Z = -15.29..-5.2 — stops cleanly at North wall & Gable step-out!)
      h('mesh', { position: [HOUSE.frontX - WT / 2, foundY, (HOUSE.northZ + WT + HOUSE.gableNorthZ) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [WT, foundH, HOUSE.gableNorthZ - (HOUSE.northZ + WT)] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // East Kitchen foundation strip (X = 20.8, Z = +7.2..+15.29 — stops cleanly at Gable South & South wall!)
      h('mesh', { position: [HOUSE.kitchenEastX - WT / 2, foundY, (HOUSE.diningSouthZ + HOUSE.southZ - WT) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [WT, foundH, (HOUSE.southZ - WT) - HOUSE.diningSouthZ] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Front Clipped-Gable foundation block (X = 20.8..26.6, Z = -5.2..+7.2 — zero overlap with East strips!)
      h('mesh', { position: [23.7, foundY, 1.0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [5.8, foundH, 12.4] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 }))),

    // ── Front Concrete Porch Landing & 4 Steps + Matte Black Wrought-Iron Railings (descending EAST +X at Z=-3.0!) ──
    showSteps && h('group', { name: 'front-concrete-steps', position: [HOUSE.gableFrontX + 0.02, HOUSE.gradeY, -3.0], rotation: [0, -Math.PI / 2, 0] },
      h('mesh', { position: [0, 1.25, -1.25], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [4.6, 2.5, 2.5] }),
        h('meshStandardMaterial', { color: '#9c9a92', roughness: 0.94 })),
      [0, 1, 2, 3].map(i =>
        h('mesh', { key: i, position: [0, (2.05 - i * 0.56) / 2, -2.5 - i * 0.92 - 0.46], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [4.6, 2.05 - i * 0.56, 0.92] }),
          h('meshStandardMaterial', { color: i % 2 ? '#93918a' : '#9c9a92', roughness: 0.95 }))),
      [-2.12, 2.12].map((rx, side) =>
        h('group', { key: 'rail' + side, position: [rx, 0, 0] },
          h('mesh', { position: [0, 5.15, -1.25], castShadow: true },
            h('boxGeometry', { args: [0.09, 0.09, 2.55] }),
            h('meshStandardMaterial', { color: '#24272c', metalness: 0.72, roughness: 0.35 })),
          h('mesh', { position: [0, 3.85, -4.3], rotation: [-Math.atan2(2.25, 3.7), 0, 0], castShadow: true },
            h('boxGeometry', { args: [0.09, 0.09, 4.45] }),
            h('meshStandardMaterial', { color: '#24272c', metalness: 0.72, roughness: 0.35 })),
          [
            [-0.15, 2.5, 2.65], [-0.85, 2.5, 2.65], [-1.55, 2.5, 2.65], [-2.45, 2.5, 2.65],
            [-3.35, 1.95, 2.55], [-4.25, 1.4, 2.55], [-5.15, 0.85, 2.55], [-6.05, 0.3, 2.55]
          ].map(([bz, by, bh], bi) =>
            h('mesh', { key: bi, position: [0, by + bh / 2, bz], castShadow: true },
              h('boxGeometry', { args: [bi === 3 || bi === 7 ? 0.11 : 0.055, bh, bi === 3 || bi === 7 ? 0.11 : 0.055] }),
              h('meshStandardMaterial', { color: '#24272c', metalness: 0.72, roughness: 0.35 })))))),

    // ── Red-Terracotta Brick Exterior Chimney on North Wall (X = 12.5, Z = -14.4, matches outside1.webp top right!) ──
    showMainExterior && h('group', { name: 'exterior-brick-chimney', position: [12.5, 0, HOUSE.northZ - 0.65] },
      h('mesh', { position: [0, 10.8, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [4.4, 11.2, 1.35] }),
        h('meshStandardMaterial', { map: tex.redBrick, roughness: 0.9 })),
      (showAttic || showRoof) && h('mesh', { position: [0, showRoof ? 22.5 : 20.6, 0.1], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.5, showRoof ? 12.2 : 8.4, 1.15] }),
        h('meshStandardMaterial', { map: tex.redBrick, roughness: 0.9 })),
      showRoof && h(React.Fragment, null,
        h('mesh', { position: [0, 28.72, 0.1], castShadow: true },
          h('boxGeometry', { args: [2.74, 0.24, 1.38] }),
          h('meshStandardMaterial', { color: '#bbb8ae', roughness: 0.85 })),
        h('mesh', { position: [0, 29.2, 0.1], castShadow: true },
          h('boxGeometry', { args: [1.45, 0.72, 0.95] }),
          h('meshStandardMaterial', { color: '#33363b', metalness: 0.6, roughness: 0.45 })))),

    // ── Exterior Roof & Gable Shake Faces (matches outside1.webp, sidehousebackyard.webp & backofthehouse.png!) ──
    showRoof && h('group', { name: 'exterior-roof-assembly' },
      // Main N-S composition-shingle gable roof (West slope unbroken + East slope valley-notched around Front Clipped Gable!)
      h('mesh', { geometry: mainRoofWestGeom, position: [0, 0, -16.9], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      h('mesh', { geometry: mainRoofEastGeom, castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      // North & South exterior gable cedar-shake triangles (South gable matches sidehousebackyard.webp!)
      h('mesh', { geometry: nsGableWallGeom, position: [0, 0, HOUSE.northZ], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.cedarShake, color: '#eceae2', roughness: 0.85 })),
      h('mesh', { geometry: nsGableWallGeom, position: [0, 0, HOUSE.southZ - 0.52], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.cedarShake, color: '#eceae2', roughness: 0.85 })),
      // Sage-green main eaves fascia boards (West back eave + East Living & Kitchen eaves)
      h('mesh', { position: [HOUSE.backX - 1.12, 16.3, 0] },
        h('boxGeometry', { args: [0.22, 0.42, 33.8] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [HOUSE.frontX + 1.02, 16.3, -11.35] },
        h('boxGeometry', { args: [0.22, 0.42, 11.1] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [HOUSE.frontX + 1.02, 16.3, 12.35] },
        h('boxGeometry', { args: [0.22, 0.42, 9.1] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),

      // Front Clipped (Jerkinhead) Gable Roof & Cedar Shake Face (outside1.webp!)
      h('mesh', { geometry: frontGableRoofGeom, position: [27.45, 0, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      h('mesh', { geometry: frontClippedPeakGeom, position: [24.6, 0, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      h('mesh', { geometry: jerkinheadFacetGeom, castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92, side: THREE.DoubleSide })),
      h('mesh', { geometry: frontGableWallGeom, position: [HOUSE.gableFrontX, 0, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.cedarShake, color: '#eceae2', roughness: 0.85 })),

      // Sage-green front gable bargeboards (outside1.webp!)
      h('mesh', { position: [27.25, 20.22, -2.3], rotation: [-Math.atan2(8.35, 7.4), 0, 0] },
        h('boxGeometry', { args: [0.55, 0.36, 11.2] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [27.25, 20.22, 6.3], rotation: [Math.atan2(8.35, 3.4), 0, 0] },
        h('boxGeometry', { args: [0.55, 0.36, 9.05] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [27.32, 24.3, 3.0] },
        h('boxGeometry', { args: [0.48, 0.36, 3.5] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),

      // Dark charcoal sloped mini awning over coral front door (IMG_0414.HEIC!)
      h('group', { name: 'front-door-awning', position: [HOUSE.gableFrontX + 0.72, 15.18, -3.0] },
        h('mesh', { rotation: [0, 0, -0.32], castShadow: true },
          h('boxGeometry', { args: [1.55, 0.12, 4.35] }),
          h('meshStandardMaterial', { color: '#2b2d30', roughness: 0.72 })),
        [-1.95, 1.95].map((dz, i) =>
          h('mesh', { key: i, position: [-0.35, -0.35, dz], rotation: [0, 0, 0.55] },
            h('boxGeometry', { args: [0.95, 0.08, 0.08] }),
            h('meshStandardMaterial', { color: '#24272c', metalness: 0.5, roughness: 0.4 })))),

      // Curved clear/dark-frame rain cover awning centered directly above South coral side door (X = 5.0, IMG_4627.HEIC!)
      h('group', { name: 'side-door-awning', position: [5.0, 12.85, HOUSE.southZ + 1.05] },
        h('mesh', { rotation: [0.22, 0, 0], castShadow: true },
          h('boxGeometry', { args: [4.2, 0.07, 2.2] }),
          h('meshStandardMaterial', { color: '#cfd9df', transparent: true, opacity: 0.58, roughness: 0.2, metalness: 0.1 })),
        [-1.95, 1.95].map((dx, i) =>
          h('mesh', { key: i, position: [dx, -0.18, -0.08], rotation: [0.22, 0, 0] },
            h('boxGeometry', { args: [0.1, 0.14, 2.25] }),
            h('meshStandardMaterial', { color: '#2c3035', metalness: 0.55, roughness: 0.4 })))))
  )
}

// ─── Front & Back Yard, Fences, Driveway, Car Gate, Pergola, Rock Garden & Garage ─
function HorizontalCedarFence({ axis, fixed, min, max, y, height = 3.45, tex, postFinishId = 'cedar', slatFinishId = 'cedar', skipStartPost = false, skipEndPost = false }) {
  const postFin = FENCE_PALETTE.find(f => f.id === postFinishId) || FENCE_PALETTE[0]
  const slatFin = FENCE_PALETTE.find(f => f.id === slatFinishId) || FENCE_PALETTE[0]
  const slatMap = slatFin.texKey ? tex[slatFin.texKey] : null
  const postMap = postFin.texKey ? tex[postFin.texKey] : null
  const len = max - min
  const center = (min + max) / 2
  const spanCount = Math.max(1, Math.round(len / 6.4))
  const posts = Array.from({ length: spanCount + 1 }, (_, i) => min + (i * len) / spanCount)
    .filter((_, i, arr) => !(skipStartPost && i === 0) && !(skipEndPost && i === arr.length - 1))
  const slats = [0.56, 1.32, 2.08, 2.84]
  return h('group', null,
    slats.map((sy, i) =>
      h('mesh', {
        key: 'sl' + i,
        position: axis === 'z' ? [fixed, y + sy, center] : [center, y + sy, fixed],
        castShadow: true, receiveShadow: true
      },
        h('boxGeometry', { args: axis === 'z' ? [0.12, 0.58, len] : [len, 0.58, 0.12] }),
        h('meshStandardMaterial', { key: slatFin.id, map: slatMap, color: slatFin.color, roughness: slatFin.rough }))),
    posts.map((p, i) =>
      h('group', { key: 'pt' + i, position: axis === 'z' ? [fixed, y, p] : [p, y, fixed] },
        h('mesh', { position: [0, height / 2, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [0.36, height, 0.36] }),
          h('meshStandardMaterial', { key: postFin.id, map: postMap, color: postFin.postColor, roughness: postFin.rough })),
        h('mesh', { position: [0, height + 0.08, 0], castShadow: true },
          h('boxGeometry', { args: [0.48, 0.14, 0.48] }),
          h('meshStandardMaterial', { key: postFin.id + '-c', color: postFin.cap, roughness: postFin.rough * 0.92 })),
        h('mesh', { position: [0, height + 0.18, 0] },
          h('boxGeometry', { args: [0.34, 0.08, 0.34] }),
          h('meshStandardMaterial', { key: postFin.id + '-t', color: postFin.capTop, roughness: postFin.rough * 0.9 })))))
}

function PrivacyFenceRun({ axis, fixed, min, max, y, height = 6.0, tex, capColor = '#935833', skipStartPost = false, skipEndPost = false }) {
  const len = max - min
  const center = (min + max) / 2
  const postCount = Math.max(1, Math.round(len / 8))
  const posts = Array.from({ length: postCount + 1 }, (_, i) => min + (i * len) / postCount)
    .filter((_, i, arr) => !(skipStartPost && i === 0) && !(skipEndPost && i === arr.length - 1))
  return h('group', null,
    h('mesh', {
      position: axis === 'x' ? [center, y + height / 2, fixed] : [fixed, y + height / 2, center],
      castShadow: true, receiveShadow: true
    },
      h('boxGeometry', { args: axis === 'x' ? [len, height, 0.16] : [0.16, height, len] }),
      h('meshStandardMaterial', { map: tex.weatheredFence, roughness: 0.9 })),
    // Warm cedar top cap rail (IMG_0414 & IMG_4628)
    h('mesh', {
      position: axis === 'x' ? [center, y + height + 0.07, fixed] : [fixed, y + height + 0.07, center],
      castShadow: true
    },
      h('boxGeometry', { args: axis === 'x' ? [len + 0.1, 0.14, 0.28] : [0.28, 0.14, len + 0.1] }),
      h('meshStandardMaterial', { color: capColor, roughness: 0.8 })),
    posts.map((p, i) =>
      h('mesh', {
        key: i,
        position: axis === 'x' ? [p, y + height / 2, fixed] : [fixed, y + height / 2, p],
        castShadow: true
      },
        h('boxGeometry', { args: [0.32, height + 0.1, 0.32] }),
        h('meshStandardMaterial', { color: '#786655', roughness: 0.88 }))))
}

function YardTree({ x, y, z, scale = 1, canopy = '#4e7538', accent = '#688d42', trunkH = 5.5, multiTrunk = false }) {
  const puffs = [
    [0, trunkH + 2.4, 0, 2.35, canopy],
    [-1.75, trunkH + 1.8, 1.1, 1.75, accent],
    [1.7, trunkH + 2.0, -1.0, 1.85, canopy],
    [0.65, trunkH + 3.45, 0.75, 1.7, accent],
    [-1.2, trunkH + 3.1, -1.2, 1.65, canopy],
    [1.35, trunkH + 1.35, 1.4, 1.5, accent],
    [-0.5, trunkH + 1.5, -1.6, 1.45, accent],
    [0.1, trunkH + 4.1, -0.3, 1.35, canopy]
  ]
  return h('group', { position: [x, y, z], scale: [scale, scale, scale] },
    multiTrunk
      ? [[-0.28, -0.1, 0.08], [0.26, 0.12, -0.09], [0.02, -0.04, 0.03]].map(([dx, rz, rx], i) =>
        h('mesh', { key: i, position: [dx, trunkH * 0.52, 0], rotation: [rx, 0, rz], castShadow: true },
          h('cylinderGeometry', { args: [0.14, 0.24, trunkH * 1.08, 8] }),
          h('meshStandardMaterial', { color: '#5c4b3c', roughness: 0.92 })))
      : h('mesh', { position: [0, trunkH * 0.52, 0], castShadow: true },
        h('cylinderGeometry', { args: [0.22, 0.38, trunkH * 1.1, 9] }),
        h('meshStandardMaterial', { color: '#564538', roughness: 0.92 })),
    puffs.map(([px, py, pz, r, col], i) =>
      h('mesh', { key: 'c' + i, position: [px, py, pz], scale: [1.14, 0.8, 1.08], castShadow: true, receiveShadow: true },
        h('dodecahedronGeometry', { args: [r, 1] }),
        h('meshStandardMaterial', { color: col, roughness: 0.9 }))))
}

function ShrubCluster({ x, y, z, r = 1.4, color = '#5e8158', accent = '#77976f', wide = 1.25 }) {
  return h('group', { position: [x, y, z] },
    [[0, r * 0.52, 0, r, color],
      [r * 0.55, r * 0.38, r * 0.22, r * 0.72, accent],
      [-r * 0.52, r * 0.4, -r * 0.2, r * 0.75, color]].map(([dx, dy, dz, rad, c], i) =>
      h('mesh', { key: i, position: [dx, dy, dz], scale: [wide, 0.78, 1], castShadow: true, receiveShadow: true },
        h('dodecahedronGeometry', { args: [rad, 1] }),
        h('meshStandardMaterial', { color: c, roughness: 0.9 }))))
}

function RaisedGardenBed({ x, y, z, w = 6.4, d = 3.1, hgt = 1.95, variant = 'dahlias', rotY = 0, tex }) {
  const plantNodes = variant === 'dahlias'
    ? [[-2.0, 0.45, 0.3, 1.15, '#467435'], [-0.6, 0.65, -0.2, 1.35, '#3d6b2e'], [0.9, 0.72, 0.25, 1.4, '#4e7e3a'], [2.1, 0.5, -0.15, 1.15, '#3b682c'], [0.1, 0.85, -0.35, 1.1, '#588841']]
    : variant === 'silver'
    ? [[-1.9, 0.45, 0.1, 1.05, '#a9b8ad'], [-0.6, 0.58, -0.15, 1.15, '#bcc8be'], [0.8, 0.42, 0.2, 0.95, '#4e783d'], [2.0, 0.38, -0.1, 0.88, '#5b8347']]
    : [[-2.0, 0.32, 0.2, 0.82, '#54823d'], [-0.7, 0.36, -0.15, 0.9, '#629044'], [0.7, 0.34, 0.18, 0.85, '#4c7938'], [1.9, 0.3, -0.12, 0.8, '#5f8b45']]

  return h('group', { position: [x, y, z], rotation: [0, rotY, 0] },
    // Weathered cedar plank sides
    [0.34, 0.96, 1.58].map((py, i) =>
      h(React.Fragment, { key: 'pl' + i },
        h('mesh', { position: [0, py, d / 2 - 0.08], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [w, 0.56, 0.14] }),
          h('meshStandardMaterial', { color: i === 1 ? '#7d7469' : '#898074', roughness: 0.92 })),
        h('mesh', { position: [0, py, -d / 2 + 0.08], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [w, 0.56, 0.14] }),
          h('meshStandardMaterial', { color: i === 1 ? '#7d7469' : '#898074', roughness: 0.92 })),
        h('mesh', { position: [-w / 2 + 0.08, py, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [0.14, 0.56, d - 0.16] }),
          h('meshStandardMaterial', { color: '#787065', roughness: 0.92 })),
        h('mesh', { position: [w / 2 - 0.08, py, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [0.14, 0.56, d - 0.16] }),
          h('meshStandardMaterial', { color: '#787065', roughness: 0.92 })))),
    // Top cedar trim ledge (side rails butt cleanly between front & back ledges, zero corner overlap!)
    h('mesh', { position: [0, hgt, d / 2 - 0.1], castShadow: true },
      h('boxGeometry', { args: [w + 0.12, 0.12, 0.24] }),
      h('meshStandardMaterial', { color: '#91877a', roughness: 0.88 })),
    h('mesh', { position: [0, hgt, -d / 2 + 0.1], castShadow: true },
      h('boxGeometry', { args: [w + 0.12, 0.12, 0.24] }),
      h('meshStandardMaterial', { color: '#91877a', roughness: 0.88 })),
    h('mesh', { position: [-w / 2 + 0.1, hgt, 0], castShadow: true },
      h('boxGeometry', { args: [0.24, 0.12, d - 0.44] }),
      h('meshStandardMaterial', { color: '#8b8174', roughness: 0.88 })),
    h('mesh', { position: [w / 2 - 0.1, hgt, 0], castShadow: true },
      h('boxGeometry', { args: [0.24, 0.12, d - 0.44] }),
      h('meshStandardMaterial', { color: '#8b8174', roughness: 0.88 })),
    // Dark garden soil inside
    h('mesh', { position: [0, hgt - 0.22, 0], receiveShadow: true },
      h('boxGeometry', { args: [w - 0.3, 0.24, d - 0.3] }),
      h('meshStandardMaterial', { map: tex.barkMulch, color: '#453528', roughness: 0.96 })),
    // Garden foliage
    plantNodes.map(([px, py, pz, r, col], i) =>
      h('mesh', { key: 'g' + i, position: [px, hgt + py, pz], scale: [1.15, 0.88, 1.0], castShadow: true },
        h('dodecahedronGeometry', { args: [r, 1] }),
        h('meshStandardMaterial', { color: col, roughness: 0.88 }))),
    // Pink dahlia blossoms + garden stakes on the lush dahlia bed (IMG_4195)
    variant === 'dahlias' && h(React.Fragment, null,
      [[0.95, 1.48, 0.45, '#e87ca0'], [-0.35, 1.35, -0.35, '#f094b4'], [1.75, 1.15, -0.1, '#f4d8e2']].map(([fx, fy, fz, fc], i) =>
        h('mesh', { key: 'fl' + i, position: [fx, hgt + fy, fz] },
          h('sphereGeometry', { args: [0.17, 10, 8] }),
          h('meshStandardMaterial', { color: fc, roughness: 0.65 }))),
      [-2.5, 2.5].map((sx, i) =>
        h('mesh', { key: 'st' + i, position: [sx, hgt + 0.95, 0.6] },
          h('cylinderGeometry', { args: [0.03, 0.03, 2.1, 6] }),
          h('meshStandardMaterial', { color: '#39623c', roughness: 0.7 })))),
    // Bright green watering can resting on the herbs bed (IMG_7044!)
    variant === 'herbs' && h('group', { position: [1.9, hgt + 0.35, 0.95], rotation: [0, -0.45, 0] },
      h('mesh', { castShadow: true },
        h('cylinderGeometry', { args: [0.34, 0.38, 0.68, 12] }),
        h('meshStandardMaterial', { color: '#43a047', roughness: 0.42 })),
      h('mesh', { position: [0.42, 0.14, 0], rotation: [0, 0, -0.7] },
        h('cylinderGeometry', { args: [0.05, 0.07, 0.65, 8] }),
        h('meshStandardMaterial', { color: '#43a047', roughness: 0.42 }))))
}

function BackyardPergola({ y, tex }) {
  // Attached to house back wall X = -9.75, extending West to X = -19.8, spanning Z = +2.0..+13.7 (IMG_4195 & IMG_7044)
  const houseX = HOUSE.backX
  const outerX = -19.6
  const midX = (houseX + outerX) / 2
  const spanX = houseX - outerX // 9.85'
  const zMin = 3.2
  const zMax = HOUSE.southZ // +15.84 (flush with house SW corner!)
  const midZ = (zMin + zMax) / 2
  const spanZ = zMax - zMin // 12.64'
  const lowH = 8.15   // outer beam height above grade
  const highH = 9.25  // ledger height at house wall
  const slopeAng = Math.atan2(highH - lowH, spanX)
  const rafterLen = Math.hypot(spanX + 1.0, highH - lowH)
  const rafterZs = Array.from({ length: 9 }, (_, i) => zMin + 0.3 + (i * (spanZ - 0.6)) / 8)
  const stringRows = [5.4, 9.5, 13.6]

  return h('group', { name: 'backyard-pergola' },
    // Outer 6x6 stained cedar posts with black steel anchor shoes & diagonal knee braces
    [zMin + 0.45, zMax - 0.45].map((pz, i) =>
      h('group', { key: 'post' + i, position: [outerX, y, pz] },
        h('mesh', { position: [0, lowH / 2, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [0.48, lowH, 0.48] }),
          h('meshStandardMaterial', { map: tex.stainedCedar, color: '#ffffff', roughness: 0.78 })),
        h('mesh', { position: [0, 0.25, 0] },
          h('boxGeometry', { args: [0.56, 0.5, 0.56] }),
          h('meshStandardMaterial', { color: '#1e2125', metalness: 0.6, roughness: 0.4 })),
        h('mesh', { position: [0, lowH - 0.3, 0] },
          h('boxGeometry', { args: [0.56, 0.55, 0.56] }),
          h('meshStandardMaterial', { color: '#1e2125', metalness: 0.6, roughness: 0.4 })),
        // Diagonal cedar knee brace along Z
        h('mesh', { position: [0, lowH - 0.95, i === 0 ? 0.78 : -0.78], rotation: [i === 0 ? -0.78 : 0.78, 0, 0], castShadow: true },
          h('boxGeometry', { args: [0.28, 1.85, 0.28] }),
          h('meshStandardMaterial', { map: tex.stainedCedar, color: '#f3e3d6', roughness: 0.8 })))),

    // Heavy outer cross-beam & house ledger beam
    h('mesh', { position: [outerX, y + lowH, midZ], castShadow: true },
      h('boxGeometry', { args: [0.46, 0.68, spanZ + 0.6] }),
      h('meshStandardMaterial', { map: tex.stainedCedar, color: '#f5e6d9', roughness: 0.78 })),
    h('mesh', { position: [houseX - 0.16, y + highH - 0.15, midZ], castShadow: true },
      h('boxGeometry', { args: [0.32, 0.62, spanZ] }),
      h('meshStandardMaterial', { map: tex.stainedCedar, color: '#f5e6d9', roughness: 0.78 })),

    // Sloped cedar rafters
    rafterZs.map((rz, i) =>
      h('mesh', { key: 'rf' + i, position: [midX - 0.3, y + (lowH + highH) / 2 + 0.22, rz], rotation: [0, 0, slopeAng], castShadow: true },
        h('boxGeometry', { args: [rafterLen, 0.42, 0.18] }),
        h('meshStandardMaterial', { map: tex.stainedCedar, color: '#ffffff', roughness: 0.78 }))),

    // Cross purlins on top of rafters
    [-19.2, -16.8, -14.4, -12.0, -10.2].map((px, i) => {
      const t = (px - outerX) / spanX
      return h('mesh', { key: 'pu' + i, position: [px, y + lowH + t * (highH - lowH) + 0.48, midZ] },
        h('boxGeometry', { args: [0.16, 0.14, spanZ + 0.5] }),
        h('meshStandardMaterial', { color: '#8b4f29', roughness: 0.8 }))
    }),

    // Semi-transparent corrugated polycarbonate roof sheet (IMG_4195 & IMG_4628!)
    h('mesh', { position: [midX - 0.3, y + (lowH + highH) / 2 + 0.58, midZ], rotation: [0, 0, slopeAng] },
      h('boxGeometry', { args: [rafterLen + 0.2, 0.05, spanZ + 0.7] }),
      h('meshStandardMaterial', { color: '#dde6ec', transparent: true, opacity: 0.42, roughness: 0.22, metalness: 0.12 })),

    // Warm draped bistro string lights under the rafters (IMG_4195!)
    stringRows.map((sz, ri) =>
      Array.from({ length: 6 }, (_, bi) => {
        const frac = (bi + 0.5) / 6
        const bx = outerX + 0.6 + frac * (spanX - 1.2)
        const sag = Math.sin(frac * Math.PI) * 0.55
        const by = y + lowH + frac * (highH - lowH) - 0.28 - sag
        return h('mesh', { key: `bl-${ri}-${bi}`, position: [bx, by, sz] },
          h('sphereGeometry', { args: [0.095, 8, 8] }),
          h('meshStandardMaterial', { color: '#fff3cf', emissive: '#ffcb6b', emissiveIntensity: 1.1, roughness: 0.2 }))
      })),

    // Outdoor turquoise/coral patio rug + wooden folding bistro table & chairs under pergola (IMG_4195 & IMG_7044!)
    h('mesh', { position: [-14.8, y + 0.045, 9.5], receiveShadow: true },
      h('boxGeometry', { args: [6.4, 0.03, 4.8] }),
      h('meshStandardMaterial', { map: tex.patioRug, roughness: 0.92 })),
    h('group', { position: [-15.2, y + 0.05, 9.5] },
      // Folding slatted wooden bistro table
      h('mesh', { position: [0, 2.38, 0], castShadow: true },
        h('boxGeometry', { args: [2.2, 0.1, 2.2] }),
        h('meshStandardMaterial', { color: '#a1774b', roughness: 0.72 })),
      [[-0.7, 0.7], [0.7, -0.7]].map(([lx, lz], i) =>
        h('mesh', { key: i, position: [0, 1.18, lz * 0.6], rotation: [0, 0, i === 0 ? 0.34 : -0.34] },
          h('boxGeometry', { args: [0.1, 2.55, 0.1] }),
          h('meshStandardMaterial', { color: '#2b2d30', roughness: 0.5 }))),
      // Two folding bistro chairs
      [-1.85, 1.85].map((dx, i) =>
        h('group', { key: 'ch' + i, position: [dx, 0, 0], rotation: [0, i === 0 ? Math.PI / 2 : -Math.PI / 2, 0] },
          h('mesh', { position: [0, 1.48, 0], castShadow: true },
            h('boxGeometry', { args: [1.3, 0.08, 1.2] }),
            h('meshStandardMaterial', { color: '#9c7247', roughness: 0.75 })),
          h('mesh', { position: [0, 2.35, -0.56], rotation: [-0.12, 0, 0], castShadow: true },
            h('boxGeometry', { args: [1.3, 1.25, 0.08] }),
            h('meshStandardMaterial', { color: '#9c7247', roughness: 0.75 })),
          [[-0.55, -0.5], [0.55, -0.5], [-0.55, 0.5], [0.55, 0.5]].map(([cx, cz], j) =>
            h('mesh', { key: j, position: [cx, 0.74, cz] },
              h('boxGeometry', { args: [0.08, 1.48, 0.08] }),
              h('meshStandardMaterial', { color: '#7e5a37', roughness: 0.8 })))))))
}

function DetachedGarage({ y, tex }) {
  // SW corner detached 2-car garage (IMG_4628, IMG_7041, sidehousebackyard.webp!)
  // Footprint: X = -48.5..-32.2 (16.3' deep), Z = +6.6..+25.1 (18.5' wide)
  const sage = '#8ea59f'
  const xMin = -48.5
  const xMax = -32.2
  const zMin = 8.7
  const zMax = 27.2
  const cx = (xMin + xMax) / 2 // -40.35
  const cz = (zMin + zMax) / 2 // 15.85
  const depth = xMax - xMin    // 16.3
  const width = zMax - zMin    // 18.5
  const wallH = 8.5
  const ridgeH = 4.1

  const roofGeom = useMemo(() => {
    const s = new THREE.Shape()
    const halfD = depth / 2 + 0.85
    const t = 0.52
    s.moveTo(-halfD, 0)
    s.lineTo(0, ridgeH)
    s.lineTo(halfD, 0)
    s.lineTo(halfD, -t)
    s.lineTo(0, ridgeH - t)
    s.lineTo(-halfD, -t)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: width + 1.6, bevelEnabled: false })
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 10, (pos.getX(i) + pos.getY(i)) / 10)
    uv.needsUpdate = true
    return g
  }, [depth, width])

  const gableGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-depth / 2, 0)
    s.lineTo(depth / 2, 0)
    s.lineTo(0, ridgeH - 0.35)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false })
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 10, pos.getY(i) / 10)
    uv.needsUpdate = true
    return g
  }, [depth])

  return h('group', { name: 'detached-garage' },
    // Main off-white painted CMU / cedar shake garage body
    h('mesh', { position: [cx, y + wallH / 2, cz], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [depth, wallH, width] }),
      h('meshStandardMaterial', { map: tex.cedarShake, color: '#eeede6', roughness: 0.86 })),

    // North & South gable triangles (start cleanly at y + wallH so zero overlap with garage walls!)
    h('mesh', { geometry: gableGeom, position: [cx, y + wallH, zMin], castShadow: true },
      h('meshStandardMaterial', { map: tex.cedarShake, color: '#eeede6', roughness: 0.86 })),
    h('mesh', { geometry: gableGeom, position: [cx, y + wallH, zMax - 0.4], castShadow: true },
      h('meshStandardMaterial', { map: tex.cedarShake, color: '#eeede6', roughness: 0.86 })),

    // Shingled gable roof matching the house
    h('mesh', { geometry: roofGeom, position: [cx, y + wallH + 0.12, zMin - 0.8], castShadow: true, receiveShadow: true },
      h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),

    // Sage-green front & back fascia eaves
    h('mesh', { position: [xMax + 0.78, y + wallH - 0.08, cz] },
      h('boxGeometry', { args: [0.18, 0.36, width + 1.6] }),
      h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
    h('mesh', { position: [xMin - 0.78, y + wallH - 0.08, cz] },
      h('boxGeometry', { args: [0.18, 0.36, width + 1.6] }),
      h('meshStandardMaterial', { color: sage, roughness: 0.72 })),

    // Wide white 2-car sectional garage door facing East (driveway) framed in sage-green trim (IMG_4628!)
    h('group', { position: [xMax + 0.06, y + 3.55, cz] },
      h('mesh', { receiveShadow: true },
        h('boxGeometry', { args: [0.16, 7.0, 14.8] }),
        h('meshStandardMaterial', { color: '#f3f3ef', roughness: 0.62 })),
      // Horizontal panel seam lines
      [-2.1, -0.7, 0.7, 2.1].map((dy, i) =>
        h('mesh', { key: i, position: [0.09, dy, 0] },
          h('boxGeometry', { args: [0.02, 0.04, 14.6] }),
          h('meshStandardMaterial', { color: '#cfd2ce', roughness: 0.7 }))),
      // Sage-green outer door surround
      h('mesh', { position: [0.04, 3.64, 0] },
        h('boxGeometry', { args: [0.22, 0.34, 15.45] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      [-7.56, 7.56].map((dz, i) =>
        h('mesh', { key: 'tr' + i, position: [0.04, 0.05, dz] },
          h('boxGeometry', { args: [0.22, 7.2, 0.34] }),
          h('meshStandardMaterial', { color: sage, roughness: 0.72 }))),
      // Centered black exterior fixture above garage door
      h('mesh', { position: [0.22, 4.12, 0] },
        h('boxGeometry', { args: [0.35, 0.32, 0.45] }),
        h('meshStandardMaterial', { color: '#24272c', metalness: 0.6, roughness: 0.4 }))),

    // White downspout on SE front corner (IMG_4628 left)
    h('mesh', { position: [xMax + 0.14, y + wallH / 2, zMax - 0.55] },
      h('boxGeometry', { args: [0.22, wallH, 0.22] }),
      h('meshStandardMaterial', { color: '#f0efe9', roughness: 0.6 })),

    // North side pedestrian door facing garden grass + sloped bungalow awning with sage corbel brackets (IMG_7041!)
    h('group', { name: 'garage-garden-door', position: [cx + 2.6, y, zMin - 0.07] },
      // Sage-green outer door casing (side jambs stop cleanly beneath header)
      h('mesh', { position: [0, 6.86, 0], castShadow: true },
        h('boxGeometry', { args: [3.55, 0.28, 0.16] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      [-1.635, 1.635].map((dx, i) =>
        h('mesh', { key: 'gdj' + i, position: [dx, 3.36, 0], castShadow: true },
          h('boxGeometry', { args: [0.28, 6.72, 0.16] }),
          h('meshStandardMaterial', { color: sage, roughness: 0.72 }))),
      // Painted sage-green solid door leaf with upper glass lite & recessed lower panels
      h('mesh', { position: [0, 3.36, -0.02], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.98, 6.72, 0.12] }),
        h('meshStandardMaterial', { color: '#9ab0aa', roughness: 0.68 })),
      // Upper glazed door window pane + trim
      h('mesh', { position: [0, 4.95, -0.085] },
        h('boxGeometry', { args: [1.96, 2.25, 0.04] }),
        h('meshStandardMaterial', { color: '#edf0ec', roughness: 0.6 })),
      h('mesh', { position: [0, 4.95, -0.11] },
        h('boxGeometry', { args: [1.74, 2.02, 0.03] }),
        h('meshStandardMaterial', { color: '#7f99ac', roughness: 0.22, metalness: 0.15 })),
      // Lower recessed wooden door panels
      [-0.64, 0.64].map((px, i) =>
        h('mesh', { key: 'gdp' + i, position: [px, 1.95, -0.09] },
          h('boxGeometry', { args: [0.98, 2.2, 0.035] }),
          h('meshStandardMaterial', { color: '#869e98', roughness: 0.72 }))),
      // Matte dark handle
      h('mesh', { position: [1.16, 3.15, -0.14] },
        h('boxGeometry', { args: [0.1, 0.42, 0.12] }),
        h('meshStandardMaterial', { color: '#282c31', metalness: 0.6, roughness: 0.38 })),
      // Concrete threshold step outside door
      h('mesh', { position: [0, 0.12, -0.68], receiveShadow: true },
        h('boxGeometry', { args: [3.6, 0.24, 1.25] }),
        h('meshStandardMaterial', { color: '#b4b1a8', roughness: 0.92 })),
      // Sloped bungalow awning / hood directly above the garden door (sage soffit + fascia + shingled roof + knee braces!)
      h('group', { name: 'garage-door-awning', position: [0, 7.62, -1.18] },
        // Sage-green awning fascia & soffit box
        h('mesh', { rotation: [-0.22, 0, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [5.1, 0.26, 2.55] }),
          h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
        // Matching dark composition-shingle roof cap on top of awning
        h('mesh', { position: [0, 0.18, 0.02], rotation: [-0.22, 0, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [5.22, 0.12, 2.68] }),
          h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
        // Two angled sage-green bungalow corbel / knee-brace brackets supporting the awning (IMG_7041!)
        [-2.12, 2.12].map((bx, i) =>
          h('group', { key: 'gcb' + i, position: [bx, -0.78, 0.45] },
            // Vertical wall cleat
            h('mesh', { position: [0, -0.05, 0.65], castShadow: true },
              h('boxGeometry', { args: [0.22, 1.55, 0.2] }),
              h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
            // Diagonal knee brace strut from lower wall cleat up-and-out to awning underside
            h('mesh', { position: [0, -0.02, -0.02], rotation: [-0.74, 0, 0], castShadow: true },
              h('boxGeometry', { args: [0.22, 1.92, 0.22] }),
              h('meshStandardMaterial', { color: sage, roughness: 0.72 })))))))}

function BasketballHoop({ x, y, z, rotY = -Math.PI * 0.22 }) {
  return h('group', { name: 'backyard-basketball-hoop', position: [x, y, z], rotation: [0, rotY, 0] },
    // Weighted black base with concrete anchor blocks (IMG_7041 & IMG_7044!)
    h('mesh', { position: [0, 0.32, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [2.5, 0.62, 3.7] }),
      h('meshStandardMaterial', { color: '#24272b', roughness: 0.75 })),
    [-0.55, 0.55].map((dx, i) =>
      h('mesh', { key: i, position: [dx, 0.7, 0.35], castShadow: true },
        h('boxGeometry', { args: [0.95, 0.2, 1.05] }),
        h('meshStandardMaterial', { color: '#9c9a92', roughness: 0.9 }))),
    // Angled black steel pole + diagonal support struts
    h('mesh', { position: [0, 5.1, -0.7], rotation: [0.06, 0, 0], castShadow: true },
      h('cylinderGeometry', { args: [0.16, 0.18, 9.8, 10] }),
      h('meshStandardMaterial', { color: '#1e2125', metalness: 0.55, roughness: 0.4 })),
    [-0.65, 0.65].map((dx, i) =>
      h('mesh', { key: 'st' + i, position: [dx * 0.55, 2.6, 0.25], rotation: [-0.42, 0, dx > 0 ? 0.18 : -0.18] },
        h('cylinderGeometry', { args: [0.05, 0.05, 4.4, 6] }),
        h('meshStandardMaterial', { color: '#22252a', metalness: 0.55, roughness: 0.4 }))),
    // Extension arm + clear/black-framed backboard + orange rim + white net
    h('mesh', { position: [0, 9.65, -0.05], rotation: [0.32, 0, 0] },
      h('boxGeometry', { args: [0.18, 0.18, 1.5] }),
      h('meshStandardMaterial', { color: '#1e2125', metalness: 0.55, roughness: 0.4 })),
    h('group', { position: [0, 10.65, 0.62] },
      h('mesh', { castShadow: true },
        h('boxGeometry', { args: [4.2, 2.8, 0.12] }),
        h('meshStandardMaterial', { color: '#dce6ee', transparent: true, opacity: 0.55, roughness: 0.15 })),
      // Black outer backboard frame
      h('mesh', { position: [0, 1.34, 0] }, h('boxGeometry', { args: [4.3, 0.14, 0.16] }), h('meshStandardMaterial', { color: '#1a1d21' })),
      h('mesh', { position: [0, -1.34, 0] }, h('boxGeometry', { args: [4.3, 0.14, 0.16] }), h('meshStandardMaterial', { color: '#1a1d21' })),
      [-2.08, 2.08].map((dx, i) => h('mesh', { key: i, position: [dx, 0, 0] }, h('boxGeometry', { args: [0.14, 2.8, 0.16] }), h('meshStandardMaterial', { color: '#1a1d21' }))),
      // Orange rim + net
      h('mesh', { position: [0, -0.78, 0.68], rotation: [Math.PI / 2, 0, 0] },
        h('torusGeometry', { args: [0.62, 0.055, 8, 20] }),
        h('meshStandardMaterial', { color: '#e05224', metalness: 0.4, roughness: 0.35 })),
      h('mesh', { position: [0, -1.38, 0.68] },
        h('cylinderGeometry', { args: [0.58, 0.36, 1.15, 12, 1, true] }),
        h('meshStandardMaterial', { color: '#f3f3ef', wireframe: true }))))
}

function RollingBin({ x, y, z, color, w = 1.65, hgt = 2.95, d = 1.85 }) {
  return h('group', { position: [x, y, z] },
    h('mesh', { position: [0, hgt / 2, 0], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [w, hgt, d] }),
      h('meshStandardMaterial', { color, roughness: 0.62 })),
    h('mesh', { position: [0, hgt + 0.08, 0] },
      h('boxGeometry', { args: [w + 0.12, 0.16, d + 0.12] }),
      h('meshStandardMaterial', { color, roughness: 0.55 })))
}

function PropertyYard({ fencePostColor = 'cedar', fenceSlatColor = 'cedar' }) {
  const tex = useMemo(() => getTextures(), [])
  const Y = HOUSE.gradeY
  const slatFin = FENCE_PALETTE.find(f => f.id === fenceSlatColor) || FENCE_PALETTE[0]
  const slatMap = slatFin.texKey ? tex[slatFin.texKey] : null

  // Natural river-rock border stones surrounding the backyard dark-gravel garden bed (IMG_4195 & IMG_7044)
  const borderRocks = useMemo(() => {
    const stones = []
    // West border along X = -19.85 (Z = -14.1..+2.5)
    for (let i = 0; i < 22; i++) {
      const z = -14.0 + i * 0.76
      const jitterX = ((i * 37) % 7 - 3) * 0.06
      const rx = 0.28 + (i % 4) * 0.07
      const rz = 0.32 + ((i * 3) % 4) * 0.06
      const shade = ['#7a7d80', '#8d8b84', '#65696e', '#9a958b'][i % 4]
      stones.push([-19.85 + jitterX, z, rx, 0.18 + (i % 3) * 0.04, rz, shade, (i * 0.7) % 3])
    }
    // North border along Z = -14.2 (X = -19.6..-10.2)
    for (let i = 0; i < 13; i++) {
      const x = -19.4 + i * 0.76
      const jitterZ = ((i * 29) % 7 - 3) * 0.05
      const shade = ['#7c7e80', '#8f8b82', '#686b70', '#969087'][i % 4]
      stones.push([x, -14.2 + jitterZ, 0.32 + (i % 3) * 0.06, 0.18 + (i % 3) * 0.04, 0.28 + ((i * 2) % 3) * 0.06, shade, (i * 0.9) % 3])
    }
    // Accent river rocks around the North-fence raised planter bed (X = -26.8, Z = -16.6)
    for (let i = 0; i < 10; i++) {
      const x = -30.2 + i * 0.75
      const shade = ['#7c7e80', '#8c8880', '#6a6d72'][i % 3]
      stones.push([x, -14.95 + (i % 2) * 0.1, 0.28, 0.17, 0.24, shade, i * 0.5])
    }
    return stones
  }, [])

  return h('group', { name: 'property-front-and-back-yard' },
    // ── Full Lot Earth Plinth (X = -49.5..+46.5, Z = -19.3..+28.1) ──
    h('mesh', { position: [-1.5, Y - 0.24, 4.4], receiveShadow: true },
      h('boxGeometry', { args: [96.6, 0.44, 48.0] }),
      h('meshStandardMaterial', { color: '#7b6c5c', roughness: 0.96 })),

    // ══ 1. FRONT STREET SIDEWALK & CONCRETE DRIVEWAY + REAR PATIO PAD (exact flush abutments, zero overlapping slabs!) ══
    // Public front sidewalk along NE 47th Ave (East edge X = 41.8..46.4)
    h('mesh', { position: [44.1, Y + 0.02, 4.4], receiveShadow: true },
      h('boxGeometry', { args: [4.6, 0.08, 47.8] }),
      h('meshStandardMaterial', { color: '#c8c6be', roughness: 0.9 })),
    // Front concrete walkway from front steps (X = 32.5) through cedar fence gate to sidewalk (X = 41.8, centered at Z = -3.0)
    h('mesh', { position: [37.15, Y + 0.02, -3.0], receiveShadow: true },
      h('boxGeometry', { args: [9.3, 0.08, 3.8] }),
      h('meshStandardMaterial', { map: tex.drivewayConcrete, color: '#bdbab0', roughness: 0.9 })),

    // Continuous concrete driveway (left when facing house: Z = 15.84..27.54, X = -32.2..41.8)
    h('mesh', { position: [4.8, Y + 0.018, 21.69], receiveShadow: true },
      h('boxGeometry', { args: [74.0, 0.08, 11.7] }),
      h('meshStandardMaterial', { map: tex.drivewayConcrete, roughness: 0.92 })),
    // Rear concrete patio under pergola (X = -20.4..-9.75, Z = 2.8..15.84) + wide apron to 2-car garage (X = -32.2..-20.4, Z = 8.7..15.84)
    h('mesh', { position: [-15.075, Y + 0.018, 9.32], receiveShadow: true },
      h('boxGeometry', { args: [10.65, 0.08, 13.04] }),
      h('meshStandardMaterial', { map: tex.drivewayConcrete, roughness: 0.92 })),
    h('mesh', { position: [-26.3, Y + 0.018, 12.27], receiveShadow: true },
      h('boxGeometry', { args: [11.8, 0.08, 7.14] }),
      h('meshStandardMaterial', { map: tex.drivewayConcrete, roughness: 0.92 })),
    // Concrete strip along North wall of garage (X = -48.5..-32.2, Z = 5.7..8.7, IMG_7041 left)
    h('mesh', { position: [-40.35, Y + 0.018, 7.2], receiveShadow: true },
      h('boxGeometry', { args: [16.3, 0.08, 3.0] }),
      h('meshStandardMaterial', { map: tex.drivewayConcrete, color: '#a09d93', roughness: 0.94 })),
    // Concrete paver curb edging between pergola patio & rock garden (IMG_4195!)
    h('mesh', { position: [-15.075, Y + 0.075, 2.68], receiveShadow: true },
      h('boxGeometry', { args: [10.65, 0.11, 0.36] }),
      h('meshStandardMaterial', { color: '#bab7ae', roughness: 0.88 })),
    // Small round concrete driveway drain grate (IMG_4628!)
    h('mesh', { position: [-17.5, Y + 0.072, 20.1] },
      h('cylinderGeometry', { args: [0.36, 0.36, 0.025, 14] }),
      h('meshStandardMaterial', { color: '#585c60', metalness: 0.55, roughness: 0.45 })),

    // ══ 2. FRONT YARD LAWN, MULCH BEDS, PLANTS & HORIZONTAL CEDAR FENCE (IMG_0414 & outside1.webp) ══
    // Front lush green lawn behind horizontal cedar fence (North of front walkway X = 27.8..41.0, Z = -18.9..-4.9)
    h('mesh', { position: [34.4, Y + 0.008, -11.9], receiveShadow: true },
      h('boxGeometry', { args: [13.2, 0.06, 14.0] }),
      h('meshStandardMaterial', { map: tex.lawnGrass, roughness: 0.94 })),
    // Front North mulch planting bed under living room window (X = 20.8..27.8, Z = -18.9..-5.2)
    h('mesh', { position: [24.3, Y + 0.005, -12.05], receiveShadow: true },
      h('boxGeometry', { args: [7.0, 0.05, 13.7] }),
      h('meshStandardMaterial', { map: tex.barkMulch, roughness: 0.96 })),
    // Front South mulch planting bed between front steps & driveway (X = 26.6..41.0, Z = -1.1..+15.84)
    h('mesh', { position: [33.8, Y + 0.005, 7.37], receiveShadow: true },
      h('boxGeometry', { args: [14.4, 0.05, 16.94] }),
      h('meshStandardMaterial', { map: tex.barkMulch, roughness: 0.96 })),
    // Front mulch bed directly in front of the Kitchen street-facing wall (X = 20.8..26.6, Z = 7.2..15.84)
    h('mesh', { position: [23.7, Y + 0.005, 11.52], receiveShadow: true },
      h('boxGeometry', { args: [5.8, 0.05, 8.64] }),
      h('meshStandardMaterial', { map: tex.barkMulch, roughness: 0.96 })),

    // Front yard trees & lush shrubs (IMG_0414 & outside1.webp!)
    h(YardTree, { x: 24.8, y: Y, z: -9.6, scale: 0.96, trunkH: 6.2, multiTrunk: true, canopy: '#4f7038', accent: '#7b6c3e' }),
    h(YardTree, { x: 26.2, y: Y, z: 12.6, scale: 0.68, trunkH: 4.8, multiTrunk: true, canopy: '#687e42', accent: '#9e603d' }),
    h(ShrubCluster, { x: 23.6, y: Y, z: -15.4, r: 1.55, color: '#395a32', accent: '#4a6e3e' }),
    h(ShrubCluster, { x: 35.6, y: Y, z: 2.2, r: 1.45, color: '#6b8c7c', accent: '#85a393', wide: 1.3 }),
    h(ShrubCluster, { x: 37.6, y: Y, z: 8.6, r: 1.25, color: '#789684', accent: '#93ad9c', wide: 1.2 }),
    h(ShrubCluster, { x: 31.8, y: Y, z: 7.4, r: 1.15, color: '#567848', accent: '#6d8f58' }),
    // Spiky green yucca right under living room window (IMG_0414!)
    h('group', { position: [23.4, Y + 0.1, -6.5] },
      Array.from({ length: 10 }, (_, i) => {
        const ang = (i / 10) * Math.PI * 2
        return h('mesh', { key: i, position: [Math.cos(ang) * 0.35, 0.75, Math.sin(ang) * 0.35], rotation: [Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55] },
          h('coneGeometry', { args: [0.11, 1.85, 5] }),
          h('meshStandardMaterial', { color: i % 2 ? '#7ea352' : '#5e823d', roughness: 0.8 }))
      })),

    // Stained reddish-brown horizontal-slat Front Yard Fence (IMG_0414! Customizable Posts & Slats!)
    // East run along sidewalk (North of walkway + pedestrian gate + South of walkway — leaving driveway Z=15.5..27.5 open for car!)
    h(HorizontalCedarFence, { axis: 'z', fixed: 41.0, min: -18.9, max: -4.9, y: Y, tex, postFinishId: fencePostColor, slatFinishId: fenceSlatColor }),
    h(HorizontalCedarFence, { axis: 'z', fixed: 41.0, min: -1.1, max: 15.5, y: Y, tex, postFinishId: fencePostColor, slatFinishId: fenceSlatColor }),
    // Matching horizontal-slat front pedestrian gate across walkway (Z = -4.9..-1.1, centered at Z = -3.0)
    h('group', { name: 'front-walkway-gate' },
      [0.56, 1.32, 2.08, 2.84].map((sy, i) =>
        h('mesh', { key: i, position: [41.0, Y + sy, -3.0], castShadow: true },
          h('boxGeometry', { args: [0.11, 0.56, 3.55] }),
          h('meshStandardMaterial', { key: slatFin.id, map: slatMap, color: slatFin.color, roughness: slatFin.rough }))),
      h('mesh', { position: [41.08, Y + 2.2, -4.55] },
        h('boxGeometry', { args: [0.08, 0.22, 0.24] }),
        h('meshStandardMaterial', { color: '#22252a', metalness: 0.65, roughness: 0.35 }))),
    // South front-yard return fence separating front garden bed from the left-side car driveway (skips duplicate corner post at X = 41.0!)
    h(HorizontalCedarFence, { axis: 'x', fixed: 15.5, min: 21.0, max: 41.0, y: Y, tex, postFinishId: fencePostColor, slatFinishId: fenceSlatColor, skipEndPost: true }),

    // ══ 3. DRIVEWAY CAR GATE, PEDESTRIAN SIDE GATE, CMU WALL & BINS (IMG_4627 & IMG_4628) ══
    h('group', { name: 'driveway-car-gate', position: [16.0, Y, 0] },
      // Gate posts: at house wall (16.05), divider post (19.35), South fence post (27.35)
      [16.05, 19.35, 27.35].map((gz, i) =>
        h('mesh', { key: 'gp' + i, position: [0, 3.05, gz], castShadow: true },
          h('boxGeometry', { args: [0.36, 6.1, 0.36] }),
          h('meshStandardMaterial', { color: '#785033', roughness: 0.85 }))),
      // Narrow pedestrian side gate (Z = 16.2..19.2)
      h('mesh', { position: [0, 2.92, 17.7], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [0.18, 5.75, 2.95] }),
        h('meshStandardMaterial', { map: tex.weatheredFence, color: '#d8c3a8', roughness: 0.88 })),
      // Wide wooden car swing gate (Z = 19.5..27.2)
      h('mesh', { position: [0, 2.92, 23.35], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [0.18, 5.75, 7.65] }),
        h('meshStandardMaterial', { map: tex.weatheredFence, color: '#d8c3a8', roughness: 0.88 })),
      // Horizontal cedar cross-rails & steel latch on car gate (IMG_4627!)
      [1.25, 4.95].map((ry, i) =>
        h('mesh', { key: 'gr' + i, position: [-0.12, ry, 23.35], castShadow: true },
          h('boxGeometry', { args: [0.14, 0.28, 7.65] }),
          h('meshStandardMaterial', { color: '#8a522d', roughness: 0.8 }))),
      h('mesh', { position: [-0.14, 3.1, 19.2] },
        h('boxGeometry', { args: [0.14, 0.32, 0.22] }),
        h('meshStandardMaterial', { color: '#22252a', metalness: 0.65, roughness: 0.35 }))),

    // Neighbor's painted off-white CMU concrete block retaining wall along South driveway (IMG_4627 & IMG_7044!)
    h('mesh', { position: [4.0, Y + 3.2, 27.65], castShadow: true, receiveShadow: true },
      h('boxGeometry', { args: [24.2, 6.4, 0.55] }),
      h('meshStandardMaterial', { map: tex.concreteWall, color: '#dad8cc', roughness: 0.92 })),

    // Rolling garbage / recycling / compost bins tucked along South block wall (IMG_4627!)
    h(RollingBin, { x: -4.2, y: Y + 0.04, z: 26.1, color: '#45494e' }),
    h(RollingBin, { x: -1.8, y: Y + 0.04, z: 26.1, color: '#45494e' }),
    h(RollingBin, { x: 0.8, y: Y + 0.04, z: 26.1, color: '#2458a8' }),
    h(RollingBin, { x: 3.1, y: Y + 0.04, z: 26.1, color: '#2e8b4e' }),
    h(RollingBin, { x: 2.1, y: Y + 0.04, z: 24.9, color: '#d9b526', w: 1.05, hgt: 1.15, d: 1.15 }),

    // ══ 4. BACKYARD LAWN, ROCK-BORDERED GARDEN, PERGOLA, GARAGE, HOOP & FENCES (zero overlapping ground planes!) ══
    // Lush backyard grass lawn (NW main lawn X = -48.5..-20.4, Z = -18.9..+5.7 + East-of-garage lawn strip + North side yard strip)
    h('mesh', { position: [-34.45, Y + 0.005, -6.6], receiveShadow: true },
      h('boxGeometry', { args: [28.1, 0.05, 24.6] }),
      h('meshStandardMaterial', { map: tex.lawnGrass, roughness: 0.95 })),
    h('mesh', { position: [-26.3, Y + 0.005, 7.2], receiveShadow: true },
      h('boxGeometry', { args: [11.8, 0.05, 3.0] }),
      h('meshStandardMaterial', { map: tex.lawnGrass, roughness: 0.95 })),
    h('mesh', { position: [0.2, Y + 0.005, -17.37], receiveShadow: true },
      h('boxGeometry', { args: [41.2, 0.05, 3.06] }),
      h('meshStandardMaterial', { map: tex.lawnGrass, roughness: 0.95 })),

    // Backyard dark basalt crushed-gravel garden bed right beside pergola & house back wall (X = -20.4..-9.75, Z = -15.84..+2.8, IMG_4195!)
    h('mesh', { position: [-15.075, Y + 0.012, -6.52], receiveShadow: true },
      h('boxGeometry', { args: [10.65, 0.06, 18.64] }),
      h('meshStandardMaterial', { map: tex.darkGravel, roughness: 0.96 })),

    // Rounded river rocks bordering the garden beds & rock-gravel zone
    h('group', { name: 'garden-border-rocks' },
      borderRocks.map(([rx, rz, sx, sy, sz, col, rot], i) =>
        h('mesh', { key: i, position: [rx, Y + sy * 0.55, rz], rotation: [0, rot, 0], scale: [sx, sy, sz], castShadow: true, receiveShadow: true },
          h('dodecahedronGeometry', { args: [1, 1] }),
          h('meshStandardMaterial', { color: col, roughness: 0.88 })))),

    // Three weathered cedar raised garden planter beds (IMG_4195, IMG_7041, IMG_7044!)
    h(RaisedGardenBed, { x: -14.8, y: Y + 0.03, z: -2.2, w: 6.4, d: 3.1, variant: 'dahlias', tex }),
    h(RaisedGardenBed, { x: -14.8, y: Y + 0.03, z: -8.5, w: 6.4, d: 3.1, variant: 'herbs', tex }),
    h(RaisedGardenBed, { x: -26.8, y: Y + 0.03, z: -16.6, w: 6.6, d: 3.0, variant: 'silver', tex }),

    // Attached Backyard Cedar Pergola with Corrugated Roof, String Lights & Patio Seating
    h(BackyardPergola, { y: Y + 0.04, tex }),

    // Detached 2-Car Garage in SW corner
    h(DetachedGarage, { y: Y, tex }),

    // Portable Basketball Hoop positioned West (left) of pergola, angled 90° from pergola with net facing South (+Z) over concrete and base half on grass / half on concrete (Z = 8.7)!
    h(BasketballHoop, { x: -25.8, y: Y + 0.05, z: 8.7, rotY: 0 }),

    // Backyard & Side Perimeter Privacy Fences (weathered cedar boards + warm cedar top cap)
    // North property fence: 6' in backyard & beside house, stepping down to 4.4' in front yard (skips duplicate post at X = 25.0!)
    h(PrivacyFenceRun, { axis: 'x', fixed: -18.9, min: -48.5, max: 25.0, y: Y, height: 6.0, tex }),
    h(PrivacyFenceRun, { axis: 'x', fixed: -18.9, min: 25.0, max: 41.0, y: Y, height: 4.35, tex, skipStartPost: true }),
    // West rear property fence (behind backyard lawn & garage; skips duplicate NW & SW corner posts!)
    h(PrivacyFenceRun, { axis: 'z', fixed: -48.5, min: -18.9, max: 27.6, y: Y, height: 6.0, tex, skipStartPost: true, skipEndPost: true }),
    // South property fence (along backyard South edge & front driveway South edge)
    h(PrivacyFenceRun, { axis: 'x', fixed: 27.6, min: -48.5, max: -8.0, y: Y, height: 6.0, tex }),
    h(PrivacyFenceRun, { axis: 'x', fixed: 27.6, min: 16.0, max: 41.0, y: Y, height: 4.5, tex }),

    // Mature Backyard Trees (IMG_7041!)
    // Tall purple-bronze Crimson Maple along North fence (positioned cleanly near NW fence so backyard views stay open)
    h(YardTree, { x: -35.8, y: Y, z: -17.0, scale: 1.28, trunkH: 7.4, canopy: '#563632', accent: '#72463d' }),
    // Bright sunlit lime-green spreading back-corner tree
    h(YardTree, { x: -44.6, y: Y, z: -11.5, scale: 1.18, trunkH: 5.8, multiTrunk: true, canopy: '#74a33e', accent: '#8fb84c' }),
    // Sculpted dark blue-green evergreen pine tucked behind the North side of the garage (IMG_7041 left!)
    h(YardTree, { x: -40.2, y: Y, z: 3.6, scale: 0.68, trunkH: 3.4, canopy: '#3d5e48', accent: '#4d7058' })
  )
}

// ─── Basement Level 0 Extension: Second Room ("STORAGE 17'2" × 15'11") behind bottom-of-stairs door ──
function BasementStorageRoom({ autoCutaway }) {
  const tex = useMemo(() => getTextures(), [])
  const { camera } = useThree()
  const northRef = useRef(null)
  const southRef = useRef(null)
  const frontRef = useRef(null)

  const H = 7.4    // Exact match to existing barebone basement height in scene.js
  const WT = 0.75  // Exact match to existing concrete foundation thickness in scene.js
  const northZ = -1.75 // Clears bottomStairsDoor (centerZ=0.15, width=2.8 -> Z=-1.25..+1.55) cleanly!

  useFrame(() => {
    if (!autoCutaway) {
      if (northRef.current) northRef.current.visible = true
      if (southRef.current) southRef.current.visible = true
      if (frontRef.current) frontRef.current.visible = true
      return
    }
    const above = camera.position.y > H + 0.3
    if (frontRef.current) frontRef.current.visible = !(camera.position.x > HOUSE.gableFrontX - 0.5 || (above && camera.position.x > 16))
    if (southRef.current) southRef.current.visible = !(camera.position.z > HOUSE.southZ - 0.5 || (above && camera.position.z > 9.5))
    if (northRef.current) northRef.current.visible = !(camera.position.z < northZ + 0.4 || (above && camera.position.z < -6))
  })

  // L-shaped concrete floor slab matching STORAGE (inset 0.15' inside exterior walls so zero outer-face Z-fighting!)
  const slabGeom = useMemo(() => {
    const IN = 0.15
    const s = new THREE.Shape()
    s.moveTo(HOUSE.basementEastX, -(HOUSE.southZ - IN))
    s.lineTo(HOUSE.kitchenEastX - IN, -(HOUSE.southZ - IN))
    s.lineTo(HOUSE.kitchenEastX - IN, -(HOUSE.diningSouthZ - IN))
    s.lineTo(HOUSE.gableFrontX - IN, -(HOUSE.diningSouthZ - IN))
    s.lineTo(HOUSE.gableFrontX - IN, -(northZ + IN))
    s.lineTo(HOUSE.basementEastX, -(northZ + IN))
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  // Reusable barebone frosted basement window unit matching scene.js style
  const BasementWin = ({ axis, x, z, width = 2.8, height = 1.45 }) =>
    h('group', { position: [x, 6.1, z], rotation: axis === 'x' ? [0, 0, 0] : [0, -Math.PI / 2, 0] },
      h('mesh', null,
        h('boxGeometry', { args: [width - 0.16, height - 0.16, 0.06] }),
        h('meshStandardMaterial', { color: '#bfd5e3', transparent: true, opacity: 0.55, roughness: 0.3 })),
      h('mesh', { position: [0, height / 2 - 0.08, 0] }, h('boxGeometry', { args: [width, 0.16, WT] }), h('meshStandardMaterial', { color: '#e5e2d9', roughness: 0.75 })),
      h('mesh', { position: [0, -height / 2 + 0.08, 0] }, h('boxGeometry', { args: [width, 0.16, WT] }), h('meshStandardMaterial', { color: '#e5e2d9', roughness: 0.75 })),
      h('mesh', { position: [-width / 2 + 0.08, 0, 0] }, h('boxGeometry', { args: [0.16, height, WT] }), h('meshStandardMaterial', { color: '#e5e2d9', roughness: 0.75 })),
      h('mesh', { position: [width / 2 - 0.08, 0, 0] }, h('boxGeometry', { args: [0.16, height, WT] }), h('meshStandardMaterial', { color: '#e5e2d9', roughness: 0.75 })),
      h('mesh', null, h('boxGeometry', { args: [0.09, height - 0.16, 0.14] }), h('meshStandardMaterial', { color: '#e5e2d9', roughness: 0.75 })))

  return h('group', { name: 'basement-storage-room' },
    // Concrete slab at Y = -0.5..0.0 (flush with existing barebone basement slab!)
    h('mesh', { geometry: slabGeom, position: [0, -0.5, 0], receiveShadow: true },
      h('meshStandardMaterial', { map: tex.concreteFloor, roughness: 0.88 })),

    // Concrete foundation footing curb tucked cleanly inside North wall (no coplanar face with North wall!)
    h('mesh', { position: [16.1, 0.08, northZ + WT + 0.12], receiveShadow: true },
      h('boxGeometry', { args: [18.4, 0.16, 0.24] }),
      h('meshStandardMaterial', { color: '#9c9a92', roughness: 0.92 })),

    // NORTH wall of Storage room (Z = -1.75, trimmed cleanly inside Front wall!)
    h('group', { ref: northRef, name: 'storage-north-wall' },
      h(Wall, {
        axis: 'x', fixed: northZ + WT / 2, min: HOUSE.basementEastX + WT / 2, max: HOUSE.gableFrontX - WT,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9
      })),

    // SOUTH walls of Storage room (trimmed cleanly at every corner so zero wall boxes overlap!)
    h('group', { ref: southRef, name: 'storage-south-wall' },
      // Main South wall under Kitchen (Z = 15.84, X = 6.775..20.8) with basement window at X = 12.6
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: HOUSE.basementEastX + WT / 2, max: HOUSE.kitchenEastX,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9,
        openings: [{ center: 12.6, bottomY: 5.38, width: 2.8, height: 1.45 }]
      }),
      h(BasementWin, { axis: 'x', x: 12.6, z: HOUSE.southZ - WT / 2 }),
      // Jog wall stepping North under Kitchen East wall (trimmed cleanly between Dining South & Main South!)
      h(Wall, {
        axis: 'z', fixed: HOUSE.kitchenEastX - WT / 2, min: HOUSE.diningSouthZ, max: HOUSE.southZ - WT,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9
      }),
      // Alcove South wall under Dining Room (trimmed cleanly inside Front wall!)
      h(Wall, {
        axis: 'x', fixed: HOUSE.diningSouthZ - WT / 2, min: HOUSE.kitchenEastX - WT, max: HOUSE.gableFrontX - WT,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9
      })),

    // FRONT (EAST) wall of Storage room under Front Gable (X = 26.6, Z = -1.75..7.2) with basement window at Z = 2.7 (matches blueprint.jpg!)
    h('group', { ref: frontRef, name: 'storage-front-wall' },
      h(Wall, {
        axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, min: northZ, max: HOUSE.diningSouthZ,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9,
        openings: [{ center: 2.7, bottomY: 5.38, width: 2.8, height: 1.45 }]
      }),
      h(BasementWin, { axis: 'z', x: HOUSE.gableFrontX - WT / 2, z: 2.7 }))
  )
}

// ─── Floating Architectural Room Pins ─────────────────────────────────────────
function RoomLabels({ visible, showMain, showAttic, showAtticBath, showAtticSwOffice, showAtticSwCloset, showAtticStorage, showBasement, showRoof, showClosetWardrobe, showClosetOffice }) {
  if (!visible) return null
  const pins = []
  if (showRoof) {
    pins.push(
      ['3425 NE 47th Ave · Front Entry', [27.5, 17.5, 0.8], true],
      ['Brick Chimney', [12.5, 25.5, -14.8], false],
      ['Driveway Side Door', [5.0, 14.2, 15.2], false]
    )
  } else {
    if (showAttic) {
      pins.push(
        ['Primary Suite (30\'7" × 14\'3")', [5.4, 23.0, -5.5], true],
        [showClosetOffice ? 'Closet Office Nook' : showClosetWardrobe ? 'Walk-In Closet · Coats & Clothes' : 'Walk-In Closet', [19.0, 23.6, 5.2], showClosetOffice || showClosetWardrobe]
      )
      if (showAtticBath) {
        pins.push(['Proposed Attic Bath (94.5" × 71.5" L)', [2.1, 25.5, 2.2], true])
        if (showAtticSwOffice) pins.push(['Closed Office (9\'6" × 5\'4")', [0.4, 23.0, 10.5], true])
        else if (showAtticSwCloset) pins.push(['Closed Walk-In (9\'6" × 5\'4")', [0.4, 23.0, 10.5], true])
      }
      if (showAtticStorage) {
        pins.push(
          ['Under-Eave Built-In Storage', [-3.2, 21.0, -5.1], true],
          ['Under-Eave Built-In Storage', [14.0, 21.0, -4.4], true]
        )
      }
    }
    if (showMain && !showAttic) {
      pins.push(
        ['Living Room (16\'1" × 14\'3")', [11.0, 13.2, -6.2], true],
        ['Entry & Dining Room', [20.2, 13.2, 5.2], false],
        ['Oblique Entry', [16.3, 13.2, 9.1], false],
        ['Kitchen (15\'1" × 10\'11")', [11.5, 13.2, 9.8], true],
        ['Arched Entry & Stairs', [4.8, 13.2, 4.8], false],
        ['Bedroom 1 (11\'9" × 11\'2")', [-3.5, 13.2, 8.2], false],
        ['Hall (8\'7" × 2\'8")', [0.0, 13.2, 0.0], false],
        ['Bath (5\'7" × 8\'0")', [-5.3, 13.2, 0.0], false],
        ['Bedroom 2 (10\'5" × 11\'2")', [-4.2, 13.2, -8.2], false]
      )
    }
    if (showBasement && !showMain) {
      pins.push(
        ['Existing Basement (30\'5" × 15\'4")', [-1.3, 5.2, 0.0], true],
        ['Basement Stairs', [4.9, 5.0, 6.2], false],
        ['Storage Room (17\'2" × 15\'11")', [15.8, 5.2, 5.4], true]
      )
    }
  }
  return h('group', { name: 'house-room-labels' },
    pins.map(([label, pos, accent], i) =>
      h(Html, { key: i, position: pos, center: true, distanceFactor: 36 },
        h('div', { className: accent ? 'zone-pin zone-pin--accent' : 'zone-pin' }, label))))
}

// ─── Smooth Orbit Camera Controller (bounded per-area navigation & smooth fly-to) ─
function computePresetFov(preset, size) {
  const baseFov = preset.fov || (preset.outside ? 52 : 56)
  const wide = preset.id === 'house-overview' ? 1.0 : preset.topDown ? 0.85 : 0.92
  const aspectScale = size.width > 0 ? Math.max(1, wide * size.height / size.width) : 1
  const halfRad = (baseFov * 0.5) * Math.PI / 180
  return Math.min(70, Math.atan(Math.tan(halfRad) * aspectScale) * 360 / Math.PI)
}

function HouseCameraRig({ activePreset, transitionTrigger, navArea, walkMode, walkArea, apiRef, poseRef }) {
  const controlsRef = useRef(null)
  const { camera, size } = useThree()
  const goalPos = useRef(new THREE.Vector3(...activePreset.position))
  const goalTarget = useRef(new THREE.Vector3(...activePreset.target))
  const goalFov = useRef(computePresetFov(activePreset, size))
  const animMode = useRef('idle') // 'idle' | 'preset' | 'nudge'
  const animElapsed = useRef(0)
  const mounted = useRef(false)
  const prevWalk = useRef(false)
  const navRef = useRef(areaNavConfig.exterior)

  const resolvedArea = navArea || activePreset.navArea || 'exterior'
  const baseNav = areaNavConfig[resolvedArea] || areaNavConfig.exterior
  const presetDist = Math.hypot(
    activePreset.position[0] - activePreset.target[0],
    activePreset.position[1] - activePreset.target[1],
    activePreset.position[2] - activePreset.target[2]
  )
  const nav = {
    ...baseNav,
    minDistance: Math.min(baseNav.minDistance, Math.max(1.0, presetDist * 0.45)),
    maxDistance: activePreset.topDown ? Math.max(95, presetDist * 1.45) : Math.max(baseNav.maxDistance, presetDist * 1.35)
  }
  navRef.current = nav

  function applyFreeNavLimits(controls, preserveCurrentDist = false) {
    const n = navRef.current
    const curDist = camera.position.distanceTo(controls.target)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.screenSpacePanning = false
    controls.minDistance = n.minDistance
    controls.maxDistance = preserveCurrentDist ? Math.max(n.maxDistance, curDist + 0.5) : n.maxDistance
    controls.maxPolarAngle = n.maxPolarAngle
    controls.rotateSpeed = n.rotateSpeed
    controls.zoomSpeed = n.zoomSpeed
    controls.panSpeed = n.panSpeed
  }

  // Recompute responsive FOV on viewport resize (without re-triggering fly-to)
  useEffect(() => {
    if (walkMode) return
    const nextFov = computePresetFov(activePreset, size)
    goalFov.current = nextFov
    if (animMode.current === 'idle') {
      camera.fov = nextFov
      camera.updateProjectionMatrix()
    }
  }, [size.width, size.height, activePreset, camera, walkMode])

  useEffect(() => {
    const controls = controlsRef.current
    if (walkMode) {
      prevWalk.current = true
      animMode.current = 'idle'
      if (controls) controls.enabled = false
      return
    }
    const exitingWalk = prevWalk.current
    prevWalk.current = false
    goalPos.current.set(...activePreset.position)
    goalTarget.current.set(...activePreset.target)
    goalFov.current = computePresetFov(activePreset, size)
    animElapsed.current = 0
    if (exitingWalk && controls) {
      // Seed orbit target in front of the first-person gaze so exiting flies smoothly out to 3D view
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
      controls.target.copy(camera.position).addScaledVector(lookDir, 6)
      controls.enabled = true
    }
    if (!mounted.current && controls) {
      mounted.current = true
      camera.position.copy(goalPos.current)
      controls.target.copy(goalTarget.current)
      camera.fov = goalFov.current
      camera.updateProjectionMatrix()
      applyFreeNavLimits(controls, false)
      controls.update()
      animMode.current = 'idle'
      return
    }
    mounted.current = true
    animMode.current = 'preset'
    if (controls) {
      // Unclamp during flight so switching from a wide view to a tight room never teleports
      controls.enabled = true
      controls.enableDamping = false
      controls.minDistance = 0.5
      controls.maxDistance = 140
      controls.maxPolarAngle = Math.PI * 0.85
    }
  }, [activePreset, transitionTrigger, camera, walkMode])

  // Keep control speeds/limits fresh when only the nav area updates (e.g. toggling layers)
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls || walkMode || animMode.current === 'preset') return
    applyFreeNavLimits(controls, true)
  }, [resolvedArea, walkMode])

  // Expose smooth zoom / turn / pose API directly from the rig (never fights transitions!)
  useEffect(() => {
    if (walkMode) return
    if (poseRef) {
      poseRef.current = () => controlsRef.current && [...camera.position.toArray(), ...controlsRef.current.target.toArray()]
    }
    if (!apiRef) return
    apiRef.current = {
      zoom(factor) {
        const controls = controlsRef.current
        if (!controls) return
        const n = navRef.current
        const baseTarget = animMode.current === 'nudge' ? goalTarget.current.clone() : controls.target.clone()
        const basePos = animMode.current === 'nudge' ? goalPos.current.clone() : camera.position.clone()
        const offset = basePos.sub(baseTarget)
        const maxD = Math.max(n.maxDistance, controls.maxDistance)
        offset.setLength(Math.max(n.minDistance, Math.min(maxD, offset.length() * factor)))
        goalTarget.current.copy(baseTarget)
        goalPos.current.copy(baseTarget).add(offset)
        if (goalPos.current.y < n.minCamY) goalPos.current.y = n.minCamY
        animElapsed.current = 0
        animMode.current = 'nudge'
        controls.enableDamping = false
      },
      turn(dir) {
        const controls = controlsRef.current
        if (!controls) return
        const n = navRef.current
        const baseTarget = animMode.current === 'nudge' ? goalTarget.current.clone() : controls.target.clone()
        const basePos = animMode.current === 'nudge' ? goalPos.current.clone() : camera.position.clone()
        const angle = dir * (Math.PI / 6)
        const offset = basePos.sub(baseTarget)
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const nx = offset.x * cos - offset.z * sin
        const nz = offset.x * sin + offset.z * cos
        offset.x = nx
        offset.z = nz
        goalTarget.current.copy(baseTarget)
        goalPos.current.copy(baseTarget).add(offset)
        if (goalPos.current.y < n.minCamY) goalPos.current.y = n.minCamY
        animElapsed.current = 0
        animMode.current = 'nudge'
        controls.enableDamping = false
      }
    }
  }, [camera, apiRef, poseRef, walkMode])

  useFrame((_, delta) => {
    if (walkMode) return
    const controls = controlsRef.current
    if (!controls) return
    const dt = Math.min(delta, 0.05)

    if (animMode.current !== 'idle') {
      const isPreset = animMode.current === 'preset'
      const speed = isPreset ? 6.5 : 11.0
      const k = 1 - Math.exp(-speed * dt)
      animElapsed.current += dt

      camera.position.lerp(goalPos.current, k)
      controls.target.lerp(goalTarget.current, k)
      if (isPreset && Math.abs(camera.fov - goalFov.current) > 0.02) {
        camera.fov += (goalFov.current - camera.fov) * k
        camera.updateProjectionMatrix()
      }
      controls.update()

      const posDone = camera.position.distanceTo(goalPos.current) < 0.04
      const targetDone = controls.target.distanceTo(goalTarget.current) < 0.04
      const fovDone = !isPreset || Math.abs(camera.fov - goalFov.current) < 0.06
      const timedOut = animElapsed.current > (isPreset ? 1.45 : 0.65)

      if ((posDone && targetDone && fovDone) || timedOut) {
        camera.position.copy(goalPos.current)
        controls.target.copy(goalTarget.current)
        if (isPreset) {
          camera.fov = goalFov.current
          camera.updateProjectionMatrix()
        }
        applyFreeNavLimits(controls, !isPreset)
        controls.update()
        animMode.current = 'idle'
      }
      return
    }

    // Free user navigation: gently keep orbit target inside the chosen area & camera above floor
    const n = navRef.current
    const tb = n.targetBounds
    if (tb) {
      const ox = controls.target.x
      const oy = controls.target.y
      const oz = controls.target.z
      const cx = Math.max(tb.x[0], Math.min(tb.x[1], ox))
      const cy = Math.max(tb.y[0], Math.min(tb.y[1], oy))
      const cz = Math.max(tb.z[0], Math.min(tb.z[1], oz))
      if (cx !== ox || cy !== oy || cz !== oz) {
        controls.target.set(cx, cy, cz)
        camera.position.x += cx - ox
        camera.position.y += cy - oy
        camera.position.z += cz - oz
      }
    }
    if (camera.position.y < n.minCamY) {
      camera.position.y = n.minCamY
      camera.lookAt(controls.target)
    }
    // If user grabbed mid-flight from far away, smoothly tighten maxDistance as they zoom closer
    if (controls.maxDistance > n.maxDistance) {
      const curDist = camera.position.distanceTo(controls.target)
      controls.maxDistance = Math.max(n.maxDistance, Math.min(controls.maxDistance, curDist + 0.5))
    }
  })

  return h(React.Fragment, null,
    h(OrbitControls, {
      ref: controlsRef,
      makeDefault: true,
      dampingFactor: 0.08,
      screenSpacePanning: false,
      onStart: () => {
        if (animMode.current !== 'idle') {
          animMode.current = 'idle'
          if (controlsRef.current) applyFreeNavLimits(controlsRef.current, true)
        }
      }
    }),
    h(FirstPersonWalkRig, {
      active: Boolean(walkMode),
      areaKey: walkArea || resolvedArea,
      resetTrigger: transitionTrigger,
      controls: controlsRef.current,
      apiRef,
      poseRef
    })
  )
}

// ─── Main Exported Whole-House 3D Scene (same architectural studio style!) ────
export function HouseScene({ layers, activePreset, transitionTrigger, navArea, walkMode, walkArea, apiRef, poseRef, fencePostColor = 'cedar', fenceSlatColor = 'cedar', frontDoorColor = 'coral', onOpenBathStudio }) {
  const showRoof = layers.showRoof
  const showAttic = layers.showAttic
  const showAtticBath = Boolean(layers.showAtticBath)
  const showAtticSwOffice = Boolean(layers.showAtticSwOffice)
  const showAtticSwCloset = Boolean(layers.showAtticSwCloset)
  const showAtticStorage = Boolean(layers.showAtticStorage)
  const showFurniture = Boolean(layers.showFurniture)
  const showClosetWardrobe = Boolean(layers.showClosetWardrobe)
  const showClosetOffice = Boolean(layers.showClosetOffice)
  const showMain = layers.showMain
  const showBasement = layers.showBasement
  const showYard = Boolean(layers.showYard)
  const autoCutaway = layers.autoCutawayWalls
  const showLabels = layers.showLabels
  const walking = Boolean(walkMode)

  return h(React.Fragment, null,
    h('color', { attach: 'background', args: ['#edf1f5'] }),
    h('fog', { attach: 'fog', args: ['#edf1f5', 135, 260] }),
    h(HouseCameraRig, { activePreset, transitionTrigger, navArea, walkMode: walking, walkArea, apiRef, poseRef }),

    h('ambientLight', { intensity: walking ? 0.72 : 0.62, color: '#f8fafc' }),
    h('hemisphereLight', { args: ['#f5f9ff', '#b2a898', 0.72] }),
    h('directionalLight', {
      position: [46, 56, 34],
      intensity: 1.05,
      color: '#fffbf2',
      castShadow: true,
      'shadow-mapSize-width': 2048,
      'shadow-mapSize-height': 2048,
      'shadow-camera-left': -66,
      'shadow-camera-right': 66,
      'shadow-camera-top': 66,
      'shadow-camera-bottom': -66,
      'shadow-camera-far': 190,
      'shadow-bias': -0.0004,
      'shadow-normalBias': 0.05
    }),
    h('directionalLight', { position: [-34, 30, -28], intensity: 0.36, color: '#dceaf8' }),

    // ── Level 0: Existing Barebone Basement scaled smoothly in Z (31.68/27.5) to match blueprint 30'5" N-S footprint! ──
    showBasement && h('group', { name: 'existing-barebone-basement' },
      h('group', { scale: [1, 1, (HOUSE.southZ - HOUSE.northZ) / 27.5] },
        h(BasementShell, { showCeiling: walking && !showMain, autoCutawayWalls: !walking && autoCutaway && !showMain, renovationStep: 0 }),
        h(BasementBeamPosts, null),
        h(BasementStairs, { showUpperEnclosure: false, replaceSlatsWithWall: false, hasFinishedRailing: false }),
        h(BasementMechanicals, { showMechanicals: true, showAppliances: true, boxedCeilingDucts: false, bathUpgraded: false })),
      h(BasementStorageRoom, { autoCutaway: !walking && autoCutaway && !showMain })),

    // ── Level 1: Blueprint-Accurate Main Floor ──
    showMain && h(MainFloor, {
      autoCutaway: !walking && autoCutaway && !showRoof,
      showCeilings: showAttic || showRoof || walking,
      showExterior: showRoof || !autoCutaway || walking,
      showFurniture,
      frontDoorColor
    }),

    // ── Level 2: Blueprint-Accurate Finished Attic (+ animated Proposed Attic Bath, SW Room, Built-In Storage & Furniture!) ──
    showAttic && h(FinishedAttic, { showRoof, showVault: walking, autoCutaway: !walking && autoCutaway, showAtticBath, showAtticSwOffice, showAtticSwCloset, showAtticStorage, showFurniture, showClosetWardrobe, showClosetOffice, onOpenBathStudio }),

    // ── Exterior Shell (Foundation skirt yields automatically when real Basement is shown; Front steps stay on!) ──
    h(ExteriorShell, {
      showRoof,
      showFoundation: showMain && !showBasement,
      showSteps: showMain && (showRoof || !showBasement),
      showMainExterior: showMain,
      showAttic,
      showYard
    }),

    // ── Front & Back Yard, Fences, Driveway, Car Gate, Pergola, Rock Garden & Detached Garage ──
    showYard && h(PropertyYard, { fencePostColor, fenceSlatColor }),

    // ── Room Labels ──
    h(RoomLabels, { visible: showLabels, showMain, showAttic, showAtticBath, showAtticSwOffice, showAtticSwCloset, showAtticStorage, showBasement, showRoof, showClosetWardrobe, showClosetOffice }),

    // ── Studio Ground Grid ──
    h(Grid, {
      position: [0.0, showMain && (showRoof || !showBasement) ? HOUSE.gradeY - 0.46 : -0.52, 4.0],
      args: [180, 180],
      cellSize: 1,
      cellThickness: 0.55,
      cellColor: '#d3dce6',
      sectionSize: 5,
      sectionThickness: 1,
      sectionColor: '#b5c3d4',
      fadeDistance: 145,
      fadeStrength: 1.1
    })
  )
}
