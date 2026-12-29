import { useEffect, useRef } from 'react'
import shader from './mist.wgsl?raw'

export type EffectMode = 'on' | 'auto' | 'off'

export default function Atmosphere({ mode }: { mode: EffectMode }) {
  const target = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = target.current!
    if (mode === 'off') return
    const media = mode === 'auto' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    if (!navigator.gpu) return
    let disposed = false
    let device: GPUDevice | undefined
    let raf = 0
    let observer: ResizeObserver | undefined
    let last = 0
    let elapsed = 0

    function stop() {
      cancelAnimationFrame(raf)
      observer?.disconnect()
      canvas.style.opacity = '0'
      device?.destroy()
      device = undefined
    }
    async function init() {
      if (disposed || media?.matches || device) return
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' })
      if (!adapter || disposed || media?.matches) return
      const gpu = await adapter.requestDevice()
      if (disposed || media?.matches || device) {
        gpu.destroy()
        return
      }
      device = gpu
      gpu.lost.then((info) => {
        if (device === gpu) {
          console.warn('WebGPU lost', info.message)
          stop()
        }
      })
      gpu.onuncapturederror = (e) => console.warn(e.error.message)
      const ctx = canvas.getContext('webgpu')
      if (!ctx) {
        stop()
        return
      }
      const format = navigator.gpu.getPreferredCanvasFormat()
      ctx.configure({ device: gpu, format, alphaMode: 'premultiplied' })
      const module = gpu.createShaderModule({ code: shader })
      const pipeline = await gpu.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vertex' },
        fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
      })
      if (device !== gpu || disposed) return
      const buffer = gpu.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
      const bind = gpu.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer } }],
      })
      const values = new Float32Array(4)
      let busy = false
      function draw(now: number) {
        if (document.hidden || device !== gpu || disposed) return
        if (media?.matches) return stop()
        raf = requestAnimationFrame(draw)
        if (busy || now - last < 1000 / 24) return
        elapsed += Math.min(0.1, (now - last) / 1000)
        last = now
        values.set([canvas.width, canvas.height, elapsed, 0])
        gpu.queue.writeBuffer(buffer, 0, values)
        const encoder = gpu.createCommandEncoder()
        const pass = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: ctx!.getCurrentTexture().createView(),
              loadOp: 'clear',
              clearValue: [0, 0, 0, 0],
              storeOp: 'store',
            },
          ],
        })
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, bind)
        pass.draw(3)
        pass.end()
        gpu.queue.submit([encoder.finish()])
        busy = true
        gpu.queue.onSubmittedWorkDone().then(
          () => {
            busy = false
          },
          (err) => {
            console.warn('submission', err)
            stop()
          },
        )
      }
      function resize() {
        const scale = Math.min(1, Math.sqrt(650000 / Math.max(1, canvas.clientWidth * canvas.clientHeight)))
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale))
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale))
      }
      observer = new ResizeObserver(resize)
      observer.observe(canvas)
      resize()
      canvas.style.opacity = '1'
      resume = () => {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(draw)
      }
      resume()
    }
    let resume = () => {}
    function motion() {
      if (media?.matches) stop()
      else
        init().catch((error) => {
          console.warn('WebGPU:', error)
          stop()
        })
    }
    function visibility() {
      if (document.hidden) cancelAnimationFrame(raf)
      else resume()
    }
    document.addEventListener('visibilitychange', visibility)
    media?.addEventListener('change', motion)
    motion()
    return () => {
      disposed = true
      stop()
      document.removeEventListener('visibilitychange', visibility)
      media?.removeEventListener('change', motion)
    }
  }, [mode])
  return <canvas aria-hidden="true" ref={target} className="mist" />
}
