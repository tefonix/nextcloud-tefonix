import { defineConfig } from 'vite'

// Telefon (src/main.js) -> js/tefonix-main.js
export default defineConfig({
	build: {
		outDir: 'js',
		emptyOutDir: false, // js/settings.js nicht löschen
		sourcemap: false,
		lib: {
			entry: 'src/main.js',
			name: 'TefonixPhone',
			formats: ['iife'],
			fileName: () => 'tefonix-main.js',
		},
	},
})
