import {
  React, ReactDOM, Canvas, BasementScene, cameras, plans, phasesFor, toneMapping, useThree, useFrame, THREE
} from './assets/scene.js'
import { HouseScene, houseCameras, houseLevels, FirstPersonWalkRig, FENCE_PALETTE, FRONT_DOOR_PALETTE } from './house.js?v=1'
import { BostonTerrier } from './dog.js?v=1'

const { createElement: h, useState, useRef, useEffect, useLayoutEffect } = React

// ─── Crisp Minimal Icons ──────────────────────────────────────────────────────
const paths = {
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  turnL: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  turnR: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  top: 'M12 3v11m0 0-4-4m4 4 4-4M5 20h14',
  reset: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-2',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
  check: 'm5 12 4.5 4.5L19 7',
  close: 'M6 6l12 12M6 18 18 6',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  bath: 'M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm2 0V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2',
  storage: 'M4 4h16v16H4zM4 10h16M4 15h16M10 7h4M10 12.5h4M10 17.5h4',
  hanger: 'M12 7.5a1.8 1.8 0 1 1 1.8 1.8c-.9.3-1.8.9-1.8 1.9M12 11.2 2.8 17.6c-.6.4-.3 1.4.4 1.4h17.6c.7 0 1-.9.4-1.4z',
  desk: 'M2 10h20M4 10v10M20 10v10M14 10v6h6M7 3.5h6v4.5H7zM10 8v2',
  furnish: 'M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M2 12a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v2h10v-2a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v5H2zM5 17v2M19 17v2',
  foam: 'M5 3h14v18H5zM9 7h.01M14 9h.01M10 13h.01M15 15h.01M9 18h.01',
  framing: 'M3 4h18M3 20h18M6 4v16M12 4v16M18 4v16',
  fiberglass: 'M4 4h16v16H4zM7 8c2-2 3 2 5 0s3 2 5 0M7 12c2-2 3 2 5 0s3 2 5 0M7 16c2-2 3 2 5 0s3 2 5 0',
  sheetrock: 'M4 4h16v16H4zM12 4v16M7.5 7.5h.01M16.5 7.5h.01M7.5 16.5h.01M16.5 16.5h.01',
  next: 'm6 6 6 6-6 6M13 6l6 6-6 6',
  play: 'M7 5v14l12-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  steps: 'M4 19h4v-4h4v-4h4V7h4',
  fence: 'M4 19V7l2-2 2 2v12M10 19V7l2-2 2 2v12M16 19V7l2-2 2 2v12M2 10h20M2 15h20',
  posts: 'M6 4h3v16H6zM15 4h3v16h-3zM4 4h7M13 4h7',
  slats: 'M3 6h18M3 10.5h18M3 15h18M3 19.5h18',
  door: 'M5 20h14M7 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M14 12.5h.01',
  driveway: 'M5 17h14M6 17v2M18 17v2M4 13l2-5h12l2 5v4H4zM7.5 13.5h.01M16.5 13.5h.01',
  yard: 'M12 20v-6M12 14c-3.5 0-6-2.2-6-5.2C6 6.2 8.7 4 12 4s6 2.2 6 4.8c0 3-2.5 5.2-6 5.2zM5 20h14',
  walk: 'M13.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM9.8 8.9 7 21M14.5 10.5 17 21M10 14l4.5-3.5-2.2-2.7-3.8 1.6-1.5 3.1M14.5 10.5l3.5 1.5'
}

function icon(name, size = 18, strokeWidth = 1.8) {
  const filled = name === 'play' || name === 'pause'
  return h('svg', {
    viewBox: '0 0 24 24', width: size, height: size, stroke: 'currentColor',
    strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
    fill: filled ? 'currentColor' : 'none'
  }, h('path', { d: paths[name] }))
}

// ─── URL State Bootstrap (preserves all legacy basement & house links) ────────
const query = new URLSearchParams(location.search)
const hasBasementParams = query.has('plan') || query.has('option') || query.has('step') || query.has('stage')
// Bare /basement (no params) lands on the enclosed-bedroom reno at stage 0 (existing basement), ready to press Play
const isBareLanding = !query.has('mode') && !query.has('level') && !hasBasementParams
const initialMode = query.get('mode') === 'basement' || (!query.has('mode') && (hasBasementParams || isBareLanding))
  ? 'basement' : 'house'

// Only the enclosed-bedroom plan (option 2) is built. Its build-up is split so the wall
// assembly goes up one layer at a time: pink foam on the concrete, framing, fiberglass, sheetrock.
const plan = 'option2'
const laterStageShort = { 4: 'Flooring', 5: 'Ceiling', 6: 'Lighting', 7: 'Bath', 8: 'Bedroom' }
const renoStages = [
  { short: 'Existing', title: 'Existing basement' },
  { short: 'Foam', title: 'Pink foam board', description: 'Pink rigid XPS foam boards glued straight onto the concrete walls, seams taped.' },
  { short: 'Framing', title: 'Framing', description: '2×4 walls framed in front of the foam: perimeter, laundry/bath and bedroom partitions.' },
  { short: 'Fiberglass', title: 'Fiberglass', description: 'Fiberglass batts in every stud bay: thermal on the exterior walls, sound control in the bedroom & bath partitions.' },
  { short: 'Sheetrock', title: 'Sheetrock', description: 'Sheetrock hung over the framing, bedroom door and stair railing.' },
  ...phasesFor(plan).filter(p => p.step >= 4).map(p => ({ short: laterStageShort[p.step] || p.shortLabel, title: p.title, description: p.description }))
]
const RENO_LAST = renoStages.length - 1
// The prebuilt scene's own step numbers: foam & fiberglass are extra sub-stages before its drywall step 3
const sceneStep = stage => Math.max(0, stage - 1)
const legacyStep = Number(query.get('step'))
const initialStep = query.has('stage') && Number(query.get('stage')) >= 0 && Number(query.get('stage')) <= RENO_LAST
  ? Number(query.get('stage'))
  : query.has('step') && legacyStep >= 0 && legacyStep <= 8
  ? (legacyStep === 0 ? 0 : legacyStep === 1 ? 2 : legacyStep === 2 ? 3 : legacyStep + 1)
  : (isBareLanding ? 0 : RENO_LAST)

const basementViews = cameras.map(view => {
  if (view.id === 'overview') return { ...view, position: [-21, 21.5, -13], target: [-1.3, 1.8, 0] }
  if (view.id === 'top-plan') return { ...view, position: [-1.3, 43, 0.1] }
  return view
})
const initialBasementView = basementViews.find(v => v.id === query.get('view')) || basementViews[0]

const CLOSET_VIEW_ID = 'house-attic-closet'
const closetView = houseCameras.find(v => v.id === CLOSET_VIEW_ID)
const atticView = houseCameras.find(v => v.id === 'house-attic')
const mainView = houseCameras.find(v => v.id === 'house-main')
const basementHouseView = houseCameras.find(v => v.id === 'house-basement')
const frontYardView = houseCameras.find(v => v.id === 'house-front')
const drivewayView = houseCameras.find(v => v.id === 'house-back')
const backyardView = houseCameras.find(v => v.id === 'house-backyard')
const pergolaView = houseCameras.find(v => v.id === 'house-pergola')
const levelDefaultView = {
  0: houseCameras[0],
  1: atticView,
  2: mainView,
  3: basementHouseView,
  4: houseCameras[0]
}

const initialHouseLevel = query.has('level') && Number(query.get('level')) >= 0 && Number(query.get('level')) < houseLevels.length
  ? Number(query.get('level')) : 0
const initialHouseView = houseCameras.find(v => v.id === query.get('view')) || levelDefaultView[initialHouseLevel] || houseCameras[0]

const basementLayerNames = [
  ['showCeiling', 'Ceiling'], ['autoCutawayWalls', 'Cutaway'],
  ['showMechanicals', 'Mechanicals'], ['showAppliances', 'Laundry'],
  ['lightsOn', 'Lights'], ['showDimensions', 'Dims']
]

const houseLayerNames = [
  ['showRoof', 'Roof'],
  ['autoCutawayWalls', 'Cutaway'],
  ['showAttic', 'Attic'],
  ['showAtticBath', 'Attic bath'],
  ['showAtticStorage', 'Storage'],
  ['showFurniture', 'Furnish'],
  ['showMain', 'Main'],
  ['showBasement', 'Basement'],
  ['showLabels', 'Labels'],
  ['showClosetWardrobe', 'Closet wardrobe'],
  ['showClosetOffice', 'Closet office'],
  ['showYard', 'Yard'],
  ['showAtticSwOffice', 'Attic office'],
  ['showAtticSwCloset', 'Attic walk-in']
]

const houseViewLabels = {
  'house-overview': 'Overview',
  'house-main': 'Main floor',
  'house-basement': 'Basement',
  'house-attic': 'Attic',
  'house-attic-closet': 'Attic closet',
  'house-plan': 'Plan',
  'house-front': 'Front yard',
  'house-back': 'Driveway',
  'house-backyard': 'Backyard',
  'house-pergola': 'Pergola',
  'house-living': 'Living',
  'house-kitchen': 'Kitchen',
  'house-attic-bath': 'Attic bath',
  'house-attic-storage': 'Storage',
  'house-hall-bath': 'Stairs'
}

const houseLevelShort = ['Exterior', 'Attic', 'Main', 'Basement', 'Dollhouse']

const houseExtraKeys = ['showAtticBath', 'showAtticSwOffice', 'showAtticSwCloset', 'showAtticStorage', 'showFurniture', 'showLabels', 'showClosetWardrobe', 'showClosetOffice']
function layersForHouseLevel(levelIdx, prev = {}, overrides = {}) {
  const extras = Object.fromEntries(houseExtraKeys.map(k => [k, Boolean(overrides[k] ?? prev[k])]))
  const showYard = overrides.showYard !== undefined ? Boolean(overrides.showYard) : levelIdx === 0
  if (levelIdx === 0) return { showRoof: true, autoCutawayWalls: false, showAttic: true, showMain: true, showBasement: false, showYard, ...extras }
  if (levelIdx === 1) return { showRoof: false, autoCutawayWalls: true, showAttic: true, showMain: true, showBasement: true, showYard, ...extras }
  if (levelIdx === 2) return { showRoof: false, autoCutawayWalls: true, showAttic: false, showMain: true, showBasement: true, showYard, ...extras }
  if (levelIdx === 3) return { showRoof: false, autoCutawayWalls: true, showAttic: false, showMain: false, showBasement: true, showYard, ...extras }
  return { showRoof: false, autoCutawayWalls: true, showAttic: true, showMain: true, showBasement: true, showYard, ...extras }
}

function readPose(fallback, maxDist = 52.01) {
  const parts = query.get('pose')?.split(',')
  if (parts?.length !== 6 || parts.some(x => !x || !Number.isFinite(+x) || Math.abs(+x) > 1000)) return fallback
  const position = parts.slice(0, 3).map(Number)
  const target = parts.slice(3).map(Number)
  const distance = Math.hypot(...position.map((x, i) => x - target[i]))
  return distance >= 1.1 && distance <= maxDist ? { ...fallback, position, target } : fallback
}
const initialBasementPose = initialMode === 'basement' ? readPose(initialBasementView, 52.01) : initialBasementView
const initialHousePose = initialMode === 'house' ? readPose(initialHouseView, 135.01) : initialHouseView

function defaultCeiling(view, stage) {
  const step = sceneStep(stage)
  return !view.preferCeilingHidden || step === 5 || step === 6
}

// ─── Basement Camera Bridge (Bounded Floor Navigation, Smooth Zoom/Turn & Pose) ─
const BASEMENT_BOUNDS = { x: [-11, 9], y: [0.0, 7.6], z: [-15, 15], minCamY: 1.2, minDistance: 1.4, maxDistance: 56 }

function BasementCameraBridge({ view, walkMode, walkReset, apiRef, poseRef }) {
  const { camera, size, controls } = useThree()
  const nudgePos = useRef(new THREE.Vector3())
  const nudgeTarget = useRef(new THREE.Vector3())
  const nudging = useRef(false)
  const nudgeElapsed = useRef(0)
  const internalStart = useRef(false)
  const prevWalk = useRef(false)

  useLayoutEffect(() => {
    if (walkMode) return
    const width = view.id === 'overview' ? 1.15 : 0.75
    const scale = view.preferCeilingHidden ? Math.max(1, width * size.height / size.width) : 1
    camera.fov = Math.min(68, Math.atan(Math.tan(26 * Math.PI / 180) * scale) * 360 / Math.PI)
    camera.updateProjectionMatrix()
  }, [camera, size, view, walkMode])

  useEffect(() => {
    if (!controls) return
    if (walkMode) {
      prevWalk.current = true
      nudging.current = false
      internalStart.current = true
      controls.dispatchEvent({ type: 'start' })
      internalStart.current = false
      controls.enabled = false
      return
    }
    if (prevWalk.current) {
      prevWalk.current = false
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
      controls.target.copy(camera.position).addScaledVector(lookDir, 6)
      controls.enabled = true
      controls.update()
    }
    controls.screenSpacePanning = false
    controls.minDistance = BASEMENT_BOUNDS.minDistance
    controls.maxDistance = BASEMENT_BOUNDS.maxDistance
    controls.maxPolarAngle = Math.PI * 0.56
    controls.rotateSpeed = 0.78
    controls.zoomSpeed = 0.9
    controls.panSpeed = 0.85
    controls.dampingFactor = 0.08

    const onStart = () => {
      if (internalStart.current) return
      nudging.current = false
      controls.enableDamping = true
    }
    controls.addEventListener('start', onStart)
    return () => controls.removeEventListener('start', onStart)
  }, [controls, camera, walkMode])

  useEffect(() => {
    if (walkMode) return
    poseRef.current = () => controls && [...camera.position.toArray(), ...controls.target.toArray()]
    apiRef.current = {
      zoom(factor) {
        if (!controls) return
        // Cancel BasementScene's internal preset lerp cleanly before nudging
        internalStart.current = true
        controls.dispatchEvent({ type: 'start' })
        internalStart.current = false
        const baseTarget = nudging.current ? nudgeTarget.current.clone() : controls.target.clone()
        const basePos = nudging.current ? nudgePos.current.clone() : camera.position.clone()
        const offset = basePos.sub(baseTarget)
        offset.setLength(Math.max(BASEMENT_BOUNDS.minDistance, Math.min(BASEMENT_BOUNDS.maxDistance, offset.length() * factor)))
        nudgeTarget.current.copy(baseTarget)
        nudgePos.current.copy(baseTarget).add(offset)
        if (nudgePos.current.y < BASEMENT_BOUNDS.minCamY) nudgePos.current.y = BASEMENT_BOUNDS.minCamY
        nudgeElapsed.current = 0
        nudging.current = true
        controls.enableDamping = false
      },
      turn(dir) {
        if (!controls) return
        internalStart.current = true
        controls.dispatchEvent({ type: 'start' })
        internalStart.current = false
        const baseTarget = nudging.current ? nudgeTarget.current.clone() : controls.target.clone()
        const basePos = nudging.current ? nudgePos.current.clone() : camera.position.clone()
        const angle = dir * (Math.PI / 6)
        const offset = basePos.sub(baseTarget)
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const nx = offset.x * cos - offset.z * sin
        const nz = offset.x * sin + offset.z * cos
        offset.x = nx
        offset.z = nz
        nudgeTarget.current.copy(baseTarget)
        nudgePos.current.copy(baseTarget).add(offset)
        if (nudgePos.current.y < BASEMENT_BOUNDS.minCamY) nudgePos.current.y = BASEMENT_BOUNDS.minCamY
        nudgeElapsed.current = 0
        nudging.current = true
        controls.enableDamping = false
      }
    }
  }, [camera, controls, apiRef, poseRef, walkMode])

  useFrame((_, delta) => {
    if (!controls || walkMode) return
    const dt = Math.min(delta, 0.05)
    if (nudging.current) {
      const k = 1 - Math.exp(-11.0 * dt)
      nudgeElapsed.current += dt
      camera.position.lerp(nudgePos.current, k)
      controls.target.lerp(nudgeTarget.current, k)
      controls.update()
      if (camera.position.distanceTo(nudgePos.current) < 0.04 || nudgeElapsed.current > 0.65) {
        camera.position.copy(nudgePos.current)
        controls.target.copy(nudgeTarget.current)
        controls.enableDamping = true
        controls.update()
        nudging.current = false
      }
      return
    }
    const ox = controls.target.x
    const oy = controls.target.y
    const oz = controls.target.z
    const cx = Math.max(BASEMENT_BOUNDS.x[0], Math.min(BASEMENT_BOUNDS.x[1], ox))
    const cy = Math.max(BASEMENT_BOUNDS.y[0], Math.min(BASEMENT_BOUNDS.y[1], oy))
    const cz = Math.max(BASEMENT_BOUNDS.z[0], Math.min(BASEMENT_BOUNDS.z[1], oz))
    if (cx !== ox || cy !== oy || cz !== oz) {
      controls.target.set(cx, cy, cz)
      camera.position.x += cx - ox
      camera.position.y += cy - oy
      camera.position.z += cz - oz
    }
    if (camera.position.y < BASEMENT_BOUNDS.minCamY) {
      camera.position.y = BASEMENT_BOUNDS.minCamY
      camera.lookAt(controls.target)
    }
  })

  return h(FirstPersonWalkRig, {
    active: Boolean(walkMode),
    areaKey: 'basementReno',
    resetTrigger: walkReset,
    controls,
    apiRef,
    poseRef
  })
}

// ─── Immersive Full-Screen Overlay Studio ─────────────────────────────────────
function Studio() {
  const [mode, setMode] = useState(initialMode)

  // Basement Renovation state
  const [step, setStep] = useState(initialStep)
  const [bView, setBView] = useState(initialBasementView)
  const [bLayers, setBLayers] = useState(() => {
    const bits = initialMode === 'basement' ? query.get('layers') : null
    if (/^[01]{6}$/.test(bits)) {
      return Object.fromEntries(basementLayerNames.map(([key], i) => [key, bits[i] === '1']))
    }
    return {
      autoCutawayWalls: true, showMechanicals: true, showAppliances: true,
      lightsOn: true, showDimensions: false, showCeiling: defaultCeiling(initialBasementView, initialStep)
    }
  })

  // Whole House state
  const [houseLevel, setHouseLevel] = useState(initialHouseLevel)
  const [hView, setHView] = useState(initialHouseView)
  const [hLayers, setHLayers] = useState(() => {
    const bits = initialMode === 'house' ? query.get('layers') : null
    if (/^[01]{14}$/.test(bits)) {
      return Object.fromEntries(houseLayerNames.map(([key], i) => [key, bits[i] === '1']))
    }
    if (/^[01]{12}$/.test(bits)) {
      return { showAtticSwOffice: false, showAtticSwCloset: false, ...Object.fromEntries(houseLayerNames.slice(0, 12).map(([key], i) => [key, bits[i] === '1'])) }
    }
    if (/^[01]{9}([01]{2})?$/.test(bits)) {
      return { showYard: initialHouseLevel === 0, showAtticSwOffice: false, showAtticSwCloset: false, ...Object.fromEntries(houseLayerNames.slice(0, bits.length).map(([key], i) => [key, bits[i] === '1'])) }
    }
    if (/^[01]{8}$/.test(bits)) {
      const legacy8 = ['showRoof', 'autoCutawayWalls', 'showAttic', 'showAtticBath', 'showAtticStorage', 'showMain', 'showBasement', 'showLabels']
      return { showFurniture: false, showClosetWardrobe: false, showClosetOffice: false, showYard: initialHouseLevel === 0, showAtticSwOffice: false, showAtticSwCloset: false, ...Object.fromEntries(legacy8.map((key, i) => [key, bits[i] === '1'])) }
    }
    if (/^[01]{7}$/.test(bits)) {
      const legacy7 = ['showRoof', 'autoCutawayWalls', 'showAttic', 'showAtticBath', 'showMain', 'showBasement', 'showLabels']
      return { showAtticStorage: false, showFurniture: false, showClosetWardrobe: false, showClosetOffice: false, showYard: initialHouseLevel === 0, showAtticSwOffice: false, showAtticSwCloset: false, ...Object.fromEntries(legacy7.map((key, i) => [key, bits[i] === '1'])) }
    }
    if (/^[01]{6}$/.test(bits)) {
      const legacy = ['showRoof', 'autoCutawayWalls', 'showAttic', 'showMain', 'showBasement', 'showLabels']
      return { showAtticBath: false, showAtticStorage: false, showFurniture: false, showClosetWardrobe: false, showClosetOffice: false, showYard: initialHouseLevel === 0, showAtticSwOffice: false, showAtticSwCloset: false, ...Object.fromEntries(legacy.map((key, i) => [key, bits[i] === '1'])) }
    }
    return layersForHouseLevel(initialHouseLevel)
  })

  // Exterior finish state (Front Yard Fence Posts & Slats + Front Door color)
  const [fencePostColor, setFencePostColor] = useState(() => FENCE_PALETTE.some(f => f.id === query.get('fpost')) ? query.get('fpost') : 'cedar')
  const [fenceSlatColor, setFenceSlatColor] = useState(() => FENCE_PALETTE.some(f => f.id === query.get('fslat')) ? query.get('fslat') : 'cedar')
  const [frontDoorColor, setFrontDoorColor] = useState(() => FRONT_DOOR_PALETTE.some(f => f.id === query.get('fdoor')) ? query.get('fdoor') : 'coral')

  // Dock inline tray state: null | 'views' | 'layers' | 'stages' | 'fencePosts' | 'fenceSlats' | 'frontDoor'
  const [openTray, setOpenTray] = useState(null)
  const [playing, play] = useState(false)
  const [animation, replay] = useState(0)
  const [transition, reset] = useState(0)
  const [walkMode, setWalkMode] = useState(false)
  const [walkReset, resetWalk] = useState(0)
  const [copied, setCopied] = useState(false)
  const [bathStudio, setBathStudio] = useState(false)

  const poseRef = useRef(null)
  const apiRef = useRef(null)

  const isHouse = mode === 'house'
  const view = isHouse ? hView : bView
  const layers = isHouse ? hLayers : bLayers
  const last = isHouse ? houseLevels.length - 1 : RENO_LAST
  const activeIdx = isHouse ? houseLevel : step

  const inCloset = isHouse && (hView.id === CLOSET_VIEW_ID || hView.navArea === 'closet') && hLayers.showAttic && !hLayers.showRoof
  const inBackyard = isHouse && houseLevel === 0 && hLayers.showRoof && (hView.id === 'house-backyard' || hView.id === 'house-pergola')
  const onExterior = isHouse && houseLevel === 0 && hLayers.showRoof && !inBackyard
  const onAttic = !inCloset && isHouse && (houseLevel === 1 || (hLayers.showAttic && !hLayers.showRoof))
  const onMain = isHouse && (houseLevel === 2 || (!hLayers.showRoof && !hLayers.showAttic && hLayers.showMain))
  const onBasement = !isHouse || houseLevel === 3 || (hLayers.showBasement && !hLayers.showMain)
  const canWalk = inBackyard || onMain || onBasement || onAttic || inCloset
  const walkArea = !isHouse ? 'basementReno'
    : inCloset ? 'closet'
    : inBackyard ? 'backyard'
    : onAttic ? 'attic'
    : onMain ? 'main'
    : onBasement ? 'basement'
    : 'exterior'
  const levelNavArea = inCloset ? 'closet'
    : houseLevel === 0 ? 'exterior'
    : houseLevel === 1 ? 'attic'
    : houseLevel === 2 ? 'main'
    : houseLevel === 3 ? 'basement'
    : 'dollhouse'
  const activeNavArea = hView.navArea || levelNavArea
  const dogArea = !isHouse ? (step < 2 ? 'basementOpen' : 'basementReno')
    : walkArea === 'exterior' && hView.id === 'house-back' ? 'driveway'
    : walkArea
  const atticExtras = [
    hLayers.showAtticBath && 'Bath',
    hLayers.showAtticBath && hLayers.showAtticSwOffice && 'Office',
    hLayers.showAtticBath && hLayers.showAtticSwCloset && 'Walk-in',
    hLayers.showAtticStorage && 'Storage',
    hLayers.showFurniture && 'Furnished'
  ].filter(Boolean)
  const baseContextLabel = isHouse
    ? (inCloset
      ? 'Attic closet' + (hLayers.showClosetWardrobe ? ' · Wardrobe' : hLayers.showClosetOffice ? ' · Office' : '')
      : inBackyard
      ? 'Backyard'
      : onAttic && atticExtras.length
      ? 'Attic · ' + atticExtras.join(' + ')
      : (onMain && hLayers.showFurniture ? 'Main · Furnished' : houseLevelShort[houseLevel]))
    : ('Basement reno · ' + renoStages[step].short)
  const contextLabel = walkMode ? baseContextLabel + ' · Walkthrough' : baseContextLabel

  function toggleWalk() {
    play(false)
    setOpenTray(null)
    if (walkMode) {
      setWalkMode(false)
      reset(v => v + 1)
    } else {
      setWalkMode(true)
      resetWalk(v => v + 1)
    }
  }

  function goBackyard() {
    play(false)
    setOpenTray(null)
    setWalkMode(false)
    setMode('house')
    setHouseLevel(0)
    setHLayers(prev => layersForHouseLevel(0, prev, { showYard: true }))
    setHView(backyardView)
    reset(v => v + 1)
  }

  function goCloset() {
    play(false)
    setOpenTray(null)
    setWalkMode(false)
    setMode('house')
    setHouseLevel(1)
    setHLayers(prev => layersForHouseLevel(1, prev))
    setHView(closetView)
    reset(v => v + 1)
  }

  function chooseFloor(idx) {
    play(false)
    setOpenTray(null)
    setWalkMode(false)
    // Clicking Basement while already in Basement renovation mode smoothly recenters the reno view
    if (idx === 3 && !isHouse) {
      setBView(basementViews[0])
      setBLayers(v => ({ ...v, showCeiling: defaultCeiling(basementViews[0], step) }))
      reset(v => v + 1)
      return
    }
    const targetView = levelDefaultView[idx] || houseCameras[0]
    setMode('house')
    setHouseLevel(idx)
    setHLayers(prev => layersForHouseLevel(idx, prev))
    setHView(targetView)
    reset(v => v + 1)
  }

  // Jump the enclosed-bedroom reno to a build stage (entering the reno view from the house if needed);
  // pressing the stage you are on replays its animation
  function goStage(target, autoplay = false) {
    setOpenTray(null)
    if (isHouse) {
      play(autoplay && target < RENO_LAST)
      setMode('basement')
      setStep(target)
      setBLayers(v => ({ ...v, showCeiling: defaultCeiling(bView, target) }))
      replay(v => v + 1)
      reset(v => v + 1)
      return
    }
    chooseStep(target, autoplay)
  }

  function chooseHouseLevel(next, autoplay = false) {
    play(autoplay && next < houseLevels.length - 1)
    setHouseLevel(next)
    setHLayers(prev => layersForHouseLevel(next, prev))
    setHView(levelDefaultView[next] || houseCameras[0])
    reset(v => v + 1)
  }

  function chooseStep(next, autoplay = false) {
    if (isHouse) { chooseHouseLevel(next, autoplay); return }
    play(autoplay && next < last)
    setStep(next)
    replay(v => v + 1)
    if (next !== step) setBLayers(v => ({ ...v, showCeiling: defaultCeiling(bView, next) }))
  }

  function togglePlay() {
    if (playing) play(false)
    else if (isHouse && onBasement) goStage(1, true)
    else if (activeIdx === last) chooseStep(0, true)
    else chooseStep(activeIdx + 1, true)
  }

  function selectView(next) {
    setWalkMode(false)
    if (next.id === CLOSET_VIEW_ID) { goCloset(); return }
    if (isHouse) {
      setHView(next)
      const needsLevelSwitch = next.suggestLevel !== undefined && (houseLevel !== next.suggestLevel || next.suggestAtticBath || next.suggestAtticStorage)
      if (needsLevelSwitch) {
        setHouseLevel(next.suggestLevel)
        setHLayers(prev => layersForHouseLevel(next.suggestLevel, prev, {
          showAtticBath: next.suggestAtticBath || undefined,
          showAtticStorage: next.suggestAtticStorage || undefined
        }))
      } else if (next.suggestAtticBath || next.suggestAtticStorage) {
        setHLayers(prev => ({
          ...prev,
          showAtticBath: next.suggestAtticBath ? true : prev.showAtticBath,
          showAtticStorage: next.suggestAtticStorage ? true : prev.showAtticStorage
        }))
      }
      if (['house-front', 'house-back', 'house-backyard', 'house-pergola'].includes(next.id) && (!hLayers.showRoof || !hLayers.showYard)) {
        setHouseLevel(0)
        setHLayers(prev => layersForHouseLevel(0, prev, { showYard: true }))
      }
      reset(v => v + 1)
    } else {
      setBView(next)
      reset(v => v + 1)
      setBLayers(v => ({ ...v, showCeiling: defaultCeiling(next, step) }))
    }
    setOpenTray(null)
  }

  function toggleTopView() {
    setWalkMode(false)
    if (!isHouse) {
      const planView = basementViews.find(v => v.id === 'top-plan')
      selectView(bView.id === planView.id ? basementViews[0] : planView)
      return
    }
    if (hView.topDown) {
      const returnView = inCloset ? closetView : (levelDefaultView[houseLevel] || houseCameras[0])
      setHView(returnView)
      reset(v => v + 1)
      return
    }
    const planForArea = inCloset
      ? { id: 'house-plan-closet', name: 'Closet plan', position: [19.6, 33, 3.05], target: [19.6, 18.5, 3.0], fov: 50, topDown: true, outside: false, navArea: 'closet' }
      : houseLevel === 1
      ? { id: 'house-plan', name: 'Attic plan', position: [8.0, 56, 0.1], target: [8.0, 19.0, 0.0], fov: 52, topDown: true, outside: false, navArea: 'attic' }
      : houseLevel === 2
      ? { id: 'house-plan', name: 'Main plan', position: [8.0, 54, 0.1], target: [8.0, 10.0, 0.0], fov: 52, topDown: true, outside: false, navArea: 'main' }
      : houseLevel === 3
      ? { id: 'house-plan', name: 'Basement plan', position: [5.5, 48, 0.5], target: [5.5, 2.5, 0.5], fov: 52, topDown: true, outside: false, navArea: 'basement' }
      : houseCameras.find(v => v.id === 'house-plan')
    setHView(planForArea)
    reset(v => v + 1)
  }

  function toggleLayer(key) {
    if (isHouse && (key === 'showClosetWardrobe' || key === 'showClosetOffice')) {
      // The two closet layouts share the same floor space: picking one clears the other
      const other = key === 'showClosetWardrobe' ? 'showClosetOffice' : 'showClosetWardrobe'
      setHLayers(v => ({ ...v, [key]: !v[key], [other]: false }))
    } else if (isHouse && (key === 'showAtticSwOffice' || key === 'showAtticSwCloset')) {
      // Closed SW office & closed walk-in closet share the SW attic alcove next to the new bath
      const other = key === 'showAtticSwOffice' ? 'showAtticSwCloset' : 'showAtticSwOffice'
      setHLayers(v => {
        const nextVal = !v[key]
        return { ...v, showAtticBath: nextVal ? true : v.showAtticBath, [key]: nextVal, [other]: false }
      })
    } else if (isHouse && key === 'showAtticBath') {
      setHLayers(v => {
        const nextBath = !v.showAtticBath
        return nextBath
          ? { ...v, showAtticBath: true }
          : { ...v, showAtticBath: false, showAtticSwOffice: false, showAtticSwCloset: false }
      })
    } else if (isHouse) setHLayers(v => ({ ...v, [key]: !v[key] }))
    else setBLayers(v => ({ ...v, [key]: !v[key] }))
  }

  function toggleTray(key) {
    setOpenTray(curr => curr === key ? null : key)
  }

  function handleTrayWheel(e) {
    const el = e.currentTarget
    if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY
    }
  }

  function openBathStudio() {
    play(false)
    setOpenTray(null)
    setBathStudio(true)
  }

  // Keys pressed inside the bath frame never reach this page; Escape there closes its own library first
  function handleBathFrameLoad(e) {
    const win = e.currentTarget.contentWindow
    // Keep the page's own top-right buttons clear of the exit button
    const style = win.document.createElement('style')
    style.textContent = '#viewbar { padding-right: 48px }'
    win.document.head.append(style)
    win.addEventListener('keydown', ev => {
      const library = win.document.getElementById('libOverlay')
      if (ev.key === 'Escape' && (!library || library.hidden)) setBathStudio(false)
    }, true)
  }

  async function share() {
    const url = new URL(location.href)
    url.searchParams.set('mode', mode)
    url.searchParams.set('view', view.id)
    if (isHouse) {
      url.searchParams.set('level', houseLevel)
      url.searchParams.delete('plan')
      url.searchParams.delete('step')
      url.searchParams.delete('stage')
      url.searchParams.set('layers', houseLayerNames.map(([key]) => Number(hLayers[key])).join(''))
      if (fencePostColor !== 'cedar') url.searchParams.set('fpost', fencePostColor); else url.searchParams.delete('fpost')
      if (fenceSlatColor !== 'cedar') url.searchParams.set('fslat', fenceSlatColor); else url.searchParams.delete('fslat')
      if (frontDoorColor !== 'coral') url.searchParams.set('fdoor', frontDoorColor); else url.searchParams.delete('fdoor')
    } else {
      url.searchParams.delete('plan')
      url.searchParams.delete('step')
      url.searchParams.set('stage', step)
      url.searchParams.delete('level')
      url.searchParams.set('layers', basementLayerNames.map(([key]) => Number(bLayers[key])).join(''))
    }
    const orbit = poseRef.current?.()
    if (orbit) url.searchParams.set('pose', orbit.map(n => +n.toFixed(4)).join(','))
    else url.searchParams.delete('pose')
    try {
      await navigator.clipboard.writeText(url.href)
      setCopied(true)
    } catch { window.prompt('Copy link', url.href) }
  }

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => chooseStep(activeIdx + 1, true), 3600)
    return () => clearTimeout(timer)
  }, [activeIdx, playing, view, mode])

  useEffect(() => {
    function onKey(e) {
      if (bathStudio) {
        if (e.key === 'Escape') setBathStudio(false)
        return
      }
      if (e.key === 'Escape' && walkMode) {
        setWalkMode(false)
        reset(v => v + 1)
        return
      }
      if (e.key === 'Escape' && openTray) { setOpenTray(null); return }
      if (walkMode) return
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('select,input,textarea')) return
      if (e.key === 'ArrowRight' && activeIdx < last) chooseStep(activeIdx + 1)
      else if (e.key === 'ArrowLeft' && activeIdx > 0) chooseStep(activeIdx - 1)
      else if (e.key === ' ' && !e.target.closest('button')) togglePlay()
      else return
      e.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const activeLayerList = isHouse ? houseLayerNames : basementLayerNames
  const activeViewList = isHouse
    ? houseCameras.map(v => ({ view: v, label: houseViewLabels[v.id] || v.name }))
    : basementViews.filter(v => !v.photoRef).map(v => ({
      view: v,
      label: v.id === 'overview' ? 'Overview' : v.id === 'top-plan' ? 'Plan' : v.name
    }))

  const isTopView = Boolean(view.topDown) || view.id === 'house-plan' || view.id === 'top-plan'

  return h('div', { className: 'studio' },
    // ── 100% Full-Screen 3D Canvas ──
    h('main', { className: 'stage', 'aria-label': isHouse ? '3D house view' : '3D basement renovation view' },
      h(Canvas, {
        shadows: true, dpr: [1, 1.75],
        frameloop: bathStudio ? 'never' : 'always', // pause the house while the bath studio covers it
        camera: {
          position: (isHouse ? initialHousePose : initialBasementPose).position,
          fov: 52, near: 0.25, far: 320
        },
        gl: { antialias: true, toneMapping, toneMappingExposure: 1.06 }
      },
        isHouse
          ? h(HouseScene, {
            layers: hLayers,
            activePreset: transition ? hView : initialHousePose,
            transitionTrigger: walkMode ? walkReset : transition,
            navArea: activeNavArea,
            walkMode,
            walkArea,
            apiRef,
            poseRef,
            fencePostColor,
            fenceSlatColor,
            frontDoorColor,
            onOpenBathStudio: openBathStudio
          })
          : null,
        // Little Boston terrier trotting around whichever area is in view
        h(BostonTerrier, { area: dogArea }),
        isHouse ? null
          : h(React.Fragment, null,
            h(BasementScene, {
              layers: walkMode ? { ...bLayers, autoCutawayWalls: false, showCeiling: true } : bLayers,
              activePreset: transition ? bView : initialBasementPose,
              transitionTrigger: transition,
              renovationStep: sceneStep(step),
              buildStage: step,
              replayCounter: animation,
              framingOption: plan
            }),
            h(BasementCameraBridge, { view: bView, walkMode, walkReset, apiRef, poseRef })))),

    // ── Bathroom Studio: the bath page over the house, opened from the attic bath mirror ──
    bathStudio && h('section', { className: 'bath-studio', role: 'dialog', 'aria-modal': true, 'aria-label': 'Bathroom studio' },
      h('iframe', { src: '/basement/bath/', title: 'Bathroom blueprint', onLoad: handleBathFrameLoad }),
      h('button', {
        type: 'button', className: 'round-btn round-btn--sm bath-studio-exit', autoFocus: true,
        title: 'Exit bathroom studio', 'aria-label': 'Exit bathroom studio',
        onClick: () => setBathStudio(false)
      }, icon('close', 18))),

    // ── Top-Left Subtle Identity & Share (ultra-minimal, zero clutter!) ──
    h('aside', { className: 'hud-top-left', 'aria-label': 'Navigation' },
      h('div', { className: 'hud-pill title-pill' },
        h('span', { className: 'brand-dot', 'aria-hidden': true }),
        h('h1', null, '3425 NE 47th'),
        h('span', { className: 'context-tag' }, contextLabel)),

      h('button', {
        type: 'button', className: 'round-btn round-btn--sm',
        title: copied ? 'Link copied' : 'Copy link',
        'aria-label': copied ? 'Link copied' : 'Copy link',
        onClick: share
      }, icon(copied ? 'check' : 'link', 16)),

      copied && h('span', { className: 'hud-pill copied-badge' }, 'Copied'),
      walkMode && h('div', { className: 'hud-pill walk-hint', role: 'status' },
        h('span', null, '↑↓ Walk · ←→ Turn · Drag to look'),
        h('button', { type: 'button', className: 'walk-exit-btn', onClick: toggleWalk }, 'Exit'))),

    // ── Right Vertical Column: Round Icon-Only Camera Controls (Palm Harbor style) ──
    h('aside', { className: 'hud-right', 'aria-label': 'Camera controls' },
      h('button', {
        type: 'button', className: 'round-btn', title: 'Zoom in', 'aria-label': 'Zoom in',
        onClick: () => apiRef.current?.zoom(1 / 1.22)
      }, icon('plus', 18)),
      h('button', {
        type: 'button', className: 'round-btn', title: 'Zoom out', 'aria-label': 'Zoom out',
        onClick: () => apiRef.current?.zoom(1.22)
      }, icon('minus', 18)),
      h('button', {
        type: 'button', className: 'round-btn', title: 'Turn left', 'aria-label': 'Turn left',
        onClick: () => apiRef.current?.turn(1)
      }, icon('turnL', 17)),
      h('button', {
        type: 'button', className: 'round-btn', title: 'Turn right', 'aria-label': 'Turn right',
        onClick: () => apiRef.current?.turn(-1)
      }, icon('turnR', 17)),
      h('button', {
        type: 'button', className: 'round-btn', title: isTopView ? '3D view' : 'Top plan',
        'aria-label': isTopView ? '3D view' : 'Top plan', 'aria-pressed': isTopView,
        onClick: toggleTopView
      }, icon('top', 17)),
      h('button', {
        type: 'button', className: 'round-btn', title: walkMode ? 'Reset walkthrough' : 'Reset view', 'aria-label': 'Reset view',
        onClick: () => walkMode ? resetWalk(v => v + 1) : reset(v => v + 1)
      }, icon('reset', 17))),

    // ── Bottom Centered Floating Dock (Unified Floors + Contextual Walkthrough, Yard, Attic & Basement Reno) ──
    h('nav', { className: 'hud-bottom', 'aria-label': 'Controls' },
      // Floating horizontal color palette bar directly above the dock (shows ALL swatches at once with zero clipping!)
      onExterior && (openTray === 'fencePosts' || openTray === 'fenceSlats' || openTray === 'frontDoor') && (() => {
        const isDoor = openTray === 'frontDoor'
        const isPosts = openTray === 'fencePosts'
        const palette = isDoor ? FRONT_DOOR_PALETTE : FENCE_PALETTE
        const current = isDoor ? frontDoorColor : isPosts ? fencePostColor : fenceSlatColor
        const setVal = isDoor ? setFrontDoorColor : isPosts ? setFencePostColor : setFenceSlatColor
        const title = isDoor ? 'Front door' : isPosts ? 'Fence poles' : 'Fence slats'
        return h('div', { className: 'color-palette-bar', role: 'region', 'aria-label': title + ' color palette' },
          h('span', { className: 'palette-title' }, title),
          h('div', { className: 'dock-tray', onWheel: handleTrayWheel },
            palette.map(opt => {
              const active = current === opt.id
              return h('button', {
                key: opt.id, type: 'button', className: 'tray-pill swatch-pill', 'aria-pressed': active,
                title: title + ': ' + opt.label,
                onClick: () => setVal(opt.id)
              },
                h('span', { className: 'swatch-dot', style: { background: opt.swatch }, 'aria-hidden': true }),
                opt.label)
            })),
          h('button', {
            type: 'button', className: 'tray-close', title: 'Close', 'aria-label': 'Close color palette',
            onClick: () => setOpenTray(null)
          }, icon('close', 14)))
      })(),

      h('div', { className: 'dock' + (openTray && !['fencePosts', 'fenceSlats', 'frontDoor'].includes(openTray) ? ' dock--expanded' : '') },
        // Always-available 1-click area switcher
        h('div', { className: 'floor-pills', role: 'group', 'aria-label': 'Floors' },
          [['Exterior', 0], ['Backyard', 'backyard'], ['Main', 2], ['Basement', 3], ['Attic', 1], ['Attic closet', 'closet']].map(([lbl, idx]) =>
            h('button', {
              key: lbl, type: 'button',
              'aria-pressed': idx === 'closet' ? inCloset
                : idx === 'backyard' ? inBackyard
                : isHouse ? houseLevel === idx && !inCloset && !(idx === 0 && inBackyard)
                : idx === 3,
              onClick: () => idx === 'closet' ? goCloset() : idx === 'backyard' ? goBackyard() : chooseFloor(idx)
            }, lbl))),

        h('span', { className: 'dock-sep', 'aria-hidden': true }),

        // Round dock trigger buttons with crisp 1-word labels underneath
        h('div', { className: 'dock-triggers' },
          // First-Person Walkthrough button (available in Backyard, Main, Basement, Attic & Attic closet!)
          canWalk && h('div', { className: 'dock-item' },
            h('button', {
              type: 'button', className: 'dock-btn dock-btn--feature walk-toggle',
              'aria-pressed': walkMode,
              title: walkMode ? 'Exit first-person walkthrough (Esc)' : 'First-person walkthrough (use arrow keys)',
              'aria-label': walkMode ? 'Exit walkthrough' : 'Walkthrough',
              onClick: toggleWalk
            }, icon('walk', 18)),
            h('span', { className: 'dock-label', 'aria-hidden': true }, walkMode ? 'Exit walk' : 'Walkthrough')),

          // Contextual Backyard close-up shortcut
          inBackyard && h('div', { className: 'dock-item' },
            h('button', {
              type: 'button', className: 'dock-btn dock-btn--feature',
              'aria-pressed': hView.id === 'house-pergola',
              title: 'Pergola & rock garden close-up',
              'aria-label': 'Pergola & garden',
              onClick: () => selectView(pergolaView)
            }, icon('yard', 18)),
            h('span', { className: 'dock-label', 'aria-hidden': true }, 'Pergola')),

          // Contextual Exterior quick views + Front Yard Fence (Posts & Slats) & Front Door color customizers!
          onExterior && h(React.Fragment, null,
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--feature',
                'aria-pressed': hView.id === 'house-front',
                title: 'Front yard, cedar fence & walkway',
                'aria-label': 'Front yard',
                onClick: () => selectView(frontYardView)
              }, icon('fence', 18)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Front')),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--feature',
                'aria-pressed': hView.id === 'house-back',
                title: 'Driveway & car gate',
                'aria-label': 'Driveway & gate',
                onClick: () => selectView(drivewayView)
              }, icon('driveway', 18)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Driveway')),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--color posts-color-btn',
                'aria-expanded': openTray === 'fencePosts',
                title: 'Front fence pole color',
                'aria-label': 'Fence poles color',
                onClick: () => toggleTray('fencePosts')
              },
                icon('posts', 17),
                h('span', { className: 'btn-swatch', style: { background: (FENCE_PALETTE.find(f => f.id === fencePostColor) || FENCE_PALETTE[0]).swatch }, 'aria-hidden': true })),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Poles')),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--color slats-color-btn',
                'aria-expanded': openTray === 'fenceSlats',
                title: 'Front fence horizontal wood slats color',
                'aria-label': 'Fence slats color',
                onClick: () => toggleTray('fenceSlats')
              },
                icon('slats', 17),
                h('span', { className: 'btn-swatch', style: { background: (FENCE_PALETTE.find(f => f.id === fenceSlatColor) || FENCE_PALETTE[0]).swatch }, 'aria-hidden': true })),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Fence')),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--color door-color-btn',
                'aria-expanded': openTray === 'frontDoor',
                title: 'Front door color',
                'aria-label': 'Front door color',
                onClick: () => toggleTray('frontDoor')
              },
                icon('door', 17),
                h('span', { className: 'btn-swatch', style: { background: (FRONT_DOOR_PALETTE.find(f => f.id === frontDoorColor) || FRONT_DOOR_PALETTE[0]).swatch }, 'aria-hidden': true })),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Door'))),

          // Contextual animated Attic Bath (+ conditional Closed Office / Walk-in Closet options!) & Under-Eave Storage
          onAttic && h(React.Fragment, null,
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--feature bath-toggle',
                'aria-pressed': Boolean(hLayers.showAtticBath),
                title: hLayers.showAtticBath ? 'Hide attic bath' : 'Show attic bath',
                'aria-label': hLayers.showAtticBath ? 'Hide attic bath' : 'Show attic bath',
                onClick: () => toggleLayer('showAtticBath')
              }, icon('bath', 18)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Bath')),
            hLayers.showAtticBath && h(React.Fragment, null,
              h('div', { className: 'dock-item' },
                h('button', {
                  type: 'button', className: 'dock-btn dock-btn--feature sw-office-toggle',
                  'aria-pressed': Boolean(hLayers.showAtticSwOffice),
                  title: hLayers.showAtticSwOffice ? 'Remove closed attic office' : 'Close off SW alcove next to bath as a private office',
                  'aria-label': hLayers.showAtticSwOffice ? 'Remove closed attic office' : 'Closed office',
                  onClick: () => toggleLayer('showAtticSwOffice')
                }, icon('desk', 18)),
                h('span', { className: 'dock-label', 'aria-hidden': true }, 'Office')),
              h('div', { className: 'dock-item' },
                h('button', {
                  type: 'button', className: 'dock-btn dock-btn--feature sw-closet-toggle',
                  'aria-pressed': Boolean(hLayers.showAtticSwCloset),
                  title: hLayers.showAtticSwCloset ? 'Remove closed walk-in closet' : 'Close off SW alcove next to bath as a walk-in closet',
                  'aria-label': hLayers.showAtticSwCloset ? 'Remove closed walk-in closet' : 'Walk-in closet',
                  onClick: () => toggleLayer('showAtticSwCloset')
                }, icon('hanger', 18)),
                h('span', { className: 'dock-label', 'aria-hidden': true }, 'Walk-in'))),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--feature storage-toggle',
                'aria-pressed': Boolean(hLayers.showAtticStorage),
                title: hLayers.showAtticStorage ? 'Hide built-in storage' : 'Show built-in under-eave storage',
                'aria-label': hLayers.showAtticStorage ? 'Hide built-in storage' : 'Show built-in storage',
                onClick: () => toggleLayer('showAtticStorage')
              }, icon('storage', 17)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Storage'))),

          // Attic closet close-up: two furnish options (coats & clothes storage, or a small office)
          inCloset && h(React.Fragment, null,
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--feature furnish-toggle',
                'aria-pressed': Boolean(hLayers.showClosetWardrobe),
                title: hLayers.showClosetWardrobe ? 'Hide closet layout' : 'Furnish as a closet: coat rod & clothes storage',
                'aria-label': hLayers.showClosetWardrobe ? 'Hide closet layout' : 'Furnish as a closet',
                onClick: () => toggleLayer('showClosetWardrobe')
              }, icon('hanger', 18)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Closet')),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn dock-btn--feature furnish-toggle',
                'aria-pressed': Boolean(hLayers.showClosetOffice),
                title: hLayers.showClosetOffice ? 'Hide office layout' : 'Furnish as a small office with a desk by the window',
                'aria-label': hLayers.showClosetOffice ? 'Hide office layout' : 'Furnish as an office',
                onClick: () => toggleLayer('showClosetOffice')
              }, icon('desk', 18)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Office'))),

          // Contextual Furnish toggle for BOTH Main floor and Attic (not Basement)
          (onAttic || onMain) && h('div', { className: 'dock-item' },
            h('button', {
              type: 'button', className: 'dock-btn dock-btn--feature furnish-toggle',
              'aria-pressed': Boolean(hLayers.showFurniture),
              title: hLayers.showFurniture ? 'Hide furniture' : 'Furnish rooms',
              'aria-label': hLayers.showFurniture ? 'Hide furniture' : 'Furnish rooms',
              onClick: () => toggleLayer('showFurniture')
            }, icon('furnish', 17)),
            h('span', { className: 'dock-label', 'aria-hidden': true }, 'Furnish')),

          // Basement build-up, one button per layer of the wall (press them in order, or Play)
          onBasement && h(React.Fragment, null,
            [[1, 'foam', 'Foam', 'Pink foam board on the concrete walls'],
              [2, 'framing', 'Framing', '2×4 framing'],
              [3, 'fiberglass', 'Fiberglass', 'Fiberglass batts inside all the framing'],
              [4, 'sheetrock', 'Sheetrock', 'Sheetrock over the framing']].map(([stage, ic, lbl, desc]) =>
              h('div', { className: 'dock-item', key: lbl },
                h('button', {
                  type: 'button', className: 'dock-btn dock-btn--feature',
                  'aria-pressed': !isHouse && step >= stage,
                  'aria-current': !isHouse && step === stage ? 'step' : undefined,
                  title: stage + ' · ' + desc, 'aria-label': lbl,
                  onClick: () => goStage(stage)
                }, icon(ic, 17)),
                h('span', { className: 'dock-label', 'aria-hidden': true }, lbl))),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn',
                disabled: !isHouse && step >= RENO_LAST,
                title: isHouse ? 'Next: ' + renoStages[1].short
                  : step < RENO_LAST ? 'Next: ' + renoStages[step + 1].short : 'Last stage',
                'aria-label': 'Next stage',
                onClick: () => goStage(isHouse ? 1 : step + 1)
              }, icon('next', 17)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Next')),
            h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn',
                'aria-pressed': playing, title: playing ? 'Pause' : 'Play all stages',
                'aria-label': playing ? 'Pause' : 'Play all stages',
                onClick: togglePlay
              }, icon(playing ? 'pause' : 'play', 16)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, playing ? 'Pause' : 'Play')),
            !isHouse && h('div', { className: 'dock-item' },
              h('button', {
                type: 'button', className: 'dock-btn',
                'aria-expanded': openTray === 'stages', title: 'All stages', 'aria-label': 'Stages',
                onClick: () => toggleTray('stages')
              }, icon('steps', 18)),
              h('span', { className: 'dock-label', 'aria-hidden': true }, 'Stages'))),

          // Views trigger
          h('div', { className: 'dock-item' },
            h('button', {
              type: 'button', className: 'dock-btn',
              'aria-expanded': openTray === 'views', title: 'Views', 'aria-label': 'Views',
              onClick: () => toggleTray('views')
            }, icon('camera', 18)),
            h('span', { className: 'dock-label', 'aria-hidden': true }, 'Views')),

          // Layers trigger
          h('div', { className: 'dock-item' },
            h('button', {
              type: 'button', className: 'dock-btn',
              'aria-expanded': openTray === 'layers', title: 'Layers', 'aria-label': 'Layers',
              onClick: () => toggleTray('layers')
            }, icon('layers', 18)),
            h('span', { className: 'dock-label', 'aria-hidden': true }, 'Layers'))),

        // ── Inline Horizontal Expansion Trays (keeps center 3D scene 100% clear!) ──
        openTray === 'views' && h('div', { className: 'dock-tray-wrap', role: 'region', 'aria-label': 'Views' },
          h('span', { className: 'dock-sep', 'aria-hidden': true }),
          h('div', { className: 'dock-tray', onWheel: handleTrayWheel },
            activeViewList.map(({ view: v, label }) => {
              const active = view.id === v.id
              return h('button', {
                key: v.id, type: 'button', className: 'tray-pill', 'aria-pressed': active,
                onClick: () => selectView(v)
              },
                h('span', { className: 'tray-check', 'aria-hidden': true }, active && icon('check', 11, 2.8)),
                label)
            })),
          h('button', {
            type: 'button', className: 'tray-close', title: 'Close', 'aria-label': 'Close views',
            onClick: () => setOpenTray(null)
          }, icon('close', 14))),

        openTray === 'layers' && h('div', { className: 'dock-tray-wrap', role: 'region', 'aria-label': 'Layers' },
          h('span', { className: 'dock-sep', 'aria-hidden': true }),
          h('div', { className: 'dock-tray', onWheel: handleTrayWheel },
            activeLayerList.map(([key, label]) => {
              const on = Boolean(layers[key])
              return h('button', {
                key, type: 'button', role: 'switch', className: 'tray-pill', 'aria-checked': on,
                onClick: () => toggleLayer(key)
              },
                h('span', { className: 'tray-check', 'aria-hidden': true }, on && icon('check', 11, 2.8)),
                label)
            })),
          h('button', {
            type: 'button', className: 'tray-close', title: 'Close', 'aria-label': 'Close layers',
            onClick: () => setOpenTray(null)
          }, icon('close', 14))),

        openTray === 'stages' && !isHouse && h('div', { className: 'dock-tray-wrap', role: 'region', 'aria-label': 'Stages' },
          h('span', { className: 'dock-sep', 'aria-hidden': true }),
          h('div', { className: 'dock-tray', onWheel: handleTrayWheel },
            renoStages.map((p, i) => {
              const active = i === step
              return h('button', {
                key: i, type: 'button', className: 'tray-pill', 'aria-pressed': active,
                title: p.description, onClick: () => chooseStep(i)
              },
                h('span', { className: 'tray-step-num' }, String(i).padStart(2, '0')),
                p.short)
            })),
          h('button', {
            type: 'button', className: 'tray-close', title: 'Close', 'aria-label': 'Close stages',
            onClick: () => setOpenTray(null)
          }, icon('close', 14)))))
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(h(Studio))
