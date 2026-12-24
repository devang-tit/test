export default function manifest() {
  return {
    name: 'Ghar Kharch',
    short_name: 'Ghar Kharch',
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
