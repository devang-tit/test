export default function manifest() {
  return {
    name: 'Swarnika',
    short_name: 'Swarnika',
    start_url: '/dashboard',
    display: 'standalone',
    theme_color: '#059669',
    background_color: '#f8fafc',
    icons: [192, 512].map((size) => ({
      src: '/icon' + size + '.png',
      sizes: size + 'x' + size,
      type: 'image/png',
    })),
  }
}
