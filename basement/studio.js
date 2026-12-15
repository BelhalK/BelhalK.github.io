import {
  React, ReactDOM, Canvas, BasementScene, cameras, plans, phasesFor, toneMapping, useThree
} from './assets/scene.js'
import { HouseScene, houseCameras, houseLevels } from './house.js'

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
  steps: 'M4 19h4v-4h4v-4h4V7h4'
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
  if (view.id === 'overview') return { ...view, position: [-23, 24, -13], target: [-1.3, 0.35, 0] }
  if (view.id === 'top-plan') return { ...view, position: [-1.3, 43, 0.1] }
  return view
})
const initialBasementView = basementViews.find(v => v.id === query.get('view')) || basementViews[0]

const initialHouseLevel = query.has('level') && Number(query.get('level')) >= 0 && Number(query.get('level')) < houseLevels.length
  ? Number(query.get('level')) : 0
const initialHouseView = houseCameras.find(v => v.id === query.get('view')) || houseCameras[0]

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
  ['showClosetOffice', 'Closet office']
]
const CLOSET_VIEW_ID = 'house-attic-closet'
const closetView = houseCameras.find(v => v.id === CLOSET_VIEW_ID)
const atticView = houseCameras.find(v => v.id === 'house-attic')

const houseViewLabels = {
  'house-overview': 'Overview',
  'house-plan': 'Plan',
  'house-front': 'Front',
  'house-back': 'Driveway',
  'house-living': 'Living',
  'house-kitchen': 'Kitchen',
  'house-attic': 'Attic',
  'house-attic-bath': 'Attic bath',
  'house-attic-storage': 'Storage',
  'house-attic-closet': 'Attic closet',
  'house-hall-bath': 'Stairs'
}

const houseLevelShort = ['Exterior', 'Attic', 'Main', 'Basement', 'Dollhouse']

const houseExtraKeys = ['showAtticBath', 'showAtticStorage', 'showFurniture', 'showLabels', 'showClosetWardrobe', 'showClosetOffice']
function layersForHouseLevel(levelIdx, prev = {}, overrides = {}) {
  const extras = Object.fromEntries(houseExtraKeys.map(k => [k, Boolean(overrides[k] ?? prev[k])]))
  if (levelIdx === 0) return { showRoof: true, autoCutawayWalls: false, showAttic: true, showMain: true, showBasement: false, ...extras }
  if (levelIdx === 1) return { showRoof: false, autoCutawayWalls: true, showAttic: true, showMain: true, showBasement: true, ...extras }
  if (levelIdx === 2) return { showRoof: false, autoCutawayWalls: true, showAttic: false, showMain: true, showBasement: true, ...extras }
  if (levelIdx === 3) return { showRoof: false, autoCutawayWalls: true, showAttic: false, showMain: false, showBasement: true, ...extras }
  return { showRoof: false, autoCutawayWalls: true, showAttic: true, showMain: true, showBasement: true, ...extras }
}

function readPose(fallback, maxDist = 52.01) {
  const parts = query.get('pose')?.split(',')
  if (parts?.length !== 6 || parts.some(x => !x || !Number.isFinite(+x) || Math.abs(+x) > 1000)) return fallback
  const position = parts.slice(0, 3).map(Number)
  const target = parts.slice(3).map(Number)
  const distance = Math.hypot(...position.map((x, i) => x - target[i]))
  return distance >= 1.49 && distance <= maxDist ? { ...fallback, position, target } : fallback
}
const initialBasementPose = initialMode === 'basement' ? readPose(initialBasementView, 52.01) : initialBasementView
const initialHousePose = initialMode === 'house' ? readPose(initialHouseView, 95.01) : initialHouseView

function defaultCeiling(view, stage) {
  const step = sceneStep(stage)
  return !view.preferCeilingHidden || step === 5 || step === 6
}

// ─── Canvas Camera Bridge (Zoom, Turn Left/Right, Pose Export) ────────────────
function CameraBridge({ mode, view, apiRef, poseRef }) {
  const { camera, size, controls } = useThree()

  useLayoutEffect(() => {
    if (mode === 'house') {
      const wide = view.id === 'house-overview' ? 1.05 : view.topDown ? 0.85 : 0.9
      const scale = view.outside ? Math.max(1, wide * size.height / size.width) : 1
      const baseFov = view.outside ? 28 : 48
      camera.fov = Math.min(68, Math.atan(Math.tan(baseFov * Math.PI / 180) * scale) * 360 / Math.PI)
      camera.updateProjectionMatrix()
      return
    }
    const width = view.id === 'overview' ? 1.21 : 0.71
    const scale = view.preferCeilingHidden ? Math.max(1, width * size.height / size.width) : 1
    camera.fov = Math.atan(Math.tan(26 * Math.PI / 180) * scale) * 360 / Math.PI
    camera.updateProjectionMatrix()
  }, [mode, camera, size, view])

  useEffect(() => {
    poseRef.current = () => controls && [...camera.position.toArray(), ...controls.target.toArray()]
    apiRef.current = {
      zoom(factor) {
        if (!controls) return
        const offset = camera.position.clone().sub(controls.target)
        offset.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor)))
        camera.position.copy(controls.target).add(offset)
        controls.update()
      },
      turn(dir) {
        if (!controls) return
        const angle = dir * (Math.PI / 6)
        const offset = camera.position.clone().sub(controls.target)
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const nx = offset.x * cos - offset.z * sin
        const nz = offset.x * sin + offset.z * cos
        offset.x = nx
        offset.z = nz
        camera.position.copy(controls.target).add(offset)
        controls.update()
      }
    }
  }, [camera, controls, apiRef, poseRef])

  return null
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
    if (/^[01]{9}([01]{2})?$/.test(bits)) {
      return Object.fromEntries(houseLayerNames.map(([key], i) => [key, bits[i] === '1']))
    }
    if (/^[01]{8}$/.test(bits)) {
      const legacy8 = ['showRoof', 'autoCutawayWalls', 'showAttic', 'showAtticBath', 'showAtticStorage', 'showMain', 'showBasement', 'showLabels']
      return { showFurniture: false, showClosetWardrobe: false, showClosetOffice: false, ...Object.fromEntries(legacy8.map((key, i) => [key, bits[i] === '1'])) }
    }
    if (/^[01]{7}$/.test(bits)) {
      const legacy7 = ['showRoof', 'autoCutawayWalls', 'showAttic', 'showAtticBath', 'showMain', 'showBasement', 'showLabels']
      return { showAtticStorage: false, showFurniture: false, showClosetWardrobe: false, showClosetOffice: false, ...Object.fromEntries(legacy7.map((key, i) => [key, bits[i] === '1'])) }
    }
    if (/^[01]{6}$/.test(bits)) {
      const legacy = ['showRoof', 'autoCutawayWalls', 'showAttic', 'showMain', 'showBasement', 'showLabels']
      return { showAtticBath: false, showAtticStorage: false, showFurniture: false, showClosetWardrobe: false, showClosetOffice: false, ...Object.fromEntries(legacy.map((key, i) => [key, bits[i] === '1'])) }
    }
    return layersForHouseLevel(initialHouseLevel)
  })

  // Dock inline tray state: null | 'views' | 'layers' | 'stages'
  const [openTray, setOpenTray] = useState(null)
  const [playing, play] = useState(false)
  const [animation, replay] = useState(0)
  const [transition, reset] = useState(0)
  const [copied, setCopied] = useState(false)

  const poseRef = useRef(null)
  const apiRef = useRef(null)

  const isHouse = mode === 'house'
  const view = isHouse ? hView : bView
  const layers = isHouse ? hLayers : bLayers
  const last = isHouse ? houseLevels.length - 1 : RENO_LAST
  const activeIdx = isHouse ? houseLevel : step

  const inCloset = isHouse && hView.id === CLOSET_VIEW_ID && hLayers.showAttic && !hLayers.showRoof
  const onAttic = !inCloset && isHouse && (houseLevel === 1 || (hLayers.showAttic && !hLayers.showRoof))
  const onMain = isHouse && (houseLevel === 2 || (!hLayers.showRoof && !hLayers.showAttic && hLayers.showMain))
  const onBasement = !isHouse || houseLevel === 3 || (hLayers.showBasement && !hLayers.showMain)
  const atticExtras = [hLayers.showAtticBath && 'Bath', hLayers.showAtticStorage && 'Storage', hLayers.showFurniture && 'Furnished'].filter(Boolean)
  const contextLabel = isHouse
    ? (inCloset
      ? 'Attic closet' + (hLayers.showClosetWardrobe ? ' · Wardrobe' : hLayers.showClosetOffice ? ' · Office' : '')
      : onAttic && atticExtras.length
      ? 'Attic · ' + atticExtras.join(' + ')
      : (onMain && hLayers.showFurniture ? 'Main · Furnished' : houseLevelShort[houseLevel]))
    : ('Basement reno · ' + renoStages[step].short)

  function goCloset() {
    play(false)
    setOpenTray(null)
    setMode('house')
    setHouseLevel(1)
    setHLayers(prev => layersForHouseLevel(1, prev))
    setHView(closetView)
    reset(v => v + 1)
  }

  function chooseFloor(idx) {
    play(false)
    setOpenTray(null)
    if (hView.id === CLOSET_VIEW_ID) {
      // Leaving the closet close-up: pull back out to the matching floor's wider view
      setHView(idx === 1 ? atticView : houseCameras[0])
      reset(v => v + 1)
    }
    if (!isHouse) {
      setMode('house')
      setHouseLevel(idx)
      setHLayers(prev => layersForHouseLevel(idx, prev))
      reset(v => v + 1)
      return
    }
    chooseHouseLevel(idx)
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
    if (next.id === CLOSET_VIEW_ID) { goCloset(); return }
    if (isHouse) {
      setHView(next)
      const needsAtticSwitch = next.suggestLevel !== undefined && (houseLevel === 0 || next.suggestAtticBath || next.suggestAtticStorage)
      if (needsAtticSwitch) {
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
      if ((next.id === 'house-front' || next.id === 'house-back') && !hLayers.showMain) {
        setHouseLevel(0)
        setHLayers(prev => layersForHouseLevel(0, prev))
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
    const planView = isHouse
      ? houseCameras.find(v => v.id === 'house-plan')
      : basementViews.find(v => v.id === 'top-plan')
    const overview = isHouse ? houseCameras[0] : basementViews[0]
    selectView(view.id === planView.id ? overview : planView)
  }

  function toggleLayer(key) {
    if (isHouse && (key === 'showClosetWardrobe' || key === 'showClosetOffice')) {
      // The two closet layouts share the same floor space: picking one clears the other
      const other = key === 'showClosetWardrobe' ? 'showClosetOffice' : 'showClosetWardrobe'
      setHLayers(v => ({ ...v, [key]: !v[key], [other]: false }))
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
      if (e.key === 'Escape' && openTray) { setOpenTray(null); return }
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

  const isTopView = view.id === 'house-plan' || view.id === 'top-plan'

  return h('div', { className: 'studio' },
    // ── 100% Full-Screen 3D Canvas ──
    h('main', { className: 'stage', 'aria-label': isHouse ? '3D house view' : '3D basement renovation view' },
      h(Canvas, {
        shadows: true, dpr: [1, 1.75],
        camera: {
          position: (isHouse ? initialHousePose : initialBasementPose).position,
          fov: 46, near: .1, far: 260
        },
        gl: { antialias: true, toneMapping, toneMappingExposure: 1.06 }
      },
        isHouse
          ? h(HouseScene, {
            layers: hLayers,
            activePreset: transition ? hView : initialHousePose,
            transitionTrigger: transition
          })
          : h(BasementScene, {
            layers: bLayers,
            activePreset: transition ? bView : initialBasementPose,
            transitionTrigger: transition,
            renovationStep: sceneStep(step),
            buildStage: step,
            replayCounter: animation,
            framingOption: plan
          }),
        h(CameraBridge, { mode, view, apiRef, poseRef }))),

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

      copied && h('span', { className: 'hud-pill copied-badge' }, 'Copied')),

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
        type: 'button', className: 'round-btn', title: 'Reset view', 'aria-label': 'Reset view',
        onClick: () => reset(v => v + 1)
      }, icon('reset', 17))),

    // ── Bottom Centered Floating Dock (Unified Floors + Contextual Attic Bath & Basement Reno) ──
    h('nav', { className: 'hud-bottom', 'aria-label': 'Controls' },
      h('div', { className: 'dock' + (openTray ? ' dock--expanded' : '') },
        // Always-available 1-click floor switcher
        h('div', { className: 'floor-pills', role: 'group', 'aria-label': 'Floors' },
          [['Exterior', 0], ['Attic', 1], ['Attic closet', 'closet'], ['Main', 2], ['Basement', 3]].map(([lbl, idx]) =>
            h('button', {
              key: lbl, type: 'button',
              'aria-pressed': idx === 'closet' ? inCloset : isHouse ? houseLevel === idx && !inCloset : idx === 3,
              onClick: () => idx === 'closet' ? goCloset() : chooseFloor(idx)
            }, lbl))),

        h('span', { className: 'dock-sep', 'aria-hidden': true }),

        // Round dock trigger buttons with crisp 1-word labels underneath
        h('div', { className: 'dock-triggers' },
          // Contextual animated Attic Bath & Under-Eave Storage buttons (appear when on Attic!)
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
