import { regions } from './regions.js';
onmessage = e => { const { id, data, w, h, gap } = e.data, r = regions(new Uint8ClampedArray(data), w, h, gap); postMessage({ id, ...r }, [r.lab.buffer]); };
