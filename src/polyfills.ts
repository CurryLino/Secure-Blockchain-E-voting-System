import * as buffer from 'buffer';
import * as process from 'process';

if (typeof window !== 'undefined') {
  (window as any).Buffer = buffer.Buffer || buffer;
  (window as any).process = (process as any).default || process;
  (window as any).global = window;
  
  if (!(window as any).process.version) {
    (window as any).process.version = 'v18.0.0';
  }
  if (!(window as any).process.nextTick) {
    (window as any).process.nextTick = (fn: any, ...args: any[]) => setTimeout(() => fn(...args), 0);
  }
  if (!(window as any).process.env) {
    (window as any).process.env = {};
  }
}
