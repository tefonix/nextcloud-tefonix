import { defineConfig } from 'vite'

// Telefon-Symbol in der Kopfzeile (src/header.js) -> js/tefonix-header.js
export default defineConfig({
	build: {
		outDir: 'js',
		emptyOutDir: false,
		sourcemap: false,
		lib: {
			entry: 'src/header.js',
			name: 'TefonixHeader',
			formats: ['iife'],
			fileName: () => 'tefonix-header.js',
		},
	},
})
