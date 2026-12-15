import {
  React, THREE, useThree, useFrame, OrbitControls, Grid, Html,
  BasementShell, BasementBeamPosts, BasementStairs, BasementMechanicals,
  wallWithOpenings
} from './assets/scene.js'

const { createElement: h, useMemo, useRef, useEffect } = React

// ─── Exact Blueprint Coordinates (feet, 100% aligned to existing basement in scene.js) ──
// -X = West / Back of house (backofthehouse.png, basement laundry wall at X=-9)
// +X = East / Front of house (NE 47th Ave, outside1.webp, front gable at X=+26)
// -Z = North / Right side from street (Living Room fireplace & brick chimney, Z=-13.75)
// +Z = South / Left side from street (Driveway, coral side door sidehousebackyard.webp, Z=+13.75)
export const HOUSE = {
  backX: -9.75,         // Exact match to basement outer west wall (-9 - 0.75)
  basementEastX: 6.4,   // Exact match to basement inner east wall (stairs X: 3.4..6.4)
  frontX: 20.8,         // Living Room front exterior wall (East)
  gableFrontX: 25.8,    // Projecting Front Clipped Gable (Dining + Coral Front Door)
  kitchenEastX: 18.0,   // Kitchen East bump-out wall (small sink window visible in outside1.webp)
  northZ: -13.75,       // Exact match to basement outer north brick wall (-13 - 0.75)
  diningSouthZ: 10.8,   // Dining Room South exterior wall (6-over-1 window)
  southZ: 13.75,        // Exact match to basement outer south wall (+13 + 0.75, coral side door!)
  gradeY: 5.2,          // Exterior ground / driveway elevation
  floor1Y: 8.0,         // Main floor (Floor 1) finished oak surface
  ceil1Y: 16.4,         // Main floor ceiling (8.4' ceiling height)
  floor2Y: 17.0,        // Finished attic (Floor 2) wood floor surface
  kneeY: 20.4,          // Attic knee-wall top (3.4' knee walls)
  atticCeilY: 25.4,     // Attic flat collar-tie ceiling (8.4' interior peak)
  ridgeY: 27.6,         // Main exterior N-S roof ridge peak (along X = 5.4)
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

// ─── Camera presets for Whole House mode ──────────────────────────────────────
export const houseCameras = [
  {
    id: 'house-overview',
    name: '3D overview',
    description: 'Isometric 3/4 street view from South-East',
    position: [48, 32, 36],
    target: [7.5, 13.0, 0.5],
    topDown: false,
    outside: true
  },
  {
    id: 'house-plan',
    name: 'Floor plan',
    description: 'Top-down blueprint plan view (Front at bottom, matching blueprint.jpg)',
    position: [8.0, 68, 0.1],
    target: [8.0, 9.0, 0.0],
    topDown: true,
    outside: true
  },
  {
    id: 'house-front',
    name: 'Front facade',
    description: 'Street view from NE 47th Ave matching outside1.webp',
    position: [56, 13.5, 10],
    target: [14.0, 14.2, 0.5],
    topDown: false,
    outside: true
  },
  {
    id: 'house-back',
    name: 'Driveway & side door',
    description: 'South driveway view of coral side door, kitchen window & basement window',
    position: [18, 14.5, 42],
    target: [4.5, 12.0, 6.0],
    topDown: false,
    outside: true
  },
  {
    id: 'house-living',
    name: 'Living & arch entry',
    description: 'Living room, fireplace, built-in hutch, sconce wall & arched entry to upstairs',
    position: [19.2, 13.0, -3.5],
    target: [4.5, 11.4, -3.5],
    topDown: false,
    outside: false,
    suggestLevel: 2
  },
  {
    id: 'house-kitchen',
    name: 'Dining & oblique kitchen',
    description: 'Dining room looking through the 45° oblique entry into the pale-sage kitchen',
    position: [22.8, 13.0, 4.2],
    target: [11.0, 11.2, 9.8],
    topDown: false,
    outside: false,
    suggestLevel: 2
  },
  {
    id: 'house-attic',
    name: 'Finished attic',
    description: 'Vaulted primary suite looking North toward bed window, stairs & clipped-gable closet',
    position: [6.8, 23.4, 12.2],
    target: [3.2, 19.6, -2.5],
    topDown: false,
    outside: false,
    suggestLevel: 1
  },
  {
    id: 'house-attic-bath',
    name: 'Attic bath (proposed)',
    description: 'Proposed second-floor L-shaped bathroom tucked beside the attic stairs',
    position: [11.2, 27.8, -5.2],
    target: [2.0, 19.2, 3.4],
    topDown: false,
    outside: false,
    suggestLevel: 1,
    suggestAtticBath: true
  },
  {
    id: 'house-attic-storage',
    name: 'Attic built-in storage',
    description: 'Proposed knee-wall built-in drawers and cabinets carved under the roof eaves',
    position: [5.4, 24.4, 5.2],
    target: [5.4, 18.6, -7.8],
    topDown: false,
    outside: false,
    suggestLevel: 1,
    suggestAtticStorage: true
  },
  {
    id: 'house-attic-closet',
    name: 'Attic closet',
    description: 'Clipped-gable walk-in closet off the primary suite, looking East toward its small 6-lite window (attic3closetfloor2.webp)',
    position: [12.6, 25.0, 6.9],
    target: [22.4, 18.3, 5.0],
    topDown: false,
    outside: false,
    suggestLevel: 1
  },
  {
    id: 'house-hall-bath',
    name: 'Stairs, Bed 1 & hall',
    description: 'Facing the bottom of the attic stairs from the living room through the aligned arched entry',
    position: [4.9, 12.5, -3.8],
    target: [4.9, 11.4, 6.4],
    topDown: false,
    outside: false,
    suggestLevel: 2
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

  _texCache = {
    oakFloor, atticFloor, travertine, bathTile, cedarShake, roofShingle,
    fireplaceTile, redBrick, closetCarpet, concreteWall, concreteFloor,
    darkWalnutLvp, sageSubwayTile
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
      h('boxGeometry', { args: [frameT, height, depth] }),
      h('meshStandardMaterial', { color: white, roughness: 0.65 })),
    h('mesh', { position: [width / 2 - frameT / 2, 0, 0] },
      h('boxGeometry', { args: [frameT, height, depth] }),
      h('meshStandardMaterial', { color: white, roughness: 0.65 })),
    mullions.map(([mx, my, mw, mh], i) =>
      h('mesh', { key: i, position: [mx, my, 0] },
        h('boxGeometry', { args: [mw, mh, 0.08] }),
        h('meshStandardMaterial', { color: white, roughness: 0.6 }))),
    // Interior white casing
    h('group', { position: [0, 0, intZ] },
      h('mesh', { position: [0, height / 2 + trimW / 2 - 0.04, 0] },
        h('boxGeometry', { args: [width + trimW * 2 + 0.12, trimW, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [0, -height / 2 - 0.06, 0] },
        h('boxGeometry', { args: [width + trimW * 2 + 0.14, 0.16, 0.16] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [-width / 2 - trimW / 2 + 0.04, 0, 0] },
        h('boxGeometry', { args: [trimW, height, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 })),
      h('mesh', { position: [width / 2 + trimW / 2 - 0.04, 0, 0] },
        h('boxGeometry', { args: [trimW, height, 0.06] }),
        h('meshStandardMaterial', { color: white, roughness: 0.65 }))),
    // Exterior sage-green bungalow casing
    showExteriorTrim && h('group', { position: [0, 0, extZ] },
      h('mesh', { position: [0, height / 2 + trimW / 2 - 0.03, 0], castShadow: true },
        h('boxGeometry', { args: [width + trimW * 2 + 0.14, trimW + 0.04, 0.09] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [0, -height / 2 - 0.06, 0.02 * exteriorSide], castShadow: true },
        h('boxGeometry', { args: [width + trimW * 2 + 0.18, 0.18, 0.2] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [-width / 2 - trimW / 2 + 0.04, 0, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height, 0.08] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [width / 2 + trimW / 2 - 0.04, 0, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height, 0.08] }),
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

// Coral exterior door (axis === 'z' for East front door, axis === 'x' for South side door)
function ExteriorDoor({
  axis = 'z', x, y, z, width = 3.0, height = 6.8, exteriorSide = -1, glass15 = true
}) {
  const coral = '#df7f6c'
  const sage = '#8ea59f'
  const white = '#f7f6f2'
  const extZ = exteriorSide * 0.31
  const intZ = -exteriorSide * 0.30
  const trimW = 0.34
  const rot = axis === 'x' ? [0, 0, 0] : [0, -Math.PI / 2, 0]

  return h('group', { position: [x, y + height / 2, z], rotation: rot },
    h('mesh', { position: [0, 0, exteriorSide * 0.07], castShadow: true },
      h('boxGeometry', { args: [width - 0.14, height - 0.12, 0.14] }),
      h('meshStandardMaterial', { color: coral, roughness: 0.62 })),
    h('mesh', { position: [0, 0, -exteriorSide * 0.07] },
      h('boxGeometry', { args: [width - 0.14, height - 0.12, 0.12] }),
      h('meshStandardMaterial', { color: white, roughness: 0.62 })),
    glass15 && h('group', null,
      h('mesh', { position: [0, 0.18, 0] },
        h('boxGeometry', { args: [width - 0.85, height - 1.55, 0.29] }),
        h('meshStandardMaterial', { color: '#bdd8eb', transparent: true, opacity: 0.42, roughness: 0.12 })),
      [-0.36, 0.36].map((mx, i) =>
        h('mesh', { key: 'v' + i, position: [mx, 0.18, 0] },
          h('boxGeometry', { args: [0.055, height - 1.55, 0.31] }),
          h('meshStandardMaterial', { color: white, roughness: 0.6 }))),
      [-1.55, -0.68, 0.18, 1.04, 1.90].map((my, i) =>
        h('mesh', { key: 'h' + i, position: [0, my, 0] },
          h('boxGeometry', { args: [width - 0.85, 0.055, 0.31] }),
          h('meshStandardMaterial', { color: white, roughness: 0.6 })))),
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
      h('mesh', { position: [-width / 2 - trimW / 2 + 0.04, 0, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height, 0.09] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [width / 2 + trimW / 2 - 0.04, 0, 0], castShadow: true },
        h('boxGeometry', { args: [trimW, height, 0.09] }),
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
    // 1) Living Room: Fireplace conversation lounge
    h(AreaRug, { x: 11.8, z: -6.8, w: 10.6, d: 7.4, color: '#e6dfd3' }),
    h(PlushSofa, { x: 11.8, z: -3.5, rotY: Math.PI, width: 7.8, color: '#e2dcd2', pillowColor: '#8ea391' }),
    h(CoffeeTable, { x: 11.8, z: -7.1, w: 4.3, d: 2.15 }),
    h(AccentChair, { x: 17.5, z: -7.6, rotY: -Math.PI * 0.68, color: '#d2d8cf' }),
    h(AccentChair, { x: 5.7, z: -8.3, rotY: Math.PI * 0.64, color: '#ddd5c7' }),
    h(OakCredenza, { x: 2.35, z: -6.8, rotY: Math.PI / 2, w: 4.8, d: 1.35, hBox: 2.35 }),
    h(PottedTree, { x: 18.8, z: -11.4, scale: 1.05 }),
    h(FloorLamp, { x: 7.1, z: -3.2 }),

    // 2) Dining Room: Oak table for 6 + jute rug centered beneath chandelier & picture window
    h(AreaRug, { x: 20.8, z: 5.8, w: 6.2, d: 8.2, color: '#ddd3c1', border: '#cec1ab' }),
    h('group', { position: [20.8, 0, 5.8] },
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

    // 3) Bedroom 1: Queen bed against South wall (keeps West double window unobstructed!), nightstands & dresser
    h(AreaRug, { x: -4.2, z: 8.3, w: 7.4, d: 5.8, color: '#e5dfd6' }),
    h(StagedBed, { x: -4.2, z: 9.35, rotY: Math.PI, width: 5.2, length: 6.6, throwColor: '#c38568' }),
    h(NightstandLamp, { x: -7.75, z: 11.8 }),
    h(NightstandLamp, { x: -0.65, z: 11.8 }),
    h(OakCredenza, { x: 2.35, z: 8.5, rotY: -Math.PI / 2, w: 4.2, d: 1.45, hBox: 2.55 }),
    h(PottedTree, { x: -7.8, z: 5.1, scale: 0.82 }),

    // 4) Bedroom 2: Guest bedroom + sunny North-window home office!
    h(AreaRug, { x: -4.6, z: -8.2, w: 6.8, d: 5.4, color: '#e3ded4' }),
    h(StagedBed, { x: -5.65, z: -7.5, rotY: Math.PI / 2, width: 4.6, length: 6.3, throwColor: '#8ea391' }),
    h(NightstandLamp, { x: -8.0, z: -11.0 }),
    h(WritingDesk, { x: -2.2, z: -11.75, rotY: 0, w: 4.0, d: 1.8 })
  )
}

// ─── Animated Adaptive Attic Furniture (adapts cleanly to Attic Bath & Built-In Storage!) ──
function AnimatedAtticFurniture({ visible, showAtticBath, showAtticStorage }) {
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

  const nsOffset = showAtticStorage ? 4.05 : 4.35
  const eastChairX = showAtticStorage ? 9.5 : 10.3

  return h('group', { ref: rootRef, name: 'attic-furniture', position: [0, HOUSE.floor2Y, 0], visible },
    // Primary Suite Sleeping Zone (North gable window, adapts to both Bath & Storage!)
    h(AreaRug, { x: 5.4, z: -8.1, w: 9.2, d: 7.4, color: '#e7e1d6' }),
    h(StagedBed, { x: 5.4, z: -9.15, rotY: 0, width: 6.2, length: 6.8, throwColor: '#8ea391' }),
    h(NightstandLamp, { x: 5.4 - nsOffset, z: -11.6 }),
    h(NightstandLamp, { x: 5.4 + nsOffset, z: -11.6 }),
    h('group', { position: [5.4, 0, -4.65] },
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
        // Bath occupies West-center (X = -1.6..6.3, Z = 0.58..6.53) + smoke door swings North to Z = -1.6
        // Relocate reading / dressing nook cleanly to the East side outside the walk-in closet!
        h(AreaRug, { x: eastChairX - 0.3, z: 0.1, w: 4.2, d: 4.4, color: '#e2dbd0' }),
        h(AccentChair, { x: eastChairX, z: -0.4, rotY: -Math.PI * 0.62, color: '#d7ddd4' }),
        h(CoffeeTable, { x: eastChairX - 0.9, z: 1.65, w: 1.5, round: true }),
        h(FloorLamp, { x: eastChairX + 1.05, z: -1.8 }),
        // Sunny South gable desk nook East of stairwell + olive tree in SW corner (clears South storage!)
        h(WritingDesk, { x: 8.8, z: 11.4, rotY: Math.PI, w: 3.8, d: 1.75 }),
        h(PottedTree, { x: showAtticStorage ? 1.2 : 0.3, z: 11.0, scale: 0.88 }))
      : h('group', { name: 'attic-furn-open-loft' },
        // Full open attic (no bath): West-center lounge or credenza + bright South study & reading corner!
        !showAtticStorage && h(OakCredenza, { x: -0.9, z: 1.8, rotY: Math.PI / 2, w: 4.4, d: 1.4, hBox: 2.35 }),
        h(AreaRug, { x: 1.7, z: 1.8, w: 4.4, d: 4.8, color: '#e2dbd0' }),
        h(AccentChair, { x: showAtticStorage ? 1.4 : 2.1, z: 0.9, rotY: Math.PI * 0.32, color: '#d7ddd4' }),
        h(CoffeeTable, { x: 2.0, z: 3.3, w: 1.6, round: true }),
        h(FloorLamp, { x: 0.1, z: -0.9 }),
        h(WritingDesk, { x: 8.8, z: 11.4, rotY: Math.PI, w: 4.0, d: 1.8 }),
        h(AccentChair, { x: 1.2, z: 10.3, rotY: Math.PI * 0.8, color: '#e0d8cc' }),
        h(PottedTree, { x: 11.1, z: 11.3, scale: 0.88 }))
  )
}

// ─── Main Floor (Floor 1) — 100% Grounded in blueprint.jpg + all 22 photos ────
function MainFloor({ autoCutaway, showCeilings, showExterior, showFurniture }) {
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
    const outside = camera.position.x < HOUSE.backX - 1 || camera.position.x > HOUSE.gableFrontX + 1 ||
      camera.position.z < HOUSE.northZ - 1 || camera.position.z > HOUSE.southZ + 1 ||
      camera.position.y > HOUSE.ceil1Y + 2
    const active = autoCutaway && outside
    if (frontRef.current) frontRef.current.visible = !(active && camera.position.x > 16)
    if (backRef.current) backRef.current.visible = !(active && camera.position.x < -7)
    if (northRef.current) northRef.current.visible = !(active && camera.position.z < -10)
    if (southRef.current) southRef.current.visible = !(active && camera.position.z > 10)
  })

  // Floor 1 Oak Hardwood Slab (Living, Dining, Entry, Hall, Bed 1, Bed 2)
  // Shape in (X, -Z) so rotateX(-PI/2) maps (x, y) -> (x, 0, -y)
  // Indented cleanly around Kitchen (X: 6.4..18.0, Z: 4.4..13.75) & Basement Stairs (X: 3.4..6.4, Z: 1.8..13.75)
  // Meets Kitchen along the 45° oblique doorway line: (X=14.6, Z=7.4) -> (X=18.0, Z=10.8)!
  const oakSlabGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(HOUSE.backX, -HOUSE.southZ)      // (-9.75, -13.75) = SW back corner
    s.lineTo(3.4, -HOUSE.southZ)              // stops before basement stairs X=3.4
    s.lineTo(3.4, -4.4)                       // up along basement stairs West edge
    s.lineTo(10.8, -4.4)                      // East to Built-in Hutch box
    s.lineTo(10.8, -7.4)                      // South along Built-in Hutch East face
    s.lineTo(14.6, -7.4)                      // East to start of 45° oblique doorway (14.6, 7.4)
    s.lineTo(HOUSE.kitchenEastX, -HOUSE.diningSouthZ) // 45° oblique line to (18.0, 10.8)
    s.lineTo(HOUSE.gableFrontX, -HOUSE.diningSouthZ)  // East along Dining South wall (Z=10.8)
    s.lineTo(HOUSE.gableFrontX, 1.5)          // North along Front Gable wall (Z=-1.5)
    s.lineTo(HOUSE.frontX, 1.5)               // Step back West to Living Front wall (X=20.8)
    s.lineTo(HOUSE.frontX, -HOUSE.northZ)     // North to Living NE corner (20.8, -13.75)
    s.lineTo(HOUSE.backX, -HOUSE.northZ)      // West to Bed 2 NW corner (-9.75, -13.75)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  // Kitchen Travertine Tile Slab (X: 6.4..18.0, Z: 4.4..13.75 with 45° oblique corner & stair step notch at X: 6.4..8.0, Z: 10.2..13.75)
  const kitchenTileGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(6.4, -10.2)
    s.lineTo(8.0, -10.2)
    s.lineTo(8.0, -HOUSE.southZ)
    s.lineTo(HOUSE.kitchenEastX, -HOUSE.southZ)
    s.lineTo(HOUSE.kitchenEastX, -HOUSE.diningSouthZ) // (18.0, -10.8)
    s.lineTo(14.6, -7.4)                              // 45° oblique line to (14.6, -7.4)
    s.lineTo(6.4, -7.4)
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

  // 45° Oblique Kitchen Entry Wall connecting (X=14.6, Z=7.4) -> (X=18.0, Z=10.8) (EXACT blueprint.jpg & IMG_5118!)
  const obliqueLen = Math.hypot(18.0 - 14.6, 10.8 - 7.4) // 4.81'
  const obliqueWallGeom = useMemo(() => {
    return wallWithOpenings(obliqueLen, H, IT, [
      { centerU: 0, centerV: 3.45, width: 3.2, height: 6.9 }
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

  // Enclosed Attic Staircase climbing SOUTH (+Z) along X = 3.4..6.2 (directly stacked over basement stairs!)
  // Starts at Z = 3.7 (3.2' past the Living Room arch at Z = 0.5) and climbs to Z = 10.7 (13 oak treads + white risers!)
  const stairCount = 13
  const stairSteps = useMemo(() => Array.from({ length: stairCount }, (_, i) => {
    const frac = i / stairCount
    const sy = Y + (i + 1) * (9.0 / stairCount)
    const sz = 3.85 + frac * 6.85
    return { y: sy, z: sz, rise: 9.0 / stairCount, run: 6.85 / stairCount }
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
        axis: 'x', fixed: HOUSE.northZ + WT + 0.04, min: HOUSE.backX + WT, max: HOUSE.frontX - WT,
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

    // 2) FRONT (EAST) exterior walls (Living front X=20.8, Entry/Dining Gable X=25.8, Jog Z=-1.5, Kitchen East bump-out X=18.0)
    h('group', { ref: frontRef, name: 'f1-front-wall' },
      // Living Room recessed front wall (X = 20.8, Z = -13.75..-1.5)
      h(Wall, {
        axis: 'z', fixed: HOUSE.frontX - WT / 2, min: HOUSE.northZ, max: -1.5,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: -7.8, bottomY: Y + 1.9, width: 6.1, height: 5.1 }]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.frontX - WT - 0.04, min: HOUSE.northZ + WT, max: -1.5,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: -7.8, bottomY: Y + 1.9, width: 6.1, height: 5.1 }]
      }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.frontX - WT / 2, center: -7.8, sillY: Y + 1.9, width: 6.1, height: 5.1, style: 'picture', exteriorSide: -1, showExteriorTrim: showExterior }),
      showExterior && h(FlowerBox, { x: HOUSE.frontX + 0.36, y: Y + 1.45, z: -7.8, width: 6.4 }),

      // Step-out jog wall between Living Room & Entry Foyer (Z = -1.5, X = 20.8..25.8)
      h(Wall, { axis: 'x', fixed: -1.5 + WT / 2, min: HOUSE.frontX - WT, max: HOUSE.gableFrontX, y: Y, height: H, thickness: WT, color: extColor, map: extMap }),
      h(Wall, { axis: 'x', fixed: -1.5 + WT + 0.04, min: HOUSE.frontX - WT, max: HOUSE.gableFrontX - WT, y: Y, height: H, thickness: 0.08, color: '#f6f5f0' }),

      // Front Clipped-Gable wall (Entry + Dining Room, X = 25.8, Z = -1.5..+10.8)
      h(Wall, {
        axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, min: -1.5, max: HOUSE.diningSouthZ,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [
          { center: 0.8, bottomY: Y, width: 3.05, height: 6.85 },     // Coral 15-lite front door
          { center: 6.5, bottomY: Y + 1.9, width: 6.1, height: 5.1 }  // Dining front picture window
        ]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.gableFrontX - WT - 0.04, min: -1.5 + WT, max: HOUSE.diningSouthZ - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [
          { center: 0.8, bottomY: Y, width: 3.05, height: 6.85 },
          { center: 6.5, bottomY: Y + 1.9, width: 6.1, height: 5.1 }
        ]
      }),
      h(ExteriorDoor, { axis: 'z', x: HOUSE.gableFrontX - WT / 2, y: Y, z: 0.8, width: 3.05, height: 6.85, exteriorSide: -1, glass15: true }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, center: 6.5, sillY: Y + 1.9, width: 6.1, height: 5.1, style: 'picture', exteriorSide: -1, showExteriorTrim: showExterior }),
      showExterior && h(FlowerBox, { x: HOUSE.gableFrontX + 0.36, y: Y + 1.45, z: 6.5, width: 6.4 }),
      // Porch carriage lantern & 3425 plaque (between front door & dining window, outside1.webp)
      showExterior && h('group', { position: [HOUSE.gableFrontX + 0.14, Y + 5.75, 2.95] },
        h('mesh', null,
          h('boxGeometry', { args: [0.32, 0.62, 0.34] }),
          h('meshStandardMaterial', { color: '#24272c', metalness: 0.65, roughness: 0.35 })),
        h('mesh', { position: [0.05, -0.04, 0] },
          h('boxGeometry', { args: [0.24, 0.36, 0.22] }),
          h('meshStandardMaterial', { color: '#ffe8b6', emissive: '#ffcf78', emissiveIntensity: 0.65 })),
        h('mesh', { position: [-0.08, -0.78, 0] },
          h('boxGeometry', { args: [0.05, 0.34, 0.92] }),
          h('meshStandardMaterial', { color: '#f7f6f0', roughness: 0.5 }))),

      // Kitchen East bump-out exterior wall (X = 18.0, Z = 10.8..13.75, small sink window visible on far left of outside1.webp!)
      h(Wall, {
        axis: 'z', fixed: HOUSE.kitchenEastX - WT / 2, min: HOUSE.diningSouthZ - WT, max: HOUSE.southZ,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: 12.2, bottomY: Y + 3.55, width: 2.1, height: 2.4 }]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.kitchenEastX - WT - 0.04, min: HOUSE.diningSouthZ, max: HOUSE.southZ - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: 12.2, bottomY: Y + 3.55, width: 2.1, height: 2.4 }]
      }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.kitchenEastX - WT / 2, center: 12.2, sillY: Y + 3.55, width: 2.1, height: 2.4, style: '6lite', exteriorSide: -1, showExteriorTrim: showExterior })
    ),

    // 3) SOUTH (Driveway) exterior walls (Dining South Z=10.8 + Main South Z=13.75 matching sidehousebackyard.webp!)
    h('group', { ref: southRef, name: 'f1-south-wall' },
      // Dining South wall (Z = 10.8, X = 18.0..25.8, with 6-over-1 window matching IMG_5118 & diningroomfloor1.webp!)
      h(Wall, {
        axis: 'x', fixed: HOUSE.diningSouthZ - WT / 2, min: HOUSE.kitchenEastX, max: HOUSE.gableFrontX,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [{ center: 22.0, bottomY: Y + 2.1, width: 3.4, height: 4.9 }]
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.diningSouthZ - WT - 0.04, min: HOUSE.kitchenEastX, max: HOUSE.gableFrontX - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [{ center: 22.0, bottomY: Y + 2.1, width: 3.4, height: 4.9 }]
      }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.diningSouthZ - WT / 2, center: 22.0, sillY: Y + 2.1, width: 3.4, height: 4.9, style: '6over1', exteriorSide: 1, showExteriorTrim: showExterior }),

      // Main South driveway wall (Z = +13.75, X = -9.75..18.0: Basement green window X=1.55, Coral Side Door X=5.0, Kitchen 6-over-1 window X=9.4!)
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: HOUSE.backX, max: HOUSE.kitchenEastX,
        y: Y - 2.3, height: H + 2.3, thickness: WT, color: extColor, map: extMap,
        openings: [
          { center: 1.55, bottomY: 5.42, width: 2.8, height: 1.55 },   // Basement sage-trimmed window (matches scene.js!)
          { center: 5.0, bottomY: 5.75, width: 3.0, height: 6.7 },     // Coral 6-panel side door at mid-landing!
          { center: 9.4, bottomY: Y + 2.6, width: 3.4, height: 4.5 }   // Kitchen South 6-over-1 window (sidehousebackyard.webp!)
        ]
      }),
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT - 0.04, min: HOUSE.backX + WT, max: HOUSE.kitchenEastX - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [
          { center: 5.0, bottomY: 5.75, width: 3.0, height: 6.7 },
          { center: 9.4, bottomY: Y + 2.6, width: 3.4, height: 4.5 }
        ]
      }),
      h(ExteriorDoor, { axis: 'x', x: 5.0, y: 5.75, z: HOUSE.southZ - WT / 2, width: 3.0, height: 6.7, exteriorSide: 1, glass15: false }),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.southZ - WT / 2, center: 9.4, sillY: Y + 2.6, width: 3.4, height: 4.5, style: '6over1', exteriorSide: 1, showExteriorTrim: showExterior }),
      // Outdoor black lantern beside coral side door (sidehousebackyard.webp)
      showExterior && h('group', { position: [2.85, 11.1, HOUSE.southZ + 0.14] },
        h('mesh', null,
          h('boxGeometry', { args: [0.32, 0.56, 0.30] }),
          h('meshStandardMaterial', { color: '#24272c', metalness: 0.65, roughness: 0.35 })),
        h('mesh', { position: [0, -0.04, 0.06] },
          h('boxGeometry', { args: [0.22, 0.34, 0.22] }),
          h('meshStandardMaterial', { color: '#ffdf88', emissive: '#ffbe44', emissiveIntensity: 0.85 })))
    ),

    // 4) BACK (WEST) exterior wall (X = -9.75, Z = -13.75..+13.75 — exact match to backofthehouse.png!)
    h('group', { ref: backRef, name: 'f1-back-wall' },
      h(Wall, {
        axis: 'z', fixed: HOUSE.backX + WT / 2, min: HOUSE.northZ, max: HOUSE.southZ,
        y: Y, height: H, thickness: WT, color: extColor, map: extMap,
        openings: [
          { center: -7.8, bottomY: Y + 2.2, width: 3.2, height: 4.7 }, // Bed 2 back 6-over-1 window (left in backofthehouse.png!)
          { center: 8.2, bottomY: Y + 3.4, width: 5.2, height: 3.2 }   // Bed 1 wide double window (right in backofthehouse.png!)
        ]
      }),
      h(Wall, {
        axis: 'z', fixed: HOUSE.backX + WT + 0.04, min: HOUSE.northZ + WT, max: HOUSE.southZ - WT,
        y: Y, height: H, thickness: 0.08, color: '#f6f5f0',
        openings: [
          { center: -7.8, bottomY: Y + 2.2, width: 3.2, height: 4.7 },
          { center: 8.2, bottomY: Y + 3.4, width: 5.2, height: 3.2 }
        ]
      }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.backX + WT / 2, center: -7.8, sillY: Y + 2.2, width: 3.2, height: 4.7, style: '6over1', exteriorSide: 1, showExteriorTrim: showExterior }),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.backX + WT / 2, center: 8.2, sillY: Y + 3.4, width: 5.2, height: 3.2, style: 'double-wide', exteriorSide: 1, showExteriorTrim: showExterior })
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

    // Cute recessed arched telephone niche on East wall inside the spacious 3.2' stair entry (X = 6.2, Z = 0.5..3.7) + open white glass stair door!
    h('group', { name: 'entry-niche-and-stair-door' },
      h('mesh', { position: [6.14, Y + 4.4, 2.05] },
        h('boxGeometry', { args: [0.16, 1.4, 0.85] }),
        h('meshStandardMaterial', { color: '#e4e2da', roughness: 0.85 })),
      h('mesh', { position: [5.98, Y + 3.68, 2.05] },
        h('boxGeometry', { args: [0.32, 0.09, 0.95] }),
        h('meshStandardMaterial', { color: '#9c6838', roughness: 0.5 })),
      // White glass-panel stair door hinged at Z = 3.65, swung open into the landing along X = 6.08 (clears Living Room arch cleanly!)
      h('group', { position: [6.08, Y + 3.4, 3.62], rotation: [0, 0.14, 0] },
        h('mesh', { position: [-0.06, 0, -1.1], castShadow: true },
          h('boxGeometry', { args: [0.12, 6.7, 2.2] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [-0.06, 0.75, -1.1] },
          h('boxGeometry', { args: [0.14, 3.6, 1.55] }),
          h('meshStandardMaterial', { color: '#c4d9e8', transparent: true, opacity: 0.4, roughness: 0.12 })))),

    // 4) White Built-in Leaded-Glass Buffet / Hutch (at X = 10.8, Z = 0.5..7.4, facing EAST +X toward Entry/Dining! Matches IMG_5118 & IMG_5119!)
    h('group', { name: 'builtin-hutch', position: [10.8, Y, 3.95] },
      // Solid hutch + pantry/closet enclosure box (X = 6.4..10.8, Z = 0.5..7.4)
      h('mesh', { position: [-2.2, 4.2, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [4.4, H, 6.9] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.82 })),
      // Lower cabinet body facing EAST (+X)
      h('mesh', { position: [0.12, 1.55, 0], castShadow: true },
        h('boxGeometry', { args: [0.32, 3.1, 4.4] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      h('mesh', { position: [0.18, 3.15, 0] },
        h('boxGeometry', { args: [0.48, 0.12, 4.6] }),
        h('meshStandardMaterial', { color: '#ffffff', roughness: 0.45 })),
      h('mesh', { position: [0.02, 3.7, 0] },
        h('boxGeometry', { args: [0.38, 0.98, 4.2] }),
        h('meshStandardMaterial', { color: '#e6e4dc', roughness: 0.85 })),
      h('mesh', { position: [0.12, 5.25, 0], castShadow: true },
        h('boxGeometry', { args: [0.32, 2.15, 4.4] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      [-1.08, 1.08].map((gz, i) =>
        h('mesh', { key: i, position: [0.29, 5.25, gz] },
          h('boxGeometry', { args: [0.04, 1.62, 1.65] }),
          h('meshStandardMaterial', { color: '#cadbe6', transparent: true, opacity: 0.55, roughness: 0.15 }))),
      h('mesh', { position: [0.16, 6.45, 0] },
        h('boxGeometry', { args: [0.46, 0.22, 4.7] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),

    // Short connector wall from Built-in Hutch South corner (10.8, 7.4) -> Oblique Kitchen Wall start (14.6, 7.4)
    h(Wall, { axis: 'x', fixed: 7.4, min: 10.8, max: 14.6, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),

    // 5) 45° Oblique Kitchen Entry Wall connecting (X=14.6, Z=7.4) -> (X=18.0, Z=10.8) (EXACT blueprint.jpg & IMG_5118 & kitchenfloor1!)
    h('group', { name: 'oblique-kitchen-entry', position: [16.3, Y, 9.1], rotation: [0, -Math.PI / 4, 0] },
      h('mesh', { geometry: obliqueWallGeom, position: [0, 0, -IT / 2], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h('group', { position: [0, 3.45, 0] },
        h('mesh', { position: [-1.68, 0, 0] }, h('boxGeometry', { args: [0.18, 6.9, IT + 0.09] }), h('meshStandardMaterial', { color: '#faf9f5' })),
        h('mesh', { position: [1.68, 0, 0] }, h('boxGeometry', { args: [0.18, 6.9, IT + 0.09] }), h('meshStandardMaterial', { color: '#faf9f5' })),
        h('mesh', { position: [0, 3.54, 0] }, h('boxGeometry', { args: [3.55, 0.22, IT + 0.09] }), h('meshStandardMaterial', { color: '#faf9f5' })))),

    // 6) Attic & Basement Stairwell Enclosure Walls (stairs run SOUTH +Z along X = 3.4..6.4, dead-aligned with Living Room arch!)
    // East wall of stairwell (X = 6.4, Z = 0.5..10.4) — separates stairs & landing from Hutch/Kitchen
    h(Wall, { axis: 'z', fixed: 6.4, min: 0.5, max: 10.4, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
    // West wall of stairwell (X = 3.4, Z = 3.7..13.2) — clean solid wall between Attic Stairs & Bedroom 1!
    h(Wall, { axis: 'z', fixed: 3.4, min: 3.7, max: 13.2, y: Y, height: H, thickness: IT, color: '#f6f5f0' }),
    // Doorframe header around the Attic Stairs entrance (Z = 3.7, X = 3.4..6.4, EXACTLY aligned with arch at Z = 0.5!)
    h('group', { position: [4.9, Y + 3.45, 3.7] },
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

      // 2) NORTH KITCHEN WALL (Z = 7.6, inside Kitchen behind Hutch/Connector wall!): Stainless Top-Freezer Fridge (X = 12.2, Z = 8.9)
      h('group', { name: 'refrigerator', position: [12.1, Y, 8.85] },
        h('mesh', { position: [0, 2.95, 0], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [2.5, 5.9, 2.4] }),
          h('meshStandardMaterial', { color: '#bcc2c8', metalness: 0.58, roughness: 0.34 })),
        h('mesh', { position: [0, 4.15, 1.21] },
          h('boxGeometry', { args: [2.46, 0.06, 0.04] }),
          h('meshStandardMaterial', { color: '#454a50' })),
        h('mesh', { position: [0, 7.05, -0.45], castShadow: true },
          h('boxGeometry', { args: [2.55, 1.85, 1.45] }),
          h('meshStandardMaterial', { color: sageCab, roughness: 0.52 }))),

      // 3) EAST BUMP-OUT WALL (X = 17.4, Z = 10.6..13.2): Dishwasher + Kitchen Sink under small East window (blueprint.jpg & kitchenfloor1!)
      h('group', { name: 'dishwasher', position: [16.4, Y, 10.8] },
        h('mesh', { position: [0, 1.48, 0], castShadow: true },
          h('boxGeometry', { args: [1.95, 2.95, 1.96] }),
          h('meshStandardMaterial', { color: '#adb4ba', metalness: 0.58, roughness: 0.34 })),
        h('mesh', { position: [-0.99, 2.72, 0] },
          h('boxGeometry', { args: [0.06, 0.38, 1.92] }),
          h('meshStandardMaterial', { color: '#26292e', roughness: 0.4 }))),
      h('mesh', { position: [16.9, Y + 6.45, 10.8], castShadow: true },
        h('boxGeometry', { args: [1.05, 3.05, 2.05] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [16.4, Y + 1.5, 12.35], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [2.05, 3.0, 2.0] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [16.35, Y + 3.06, 11.6], receiveShadow: true },
        h('boxGeometry', { args: [2.18, 0.14, 3.6] }),
        h('meshStandardMaterial', { color: counterTan, roughness: 0.55 })),
      h('mesh', { position: [16.45, Y + 3.14, 12.25] },
        h('boxGeometry', { args: [1.45, 0.04, 1.85] }),
        h('meshStandardMaterial', { color: '#8e969e', metalness: 0.72, roughness: 0.28 })),
      h('group', { position: [17.1, Y + 3.15, 12.25] },
        h('mesh', { position: [0, 0.55, 0] },
          h('cylinderGeometry', { args: [0.045, 0.055, 1.1, 10] }),
          h('meshStandardMaterial', { color: '#d8dde2', metalness: 0.85, roughness: 0.2 })),
        h('mesh', { position: [-0.24, 1.05, 0], rotation: [0, 0, Math.PI / 2] },
          h('cylinderGeometry', { args: [0.04, 0.04, 0.48, 10] }),
          h('meshStandardMaterial', { color: '#d8dde2', metalness: 0.85, roughness: 0.2 }))),

      // 4) SOUTH WALL L-COUNTER (Z = 12.2, X = 11.4..16.2): Lower & Upper Pale-Sage Cabinets + Tan Counter (kitchen2floor1!)
      h('mesh', { position: [13.8, Y + 1.5, 12.2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [4.8, 3.0, 2.05] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),
      h('mesh', { position: [13.8, Y + 3.06, 12.15], receiveShadow: true },
        h('boxGeometry', { args: [4.9, 0.14, 2.18] }),
        h('meshStandardMaterial', { color: counterTan, roughness: 0.55 })),
      h('mesh', { position: [14.2, Y + 6.45, 12.65], castShadow: true },
        h('boxGeometry', { args: [5.4, 3.05, 1.15] }),
        h('meshStandardMaterial', { color: sageCab, roughness: 0.52 })),

      // 5) 3 Tiled Steps down to Coral Side Door & Basement Stair Landing (X = 6.4..8.0, Z = 10.2..13.2)
      [0, 1, 2].map(i =>
        h('mesh', { key: 'ks' + i, position: [7.75 - i * 0.62, Y - 0.5 - i * 0.62, 11.7], receiveShadow: true },
          h('boxGeometry', { args: [0.66, 0.62, 2.8] }),
          h('meshStandardMaterial', { map: tex.travertine, roughness: 0.65 }))),
      h('mesh', { position: [4.9, 5.65, 11.7], receiveShadow: true },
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
      // Wood handrail along Left (East, X = 6.02) side of attic stairs (IMG_5120!)
      h('mesh', { position: [6.02, Y + 6.9, 7.25], rotation: [Math.atan2(9.0, 6.85) - Math.PI / 2, 0, 0] },
        h('cylinderGeometry', { args: [0.065, 0.065, 10.3, 10] }),
        h('meshStandardMaterial', { color: '#a8723c', roughness: 0.5 }))),

    // ── Recessed Tray Ceilings & Dining Chandelier ──
    showCeilings && h('group', { name: 'floor1-tray-ceilings' },
      h('mesh', { position: [11.0, HOUSE.ceil1Y - 0.18, -12.6] },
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

// ─── Animated Proposed Second-Floor Attic Bathroom (exact match to /bath "angle-wallheater") ──
function AnimatedAtticBath({ visible, autoCutaway }) {
  const tex = useMemo(() => getTextures(), [])
  const { camera } = useThree()
  const rootRef = useRef(null)
  const floorRef = useRef(null)
  const wallsRef = useRef(null)
  const eastWallRef = useRef(null)
  const eastTileRef = useRef(null)
  const showerRef = useRef(null)
  const fixturesRef = useRef(null)
  const doorPivotRef = useRef(null)
  const progRef = useRef(visible ? 1 : 0)

  const Y = HOUSE.floor2Y // 17.0
  const wt = 0.36         // 4.5" stud wall thickness matching /bath wallT=4.5"

  // Exact inch-to-world mapping anchored to the Attic Stairwell (X = 3.4..6.2, Z = 3.7..10.7)
  // Matches /bath/projects.json ("angle-wallheater"):
  //   u = 0..94.5" (East->West) maps to X = +6.32..-1.555 (flush against West knee wall & plumbing chase!)
  //   v = -34..+37.5" (South->North) maps to Z = +6.533..+0.575 (wraps North & West of attic stairs!)
  const toX = uIn => 6.32 - uIn / 12
  const toZ = vIn => 3.7 - vIn / 12

  const xEast = toX(0)      // +6.32
  const xNotch = toX(37.5)  // +3.195 (West side of stairs)
  const xWest = toX(94.5)   // -1.555 (West knee wall interior face)
  const zNorth = toZ(37.5)  // +0.575 (North entry door wall)
  const zStair = toZ(0)     // +3.70  (North edge of stairs)
  const zSouth = toZ(-34)   // +6.533 (South sink & towel warmer wall)

  // Attic interior ceiling height above Y = 17.0 along the West slope
  const vaultH = x => {
    if (x >= 2.8) return 8.15
    const t = Math.max(0, (x - (-2.0)) / (2.8 - (-2.0)))
    return 3.35 + t * (8.15 - 3.35)
  }

  // 1) L-shaped Dark Walnut LVP Floor (#5a3a24, exact 6-segment /bath polygon!)
  // Shape in (X, -Z) so rotateX(-PI/2) maps (x, y) -> (x, 0, -y)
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

  // 2) North Entry Wall (seg 4, Z = zNorth, X = xWest..xEast) sloped to attic roof with 28" doorway cutout!
  const doorWestX = toX(68.5) // +0.612 (off: 26" from u = 94.5")
  const doorEastX = toX(40.5) // +2.945 (w: 28" = 2.333')
  const doorH = 5.85          // clears West roof slope (vaultH(0.612) = 5.96') cleanly!
  const northWallGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(xWest, 0)
    s.lineTo(xEast, 0)
    s.lineTo(xEast, vaultH(xEast))
    s.lineTo(2.8, vaultH(2.8))
    s.lineTo(xWest, vaultH(xWest))
    s.closePath()
    const hole = new THREE.Path()
    hole.moveTo(doorWestX, 0.005)
    hole.lineTo(doorEastX, 0.005)
    hole.lineTo(doorEastX, doorH)
    hole.lineTo(doorWestX, doorH)
    hole.closePath()
    s.holes.push(hole)
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [xWest, xEast, doorWestX, doorEastX, doorH, wt])

  // 3) South Sink & Towel-Warmer Wall (seg 2, Z = zSouth, X = xWest..xNotch) sloped to attic roof!
  const southWallGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(xWest, 0)
    s.lineTo(xNotch, 0)
    s.lineTo(xNotch, vaultH(xNotch))
    s.lineTo(2.8, vaultH(2.8))
    s.lineTo(xWest, vaultH(xWest))
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: wt, bevelEnabled: false })
  }, [xWest, xNotch, wt])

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

    // Stage 5 (0.74..1.00): Smoked-glass entry door fades in & swings smoothly OUTWARD (-Z) into Primary Suite
    const pDoor = easeOut(seg(0.74, 1.0))
    if (doorPivotRef.current) {
      doorPivotRef.current.visible = pDoor > 0.01
      doorPivotRef.current.scale.set(1, Math.max(0.01, Math.min(1, pDoor * 2.2)), 1)
      doorPivotRef.current.rotation.y = -pDoor * 1.15 // swings ~66° outward (-Z) toward Primary Suite!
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

    // ── Stage 2: L-Shaped White Drywall Perimeter Walls (sloped cleanly to attic vault!) ──
    h('group', { ref: wallsRef, name: 'attic-bath-walls' },
      // North entry wall (seg 4) with 28" doorway opening
      h('mesh', { geometry: northWallGeom, position: [0, 0, zNorth - wt / 2], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // Crisp white casing around the 28" doorway
      h('group', { position: [(doorWestX + doorEastX) / 2, 0, zNorth] },
        h('mesh', { position: [-doorW / 2 - 0.06, doorH / 2, 0] }, h('boxGeometry', { args: [0.14, doorH, wt + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [doorW / 2 + 0.06, doorH / 2, 0] }, h('boxGeometry', { args: [0.14, doorH, wt + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
        h('mesh', { position: [0, doorH + 0.07, 0] }, h('boxGeometry', { args: [doorW + 0.26, 0.16, wt + 0.08] }), h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),
      // South sink & towel-warmer wall (seg 2)
      h('mesh', { geometry: southWallGeom, position: [0, 0, zSouth - wt / 2], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // West knee wall + plumbing chase infill back to westKneeX (-2.0)
      h('mesh', { position: [(xWest - 2.0) / 2, vaultH(xWest) / 2, (zNorth + zSouth) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [xWest - (-2.0) + 0.12, vaultH(xWest), zSouth - zNorth + wt] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // East shower wall (seg 5, X = xEast, Z = zNorth..zStair) — auto-cuts away when viewing from East!
      h('mesh', { ref: eastWallRef, position: [xEast, 8.15 / 2, (zNorth + zStair) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [wt, 8.15, zStair - zNorth + wt] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // Stair-North wall (seg 0, Z = zStair, X = xNotch..xEast)
      h('mesh', { position: [(xNotch + xEast) / 2, 8.15 / 2, zStair], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [xEast - xNotch + wt, 8.15, wt] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.84 })),
      // Stair-West wall (seg 1, X = xNotch, Z = zStair..zSouth)
      h('mesh', { position: [xNotch, 8.15 / 2, (zStair + zSouth) / 2], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [wt, 8.15, zSouth - zStair + wt] }),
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
      // 3 Sage-green 3x6 subway tile shower surround walls (East, North, South)
      h('mesh', { ref: eastTileRef, position: [xEast - wt / 2 - 0.03, 3.85, showerCz], receiveShadow: true },
        h('boxGeometry', { args: [0.06, 7.6, 2.92] }),
        h('meshStandardMaterial', { map: tex.sageSubwayTile, roughness: 0.34 })),
      h('mesh', { position: [showerCx, 3.85, zNorth + wt / 2 + 0.03], receiveShadow: true },
        h('boxGeometry', { args: [2.92, 7.6, 0.06] }),
        h('meshStandardMaterial', { map: tex.sageSubwayTile, roughness: 0.34 })),
      h('mesh', { position: [showerCx, 3.85, zStair - wt / 2 - 0.03], receiveShadow: true },
        h('boxGeometry', { args: [2.92, 7.6, 0.06] }),
        h('meshStandardMaterial', { map: tex.sageSubwayTile, roughness: 0.34 })),
      // Chrome mixing valve + gooseneck shower arm + rain showerhead (h = 80" = 6.67' on South shower wall!)
      h('group', { position: [showerCx, 0, zStair - wt / 2 - 0.08] },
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
      // Frameless clear glass enclosure on West side (X = 3.28): fixed South panel + slightly ajar North glass door
      h('mesh', { position: [3.28, 3.65, 2.95] },
        h('boxGeometry', { args: [0.04, 6.75, 1.32] }),
        h('meshStandardMaterial', { color: '#d9eef5', transparent: true, opacity: 0.36, roughness: 0.08, metalness: 0.1 })),
      h('group', { position: [3.28, 3.65, 0.78], rotation: [0, -0.35, 0] },
        h('mesh', { position: [0, 0, 0.78] },
          h('boxGeometry', { args: [0.04, 6.75, 1.54] }),
          h('meshStandardMaterial', { color: '#d9eef5', transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1 })),
        h('mesh', { position: [-0.07, 0.0, 1.38] },
          h('cylinderGeometry', { args: [0.03, 0.03, 0.72, 10] }),
          h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.18 })))),

    // ── Stage 4: Wall-Hung Sink (P-1), Heated Towel Warmer (P-5) & Toilet (P-2) ──
    h('group', { ref: fixturesRef, name: 'attic-bath-fixtures' },
      // P-1: Wall-Hung White Ceramic Sink (22" x 18", X = 1.945, backing on South wall Z = zSouth!)
      h('group', { name: 'attic-bath-sink', position: [sinkX, 0, zSouth - wt / 2] },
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
        h('mesh', { position: [0, 4.95, -0.135] },
          h('boxGeometry', { args: [1.54, 2.04, 0.025] }),
          h('meshStandardMaterial', { color: '#c4d8e6', metalness: 0.88, roughness: 0.08 })),
        h('mesh', { position: [0, 6.26, -0.14], rotation: [0, 0, Math.PI / 2] },
          h('cylinderGeometry', { args: [0.075, 0.075, 1.15, 12] }),
          h('meshStandardMaterial', { color: '#fff6e0', emissive: '#ffdf9e', emissiveIntensity: 0.48 }))),

      // P-5: Wall-Mounted Chrome Heated Towel Warmer Ladder (20" W x 30" H on South wall next to sink!)
      h('group', { name: 'attic-bath-towel-warmer', position: [towelX, 1.85, zSouth - wt / 2] },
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

    // ── Stage 5: Frosted Smoke-Grey Glass Entry Door (panel: "smoke", swing: "out", hinge: "end") ──
    h('group', { ref: doorPivotRef, name: 'attic-bath-smoke-door', position: [doorEastX - 0.06, 0, zNorth - wt / 2 - 0.04] },
      h('group', { position: [-(doorW - 0.12) / 2, 0, 0] },
        // White wood stiles & rails
        h('mesh', { position: [-(doorW - 0.12) / 2 + 0.09, doorH / 2, 0], castShadow: true },
          h('boxGeometry', { args: [0.18, doorH, 0.12] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.5 })),
        h('mesh', { position: [(doorW - 0.12) / 2 - 0.09, doorH / 2, 0], castShadow: true },
          h('boxGeometry', { args: [0.18, doorH, 0.12] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.5 })),
        h('mesh', { position: [0, doorH - 0.09, 0], castShadow: true },
          h('boxGeometry', { args: [doorW - 0.48, 0.18, 0.12] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.5 })),
        h('mesh', { position: [0, 0.18, 0], castShadow: true },
          h('boxGeometry', { args: [doorW - 0.48, 0.36, 0.12] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.5 })),
        // Frosted smoke-grey tinted glass panel (matches /bath panel: "smoke"!)
        h('mesh', { position: [0, 0.36 + (doorH - 0.54) / 2, 0] },
          h('boxGeometry', { args: [doorW - 0.46, doorH - 0.52, 0.045] }),
          h('meshStandardMaterial', { color: '#5b636e', transparent: true, opacity: 0.62, roughness: 0.48, metalness: 0.08 })),
        // Chrome lever handles on both sides
        [-0.1, 0.1].map((hz, i) =>
          h('mesh', { key: i, position: [-(doorW - 0.12) / 2 + 0.24, 2.95, hz] },
            h('boxGeometry', { args: [0.32, 0.055, 0.055] }),
            h('meshStandardMaterial', { color: '#d4dae0', metalness: 0.88, roughness: 0.2 })))))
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
  const westKneeX = -2.0
  const eastKneeX = 12.8
  const depth = 2.4       // 2.4' deep under the sloped roof eaves (clears exterior roof by >1'!)
  const frontH = 3.05     // sits cleanly inside the 3.4' knee wall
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

  // Exact non-overlapping runs right next to the existing North cubby shelves (Z = -12.6..-10.2)
  // Clears Proposed Attic Bath (West Z = 0.58..6.53) and Walk-In Closet (East Z = 1.4..9.0)!
  const geoms = useMemo(() => ({
    wMain: makeShellGeom(9.2, -1),  // West primary bedroom run: Z = -9.7..-0.5
    wSouth: makeShellGeom(4.8, -1), // West South alcove run: Z = +7.3..+12.1
    eMain: makeShellGeom(10.6, 1),  // East primary bedroom run: Z = -9.7..+0.9
    eSouth: makeShellGeom(3.0, 1)   // East South run: Z = +9.5..+12.5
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
      // West primary bedroom eave box (Z = -9.7..-0.5, right next to North cubby!)
      h('mesh', { geometry: geoms.wMain, position: [westKneeX - 0.12, 0.02, -5.1], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 })),
      // West South alcove eave box (Z = +7.3..+12.1)
      h('mesh', { geometry: geoms.wSouth, position: [westKneeX - 0.12, 0.02, 9.7], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 })),
      // East primary bedroom eave box (Z = -9.7..+0.9, right next to North cubby!)
      h('mesh', { geometry: geoms.eMain, position: [eastKneeX + 0.12, 0.02, -4.4], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 })),
      // East South alcove eave box (Z = +9.5..+12.5)
      h('mesh', { geometry: geoms.eSouth, position: [eastKneeX + 0.12, 0.02, 11.0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#e6ded0', roughness: 0.72 }))),

    // ── Stage 2 & 3: Craftsman Shaker Drawers, Cabinets & Open Oak Bookcases along both knee walls! ──
    h('group', { ref: frontsRef, name: 'attic-storage-millwork' },
      // WEST KNEE WALL (facing East +X into Primary Suite)
      h(DrawerBank, { x: westKneeX, z: -8.1, width: 2.75, dir: 1, openTopRef: openDrawerWRef }),
      h(CabinetBay, { x: westKneeX, z: -5.1, width: 2.85, dir: 1, openDoorRef: openDoorWRef }),
      h(DrawerBank, { x: westKneeX, z: -2.05, width: 2.75, dir: 1 }),
      // West South run (South of proposed Attic Bath!)
      h(DrawerBank, { x: westKneeX, z: 8.55, width: 2.25, dir: 1 }),
      h(OpenCubbyBay, { x: westKneeX, z: 10.95, width: 2.15, dir: 1 }),

      // EAST KNEE WALL (facing West -X into Primary Suite)
      h(DrawerBank, { x: eastKneeX, z: -8.0, width: 3.1, dir: -1 }),
      h(OpenCubbyBay, { x: eastKneeX, z: -4.45, width: 3.35, dir: -1 }),
      h(DrawerBank, { x: eastKneeX, z: -0.8, width: 3.1, dir: -1, openTopRef: openDrawerERef }),
      // East South run (South of walk-in closet!)
      h(DrawerBank, { x: eastKneeX, z: 11.0, width: 2.7, dir: -1 }))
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
  return h('group', { ref: rootRef, name: 'attic-closet-wardrobe', position: [0, HOUSE.floor2Y, 0], visible },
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
  return h('group', { ref: rootRef, name: 'attic-closet-office', position: [0, HOUSE.floor2Y, 0], visible },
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

// ─── Floor 2: Finished Attic (EXACT blueprint.jpg: 30'7" × 14'3" Primary + Front Clipped-Gable Closet!) ──
function FinishedAttic({ showRoof, autoCutaway, showAtticBath, showAtticStorage, showFurniture, showClosetWardrobe, showClosetOffice }) {
  const tex = useMemo(() => getTextures(), [])
  const { camera } = useThree()
  const northGableRef = useRef(null)
  const southGableRef = useRef(null)
  const frontClosetRef = useRef(null)

  const Y = HOUSE.floor2Y       // 17.0
  const KY = HOUSE.kneeY        // 20.4 (3.4' knee wall)
  const CY = HOUSE.atticCeilY   // 25.4 (8.4' collar ceiling)
  const WT = HOUSE.wallT
  const westKneeX = -2.0        // West knee wall (X = -2.0)
  const eastKneeX = 12.8        // East knee wall (X = +12.8 -> 14.8' wide matching 14'3"!)
  const midX = (westKneeX + eastKneeX) / 2 // 5.4 = ridgeX!
  const halfX = (eastKneeX - westKneeX) / 2 // 7.4
  const flatHalfX = 2.6

  // Main attic wood floor slab (X = -2.0..12.8, Z = -13.2..+13.2 with stairwell cutout X = 3.4..6.2, Z = 3.7..10.7)
  const atticFloorGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(westKneeX, -13.2)
    s.lineTo(eastKneeX, -13.2)
    s.lineTo(eastKneeX, 13.2)
    s.lineTo(westKneeX, 13.2)
    s.closePath()
    // Stairwell opening directly over Floor 1 attic stairs (X: 3.4..6.2, Z: 3.7..10.7 -> shape Y: -10.7..-3.7)
    const hole = new THREE.Path()
    hole.moveTo(3.4, -10.7)
    hole.lineTo(6.2, -10.7)
    hole.lineTo(6.2, -3.7)
    hole.lineTo(3.4, -3.7)
    hole.closePath()
    s.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  // North & South pentagonal gable walls (at Z = -13.2 & Z = +13.2, with wide horizontal bedroom windows!)
  const gableEndWithWinGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-halfX, 0)
    s.lineTo(halfX, 0)
    s.lineTo(halfX, KY - Y)
    s.lineTo(flatHalfX, CY - Y)
    s.lineTo(-flatHalfX, CY - Y)
    s.lineTo(-halfX, KY - Y)
    s.closePath()
    const win = new THREE.Path()
    win.moveTo(-2.7, 2.5); win.lineTo(2.7, 2.5); win.lineTo(2.7, 5.7); win.lineTo(-2.7, 5.7); win.closePath()
    s.holes.push(win)
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false })
  }, [Y, KY, CY, halfX])

  // East knee wall (X = 12.8, Z = -13.2..+13.2) with pentagonal walk-in closet doorway centered at Z = +5.2!
  // Plus optional carved under-eave storage bays when showAtticStorage is enabled!
  const buildEastKnee = withStorage => {
    const len = 26.4 // Z = -13.2..+13.2 -> u = z + 13.2 (so Z = +5.2 is u = 18.4!)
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
      // Carved under-eave storage openings (u = z + 13.2): Z = -9.6..+0.8 -> u = 3.6..14.0; Z = +9.6..+12.4 -> u = 22.8..25.6
      for (const [u0, u1] of [[3.6, 14.0], [22.8, 25.6]]) {
        const bay = new THREE.Path()
        bay.moveTo(u0, 0.05); bay.lineTo(u1, 0.05); bay.lineTo(u1, 2.98); bay.lineTo(u0, 2.98); bay.closePath()
        s.holes.push(bay)
      }
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false })
  }
  const eastKneeWithClosetGeom = useMemo(() => buildEastKnee(false), [Y, KY])
  const eastKneeWithStorageGeom = useMemo(() => buildEastKnee(true), [Y, KY])

  // West knee wall with carved under-eave storage bays (X = -2.0, Z = -13.2..+13.2) when showAtticStorage is enabled
  const westKneeWithStorageGeom = useMemo(() => {
    const len = 26.4
    const s = new THREE.Shape()
    s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, KY - Y); s.lineTo(0, KY - Y); s.closePath()
    // Z = -9.6..-0.6 -> u = 3.6..12.6; Z = +7.4..+12.0 -> u = 20.6..25.2
    for (const [u0, u1] of [[3.6, 12.6], [20.6, 25.2]]) {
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
    if (!autoCutaway) {
      if (northGableRef.current) northGableRef.current.visible = true
      if (southGableRef.current) southGableRef.current.visible = true
      if (frontClosetRef.current) frontClosetRef.current.visible = true
      return
    }
    const outside = camera.position.y > Y + 6 || Math.abs(camera.position.z) > 16 || camera.position.x > 28
    if (northGableRef.current) northGableRef.current.visible = !(outside && camera.position.z < -16)
    if (southGableRef.current) southGableRef.current.visible = !(outside && camera.position.z > 16 && !showRoof)
    if (frontClosetRef.current) frontClosetRef.current.visible = !(outside && camera.position.x > 28 && !showRoof)
  })

  const slopeRun = halfX - flatHalfX // 4.8
  const slopeRise = CY - KY          // 5.0
  const slopeLen = Math.hypot(slopeRun, slopeRise)
  const slopeAng = Math.atan2(slopeRise, slopeRun)

  return h('group', { name: 'floor2-finished-attic' },
    // Main attic wood plank floor
    h('mesh', { geometry: atticFloorGeom, position: [0, Y - 0.45, 0], receiveShadow: true, castShadow: true },
      h('meshStandardMaterial', { map: tex.atticFloor, roughness: 0.55 })),

    // Walk-in closet carpeted floor (X = 12.8..25.25, Z = 1.4..9.0 — matches blueprint.jpg!)
    h('mesh', { position: [19.02, Y - 0.22, 5.2], receiveShadow: true },
      h('boxGeometry', { args: [12.45, 0.45, 7.6] }),
      h('meshStandardMaterial', { map: tex.closetCarpet, roughness: 0.92 })),

    // North gable end wall + wide horizontal window (matches atticfloor2.webp!)
    h('group', { ref: northGableRef },
      h('mesh', { geometry: gableEndWithWinGeom, position: [midX, Y, -13.4], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.northZ + WT / 2, center: midX, sillY: Y + 2.5, width: 5.4, height: 3.2, style: 'double-wide', exteriorSide: -1, showExteriorTrim: showRoof }),
      [-3.7, 3.7].map((dx, i) =>
        h('mesh', { key: i, position: [midX + dx, Y + 4.85, -12.95] },
          h('boxGeometry', { args: [0.22, 0.35, 0.22] }),
          h('meshStandardMaterial', { color: '#6b553e', metalness: 0.55, roughness: 0.4 })))),

    // South gable end wall + window (Z = +13.2) — peels back in cutaway mode when viewing from South!
    h('group', { ref: southGableRef },
      h('mesh', { geometry: gableEndWithWinGeom, position: [midX, Y, 13.05], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h(WindowUnit, { axis: 'x', fixed: HOUSE.southZ - WT / 2, center: midX, sillY: Y + 2.5, width: 5.4, height: 3.2, style: 'double-wide', exteriorSide: 1, showExteriorTrim: showRoof })),

    // West knee wall (X = -2.0, Z = -13.2..+13.2 — carved open when built-in under-eave storage is shown!)
    showAtticStorage
      ? h('mesh', { geometry: westKneeWithStorageGeom, position: [westKneeX + 0.16, Y, -13.2], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 }))
      : h('mesh', { position: [westKneeX, Y + (KY - Y) / 2, 0], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [0.32, KY - Y, 26.4] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),

    // East knee wall with pentagonal walk-in closet doorway (X = +12.8, rotated -PI/2 so u=0 -> Z=-13.2, u=26.4 -> Z=+13.2!)
    h('mesh', {
      geometry: showAtticStorage ? eastKneeWithStorageGeom : eastKneeWithClosetGeom,
      position: [eastKneeX + 0.16, Y, -13.2], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true
    },
      h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),

    // Built-in recessed knee-wall cubby shelves on BOTH North corners (matches atticfloor2.webp!)
    [westKneeX + 0.18, eastKneeX - 0.18].map((sx, sideIdx) =>
      h('group', { key: 'cubby' + sideIdx, position: [sx, Y + 1.55, -11.4] },
        h('mesh', null,
          h('boxGeometry', { args: [0.32, 2.7, 2.4] }),
          h('meshStandardMaterial', { color: '#e6e4dc', roughness: 0.88 })),
        [-0.75, 0.0, 0.75].map((sy, i) =>
          h('mesh', { key: i, position: [sideIdx === 0 ? 0.08 : -0.08, sy, 0] },
            h('boxGeometry', { args: [0.36, 0.09, 2.28] }),
            h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.6 }))))),

    // White wood balustrade guarding the attic stairwell (X = 3.4..6.2, Z = 3.7..10.7 — matches attic2floor2.webp & blueprint.jpg!)
    // When the Proposed Attic Bath is shown, its North/West stair walls cleanly enclose Z = 3.7..6.53 on the West & Z = 3.7 on the North!
    h('group', { name: 'attic-stair-railing' },
      // West handrail (full length when bath hidden; South portion Z = 6.55..10.7 when bath shown!)
      h('mesh', { position: [3.4, Y + 3.05, showAtticBath ? 8.62 : 7.2], castShadow: true },
        h('boxGeometry', { args: [0.22, 0.16, showAtticBath ? 4.2 : 7.1] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      // North handrail (hidden when bath encloses the North end of the stairs)
      !showAtticBath && h('mesh', { position: [4.8, Y + 3.05, 3.7], castShadow: true },
        h('boxGeometry', { args: [2.9, 0.16, 0.22] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      // East handrail (always full length along X = 6.2)
      h('mesh', { position: [6.2, Y + 3.05, 7.2], castShadow: true },
        h('boxGeometry', { args: [0.22, 0.16, 7.1] }),
        h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 })),
      // Newel posts
      (showAtticBath ? [[6.2, 3.7], [3.4, 10.7], [6.2, 10.7]] : [[3.4, 3.7], [6.2, 3.7], [3.4, 10.7], [6.2, 10.7]]).map(([px, pz], i) =>
        h('mesh', { key: 'np' + i, position: [px, Y + 1.65, pz], castShadow: true },
          h('boxGeometry', { args: [0.32, 3.3, 0.32] }),
          h('meshStandardMaterial', { color: '#faf9f5', roughness: 0.55 }))),
      // Balusters
      Array.from({ length: 11 }, (_, i) => 4.2 + i * 0.60).map((bz, i) =>
        h(React.Fragment, { key: 'bal' + i },
          (!showAtticBath || bz > 6.6) && h('mesh', { position: [3.4, Y + 1.5, bz] },
            h('boxGeometry', { args: [0.08, 2.95, 0.08] }),
            h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.6 })),
          h('mesh', { position: [6.2, Y + 1.5, bz] },
            h('boxGeometry', { args: [0.08, 2.95, 0.08] }),
            h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.6 }))))),

    // Proposed Second-Floor Bathroom animated in/out around the North & West sides of the attic stairs!
    h(AnimatedAtticBath, { visible: Boolean(showAtticBath), autoCutaway: Boolean(autoCutaway && !showRoof) }),

    // Proposed Under-Eave Knee-Wall Built-In Storage animated in/out beside the existing cubby shelves!
    h(AnimatedAtticStorage, { visible: Boolean(showAtticStorage) }),

    // Adaptive Attic Furniture (automatically adapts when Attic Bath or Knee-Wall Storage is toggled!)
    h(AnimatedAtticFurniture, { visible: Boolean(showFurniture), showAtticBath: Boolean(showAtticBath), showAtticStorage: Boolean(showAtticStorage) }),

    // Walk-in closet front clipped-gable end wall + wooden clothes rod (matches attic3closetfloor2.webp!)
    h('group', { ref: frontClosetRef, name: 'attic-walkin-closet' },
      h('mesh', { geometry: closetEndGeom, position: [25.55, Y, 1.4], rotation: [0, -Math.PI / 2, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h(WindowUnit, { axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, center: 5.2, sillY: Y + 2.0, width: 2.7, height: 1.85, style: '6lite', exteriorSide: -1, showExteriorTrim: showRoof }),
      // Existing wooden clothes rod along North side of closet (Z = 2.8) — replaced by either closet layout
      !showClosetWardrobe && !showClosetOffice && h('mesh', { position: [19.0, Y + 4.15, 2.85], rotation: [0, 0, Math.PI / 2] },
        h('cylinderGeometry', { args: [0.06, 0.06, 8.6, 10] }),
        h('meshStandardMaterial', { color: '#b07b48', roughness: 0.55 })),
      // Low knee walls enclosing North & South sides of walk-in closet
      h('mesh', { position: [19.0, Y + 0.9, 1.56], castShadow: true },
        h('boxGeometry', { args: [12.4, 1.8, 0.32] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 })),
      h('mesh', { position: [19.0, Y + 0.9, 8.84], castShadow: true },
        h('boxGeometry', { args: [12.4, 1.8, 0.32] }),
        h('meshStandardMaterial', { color: '#f6f5f0', roughness: 0.85 }))),

    // Attic closet layouts: coats & clothes storage, or a small office under the gable window
    h(AnimatedClosetWardrobe, { visible: Boolean(showClosetWardrobe) }),
    h(AnimatedClosetOffice, { visible: Boolean(showClosetOffice) }),

    // Interior sloped vaulted ceiling planes (tucked cleanly below exterior roof!)
    showRoof && h('group', { name: 'attic-interior-vault' },
      // West slope
      h('mesh', { position: [(westKneeX + midX - flatHalfX) / 2, (KY + CY) / 2 - 0.15, 0], rotation: [0, Math.PI / 2, 0] },
        h('mesh', { rotation: [Math.PI / 2 - slopeAng, 0, 0] },
          h('planeGeometry', { args: [26.2, slopeLen] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide }))),
      // East slope
      h('mesh', { position: [(eastKneeX + midX + flatHalfX) / 2, (KY + CY) / 2 - 0.15, 0], rotation: [0, Math.PI / 2, 0] },
        h('mesh', { rotation: [Math.PI / 2 + slopeAng, 0, 0] },
          h('planeGeometry', { args: [26.2, slopeLen] }),
          h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide }))),
      // Flat collar-tie ridge ceiling
      h('mesh', { position: [midX, CY - 0.15, 0], rotation: [Math.PI / 2, 0, 0] },
        h('planeGeometry', { args: [flatHalfX * 2, 26.2] }),
        h('meshStandardMaterial', { color: '#f7f6f2', roughness: 0.88, side: THREE.DoubleSide })))
  )
}

// ─── Exterior Shell: Foundation Skirt, Front Steps, Chimney, Clipped-Gable Roof ─
function ExteriorShell({ showRoof, showFoundation, showMainExterior, showAttic }) {
  const tex = useMemo(() => getTextures(), [])
  const sage = '#8ea59f'

  // Main N-S Gable Roof (ONE clean unbroken plane on Back -X matching backofthehouse.png, ridge along X = 5.4!)
  const mainRoofGeom = useMemo(() => {
    const s = new THREE.Shape()
    const wX = HOUSE.backX - 1.1    // -10.85 (West back eave)
    const eX = HOUSE.frontX + 1.0   // +21.8  (East front eave over Living Room)
    const rX = HOUSE.ridgeX         // +5.4
    const eY = 16.05
    const rY = HOUSE.ridgeY
    const t = 0.68
    s.moveTo(wX, eY)
    s.lineTo(rX, rY)
    s.lineTo(eX, eY)
    s.lineTo(eX, eY - t)
    s.lineTo(rX, rY - t)
    s.lineTo(wX, eY - t)
    s.closePath()
    // Extrudes along +Z from -14.8 to +14.8 (29.6' N-S!)
    const g = new THREE.ExtrudeGeometry(s, { depth: 29.6, bevelEnabled: false })
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 10, (pos.getX(i) + pos.getY(i)) / 10)
    uv.needsUpdate = true
    return g
  }, [])

  // North & South Exterior Gable Triangles (Cedar Shake siding above Y=16.4, with attic window cutouts!)
  const nsGableWallGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(HOUSE.backX, HOUSE.ceil1Y - 0.1)
    s.lineTo(HOUSE.frontX, HOUSE.ceil1Y - 0.1)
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

  // Front Clipped (Jerkinhead) Gable Roof projecting EAST (+X) from main ridge X=5.4 out to X=26.65 (outside1.webp!)
  // Cross-section in world (Z, Y) via rotateY(+PI/2) where local +X -> world -Z, local +Z -> world +X!
  // Wait: simpler! Use rotateY(-PI/2) so local +X -> world +Z, local +Z -> world -X (extruding West from X=26.65 back to X=5.4)!
  const frontGableRoofGeom = useMemo(() => {
    const s = new THREE.Shape()
    const t = 0.65
    // In local X (= world Z): North slope sweeps down across coral front door to Z = -2.4, South slope to Z = +12.0, clipped top flat Z = 3.6..6.8 at Y = 24.4!
    s.moveTo(-2.4, 16.05)
    s.lineTo(3.6, 24.4)
    s.lineTo(6.8, 24.4)
    s.lineTo(12.0, 16.05)
    s.lineTo(12.0, 16.05 - t)
    s.lineTo(6.8, 24.4 - t)
    s.lineTo(3.6, 24.4 - t)
    s.lineTo(-2.4, 16.05 - t)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 21.3, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 10, (pos.getZ(i) + pos.getY(i)) / 10)
    uv.needsUpdate = true
    return g
  }, [])

  // Upper peak ridge prism behind clipped hip (X = 5.4..23.8)
  const frontClippedPeakGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(3.3, 24.25)
    s.lineTo(5.2, 26.55)
    s.lineTo(7.1, 24.25)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 18.5, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 8, pos.getZ(i) / 8)
    uv.needsUpdate = true
    return g
  }, [])

  // Clipped Jerkinhead Hip Facet at very front peak (X = 23.8..26.65, warm matching shingle texture!)
  const jerkinheadFacetGeom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const verts = new Float32Array([
      // Front sloped triangle facing +X (East)
      26.65, 24.25, 3.3,
      26.65, 24.25, 7.1,
      23.8, 26.55, 5.2,
      // North hip triangle
      26.65, 24.25, 3.3,
      23.8, 26.55, 5.2,
      23.8, 24.25, 3.3,
      // South hip triangle
      26.65, 24.25, 7.1,
      23.8, 24.25, 7.1,
      23.8, 26.55, 5.2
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

  // Front Clipped-Gable Cedar Shake Face (at X = 25.8, Z = -1.5..+10.8, with small 6-lite attic closet window!)
  const frontGableWallGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-1.5, HOUSE.ceil1Y - 0.1)
    s.lineTo(10.8, HOUSE.ceil1Y - 0.1)
    s.lineTo(10.8, 17.6)
    s.lineTo(6.75, 24.05)
    s.lineTo(3.65, 24.05)
    s.lineTo(-1.5, 16.9)
    s.closePath()
    const win = new THREE.Path()
    win.moveTo(3.85, 19.0); win.lineTo(6.55, 19.0); win.lineTo(6.55, 20.85); win.lineTo(3.85, 20.85); win.closePath()
    s.holes.push(win)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: false })
    g.rotateY(-Math.PI / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 14, pos.getY(i) / 14)
    uv.needsUpdate = true
    return g
  }, [])

  const foundY = (HOUSE.gradeY + HOUSE.floor1Y) / 2
  const foundH = HOUSE.floor1Y - HOUSE.gradeY // 2.8'

  return h('group', { name: 'exterior-architecture' },
    // ── Concrete Foundation Skirt & Front Concrete Steps (outside1.webp!) ──
    showFoundation && h('group', { name: 'foundation-and-steps' },
      // Clean architectural plinth at grade Y = 5.2
      h('mesh', { position: [8.0, HOUSE.gradeY - 0.18, 0], receiveShadow: true },
        h('boxGeometry', { args: [48, 0.36, 38] }),
        h('meshStandardMaterial', { color: '#dde3ea', roughness: 0.92 })),
      // Concrete foundation under Storage/Living/Kitchen East half (X = 6.4..20.8, Z = -13.75..10.8)
      h('mesh', { position: [13.6, foundY, -1.475], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [14.4, foundH, 24.55] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Foundation under Kitchen South strip (X = 6.4..18.0, Z = 10.8..13.75)
      h('mesh', { position: [12.2, foundY, 12.275], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [11.6, foundH, 2.95] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Foundation under Front Clipped Gable projection (X = 20.8..25.8, Z = -1.5..10.8)
      h('mesh', { position: [23.3, foundY, 4.65], castShadow: true, receiveShadow: true },
        h('boxGeometry', { args: [5.0, foundH, 12.3] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Smooth painted concrete wrap around exposed basement exterior perimeter
      h('mesh', { position: [-1.675, foundY, -13.78], receiveShadow: true },
        h('boxGeometry', { args: [16.15, foundH, 0.14] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      h('mesh', { position: [-9.78, foundY, 0], receiveShadow: true },
        h('boxGeometry', { args: [0.14, foundH, 27.5] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Two low back-wall basement windows (matching backofthehouse.png & scene.js west wall!)
      [-2.4, 5.8].map((bz, i) =>
        h('group', { key: 'bw' + i, position: [-9.86, 6.1, bz] },
          h('mesh', null, h('boxGeometry', { args: [0.12, 1.3, 3.0] }), h('meshStandardMaterial', { color: sage })),
          h('mesh', { position: [-0.03, 0, 0] }, h('boxGeometry', { args: [0.08, 0.95, 2.6] }), h('meshStandardMaterial', { color: '#42494d', roughness: 0.4 })))),
      h('mesh', { position: [-5.0, foundY, 13.78], receiveShadow: true },
        h('boxGeometry', { args: [9.5, foundH, 0.14] }),
        h('meshStandardMaterial', { color: '#d8d6ce', roughness: 0.9 })),
      // Sage-green trim collar around South basement window (X = 1.55, Z = 13.75 — matches sidehousebackyard.webp!)
      h('group', { position: [1.55, 6.2, 13.84] },
        h('mesh', { position: [0, 0.86, 0] }, h('boxGeometry', { args: [3.15, 0.2, 0.14] }), h('meshStandardMaterial', { color: sage })),
        h('mesh', { position: [0, -0.86, 0] }, h('boxGeometry', { args: [3.15, 0.2, 0.18] }), h('meshStandardMaterial', { color: sage })),
        h('mesh', { position: [-1.48, 0, 0] }, h('boxGeometry', { args: [0.2, 1.7, 0.14] }), h('meshStandardMaterial', { color: sage })),
        h('mesh', { position: [1.48, 0, 0] }, h('boxGeometry', { args: [0.2, 1.7, 0.14] }), h('meshStandardMaterial', { color: sage }))),

      // ── Front Concrete Porch Landing & 4 Steps + Matte Black Wrought-Iron Railings (descending EAST +X at Z=0.8!) ──
      h('group', { name: 'front-concrete-steps', position: [HOUSE.gableFrontX, HOUSE.gradeY, 0.8], rotation: [0, -Math.PI / 2, 0] },
        h('mesh', { position: [0, 1.25, -1.25], castShadow: true, receiveShadow: true },
          h('boxGeometry', { args: [4.6, 2.5, 2.5] }),
          h('meshStandardMaterial', { color: '#9c9a92', roughness: 0.94 })),
        [0, 1, 2, 3].map(i =>
          h('mesh', { key: i, position: [0, 2.05 - i * 0.56 - 0.28, -2.5 - i * 0.92 - 0.46], castShadow: true, receiveShadow: true },
            h('boxGeometry', { args: [4.6, 2.05 - i * 0.56, 0.94] }),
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
                h('meshStandardMaterial', { color: '#24272c', metalness: 0.72, roughness: 0.35 }))))))),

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
      // Main N-S composition-shingle gable roof (clean single back plane matching backofthehouse.png!)
      h('mesh', { geometry: mainRoofGeom, position: [0, 0, -14.8], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      // North & South exterior gable cedar-shake triangles (South gable matches sidehousebackyard.webp!)
      h('mesh', { geometry: nsGableWallGeom, position: [0, 0, HOUSE.northZ], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.cedarShake, color: '#eceae2', roughness: 0.85 })),
      h('mesh', { geometry: nsGableWallGeom, position: [0, 0, HOUSE.southZ - 0.52], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.cedarShake, color: '#eceae2', roughness: 0.85 })),
      // Sage-green main eaves fascia boards (West back eave & East front eave)
      h('mesh', { position: [HOUSE.backX - 1.12, 16.0, 0] },
        h('boxGeometry', { args: [0.22, 0.42, 29.6] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [HOUSE.frontX + 1.02, 16.0, -8.2] },
        h('boxGeometry', { args: [0.22, 0.42, 13.4] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),

      // Front Clipped (Jerkinhead) Gable Roof & Cedar Shake Face (outside1.webp!)
      h('mesh', { geometry: frontGableRoofGeom, position: [26.65, 0, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      h('mesh', { geometry: frontClippedPeakGeom, position: [23.8, 0, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })),
      h('mesh', { geometry: jerkinheadFacetGeom, castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92, side: THREE.DoubleSide })),
      h('mesh', { geometry: frontGableWallGeom, position: [HOUSE.gableFrontX, 0, 0], castShadow: true, receiveShadow: true },
        h('meshStandardMaterial', { map: tex.cedarShake, color: '#eceae2', roughness: 0.85 })),

      // Sage-green front gable bargeboards (outside1.webp!)
      h('mesh', { position: [26.45, 20.15, 0.6], rotation: [-Math.atan2(8.35, 6.0), 0, 0] },
        h('boxGeometry', { args: [0.55, 0.36, 10.4] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [26.45, 20.15, 9.4], rotation: [Math.atan2(8.35, 5.2), 0, 0] },
        h('boxGeometry', { args: [0.55, 0.36, 9.9] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),
      h('mesh', { position: [26.52, 24.3, 5.2] },
        h('boxGeometry', { args: [0.48, 0.36, 3.6] }),
        h('meshStandardMaterial', { color: sage, roughness: 0.72 })),

      // Small Kitchen South Bump-Out Eave Roof (X = 17.5..19.2, Z = 10.6..14.4 — tiny eave visible on far left of outside1.webp!)
      h('mesh', { position: [18.1, 16.45, 12.6], rotation: [0.16, 0, 0], castShadow: true },
        h('boxGeometry', { args: [1.8, 0.38, 3.8] }),
        h('meshStandardMaterial', { map: tex.roofShingle, roughness: 0.92 })))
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
    const outside = camera.position.x < -10 || camera.position.x > HOUSE.gableFrontX + 1 ||
      camera.position.z < -14 || camera.position.z > HOUSE.southZ + 1 || camera.position.y > H + 1.5
    if (frontRef.current) frontRef.current.visible = !(outside && camera.position.x > 16)
    if (southRef.current) southRef.current.visible = !(outside && camera.position.z > 10)
    if (northRef.current) northRef.current.visible = !(outside && camera.position.z < -8)
  })

  // L-shaped concrete floor slab matching STORAGE (17'2" × 15'11") on blueprint.jpg
  // Shape in (X, -Z) so rotateX(-PI/2) maps (x, y) -> (x, 0, -y)
  const slabGeom = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(HOUSE.basementEastX, -HOUSE.southZ)
    s.lineTo(HOUSE.kitchenEastX, -HOUSE.southZ)
    s.lineTo(HOUSE.kitchenEastX, -HOUSE.diningSouthZ)
    s.lineTo(HOUSE.gableFrontX, -HOUSE.diningSouthZ)
    s.lineTo(HOUSE.gableFrontX, -northZ)
    s.lineTo(HOUSE.basementEastX, -northZ)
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

    // Concrete foundation footing curb along perimeter
    h('mesh', { position: [16.1, 0.08, northZ + WT / 2], receiveShadow: true },
      h('boxGeometry', { args: [19.0, 0.16, WT] }),
      h('meshStandardMaterial', { color: '#9c9a92', roughness: 0.92 })),

    // NORTH wall of Storage room (Z = -1.75, X = 6.4..25.8 — separates Storage from unexcavated crawlspace under Living Room!)
    h('group', { ref: northRef, name: 'storage-north-wall' },
      h(Wall, {
        axis: 'x', fixed: northZ + WT / 2, min: HOUSE.basementEastX + WT / 2, max: HOUSE.gableFrontX,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9
      })),

    // SOUTH walls of Storage room (Z = 13.75 with driveway basement window + jog at X = 18.0 + Dining alcove South wall Z = 10.8!)
    h('group', { ref: southRef, name: 'storage-south-wall' },
      // Main South wall under Kitchen (Z = 13.75, X = 6.4..18.0) with basement window at X = 12.6 (matches blueprint.jpg!)
      h(Wall, {
        axis: 'x', fixed: HOUSE.southZ - WT / 2, min: HOUSE.basementEastX + WT / 2, max: HOUSE.kitchenEastX,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9,
        openings: [{ center: 12.6, bottomY: 5.38, width: 2.8, height: 1.45 }]
      }),
      h(BasementWin, { axis: 'x', x: 12.6, z: HOUSE.southZ - WT / 2 }),
      // Jog wall stepping North under Kitchen East bump-out (X = 18.0, Z = 10.8..13.75)
      h(Wall, {
        axis: 'z', fixed: HOUSE.kitchenEastX - WT / 2, min: HOUSE.diningSouthZ - WT, max: HOUSE.southZ,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9
      }),
      // Alcove South wall under Dining Room (Z = 10.8, X = 18.0..25.8)
      h(Wall, {
        axis: 'x', fixed: HOUSE.diningSouthZ - WT / 2, min: HOUSE.kitchenEastX - WT, max: HOUSE.gableFrontX,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9
      })),

    // FRONT (EAST) wall of Storage room under Front Gable (X = 25.8, Z = -1.75..10.8) with basement window at Z = 5.2 (matches blueprint.jpg!)
    h('group', { ref: frontRef, name: 'storage-front-wall' },
      h(Wall, {
        axis: 'z', fixed: HOUSE.gableFrontX - WT / 2, min: northZ, max: HOUSE.diningSouthZ,
        y: 0, height: H, thickness: WT, color: '#d4d1c8', map: tex.concreteWall, roughness: 0.9,
        openings: [{ center: 5.2, bottomY: 5.38, width: 2.8, height: 1.45 }]
      }),
      h(BasementWin, { axis: 'z', x: HOUSE.gableFrontX - WT / 2, z: 5.2 }))
  )
}

// ─── Floating Architectural Room Pins ─────────────────────────────────────────
function RoomLabels({ visible, showMain, showAttic, showAtticBath, showAtticStorage, showBasement, showRoof, showClosetWardrobe, showClosetOffice }) {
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
        pins.push(['Proposed Attic Bath (/bath)', [2.4, 25.5, 3.0], true])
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

// ─── Smooth Orbit Camera Controller (matches BasementScene feel) ──────────────
function HouseCameraRig({ activePreset, transitionTrigger }) {
  const controlsRef = useRef(null)
  const { camera } = useThree()
  const goalPos = useRef(new THREE.Vector3(...activePreset.position))
  const goalTarget = useRef(new THREE.Vector3(...activePreset.target))
  const animating = useRef(false)
  const mounted = useRef(false)

  useEffect(() => {
    goalPos.current.set(...activePreset.position)
    goalTarget.current.set(...activePreset.target)
    if (!mounted.current && controlsRef.current) {
      mounted.current = true
      camera.position.copy(goalPos.current)
      controlsRef.current.target.copy(goalTarget.current)
      controlsRef.current.update()
      animating.current = false
      return
    }
    mounted.current = true
    animating.current = true
  }, [activePreset, transitionTrigger, camera])

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return
    const k = 1 - Math.exp(-5.5 * Math.min(delta, 0.05))
    camera.position.lerp(goalPos.current, k)
    controlsRef.current.target.lerp(goalTarget.current, k)
    controlsRef.current.update()
    if (camera.position.distanceTo(goalPos.current) < 0.05 &&
        controlsRef.current.target.distanceTo(goalTarget.current) < 0.05) {
      camera.position.copy(goalPos.current)
      controlsRef.current.target.copy(goalTarget.current)
      controlsRef.current.update()
      animating.current = false
    }
  })

  return h(OrbitControls, {
    ref: controlsRef,
    makeDefault: true,
    enableDamping: true,
    dampingFactor: 0.07,
    minDistance: 2.0,
    maxDistance: 105,
    maxPolarAngle: Math.PI * 0.495,
    onStart: () => { animating.current = false }
  })
}

// ─── Main Exported Whole-House 3D Scene (same architectural studio style!) ────
export function HouseScene({ layers, activePreset, transitionTrigger }) {
  const showRoof = layers.showRoof
  const showAttic = layers.showAttic
  const showAtticBath = Boolean(layers.showAtticBath)
  const showAtticStorage = Boolean(layers.showAtticStorage)
  const showFurniture = Boolean(layers.showFurniture)
  const showClosetWardrobe = Boolean(layers.showClosetWardrobe)
  const showClosetOffice = Boolean(layers.showClosetOffice)
  const showMain = layers.showMain
  const showBasement = layers.showBasement
  const autoCutaway = layers.autoCutawayWalls
  const showLabels = layers.showLabels

  return h(React.Fragment, null,
    h('color', { attach: 'background', args: ['#edf1f5'] }),
    h('fog', { attach: 'fog', args: ['#edf1f5', 85, 175] }),
    h(HouseCameraRig, { activePreset, transitionTrigger }),

    h('ambientLight', { intensity: 0.62, color: '#f8fafc' }),
    h('hemisphereLight', { args: ['#f5f9ff', '#b2a898', 0.72] }),
    h('directionalLight', {
      position: [36, 46, 26],
      intensity: 1.05,
      color: '#fffbf2',
      castShadow: true,
      'shadow-mapSize-width': 2048,
      'shadow-mapSize-height': 2048,
      'shadow-camera-left': -38,
      'shadow-camera-right': 38,
      'shadow-camera-top': 38,
      'shadow-camera-bottom': -38,
      'shadow-camera-far': 140,
      'shadow-bias': -0.0004,
      'shadow-normalBias': 0.05
    }),
    h('directionalLight', { position: [-28, 26, -24], intensity: 0.36, color: '#dceaf8' }),

    // ── Level 0: Exact Existing Barebone Basement from scene.js (stage 0) + Storage Room behind stair door ──
    showBasement && h('group', { name: 'existing-barebone-basement' },
      h(BasementShell, { showCeiling: false, autoCutawayWalls: autoCutaway && !showMain, renovationStep: 0 }),
      h(BasementBeamPosts, null),
      h(BasementStairs, { showUpperEnclosure: false, replaceSlatsWithWall: false, hasFinishedRailing: false }),
      h(BasementMechanicals, { showMechanicals: true, showAppliances: true, boxedCeilingDucts: false, bathUpgraded: false }),
      h(BasementStorageRoom, { autoCutaway: autoCutaway && !showMain })),

    // ── Level 1: Blueprint-Accurate Main Floor ──
    showMain && h(MainFloor, {
      autoCutaway: autoCutaway && !showRoof,
      showCeilings: showAttic || showRoof,
      showExterior: showRoof || !autoCutaway,
      showFurniture
    }),

    // ── Level 2: Blueprint-Accurate Finished Attic (+ animated Proposed Attic Bath, Built-In Storage & Furniture!) ──
    showAttic && h(FinishedAttic, { showRoof, autoCutaway, showAtticBath, showAtticStorage, showFurniture, showClosetWardrobe, showClosetOffice }),

    // ── Exterior Shell (Foundation skirt, front concrete steps, brick chimney, clipped-gable roof) ──
    h(ExteriorShell, {
      showRoof,
      showFoundation: showMain && (showRoof || !showBasement),
      showMainExterior: showMain,
      showAttic
    }),

    // ── Room Labels ──
    h(RoomLabels, { visible: showLabels, showMain, showAttic, showAtticBath, showAtticStorage, showBasement, showRoof, showClosetWardrobe, showClosetOffice }),

    // ── Studio Ground Grid ──
    h(Grid, {
      position: [8.0, showMain && (showRoof || !showBasement) ? HOUSE.gradeY - 0.38 : -0.52, 0],
      args: [120, 120],
      cellSize: 1,
      cellThickness: 0.55,
      cellColor: '#d3dce6',
      sectionSize: 5,
      sectionThickness: 1,
      sectionColor: '#b5c3d4',
      fadeDistance: 95,
      fadeStrength: 1.2
    })
  )
}
