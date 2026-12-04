import shader from './snow_effect.wgsl?raw';

export interface Snowflake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  diameter: number;
  depth: number;
}

export async function createWebGpuSnow(canvas: HTMLCanvasElement) {
  const { gpu: api } = navigator as Partial<Navigator>;
  if (!api) return;
  const adapter = await api.requestAdapter({ powerPreference: 'low-power' });
  if (!adapter) return;

  const device = await adapter.requestDevice();
  try {
    const context = canvas.getContext('webgpu');
    if (!context) {
      device.destroy();
      return;
    }
    const format = api.getPreferredCanvasFormat();
    const code = device.createShaderModule({ code: shader });
    const over: GPUBlendComponent = {
      srcFactor: 'one',
      dstFactor: 'one-minus-src-alpha',
    };
    const [compute, render] = await Promise.all([
      device.createComputePipelineAsync({
        layout: 'auto',
        compute: { module: code, entryPoint: 'fall' },
      }),
      device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module: code, entryPoint: 'quad' },
        fragment: {
          module: code,
          entryPoint: 'shade',
          targets: [{ format, blend: { color: over, alpha: over } }],
        },
        primitive: { topology: 'triangle-strip' },
      }),
    ]);
    context.configure({ device, format, alphaMode: 'premultiplied' });
    const uniform = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    let buffer: GPUBuffer | undefined;
    let simulation: GPUBindGroup;
    let flakes: GPUBindGroup;
    let count = 0;
    const frameData = new Float32Array(4);

    return {
      lost: device.lost,
      setParticles(particles: Snowflake[]) {
        count = particles.length;
        buffer?.destroy();
        const values = new Float32Array(count * 6);
        particles.forEach((p, i) => {
          values.set([p.x, p.y, p.vx, p.vy, p.diameter, p.depth], 6 * i);
        });
        buffer = device.createBuffer({
          size: values.byteLength,
          usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        });
        device.queue.writeBuffer(buffer, 0, values);
        simulation = device.createBindGroup({
          layout: compute.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: uniform } },
            { binding: 1, resource: { buffer } },
          ],
        });
        flakes = device.createBindGroup({
          layout: render.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: uniform } },
            { binding: 2, resource: { buffer } },
          ],
        });
      },
      draw(width: number, height: number, elapsed: number, wind: number) {
        frameData.set([width, height, wind, elapsed]);
        device.queue.writeBuffer(uniform, 0, frameData);
        const encoder = device.createCommandEncoder();
        const update = encoder.beginComputePass();
        update.setPipeline(compute);
        update.setBindGroup(0, simulation);
        update.dispatchWorkgroups(Math.ceil(count / 64));
        update.end();
        const draw = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: context.getCurrentTexture().createView(),
              clearValue: [0, 0, 0, 0],
              loadOp: 'clear',
              storeOp: 'store',
            },
          ],
        });
        draw.setPipeline(render);
        draw.setBindGroup(0, flakes);
        draw.draw(4, count);
        draw.end();
        device.queue.submit([encoder.finish()]);
      },
      destroy() {
        context.unconfigure();
        device.destroy();
      },
    };
  } catch {
    device.destroy();
    return undefined;
  }
}
