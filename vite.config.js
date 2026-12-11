import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const credits = {
  name: 'embedded-license-notices',
  transformIndexHtml(html) {
    const packages = ['three', '@fontsource/inter', '@fontsource/cormorant-garamond']
    const licenses = packages.map((name) =>
      [name, readFileSync(new URL('./node_modules/' + name + '/LICENSE', import.meta.url), 'utf8')].join('\n')
    )
    return html.replace('</body>', '<!--\n' + licenses.join('\n\n') + '\n-->\n</body>')
  },
}

// Keep the release portable even when the game is opened directly from disk.
export default defineConfig(({ command }) => ({
  plugins: command === 'build' ? [credits, viteSingleFile()] : [],
  server: { host: '127.0.0.1' },
}))
