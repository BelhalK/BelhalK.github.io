import {
  React, ReactDOM, Canvas, BasementScene, cameras, plans, phasesFor, toneMapping, useThree
} from './assets/scene.js'

const { createElement: h, useState, useRef, useEffect, useLayoutEffect } = React
const paths = {
  panel: 'M3 4h18v16H3zM15 4v16',
  down: 'm6 9 6 6 6-6',
  close: 'M6 6l12 12M6 18 18 6',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
  check: 'm4 12 5 5L20 6',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  stairs: 'M2 19h5v-5h5V9h5V4h5M3 22h19V8',
  laundry: 'M5 2h14v20H5zM5 7h14M8 4.5h.5M11 4.5h.5M16 14a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  bed: 'M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5H3zm2-7V5h14v6M12 5v6M4 18v2m16-2v2',
  expand: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  shrink: 'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5',
  plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
  fit: 'M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  play:'M6 4v16l13-8z', pause:'M6 5h4v14H6zM14 5h4v14h-4z',
  prev:'M5 5v14m14-14L9 12l10 7z', next:'M19 5v14M5 5l10 7-10 7z',
  replay:'M3 4v6h6M3.5 10A9 9 0 1 1 5 18',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
  ceiling:'M3 20V5h18v15M3 9h18M7 5 3 9m9-4L8 9m9-4-4 4m8-3-3 3',
  walls:'M3 19V7l9-4 9 4v12l-9-4zM12 3v12',
  mechanical:'M3 3h18v18H3zM18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 6v12m-6-6h12',
  bulb:'M9 18c0-5-4-4-4-9a7 7 0 1 1 14 0c0 5-4 4-4 9zM10 21h4',
  ruler:'M2 15 15 2l7 7L9 22zM6 11l3 3m0-6 2 2m1-5 3 3',
  plan:'M3 3h18v18H3zM3 11h5m4 0h9M14 11v5m0 3v2',
  arrow:'m9 6 6 6-6 6'
}
function icon(name, size = 18) {
  return h('svg', { viewBox:'0 0 24 24', width:size, height:size, stroke:'currentColor',
    strokeWidth:1.7, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true,
    fill:['play','pause','prev','next'].includes(name) ? 'currentColor' : 'none' },
    h('path', { d:paths[name] }))
}
function tool(name, title, onClick, props = {}) {
  return h('button', { title, 'aria-label': title, onClick, ...props }, icon(name))
}
function logo() {
  return h('svg', { width:34, height:36, viewBox:'0 0 34 36', fill:'currentColor', 'aria-hidden':true },
    h('path',{d:'M17 1 33 9.5 17 18 1 9.5z'}),
    h('path',{d:'M1 13 17 21.5 33 13v6L17 27.5 1 19z',opacity:.77}),
    h('path',{d:'M1 22.5 17 31 33 22.5v4L17 35 1 26.5z',opacity:.5}))
}

// Miniature plan and axonometric drawings distinguish the two whole-room views.
function drawing(top) {
  return h('svg',{className:'drawing', viewBox:'0 0 100 56', fill:'none', stroke:'currentColor',
    strokeWidth:1.6, strokeLinejoin:'round', 'aria-hidden':true},
    top ? h('g',null,
      h('path',{fill:'var(--wash)',d:'M16 6h68v44H16z'}),
      h('path',{d:'M43 6v17m0 7v20m0-20h13m8 0h20M70 30v20M43 17h12V6M22 12h15v20H22zM22 18h15M22 37h8v8h-8zM53 35h14m-14 4h14m-14 4h14m-14 4h14'}),
      h('path',{strokeWidth:3,d:'M16 22V6h13m41 0h14v13M16 40v10h9m49 0h10V36'})) :
    h('g',null,
      h('path',{fill:'var(--wash)',d:'M6 24 55 2l39 17v12L45 54 6 36z'}),
      h('path',{d:'M6 36 55 14l39 17M55 14V2M29 26V14l39 17v12M50 23l23-10m-23 10v12l17-8M30 27l20 8M6 24l39 18 49-23M45 42v12M14 30l25 11m-20-13 24 11M23 26l23 11'})))
}

const query = new URLSearchParams(location.search)
const initialPlan = ['1','option1'].includes(query.get('plan') || query.get('option')) ? 'option1' : 'option2'
const lastStep = plan => phasesFor(plan).at(-1).step
const initialStep = query.has('step') && phasesFor(initialPlan).some(p => p.step === Number(query.get('step')))
  ? Number(query.get('step')) : lastStep(initialPlan)
const views = cameras.map(view => {
  if (view.id === 'overview') return {...view, position:[-23,24,-13], target:[-1.3,0.35,0]}
  if (view.id === 'top-plan') return {...view, position:[-1.3,43,0.1]}
  return view
})
const initialView = views.find(v => v.id === query.get('view')) || views[0]
const layerNames = [
  ['showCeiling','Ceiling','ceiling'], ['autoCutawayWalls','Cutaway walls','walls'],
  ['showMechanicals','Mechanicals','mechanical'], ['showAppliances','Washer & dryer','laundry'],
  ['lightsOn','Lights','bulb'], ['showDimensions','Dimensions','ruler']
]
// Keep the original view, plan and step links valid. A shared orbit only
// supplies the initial pose, so Reset camera always returns to the preset.
function readPose() {
  const parts = query.get('pose')?.split(',')
  if (parts?.length !== 6 || parts.some(x=>!x || !Number.isFinite(+x) || Math.abs(+x)>1000)) return initialView
  const position = parts.slice(0,3).map(Number)
  const target = parts.slice(3).map(Number)
  const distance = Math.hypot(...position.map((x,i)=>x-target[i]))
  return distance >= 1.49 && distance <= 52.01 ? {...initialView,position,target} : initialView
}
const initialPose = readPose()
const labels = ['Existing','Framing','Insulation','Drywall','Flooring','Ceiling','Lighting','Bath','Bedroom','Utility']
const titles = ['Existing basement','Wall framing','Insulation','Drywall & trim','Oak flooring',
  'Ceiling & soffits','Recessed lighting','Bath & laundry','Bedroom & desk','Utility closet']
function defaultCeiling(view, step) {
  return !view.preferCeilingHidden || step === 5 || step === 6
}
function CameraControls({view, zoom, pose}) {
  const {camera,size,controls} = useThree()
  useLayoutEffect(() => {
    // Fit the long floor plate even when the viewport is taller than it is wide.
    const width = view.id === 'overview' ? 1.21 : 0.71
    const scale = view.preferCeilingHidden ? Math.max(1, width * size.height / size.width) : 1
    camera.fov = Math.atan(Math.tan(26 * Math.PI / 180) * scale) * 360 / Math.PI
    camera.updateProjectionMatrix()
  }, [camera, size, view])
  useEffect(() => {
    pose.current = () => controls && [...camera.position.toArray(), ...controls.target.toArray()]
    zoom.current = factor => {
      if (!controls) return
      const offset = camera.position.clone().sub(controls.target)
      offset.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor)))
      camera.position.copy(controls.target).add(offset)
      controls.update()
    }
  }, [camera, controls, zoom, pose])
  return null
}

function Inspector({view, selectView, layers, toggle, close}) {
  return h('aside', {id:'inspector','aria-label':'Viewer controls'},
    h('section',null,
      h('h2',null,'Camera views',tool('close','Close controls',close)),
      h('div',{className:'overview'},views.slice(0,2).map((v,i) =>
        h('button',{key:v.id,'aria-pressed':view === v,onClick:()=>selectView(v)},
          drawing(i === 1), i ? 'Floor plan' : '3D overview'))),
      views.slice(2,5).map((v,i) =>
        h('button',{key:v.id,className:'row','aria-pressed':view === v,onClick:()=>selectView(v)},
          icon(['stairs','laundry','bed'][i]),v.name,icon('arrow',15))),
      h('label',{className:'angles'},icon('camera'),
        h('select',{'aria-label':'Photo angles',value:view.photoRef ? view.id : '',
          onChange:e=>selectView(views.find(v=>v.id === e.target.value))},
          h('option',{value:'',disabled:true},'Photo angles'),
          views.filter(v=>v.photoRef).map(v=>h('option',{key:v.id,value:v.id},v.name+' · '+v.photoRef))),
        icon('down',15))),
    h('section',null,h('h2',null,'Layers'),
      layerNames.map(([key,label,img])=>h('button',{key,role:'switch','aria-checked':layers[key],
        className:'row',onClick:()=>toggle(key)},icon(img),label,h('span',{className:'switch'})))))
}

const compact = matchMedia('(max-width: 960px), (max-height: 620px)')
const pad = value => String(value).padStart(2,'0')
function Studio() {
  const [plan,setPlan] = useState(initialPlan)
  const [step,setStep] = useState(initialStep)
  const [view,setView] = useState(initialView)
  const [playing,play] = useState(false)
  const [animation,replay] = useState(0)
  const [transition,reset] = useState(0)
  const [narrow,setNarrow] = useState(compact.matches)
  const [panel,showPanel] = useState(!compact.matches)
  const [focus,setFocus] = useState(false)
  const [copied,setCopied] = useState(false)
  const [layers,setLayers] = useState(()=>{
    const bits = query.get('layers')
    if (/^[01]{6}$/.test(bits)) {
      return Object.fromEntries(layerNames.map(([key],i)=>[key,bits[i] === '1']))
    }
    return {autoCutawayWalls:true, showMechanicals:true, showAppliances:true,
      lightsOn:true, showDimensions:false, showCeiling:defaultCeiling(view,step)}
  })
  const pose = useRef(null)
  const zoom = useRef(null)
  const panelButton = useRef(null)
  const phases = phasesFor(plan)
  const last = lastStep(plan)
  const selected = phases[step]
  const description = plan === 'option2' && step >= 1 && step <= 3 ? [
    'A new bedroom wall and door separate the sleeping area from the open utility space.',
    'Rigid foam insulation lines the exterior walls around the bedroom and laundry area.',
    'Drywall wraps the bedroom and window recess. Open shelves fit under the stairs.'
  ][step-1] : selected.description

  function chooseStep(next, autoplay=false) {
    play(autoplay && next < last)
    setStep(next)
    replay(v=>v+1)
    if (next !== step) setLayers(v=>({...v,showCeiling:defaultCeiling(view,next)}))
  }
  function togglePlay() {
    if (playing) play(false)
    else if (step === last) chooseStep(0,true)
    else chooseStep(step+1,true)
  }
  function switchPlan(next) {
    play(false)
    setPlan(next)
    if (step === last) setStep(lastStep(next))
    replay(v=>v+1)
  }
  function closePanel() {
    showPanel(false)
    panelButton.current?.focus()
  }
  function selectView(next) {
    setView(next)
    reset(v=>v+1)
    setLayers(v=>({...v,showCeiling:defaultCeiling(next,step)}))
    if (compact.matches) closePanel()
  }
  function toggleFocus() {
    play(false)
    setFocus(v=>!v)
  }
  async function share() {
    const url = new URL(location.href)
    url.searchParams.set('view',view.id)
    url.searchParams.set('plan',plan)
    url.searchParams.set('step',step)
    url.searchParams.set('layers',layerNames.map(([key])=>Number(layers[key])).join(''))
    const orbit = pose.current?.()
    if (orbit) url.searchParams.set('pose',orbit.map(n=>+n.toFixed(4)).join(','))
    else url.searchParams.delete('pose')
    try {
      await navigator.clipboard.writeText(url.href)
      setCopied(true)
    } catch { window.prompt('Copy this view link',url.href) }
  }
  useEffect(()=>{
    if (!copied) return
    const timer = setTimeout(()=>setCopied(false),2000)
    return ()=>clearTimeout(timer)
  },[copied])
  useEffect(()=>{
    if (!playing) return
    const timer = setTimeout(()=>chooseStep(step+1,true),4000)
    return ()=>clearTimeout(timer)
  },[step,playing,view])
  useEffect(()=>{
    const resize = () => {
      setNarrow(compact.matches)
      showPanel(!compact.matches)
    }
    compact.addEventListener('change',resize)
    return ()=>compact.removeEventListener('change',resize)
  },[])
  useEffect(()=>{
    function key(e) {
      if (e.key === 'Escape') {
        if (focus) setFocus(false)
        else if (panel) closePanel()
        return
      }
      if ((compact.matches && panel && !focus) || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('select,input,textarea')) return
      if (e.key === 'ArrowRight' && step < last) chooseStep(step+1)
      else if (e.key === 'ArrowLeft' && step > 0) chooseStep(step-1)
      else if (e.key === ' ' && !e.target.closest('button') && !focus) togglePlay()
      else return
      e.preventDefault()
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  })

  const drawer = narrow && panel && !focus
  useEffect(()=>{
    if (drawer) document.querySelector('#inspector h2 button')?.focus()
  },[drawer])
  const inert = drawer ? '' : undefined
  return h('div',{className:'studio'+(focus?' focus':'')+(panel?' with-panel':'')},
    h('header',{inert},
      h('h1',null,logo(),'Basement Studio'),
      h('div',{className:'plans',role:'group','aria-label':'Framing plan'},
        plans.map((p,i)=>h('button',{key:p.id,title:p.description,'aria-pressed':p.id===plan,
          onClick:()=>{ if (p.id!==plan) switchPlan(p.id) }},
          h('span',null,'0'+(i+1)),i?'Enclosed bedroom':'Open bedroom'))),
      h('label',{className:'plan',title:plans.find(p=>p.id===plan).description},
        icon('plan'),h('select',{'aria-label':'Framing plan',value:plan,onChange:e=>switchPlan(e.target.value)},
          plans.map(p=>h('option',{key:p.id,value:p.id},p.label.replace('Option','Plan')))),icon('down',16)),
      h('div',{className:'tools'},
        h('button',{className:'share',onClick:share,title:'Copy link with camera, layers, plan and stage',
          'aria-label':copied?'Link copied':'Copy link'},icon(copied?'check':'link',16),h('span',null,copied?'Copied':'Copy link')),
        tool('panel',panel?'Hide controls':'Show controls',()=>showPanel(!panel),{
          ref:panelButton,'aria-controls':'inspector','aria-expanded':panel}))),
    h('main',{inert,'aria-label':'Interactive basement model'},
      h(Canvas,{shadows:true,dpr:[1,1.75],camera:{position:initialPose.position,fov:52,near:.1,far:180},
        gl:{antialias:true,toneMapping,toneMappingExposure:1.06}},
        h(BasementScene,{layers,activePreset:transition ? view : initialPose,transitionTrigger:transition,renovationStep:step,
          replayCounter:animation,framingOption:plan}),
        h(CameraControls,{view,zoom,pose})),
      h('div',{className:'compare floating','aria-label':'Compare renovation stages',role:'group'},
        h('button',{'aria-pressed':step===0,onClick:()=>chooseStep(0)},'Before'),
        h('button',{'aria-pressed':step===last,onClick:()=>chooseStep(last)},'After')),
      tool(focus?'shrink':'expand',focus?'Exit focus mode':'Focus on model',toggleFocus,{className:'expand floating'}),
      h('div',{className:view.preferCeilingHidden?'hint':'hint inside'},icon('mouse',16),'Drag to orbit',h('i'), 'Right-drag to pan'),
      h('div',{className:'zoom floating'},
        tool('minus','Zoom out',()=>zoom.current?.(1.2)),
        tool('plus','Zoom in',()=>zoom.current?.(1/1.2)),
        tool('fit','Reset camera',()=>reset(v=>v+1)))),
    panel && !focus && h(React.Fragment,null,
      h('button',{className:'scrim','aria-label':'Dismiss controls',onClick:closePanel}),
      h(Inspector,{view,selectView,layers,close:closePanel,toggle:key=>setLayers(v=>({...v,[key]:!v[key]}))})),
    h('footer',{inert},
      h('div',{className:'summary'},
        h('div',{className:'transport'},
          tool('prev','Previous stage',()=>chooseStep(step-1),{disabled:step===0}),
          tool(playing?'pause':'play',playing?'Pause walkthrough':'Play walkthrough',togglePlay,{className:'play'}),
          tool('next','Next stage',()=>chooseStep(step+1),{disabled:step===last}),
          tool('replay','Replay stage',()=>chooseStep(step),{disabled:step===0})),
        h('div',{className:'detail','aria-live':'polite'},
          h('h2',null,titles[step]),
          h('label',{className:'stage-select'},titles[step],icon('down',14),
            h('select',{'aria-label':'Select stage',value:step,onChange:e=>chooseStep(Number(e.target.value))},
              phases.map(({step:i})=>h('option',{key:i,value:i},pad(i)+'  '+titles[i])))),
          h('p',null,description)),
        h('div',{className:'counter'},'Stage ',h('b',null,pad(step)),' / '+pad(last))),
      h('nav',{'aria-label':'Renovation stages',style:{'--count':phases.length}},
        phases.map(({step:i})=>h('button',{key:i,onClick:()=>chooseStep(i),title:titles[i],
          'aria-label':'Stage '+i+' — '+titles[i],'aria-current':step===i?'step':undefined,
          className:i<step?'done':i===step?'current':''},
          h('span',{className:'node'},i<step && !narrow ? icon('check',13) : i),h('span',null,labels[i]))))))
}

class ViewerBoundary extends React.Component {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() {
    if (!this.state.failed) return this.props.children
    return h('div',{className:'loading'},h('h2',null,'The 3D viewer could not start.'),
      h('p',null,'Check that WebGL is enabled in your browser.'),
      h('button',{onClick:()=>location.reload()},'Try again'))
  }
}
ReactDOM.createRoot(document.getElementById('root')).render(h(ViewerBoundary,null,h(Studio)))
