// The pinned LivePortrait graphs carry fixed NCDHW shapes. Fold output depth
// into the batch and kernel depth into input or output channels. This lets WebGPU run
// tiled 2D convolutions with the original weights instead of scalar Conv3D.
import protobuf from "protobufjs/minimal.js";

const { Reader, Writer } = protobuf;
const utf8 = new TextDecoder();
const text = (value) => utf8.decode(value);
const bytesOf = (array) => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);

// Only visit length-delimited fields in the ONNX protobuf. Keep tensor
// payloads as views until the final write and preserve unrecognized fields.
function* messages(bytes, field) {
  const reader = Reader.create(bytes);
  while (reader.pos < reader.len) {
    const start = reader.pos;
    const tag = reader.uint32();
    if ((tag & 7) === 2 && (!field || field === tag >>> 3)) {
      const data = reader.bytes();
      yield { field: tag >>> 3, start, end: reader.pos, data };
    } else reader.skipType(tag & 7);
  }
}
const first = (bytes, field) => messages(bytes, field).next().value?.data;
function numbers(bytes, field) {
  const reader = Reader.create(bytes);
  const values = [];
  while (reader.pos < reader.len) {
    const tag = reader.uint32();
    if (tag === field * 8) values.push(reader.uint32());
    else if (tag === field * 8 + 2) {
      const packed = Reader.create(reader.bytes());
      while (packed.pos < packed.len) values.push(packed.uint32());
    } else reader.skipType(tag & 7);
  }
  return values;
}

function valueShape(info) {
  // ValueInfoProto.type -> TypeProto.tensor_type -> Tensor.shape -> dim_value
  const shape = first(first(first(info, 2), 1), 2);
  return Array.from(messages(shape, 1), ({ data }) => numbers(data, 1)[0]);
}

function initializer(name, dims, type, raw) {
  // GraphProto.initializer = 5, TensorProto.{dims, data_type, name, raw_data}
  const w = Writer.create().uint32(42).fork();
  for (const dim of dims) w.uint32(8).int64(dim);
  return w.uint32(16).uint32(type).uint32(66).string(name).uint32(74).bytes(raw).ldelim().finish();
}

function node(type, inputs, output, attributes = {}) {
  // GraphProto.node = 1. Only integer and integer-list attributes are used.
  const w = Writer.create().uint32(10).fork();
  for (const input of inputs) w.uint32(10).string(input);
  w.uint32(18)
    .string(output)
    .uint32(26)
    .string("webgpu/" + output)
    .uint32(34)
    .string(type);
  for (const [name, value] of Object.entries(attributes)) {
    w.uint32(42).fork().uint32(10).string(name);
    if (Array.isArray(value)) {
      for (const n of value) w.uint32(64).int64(n);
      w.uint32(160).uint32(7);
    } else w.uint32(24).int64(value).uint32(160).uint32(2);
    w.ldelim();
  }
  return w.ldelim().finish();
}

// Each output plane reads a whole neighborhood of input planes, in the
// same [channel, depth, y, x] order as the 3D kernel. The last row is zero.
export function depthGatherIndices(channels, depth, kernel, alignedChannels) {
  const indices = new Int32Array(depth * alignedChannels).fill(channels * depth);
  const radius = (kernel - 1) / 2;
  for (let z = 0; z < depth; z++) {
    for (let c = 0; c < channels; c++) {
      for (let k = 0; k < kernel; k++) {
        const plane = z + k - radius;
        if (plane >= 0 && plane < depth)
          indices[z * alignedChannels + c * kernel + k] = c * depth + plane;
      }
    }
  }
  return indices;
}

// The mask kernel has 142 inputs but only 22 outputs. Repeating its input
// seven times would materialize a 125 MiB FP16 tensor. Instead compute seven
// spatial responses per output channel in one convolution (20 MiB), align
// each response to its output depth, then sum. Bias is added just once.
export function packDepthResponses(raw, channels, out, depth, kernel, bytes) {
  const inputWidth = Math.ceil(channels / 8) * 8;
  const packed = Math.ceil((out * kernel) / 32) * 32;
  const filterBytes = kernel * kernel * bytes;
  const reordered = new Uint8Array(packed * inputWidth * filterBytes);
  for (let o = 0; o < out; o++)
    for (let c = 0; c < channels; c++)
      for (let k = 0; k < kernel; k++) {
        const from = ((o * channels + c) * kernel + k) * filterBytes;
        const to = ((o * kernel + k) * inputWidth + c) * filterBytes;
        reordered.set(raw.subarray(from, from + filterBytes), to);
      }
  const radius = (kernel - 1) / 2;
  const indices = new Int32Array(out * depth * kernel).fill(depth * packed);
  for (let o = 0; o < out; o++)
    for (let z = 0; z < depth; z++)
      for (let k = 0; k < kernel; k++) {
        const plane = z + k - radius;
        if (plane >= 0 && plane < depth)
          indices[(o * depth + z) * kernel + k] = plane * packed + o * kernel + k;
      }
  return { inputWidth, packed, reordered, indices };
}

function appendBlock(parts, number, input, output, dims, weight, bias, replacements) {
  const [batch, channels, depth, height, width] = dims;
  const [out, count, kernel, ky, kx] = numbers(weight.data, 1);
  if (
    batch !== 1 ||
    channels !== count ||
    depth !== 16 ||
    height !== width ||
    ![1, 3, 7].includes(kernel) ||
    ky !== kernel ||
    kx !== kernel
  )
    throw new Error("Unexpected LivePortrait convolution");
  const prefix = "lp" + number + "_";
  const radius = (kernel - 1) / 2;
  const aligned = Math.ceil((channels * kernel) / 8) * 8;
  const filters = out === 4 ? 4 : Math.ceil(out / 8) * 8;
  const const64 = (id, values) => {
    const name = prefix + id;
    parts.push(initializer(name, [values.length], 7, bytesOf(BigInt64Array.from(values, BigInt))));
    return name;
  };
  const op = (id, type, inputs, attrs) => {
    const name = prefix + id;
    parts.push(node(type, inputs, name, attrs));
    return name;
  };

  // Align both sides for packed half precision kernels. Slice off
  // padded outputs before the next activation.
  const type = numbers(weight.data, 2)[0];
  if (type !== 1 && type !== 10) throw new Error("Unsupported LivePortrait weight type");
  const bytes = type === 10 ? 2 : 4;
  const row = channels * kernel * ky * kx * bytes;
  const paddedRow = aligned * ky * kx * bytes;
  let raw = first(weight.data, 9);
  if (raw.length !== out * row) throw new Error("Incomplete LivePortrait weights");
  if (kernel === 7) {
    const { inputWidth, packed, reordered, indices } = packDepthResponses(
      raw,
      channels,
      out,
      depth,
      kernel,
      bytes,
    );
    replacements.set(
      weight.start,
      initializer(input[1], [packed, inputWidth, ky, kx], type, reordered),
    );
    replacements.set(
      bias.start,
      initializer(input[2], [1, out, 1, 1, 1], type, first(bias.data, 9)),
    );
    let planes = op("split", "Transpose", [input[0]], { perm: [2, 0, 1, 3, 4] });
    planes = op("batch", "Reshape", [planes, const64("rows", [depth, channels, height, width])]);
    if (inputWidth !== channels)
      planes = op("padInput", "Pad", [
        planes,
        const64("paddingInput", [0, 0, 0, 0, 0, inputWidth - channels, 0, 0]),
      ]);
    const conv = op("conv", "Conv", [planes, input[1]], {
      kernel_shape: [ky, kx],
      pads: [radius, radius, radius, radius],
    });
    const flat = op("flat", "Reshape", [
      conv,
      const64("flatShape", [depth * packed, height * width]),
    ]);
    const padded = op("padded", "Pad", [flat, const64("padding", [0, 0, 1, 0])]);
    parts.push(initializer(prefix + "indices", [out * depth, kernel], 6, bytesOf(indices)));
    const gathered = op("gather", "Gather", [padded, prefix + "indices"], { axis: 0 });
    const sum = op("sum", "ReduceSum", [gathered, const64("sumAxis", [1])], { keepdims: 0 });
    const result = op("result", "Reshape", [
      sum,
      const64("outShape", [1, out, depth, height, width]),
    ]);
    parts.push(node("Add", [result, input[2]], output));
    return;
  }
  if (row !== paddedRow || out !== filters) {
    const padded = new Uint8Array(filters * paddedRow);
    for (let i = 0; i < out; i++) padded.set(raw.subarray(i * row, (i + 1) * row), i * paddedRow);
    raw = padded;
  }
  replacements.set(weight.start, initializer(input[1], [filters, aligned, ky, kx], type, raw));
  if (out !== filters) {
    const padded = new Uint8Array(filters * bytes);
    padded.set(first(bias.data, 9));
    replacements.set(bias.start, initializer(input[2], [filters], type, padded));
  }

  const indices = depthGatherIndices(channels, depth, kernel, aligned);
  parts.push(initializer(prefix + "indices", [indices.length], 6, bytesOf(indices)));
  const flattened = op("flat", "Reshape", [
    input[0],
    const64("rows", [channels * depth, height * width]),
  ]);
  const padded = op("padded", "Pad", [flattened, const64("padding", [0, 0, 1, 0])]);
  const gathered = op("planes", "Gather", [padded, prefix + "indices"], { axis: 0 });
  const batchInput = op("batch", "Reshape", [
    gathered,
    const64("inputShape", [depth, aligned, height, width]),
  ]);
  let result = op("conv", "Conv", [batchInput, input[1], input[2]], {
    kernel_shape: [ky, kx],
    pads: [radius, radius, radius, radius],
  });
  if (out !== filters)
    result = op("trim", "Slice", [
      result,
      const64("start", [0]),
      const64("end", [out]),
      const64("axis", [1]),
    ]);
  const volume = op("volume", "Reshape", [
    result,
    const64("outputShape", [1, depth, out, height, width]),
  ]);
  parts.push(node("Transpose", [volume], output, { perm: [0, 2, 1, 3, 4] }));
}

export function optimizePortraitModel(buffer, expectedBlocks) {
  const model = new Uint8Array(buffer);
  const graphField = messages(model, 7).next().value;
  const graph = graphField.data;
  const fields = Array.from(messages(graph));
  const weights = new Map();
  const shapes = new Map();
  for (const item of fields) {
    if (item.field === 5) weights.set(text(first(item.data, 8)), item);
    if (item.field === 11 || item.field === 13) shapes.set(text(first(item.data, 1)), item.data);
  }
  const replacements = new Map();
  let count = 0;
  for (const item of fields) {
    if (item.field !== 1 || text(first(item.data, 4)) !== "Conv") continue;
    const inputs = Array.from(messages(item.data, 1), ({ data }) => text(data));
    const weight = weights.get(inputs[1]);
    if (!weight || numbers(weight.data, 1).length !== 5) continue;
    const block = [];
    appendBlock(
      block,
      count++,
      inputs,
      text(first(item.data, 2)),
      valueShape(shapes.get(inputs[0])),
      weight,
      weights.get(inputs[2]),
      replacements,
    );
    replacements.set(item.start, block);
  }
  if (count !== expectedBlocks) throw new Error("Unexpected LivePortrait graph version");

  const parts = [];
  let cursor = 0;
  for (const { start, end } of fields) {
    if (!replacements.has(start)) continue;
    const next = replacements.get(start);
    parts.push(graph.subarray(cursor, start), ...(Array.isArray(next) ? next : [next]));
    cursor = end;
  }
  parts.push(graph.subarray(cursor));
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const header = Writer.create().uint32(58).uint32(length).finish();
  const result = new Uint8Array(
    model.length - (graphField.end - graphField.start) + header.length + length,
  );
  let offset = 0;
  for (const part of [
    model.subarray(0, graphField.start),
    header,
    ...parts,
    model.subarray(graphField.end),
  ]) {
    result.set(part, offset);
    offset += part.length;
  }
  return result.buffer;
}
