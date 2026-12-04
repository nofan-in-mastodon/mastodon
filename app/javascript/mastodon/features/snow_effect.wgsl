struct Frame {
  size: vec2f,
  wind: f32,
  dt: f32,
}

struct Flake {
  position: vec2f,
  velocity: vec2f,
  diameter: f32,
  depth: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var<storage, read_write> simulation: array<Flake>;
@group(0) @binding(2) var<storage, read> flakes: array<Flake>;

@compute @workgroup_size(64)
fn fall(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&simulation)) { return; }
  var flake = simulation[id.x];
  flake.velocity.x += frame.wind * frame.dt;
  flake.position += flake.velocity * frame.dt;
  if (flake.position.y > frame.size.y + flake.diameter) {
    flake.position.y = -flake.diameter;
  }
  if (flake.position.x > frame.size.x + flake.diameter) {
    flake.position.x = -flake.diameter;
  }
  if (flake.position.x < -flake.diameter) {
    flake.position.x = frame.size.x + flake.diameter;
  }
  simulation[id.x] = flake;
}

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) depth: f32,
}

@vertex
fn quad(@builtin(vertex_index) vertex: u32, @builtin(instance_index) index: u32) -> VertexOutput {
  let corners = array(vec2f(-1,-1), vec2f(1,-1), vec2f(-1,1), vec2f(1,1));
  let uv = corners[vertex];
  let flake = flakes[index];
  let p = (flake.position + uv * flake.diameter * 0.5) / frame.size;
  return VertexOutput(vec4f(p.x * 2 - 1, 1 - p.y * 2, 0, 1), uv, flake.depth);
}

@fragment
fn shade(in: VertexOutput) -> @location(0) vec4f {
  let alpha = max(0, 1 - pow(length(in.uv), in.depth)) * (1 - in.depth / 9);
  return vec4f(alpha);
}
