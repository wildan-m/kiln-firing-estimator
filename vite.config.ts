import { defineConfig } from 'vite';

// Builds the widget into the two files the Webflow embed is made from.
export default defineConfig({
  publicDir: false,
  build: {
    target: 'es2022',
    lib: {
      entry: 'src/main.ts',
      name: 'KilnEstimator',
      formats: ['iife'],
      fileName: () => 'kiln-estimator.js',
      cssFileName: 'kiln-estimator',
    },
  },
});
