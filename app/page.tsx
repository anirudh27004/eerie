'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { motion, AnimatePresence } from 'framer-motion'
import {
  trailVertexShader,
  trailFragmentShader,
  mainVertexShader,
  mainFragmentShader,
} from './shaders'
import Navbar from './Navbar'

type View = 'home' | 'about'

export default function Home() {
  const canvasRef  = useRef<HTMLCanvasElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [view,   setView]   = useState<View>('home')
  // Ref so the render-loop closure can read the latest view without re-wiring
  const viewRef = useRef<View>('home')
  useEffect(() => { viewRef.current = view }, [view])

  // ── Memoised Three.js resources ─────────────────────────────────────────────
  const { trailMat, mainMat, rtA, rtB, quadGeo } = useMemo(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth  : 1920
    const h = typeof window !== 'undefined' ? window.innerHeight : 1080

    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format:    THREE.RGBAFormat,
    }
    const rtA = new THREE.WebGLRenderTarget(w, h, rtOpts)
    const rtB = new THREE.WebGLRenderTarget(w, h, rtOpts)

    const quadGeo = new THREE.PlaneGeometry(2, 2)

    const trailMat = new THREE.ShaderMaterial({
      vertexShader:   trailVertexShader,
      fragmentShader: trailFragmentShader,
      uniforms: {
        uPrevTrail:  { value: null },
        uMouse:      { value: new THREE.Vector2(-1, -1) },
        uRadius:     { value: 0.20 },
        uVelocity:   { value: 0 },
        uResolution: { value: new THREE.Vector2(w, h) },
      },
    })

    const mainMat = new THREE.ShaderMaterial({
      vertexShader:   mainVertexShader,
      fragmentShader: mainFragmentShader,
      uniforms: {
        uImage1:     { value: null },
        uImage2:     { value: null },
        uTrail:      { value: null },
        uTime:       { value: 0 },
        uMouse:      { value: new THREE.Vector2(-1, -1) },
        uRadius:     { value: 0.20 },
        uResolution: { value: new THREE.Vector2(w, h) },
        uImageRes:   { value: new THREE.Vector2(1920, 1080) },
      },
    })

    return { trailMat, mainMat, rtA, rtB, quadGeo }
  }, []) // GPU resources — intentionally created once on mount

  // ── Dispose memoised GPU resources on unmount ─────────────────────────────
  useEffect(() => {
    return () => {
      rtA.dispose()
      rtB.dispose()
      trailMat.dispose()
      mainMat.dispose()
      quadGeo.dispose()
    }
  }, [rtA, rtB, trailMat, mainMat, quadGeo])

  // ── Render loop & event wiring ────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false })
    renderer.setPixelRatio(1)
    renderer.setSize(window.innerWidth, window.innerHeight)

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const trailScene = new THREE.Scene()
    const mainScene  = new THREE.Scene()
    const trailMesh  = new THREE.Mesh(quadGeo, trailMat)
    const mainMesh   = new THREE.Mesh(quadGeo, mainMat)
    trailScene.add(trailMesh)
    mainScene.add(mainMesh)

    THREE.DefaultLoadingManager.onLoad = () => setLoaded(true)

    const loader = new THREE.TextureLoader()
    loader.load('/image1.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      mainMat.uniforms.uImage1.value = tex
      mainMat.uniforms.uImageRes.value.set(tex.image.width, tex.image.height)
    })
    loader.load('/image2.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      mainMat.uniforms.uImage2.value = tex
    })

    // ── Mouse & velocity tracking ─────────────────────────────────────────
    const mouse     = new THREE.Vector2(-1, -1)
    const prevMouse = new THREE.Vector2(-1, -1)
    let velocity = 0

    const onMouseMove = (e: MouseEvent) => {
      // Freeze liquid reveal while the About overlay is active
      if (viewRef.current !== 'home') return
      mouse.set(
        e.clientX / window.innerWidth,
        1 - e.clientY / window.innerHeight,
      )
    }
    window.addEventListener('mousemove', onMouseMove)

    // ── Resize ─────────────────────────────────────────────────────────────
    const onResize = () => {
      const nw = window.innerWidth
      const nh = window.innerHeight
      renderer.setSize(nw, nh)
      rtA.setSize(nw, nh)
      rtB.setSize(nw, nh)
      trailMat.uniforms.uResolution.value.set(nw, nh)
      mainMat.uniforms.uResolution.value.set(nw, nh)
    }
    window.addEventListener('resize', onResize)

    // ── Ping-pong state ────────────────────────────────────────────────────
    let readRT  = rtA
    let writeRT = rtB
    let animId: number
    const clock = new THREE.Clock()

    const animate = () => {
      animId = requestAnimationFrame(animate)

      const dx    = mouse.x - prevMouse.x
      const dy    = mouse.y - prevMouse.y
      const speed = Math.sqrt(dx * dx + dy * dy)
      velocity = THREE.MathUtils.lerp(velocity, Math.min(speed * 55, 1), 0.18)
      prevMouse.copy(mouse)

      trailMat.uniforms.uPrevTrail.value = readRT.texture
      trailMat.uniforms.uMouse.value     = mouse
      trailMat.uniforms.uVelocity.value  = velocity
      renderer.setRenderTarget(writeRT)
      renderer.render(trailScene, camera)

      mainMat.uniforms.uTrail.value = writeRT.texture
      mainMat.uniforms.uTime.value  = clock.getElapsedTime()
      mainMat.uniforms.uMouse.value = mouse
      renderer.setRenderTarget(null)
      renderer.render(mainScene, camera)

      ;[readRT, writeRT] = [writeRT, readRT]
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('resize', onResize)
      trailScene.remove(trailMesh)
      mainScene.remove(mainMesh)
      renderer.dispose()
    }
  }, [trailMat, mainMat, rtA, rtB, quadGeo])

  return (
    <>
      {/* ── Loading curtain ── */}
      <motion.div
        className="fixed inset-0 z-[200] bg-black"
        initial={{ opacity: 1 }}
        animate={{ opacity: loaded ? 0 : 1 }}
        transition={{ duration: 0.9, ease: 'easeInOut' }}
        style={{ pointerEvents: loaded ? 'none' : 'all' }}
      />

      {/* ── About overlay — glassmorphism, below navbar ── */}
      <AnimatePresence>
        {view === 'about' && (
          <motion.div
            key="about"
            className="fixed inset-0 z-[50] flex items-center justify-center"
            style={{ backdropFilter: 'blur(40px)', background: 'rgba(0,0,0,0.45)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          >
            <div className="max-w-lg text-center px-10">
              <p className="text-white/20 tracking-[0.35em] text-[9px] uppercase mb-6">
                Interactive Experience
              </p>
              <h1 className="text-white text-4xl tracking-[0.25em] font-light uppercase mb-8 leading-tight">
                The Hidden Grove
              </h1>
              <p className="text-white/45 text-sm tracking-[0.1em] leading-relaxed">
                An interactive experiment exploring the hidden layers of nature
                through real-time GLSL shaders and fluid dynamics. Move your
                cursor to reveal what lies beneath the surface.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Navbar ── */}
      <Navbar onNavigate={setView} />

      {/* ── Three.js canvas — fixed, full viewport ── */}
      <canvas ref={canvasRef} className="fixed inset-0 z-0" style={{ display: 'block' }} />

      {/* ── Scroll area ── */}
      <div className="relative z-10 h-[200vh] pointer-events-none" />
    </>
  )
}
