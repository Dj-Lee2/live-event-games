import {defineConfig} from 'vite';
import motionCanvasPkg from '@motion-canvas/vite-plugin';

// 플러그인은 프로젝트 파일의 default 만 내보낸다 → 사이트가 부르는 play() 는 따로 둔 진입점(runtime.ts)에서 내보낸다.
const motionCanvas = (motionCanvasPkg as any).default ?? motionCanvasPkg;
export default defineConfig({
  plugins: [motionCanvas({project: []})],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {motion: './src/runtime.ts'},
      output: {entryFileNames: '[name].js', chunkFileNames: '[name].js'},
    },
  },
});
